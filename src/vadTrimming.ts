/**
 * 3-PIPE-07: 오디오 무음 감지(VAD) 및 지능형 사전 트리밍 순수 모듈.
 * PCM 16비트 리틀엔디안 샘플 기반 RMS 에너지로 무음 구간을 감지하고,
 * whisper 추론 전에 제거할 트리밍 계획을 산출한다. 원본 타임스탬프 오프셋을 보존한다.
 * Obsidian API·네트워크 의존 없이 동작한다(에어갭 가드레일).
 */

export interface SilenceRegion {
	/** 무음 시작 초 */
	startSeconds: number;
	/** 무음 종료 초 */
	endSeconds: number;
}

export interface TrimSegment {
	/** 트리밍 후 남는 구간 시작 초(원본 기준) */
	startSeconds: number;
	/** 트리밍 후 남는 구간 종료 초(원본 기준) */
	endSeconds: number;
}

export interface TrimPlan {
	/** 추론에 사용할 구간 목록(원본 타임스탬프 기준) */
	segments: TrimSegment[];
	/** 원본 전체 길이(초) */
	totalSeconds: number;
	/** 제거된 무음 총 길이(초) */
	removedSeconds: number;
}

export interface VadOptions {
	/** 무음 판정 RMS 임계값(0~1 정규화 진폭). 기본 0.01 */
	silenceThreshold?: number;
	/** 무음으로 판정할 최소 연속 길이(초). 기본 1.0 */
	minSilenceSeconds?: number;
	/** 구간 경계에 보존할 패딩(초). 기본 0.2 */
	paddingSeconds?: number;
	/** 분석에 사용할 프레임 길이(초). 기본 0.02 (20ms) */
	frameSeconds?: number;
}

const DEFAULTS = {
	silenceThreshold: 0.01,
	minSilenceSeconds: 1.0,
	paddingSeconds: 0.2,
	frameSeconds: 0.02,
};

/**
 * PCM 16비트 리틀엔디안 바퍼에서 프레임 RMS(0~1 정규화)를 계산한다.
 */
export function computeFrameRms(pcm: ArrayBuffer | Uint8Array, frameStartBytes: number, frameBytes: number): number {
	const bytes = pcm instanceof Uint8Array ? pcm : new Uint8Array(pcm);
	let sumSquares = 0;
	let count = 0;
	const end = Math.min(frameStartBytes + frameBytes, bytes.length);
	for (let offset = frameStartBytes; offset + 1 < end; offset += 2) {
		let sample = bytes[offset] | (bytes[offset + 1] << 8);
		if (sample >= 0x8000) sample -= 0x10000;
		const normalized = sample / 32768;
		sumSquares += normalized * normalized;
		count += 1;
	}
	if (count === 0) return 0;
	return Math.sqrt(sumSquares / count);
}

/**
 * PCM 데이터에서 무음 구간을 감지한다.
 * 프레임 RMS가 임계값 미만인 연속 프레임을 무음으로 보고,
 * 최소 무음 길이 미만 구간은 발화 중 짧은 쉼표로 간주해 제외한다.
 */
export function detectSilenceRegions(pcm: ArrayBuffer | Uint8Array, sampleRate: number, options: VadOptions = {}): SilenceRegion[] {
	const threshold = options.silenceThreshold ?? DEFAULTS.silenceThreshold;
	const minSilence = options.minSilenceSeconds ?? DEFAULTS.minSilenceSeconds;
	const frameSeconds = options.frameSeconds ?? DEFAULTS.frameSeconds;
	const frameBytes = Math.max(2, Math.floor(sampleRate * frameSeconds) * 2);
	const totalBytes = pcm instanceof Uint8Array ? pcm.byteLength : pcm.byteLength;
	const totalSeconds = totalBytes / (sampleRate * 2);
	if (totalSeconds <= 0) return [];

	const regions: SilenceRegion[] = [];
	let silenceStart: number | null = null;
	for (let offset = 0; offset + 1 < totalBytes; offset += frameBytes) {
		const rms = computeFrameRms(pcm, offset, frameBytes);
		const frameTime = offset / (sampleRate * 2);
		if (rms < threshold) {
			if (silenceStart === null) silenceStart = frameTime;
		} else if (silenceStart !== null) {
			if (frameTime - silenceStart >= minSilence) {
				regions.push({ startSeconds: silenceStart, endSeconds: frameTime });
			}
			silenceStart = null;
		}
	}
	if (silenceStart !== null && totalSeconds - silenceStart >= minSilence) {
		regions.push({ startSeconds: silenceStart, endSeconds: totalSeconds });
	}
	return regions;
}

/**
 * 무음 구간 목록을 패딩 적용·중복 병합 후 정렬된 구간으로 정리한다.
 */
export function mergeSilenceRegions(regions: readonly SilenceRegion[], paddingSeconds: number = DEFAULTS.paddingSeconds): SilenceRegion[] {
	const padded = regions
		.map((region) => ({
			startSeconds: Math.max(0, region.startSeconds - paddingSeconds),
			endSeconds: region.endSeconds + paddingSeconds,
		}))
		.sort((a, b) => a.startSeconds - b.startSeconds);
	const merged: SilenceRegion[] = [];
	for (const region of padded) {
		const last = merged[merged.length - 1];
		if (last && region.startSeconds <= last.endSeconds) {
			last.endSeconds = Math.max(last.endSeconds, region.endSeconds);
		} else {
			merged.push({ ...region });
		}
	}
	return merged;
}

/**
 * 무음 구간을 제거한 후의 트리밍 계획을 산출한다.
 * 무음 구간 사이에 남은 발화 구간들을 원본 타임스탬프 기준으로 반환한다.
 */
export function buildTrimPlan(totalSeconds: number, silenceRegions: readonly SilenceRegion[], options: VadOptions = {}): TrimPlan {
	const padding = options.paddingSeconds ?? DEFAULTS.paddingSeconds;
	const merged = mergeSilenceRegions(silenceRegions, padding);
	const segments: TrimSegment[] = [];
	let cursor = 0;
	for (const region of merged) {
		if (region.startSeconds > cursor) {
			segments.push({ startSeconds: cursor, endSeconds: Math.min(region.startSeconds, totalSeconds) });
		}
		cursor = Math.max(cursor, region.endSeconds);
	}
	if (cursor < totalSeconds) {
		segments.push({ startSeconds: cursor, endSeconds: totalSeconds });
	}
	const removedSeconds = merged.reduce((sum, region) => sum + (region.endSeconds - region.startSeconds), 0);
	return { segments, totalSeconds, removedSeconds: Math.min(removedSeconds, totalSeconds) };
}