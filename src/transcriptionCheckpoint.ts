import type { TranscriptionSegment } from "./provider.ts";

/**
 * 전사 체크포인트 (3-REL-01 순수 모듈).
 *
 * 1시간 이상 장시간 전사 작업이 크래시/중단으로 끊겼을 때
 * 완료된 세그먼트를 저장·복원하여 전체 재전사 없이 이어하기할 수 있게 한다.
 * Obsidian API에 의존하지 않는다.
 */

export const CHECKPOINT_FORMAT_VERSION = 1;

export interface TranscriptionCheckpoint {
	version: number;
	/** 원본 오디오 파일의 절대 경로 (정규화됨) */
	audioPath: string;
	/** 오디오 파일 식별자 (size + mtime) — 변경 시 체크포인트 무효화 */
	audioFingerprint: string;
	/** 모델 식별자 — 모델 변경 시 체크포인트 무효화 */
	modelId: string;
	/** 언어 설정 — 변경 시 체크포인트 무효화 */
	language: string;
	/** 완료된 세그먼트 목록 (시간순) */
	segments: TranscriptionSegment[];
	/** 마지막 저장 시각 (epoch ms) */
	savedAt: number;
}

export interface CheckpointValidation {
	valid: boolean;
	reason?: "not-found" | "corrupt" | "audio-changed" | "model-changed" | "language-changed";
}

export interface CheckpointIdentity {
	audioPath: string;
	audioFingerprint: string;
	modelId: string;
	language: string;
}

/** 경로 구분자를 정규화한다 (Windows 역슬래시 → 슬래시). */
export function normalizeCheckpointPath(p: string): string {
	return p.replace(/\\/g, "/");
}

/** 오디오 파일 size/mtime 기반 지문 문자열을 만든다. */
export function buildAudioFingerprint(size: number, mtime: number): string {
	return `${size}:${Math.round(mtime)}`;
}

/** 체크포인트 객체를 생성한다. */
export function createCheckpoint(
	identity: CheckpointIdentity,
	segments: TranscriptionSegment[],
	now: number = Date.now(),
): TranscriptionCheckpoint {
	return {
		version: CHECKPOINT_FORMAT_VERSION,
		audioPath: normalizeCheckpointPath(identity.audioPath),
		audioFingerprint: identity.audioFingerprint,
		modelId: identity.modelId,
		language: identity.language,
		segments: segments.map((s) => ({ ...s })),
		savedAt: now,
	};
}

/** 저장된 체크포인트를 검증한다. 오디오/모델/언어가 바뀌면 무효로 간주한다. */
export function validateCheckpoint(
	checkpoint: TranscriptionCheckpoint | null,
	identity: CheckpointIdentity,
): CheckpointValidation {
	if (!checkpoint) return { valid: false, reason: "not-found" };
	if (checkpoint.version !== CHECKPOINT_FORMAT_VERSION) return { valid: false, reason: "corrupt" };
	if (normalizeCheckpointPath(checkpoint.audioPath) !== normalizeCheckpointPath(identity.audioPath)) {
		return { valid: false, reason: "audio-changed" };
	}
	if (checkpoint.audioFingerprint !== identity.audioFingerprint) return { valid: false, reason: "audio-changed" };
	if (checkpoint.modelId !== identity.modelId) return { valid: false, reason: "model-changed" };
	if (checkpoint.language !== identity.language) return { valid: false, reason: "language-changed" };
	return { valid: true };
}

/** 체크포인트 세그먼트를 전사 결과 텍스트로 병합한다. */
export function mergeCheckpointSegments(checkpoint: TranscriptionCheckpoint): TranscriptionSegment[] {
	return checkpoint.segments.map((s) => ({ ...s }));
}

/**
 * 이어하기 시작 지점(초)을 계산한다.
 * 마지막 세그먼트의 끝 시각이며, 세그먼트가 없으면 0.
 */
export function computeResumeOffsetSeconds(checkpoint: TranscriptionCheckpoint | null): number {
	if (!checkpoint || checkpoint.segments.length === 0) return 0;
	const last = checkpoint.segments[checkpoint.segments.length - 1];
	return Math.max(0, last.endSeconds);
}

/**
 * 새 세그먼트들을 체크포인트에 추가하고 새 체크포인트를 반환한다.
 * 세그먼트는 시작 시각 기준으로 정렬·중복 제거된다.
 */
export function appendSegments(
	checkpoint: TranscriptionCheckpoint,
	newSegments: TranscriptionSegment[],
	now: number = Date.now(),
): TranscriptionCheckpoint {
	const merged = [...checkpoint.segments];
	for (const seg of newSegments) {
		const duplicate = merged.some((s) => Math.abs(s.startSeconds - seg.startSeconds) < 0.001 && Math.abs(s.endSeconds - seg.endSeconds) < 0.001);
		if (!duplicate) merged.push({ ...seg });
	}
	merged.sort((a, b) => a.startSeconds - b.startSeconds);
	return { ...checkpoint, segments: merged, savedAt: now };
}

/** JSON 문자열로 직렬화한다. */
export function serializeCheckpoint(checkpoint: TranscriptionCheckpoint): string {
	return JSON.stringify(checkpoint, null, 2);
}

/**
 * JSON 문자열을 역직렬화·검증한다. 형식이 맞지 않으면 null을 반환한다.
 */
export function deserializeCheckpoint(raw: string): TranscriptionCheckpoint | null {
	try {
		const parsed = JSON.parse(raw) as Partial<TranscriptionCheckpoint>;
		if (
			typeof parsed !== "object" ||
			parsed === null ||
			parsed.version !== CHECKPOINT_FORMAT_VERSION ||
			typeof parsed.audioPath !== "string" ||
			typeof parsed.audioFingerprint !== "string" ||
			typeof parsed.modelId !== "string" ||
			typeof parsed.language !== "string" ||
			!Array.isArray(parsed.segments) ||
			typeof parsed.savedAt !== "number"
		) {
			return null;
		}
		for (const seg of parsed.segments) {
			if (
				typeof seg !== "object" ||
				seg === null ||
				typeof seg.startSeconds !== "number" ||
				typeof seg.endSeconds !== "number" ||
				typeof seg.text !== "string"
			) {
				return null;
			}
		}
		return parsed as TranscriptionCheckpoint;
	} catch {
		return null;
	}
}

/** 체크포인트 파일명(오디오 파일명 기반)을 만든다. */
export function checkpointFileName(audioPath: string): string {
	const normalized = normalizeCheckpointPath(audioPath);
	const base = normalized.split("/").pop() ?? normalized;
	return `${base}.otr-checkpoint.json`;
}