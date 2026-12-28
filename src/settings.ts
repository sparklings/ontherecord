import { normalizeCustomSummaryTemplates, type CustomSummaryTemplate } from "./summaryTemplates.ts";
import {
	buildVocabularyPrompt,
	normalizeVocabularyEntries,
	normalizeVocabularyProfiles,
	selectVocabularyForProfile,
	type VocabularyEntry,
	type VocabularyProfile,
} from "./vocabulary.ts";

export type DevicePreference = "auto" | "cpu" | "accelerator";
export type GpuBackend = "auto" | "cpu" | "cuda" | "vulkan" | "openvino";
export type RecordStartMode = "auto" | "manual";
export type OnTabCloseAction = "stop-and-attach" | "ignore";
export type TranscriptionInsertMode = "auto" | "review";

export interface VaultSettings {
	schemaVersion: 1;
	language: string;
	defaultModelSize: string;
	devicePreference: DevicePreference;
	autoDetectRecording: boolean;
	autoTranscribe: boolean;
	stabilizationSeconds: number;
	transcriptSearchTerms: string[];
	recordStartMode: RecordStartMode;
	recordStartNotification: boolean;
	autoRecordFolder: string;
	recordStartFolder?: string;
	onTabCloseAction: OnTabCloseAction;
	transcriptionInsertMode: TranscriptionInsertMode;
	// 3-QUAL-02: 전사 시 화자 라벨([화자 N]) 자동 부여
	labelSpeakers: boolean;
	// 3-PIPE-07: VAD 기반 무음 사전 트리밍
	enableVadTrimming: boolean;
	vadSilenceThresholdDb: number;
	// 3-PIPE-08: 오디오 자동 압축 및 원본 보관 정책
	audioCompressionEnabled: boolean;
	audioCompressionCodec: "opus" | "aac";
	audioRetentionPolicy: "keep" | "archive" | "trash";
	// 3-PERF-01: 저전력·발열 완화 및 프로세스 우선순위
	reduceThreadsOnBattery: boolean;
	whisperProcessPriority: "below-normal" | "idle" | "normal";
	// 로컬 LLM 사후 요약 연계 (3-POST-01)
	enableLocalLlm: boolean;
	localLlmEndpoint: string;
	localLlmModel: string;
	localLlmAutoSummarize: boolean;
	// 새 회의록 기본 템플릿 (3-REC-08)
	meetingNoteTemplatePath: string;
	/** @deprecated meetingNoteTemplatePath 이전 호환용 필드 */
	autoRecordTemplatePath?: string;
	// 어휘 프롬프팅 (3-QUAL-01)
	vocabularyPrompt: string;
	// 도메인 어휘 & 고유명사 사전 (3-UX-14)
	vocabularyEntries: VocabularyEntry[];
	vocabularyProfiles: VocabularyProfile[];
	vocabularyActiveProfile: string;
	// 회의 유형별 LLM 요약 템플릿 (3-POST-02)
	summaryTemplateId: string;
	customSummaryTemplates: CustomSummaryTemplate[];
}

export interface LocalSettings {
	schemaVersion: 1;
	runtimePath: string;
	modelPath: string;
	ffmpegPath: string;
	gpuBackend?: GpuBackend;
	gpuLayers?: number;
	gpuDeviceId?: number;
}

export const DEFAULT_VAULT_SETTINGS: VaultSettings = {
	schemaVersion: 1,
	language: "auto",
	defaultModelSize: "medium",
	devicePreference: "auto",
	autoDetectRecording: true,
	autoTranscribe: true,
	stabilizationSeconds: 5,
	transcriptSearchTerms: [],
	recordStartMode: "auto",
	recordStartNotification: true,
	autoRecordFolder: "",
	onTabCloseAction: "stop-and-attach",
	transcriptionInsertMode: "auto",
	labelSpeakers: false,
	enableVadTrimming: false,
	vadSilenceThresholdDb: -40,
	audioCompressionEnabled: false,
	audioCompressionCodec: "opus",
	audioRetentionPolicy: "keep",
	reduceThreadsOnBattery: true,
	whisperProcessPriority: "below-normal",
	enableLocalLlm: false,
	localLlmEndpoint: "http://localhost:11434",
	localLlmModel: "qwen2.5:7b",
	localLlmAutoSummarize: false,
	meetingNoteTemplatePath: "",
	vocabularyPrompt: "",
	vocabularyEntries: [],
	vocabularyProfiles: [],
	vocabularyActiveProfile: "",
	summaryTemplateId: "preset:default",
	customSummaryTemplates: [],
};

export const DEFAULT_LOCAL_SETTINGS: LocalSettings = {
	schemaVersion: 1,
	runtimePath: "",
	modelPath: "",
	ffmpegPath: "",
	gpuBackend: "auto",
	gpuLayers: 0,
	gpuDeviceId: 0,
};

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function assertSupportedSchemaVersion(value: Record<string, unknown>): void {
	const schemaVersion = value.schemaVersion;
	if (typeof schemaVersion === "number" && schemaVersion > 1) {
		throw new Error("설정 파일의 스키마 버전이 플러그인보다 최신입니다.");
	}
}

export function normalizeVaultSettings(value: unknown): VaultSettings {
	if (value === null || value === undefined) return { ...DEFAULT_VAULT_SETTINGS };
	if (!isRecord(value)) throw new Error("vault 설정 형식이 올바르지 않습니다.");
	assertSupportedSchemaVersion(value);

	const result = { ...DEFAULT_VAULT_SETTINGS };
	if (value.language !== undefined) {
		if (typeof value.language !== "string") throw new Error("language 설정이 올바르지 않습니다.");
		result.language = value.language;
	}
	if (value.defaultModelSize !== undefined) {
		if (typeof value.defaultModelSize !== "string") {
			throw new Error("defaultModelSize 설정이 올바르지 않습니다.");
		}
		result.defaultModelSize = value.defaultModelSize;
	}
	if (value.devicePreference !== undefined) {
		if (value.devicePreference !== "auto" && value.devicePreference !== "cpu" && value.devicePreference !== "accelerator") {
			throw new Error("devicePreference 설정이 올바르지 않습니다.");
		}
		result.devicePreference = value.devicePreference;
	}
	if (value.autoDetectRecording !== undefined) {
		if (typeof value.autoDetectRecording !== "boolean") {
			throw new Error("autoDetectRecording 설정이 올바르지 않습니다.");
		}
		result.autoDetectRecording = value.autoDetectRecording;
	}
	if (value.autoTranscribe !== undefined) {
		if (typeof value.autoTranscribe !== "boolean") {
			throw new Error("autoTranscribe 설정이 올바르지 않습니다.");
		}
		result.autoTranscribe = value.autoTranscribe;
	}
	if (value.stabilizationSeconds !== undefined) {
		if (
			typeof value.stabilizationSeconds !== "number" ||
			!Number.isInteger(value.stabilizationSeconds) ||
			value.stabilizationSeconds < 1 ||
			value.stabilizationSeconds > 60
		) {
			throw new Error("stabilizationSeconds 설정은 1~60 사이의 정수여야 합니다.");
		}
		result.stabilizationSeconds = value.stabilizationSeconds;
	}
	if (value.transcriptSearchTerms !== undefined) {
		if (
			!Array.isArray(value.transcriptSearchTerms) ||
			!value.transcriptSearchTerms.every((term) => typeof term === "string")
		) {
			throw new Error("transcriptSearchTerms 설정은 문자열 배열이어야 합니다.");
		}
		result.transcriptSearchTerms = value.transcriptSearchTerms
			.map((term) => term.trim())
			.filter((term, index, terms) => term.length > 0 && terms.indexOf(term) === index);
	}
	if (value.recordStartMode !== undefined) {
		if (value.recordStartMode === "confirm") {
			result.recordStartMode = "auto";
			result.recordStartNotification = true;
		} else if (value.recordStartMode === "auto" || value.recordStartMode === "manual") {
			result.recordStartMode = value.recordStartMode;
		} else {
			throw new Error("recordStartMode 설정이 올바르지 않습니다.");
		}
	}
	if (value.recordStartNotification !== undefined) {
		if (typeof value.recordStartNotification !== "boolean") {
			throw new Error("recordStartNotification 설정이 올바르지 않습니다.");
		}
		result.recordStartNotification = value.recordStartNotification;
	}
	if (value.autoRecordFolder !== undefined) {
		if (typeof value.autoRecordFolder !== "string") {
			throw new Error("autoRecordFolder 설정이 올바르지 않습니다.");
		}
		result.autoRecordFolder = value.autoRecordFolder.trim();
	}
	if (value.onTabCloseAction !== undefined) {
		if (value.onTabCloseAction !== "stop-and-attach" && value.onTabCloseAction !== "ignore") {
			throw new Error("onTabCloseAction 설정이 올바르지 않습니다.");
		}
		result.onTabCloseAction = value.onTabCloseAction;
	}
	if (value.transcriptionInsertMode !== undefined) {
		if (value.transcriptionInsertMode !== "auto" && value.transcriptionInsertMode !== "review") {
			throw new Error("transcriptionInsertMode 설정이 올바르지 않습니다.");
		}
		result.transcriptionInsertMode = value.transcriptionInsertMode;
	}
	if (value.labelSpeakers !== undefined) {
		if (typeof value.labelSpeakers !== "boolean") {
			throw new Error("labelSpeakers 설정이 올바르지 않습니다.");
		}
		result.labelSpeakers = value.labelSpeakers;
	}
	if (value.enableVadTrimming !== undefined) {
		if (typeof value.enableVadTrimming !== "boolean") {
			throw new Error("enableVadTrimming 설정이 올바르지 않습니다.");
		}
		result.enableVadTrimming = value.enableVadTrimming;
	}
	if (value.vadSilenceThresholdDb !== undefined) {
		if (typeof value.vadSilenceThresholdDb !== "number" || !Number.isFinite(value.vadSilenceThresholdDb)) {
			throw new Error("vadSilenceThresholdDb 설정이 올바르지 않습니다.");
		}
		result.vadSilenceThresholdDb = Math.max(-90, Math.min(-6, value.vadSilenceThresholdDb));
	}
	if (value.audioCompressionEnabled !== undefined) {
		if (typeof value.audioCompressionEnabled !== "boolean") {
			throw new Error("audioCompressionEnabled 설정이 올바르지 않습니다.");
		}
		result.audioCompressionEnabled = value.audioCompressionEnabled;
	}
	if (value.audioCompressionCodec !== undefined) {
		if (value.audioCompressionCodec !== "opus" && value.audioCompressionCodec !== "aac") {
			throw new Error("audioCompressionCodec 설정이 올바르지 않습니다.");
		}
		result.audioCompressionCodec = value.audioCompressionCodec;
	}
	if (value.audioRetentionPolicy !== undefined) {
		if (value.audioRetentionPolicy !== "keep" && value.audioRetentionPolicy !== "archive" && value.audioRetentionPolicy !== "trash") {
			throw new Error("audioRetentionPolicy 설정이 올바르지 않습니다.");
		}
		result.audioRetentionPolicy = value.audioRetentionPolicy;
	}
	if (value.reduceThreadsOnBattery !== undefined) {
		if (typeof value.reduceThreadsOnBattery !== "boolean") {
			throw new Error("reduceThreadsOnBattery 설정이 올바르지 않습니다.");
		}
		result.reduceThreadsOnBattery = value.reduceThreadsOnBattery;
	}
	if (value.whisperProcessPriority !== undefined) {
		if (value.whisperProcessPriority !== "below-normal" && value.whisperProcessPriority !== "idle" && value.whisperProcessPriority !== "normal") {
			throw new Error("whisperProcessPriority 설정이 올바르지 않습니다.");
		}
		result.whisperProcessPriority = value.whisperProcessPriority;
	}
	if (value.enableLocalLlm !== undefined) {
		if (typeof value.enableLocalLlm !== "boolean") {
			throw new Error("enableLocalLlm 설정이 올바르지 않습니다.");
		}
		result.enableLocalLlm = value.enableLocalLlm;
	}
	if (value.localLlmEndpoint !== undefined) {
		if (typeof value.localLlmEndpoint !== "string") {
			throw new Error("localLlmEndpoint 설정이 올바르지 않습니다.");
		}
		result.localLlmEndpoint = value.localLlmEndpoint.trim();
	}
	if (value.localLlmModel !== undefined) {
		if (typeof value.localLlmModel !== "string") {
			throw new Error("localLlmModel 설정이 올바르지 않습니다.");
		}
		result.localLlmModel = value.localLlmModel.trim();
	}
	if (value.localLlmAutoSummarize !== undefined) {
		if (typeof value.localLlmAutoSummarize !== "boolean") {
			throw new Error("localLlmAutoSummarize 설정이 올바르지 않습니다.");
		}
		result.localLlmAutoSummarize = value.localLlmAutoSummarize;
	}
	if (value.meetingNoteTemplatePath !== undefined) {
		if (typeof value.meetingNoteTemplatePath !== "string") {
			throw new Error("meetingNoteTemplatePath 설정이 올바르지 않습니다.");
		}
		result.meetingNoteTemplatePath = value.meetingNoteTemplatePath.trim();
	} else if (value.autoRecordTemplatePath !== undefined) {
		if (typeof value.autoRecordTemplatePath !== "string") {
			throw new Error("autoRecordTemplatePath 설정이 올바르지 않습니다.");
		}
		result.meetingNoteTemplatePath = value.autoRecordTemplatePath.trim();
	}
	if (value.vocabularyPrompt !== undefined) {
		if (typeof value.vocabularyPrompt !== "string") {
			throw new Error("vocabularyPrompt 설정이 올바르지 않습니다.");
		}
		result.vocabularyPrompt = value.vocabularyPrompt.trim();
	}
	if (value.vocabularyEntries !== undefined) {
		result.vocabularyEntries = normalizeVocabularyEntries(value.vocabularyEntries);
	}
	if (value.vocabularyProfiles !== undefined) {
		result.vocabularyProfiles = normalizeVocabularyProfiles(value.vocabularyProfiles);
	}
	if (value.vocabularyActiveProfile !== undefined) {
		if (typeof value.vocabularyActiveProfile !== "string") {
			throw new Error("vocabularyActiveProfile 설정이 올바르지 않습니다.");
		}
		result.vocabularyActiveProfile = value.vocabularyActiveProfile.trim().toLowerCase();
	}
	if (value.summaryTemplateId !== undefined) {
		if (typeof value.summaryTemplateId !== "string") {
			throw new Error("summaryTemplateId 설정이 올바르지 않습니다.");
		}
		result.summaryTemplateId = value.summaryTemplateId.trim();
	}
	if (value.customSummaryTemplates !== undefined) {
		if (!Array.isArray(value.customSummaryTemplates)) {
			throw new Error("customSummaryTemplates 설정은 배열이어야 합니다.");
		}
		result.customSummaryTemplates = normalizeCustomSummaryTemplates(value.customSummaryTemplates);
	}
	// 3-UX-14: 활성 프로필 어휘 기반 --prompt 자동 합성 (수동 vocabularyPrompt가 있으면 우선)
	if (result.vocabularyEntries.length > 0) {
		const synthesized = buildVocabularyPrompt(
			selectVocabularyForProfile(result.vocabularyEntries, result.vocabularyActiveProfile),
		);
		if (synthesized.length > 0) {
			result.vocabularyPrompt = synthesized;
		}
	}
	return result;
}

export function normalizeLocalSettings(value: unknown): LocalSettings {
	if (value === null || value === undefined) return { ...DEFAULT_LOCAL_SETTINGS };
	if (!isRecord(value)) throw new Error("PC별 설정 형식이 올바르지 않습니다.");
	assertSupportedSchemaVersion(value);

	const result = { ...DEFAULT_LOCAL_SETTINGS };
	if (value.runtimePath !== undefined) {
		if (typeof value.runtimePath !== "string") throw new Error("runtimePath 설정이 올바르지 않습니다.");
		result.runtimePath = value.runtimePath;
	}
	if (value.modelPath !== undefined) {
		if (typeof value.modelPath !== "string") throw new Error("modelPath 설정이 올바르지 않습니다.");
		result.modelPath = value.modelPath;
	}
	if (value.ffmpegPath !== undefined) {
		if (typeof value.ffmpegPath !== "string") throw new Error("ffmpegPath 설정이 올바르지 않습니다.");
		result.ffmpegPath = value.ffmpegPath;
	}
	if (value.gpuBackend !== undefined) {
		const allowed: readonly GpuBackend[] = ["auto", "cpu", "cuda", "vulkan", "openvino"];
		if (typeof value.gpuBackend !== "string" || !allowed.includes(value.gpuBackend as GpuBackend)) {
			throw new Error("gpuBackend 설정이 올바르지 않습니다.");
		}
		result.gpuBackend = value.gpuBackend as GpuBackend;
	}
	if (value.gpuLayers !== undefined) {
		if (
			typeof value.gpuLayers !== "number" ||
			!Number.isInteger(value.gpuLayers) ||
			value.gpuLayers < 0 ||
			value.gpuLayers > 999
		) {
			throw new Error("gpuLayers 설정은 0~999 사이의 정수여야 합니다.");
		}
		result.gpuLayers = value.gpuLayers;
	}
	if (value.gpuDeviceId !== undefined) {
		if (
			typeof value.gpuDeviceId !== "number" ||
			!Number.isInteger(value.gpuDeviceId) ||
			value.gpuDeviceId < 0 ||
			value.gpuDeviceId > 64
		) {
			throw new Error("gpuDeviceId 설정은 0~64 사이의 정수여야 합니다.");
		}
		result.gpuDeviceId = value.gpuDeviceId;
	}
	return result;
}
