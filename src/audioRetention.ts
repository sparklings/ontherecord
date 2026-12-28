/**
 * 3-PIPE-08: Vault 스토리지 최적화 오디오 자동 압축 및 보관 정책 순수 모듈.
 * 전사 완료 후 대용량 WAV/M4A를 저용량 코덱(Opus/AAC)으로 변환하기 위한
 * FFmpeg 명령 인자 생성과 원본 처리 정책 검증을 제공한다.
 * Obsidian API·네트워크 의존 없이 동작한다(에어갭 가드레일).
 */

export type AudioCompressionCodec = "opus" | "aac";

export type AudioRetentionPolicy = "keep" | "archive" | "trash";

export interface CompressionPreset {
	/** 코덱 식별자 */
	codec: AudioCompressionCodec;
	/** FFmpeg 오디오 코덱 인자 (예: libopus) */
	encoder: string;
	/** 비트레이트 인자 (예: 32k) */
	bitrate: string;
	/** 출력 파일 확장자 */
	extension: string;
	/** 대략적인 압축률 설명(0~1, 높을수록 절감 큼) */
	estimatedSavingsRatio: number;
}

export const COMPRESSION_PRESETS: Readonly<Record<AudioCompressionCodec, CompressionPreset>> = {
	opus: {
		codec: "opus",
		encoder: "libopus",
		bitrate: "32k",
		extension: "opus",
		estimatedSavingsRatio: 0.95,
	},
	aac: {
		codec: "aac",
		encoder: "aac",
		bitrate: "64k",
		extension: "m4a",
		estimatedSavingsRatio: 0.9,
	},
};

export interface PostCompressionCleanup {
	/** 원본 파일을 삭제(휴지통)할지 */
	trashOriginal: boolean;
	/** 원본을 Vault 외부 아카이브 경로로 이동할지 */
	archiveOriginal: boolean;
	/** 원본을 그대로 둘지 */
	keepOriginal: boolean;
}

/**
 * 압축 코덱 문자열을 정규화한다. 알 수 없으면 null.
 */
export function normalizeCompressionCodec(value: unknown): AudioCompressionCodec | null {
	if (typeof value !== "string") return null;
	const normalized = value.trim().toLowerCase();
	if (normalized === "opus" || normalized === "aac") return normalized;
	return null;
}

/**
 * 원본 처리 정책을 정규화한다. 알 수 없으면 null.
 */
export function normalizeRetentionPolicy(value: unknown): AudioRetentionPolicy | null {
	if (typeof value !== "string") return null;
	const normalized = value.trim().toLowerCase();
	if (normalized === "keep" || normalized === "archive" || normalized === "trash") return normalized;
	return null;
}

/**
 * FFmpeg 변환 명령 인자를 생성한다.
 * -y(덮어쓰기), 무손실 메타데이터 보존, 코덱별 인코더/비트레이트, 모노 다운믹스를 적용한다.
 */
export function buildCompressionArgs(inputPath: string, outputPath: string, codec: AudioCompressionCodec): string[] {
	const preset = COMPRESSION_PRESETS[codec];
	return [
		"-y",
		"-i", inputPath,
		"-vn",
		"-acodec", preset.encoder,
		"-b:a", preset.bitrate,
		"-ac", "1",
		outputPath,
	];
}

/**
 * 변환 완료 후 원본 파일 처리 계획을 산출한다.
 */
export function planPostCompressionCleanup(policy: AudioRetentionPolicy): PostCompressionCleanup {
	return {
		trashOriginal: policy === "trash",
		archiveOriginal: policy === "archive",
		keepOriginal: policy === "keep",
	};
}

/**
 * 출력 파일명을 만든다. 원본 확장자를 제거하고 코덱별 확장자를 붙인다.
 */
export function buildCompressedFileName(originalFileName: string, codec: AudioCompressionCodec): string {
	const preset = COMPRESSION_PRESETS[codec];
	const base = originalFileName.replace(/\.[^.]+$/, "");
	return `${base}.${preset.extension}`;
}