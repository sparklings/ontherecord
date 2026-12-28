/**
 * 3-BASE-10: 한국어 표준 음성 벤치마크 샘플링 체계 순수 모듈.
 * 표준 구간(1/5/10/30/60분) 표본 측정 계획 생성, RTF 계산, 모델별 결과
 * 요약 및 samples/standard/ 매니페스트 검증을 담당한다.
 * Obsidian API·네트워크 의존 없이 동작한다(에어갭 가드레일).
 */

export interface BenchmarkSampleSpec {
	/** 표준 구간 라벨 */
	label: "1min" | "5min" | "10min" | "30min" | "60min";
	/** 표본 길이(초) */
	durationSeconds: number;
	/** 기대 파일명 패턴 */
	expectedFileName: string;
}

export interface BenchmarkMeasurementPlan {
	sample: BenchmarkSampleSpec;
	/** 측정 항목 */
	metrics: Array<"rtf" | "peak-memory-mb" | "hallucination-points">;
	/** 비교 대상 모델 */
	models: string[];
}

export interface BenchmarkResultEntry {
	model: string;
	/** 처리율: 오디오 초 / 연산 초 (클수록 빠름) */
	processingSpeed: number;
	peakMemoryMb: number;
	hallucinationPoints: number;
}

export interface BenchmarkSummary {
	/** 모델별 평균 RTF(오디오 길이 / 처리 시간, 작을수록 빠름) */
	averageRtfByModel: Record<string, number>;
	/** 기준 모델 대비 가속 배율 */
	speedupVsBaseline: Record<string, number>;
	/** 가장 빠른 모델 */
	fastestModel: string | null;
}

export const STANDARD_DURATIONS: BenchmarkSampleSpec[] = [
	{ label: "1min", durationSeconds: 60, expectedFileName: "standard-01min.wav" },
	{ label: "5min", durationSeconds: 300, expectedFileName: "standard-05min.wav" },
	{ label: "10min", durationSeconds: 600, expectedFileName: "standard-10min.wav" },
	{ label: "30min", durationSeconds: 1800, expectedFileName: "standard-30min.wav" },
	{ label: "60min", durationSeconds: 3600, expectedFileName: "standard-60min.wav" },
];

/**
 * 표본별 측정 계획을 생성한다.
 */
export function planBenchmarkSamples(models: string[]): BenchmarkMeasurementPlan[] {
	const validModels = models.filter((m) => typeof m === "string" && m.trim().length > 0);
	return STANDARD_DURATIONS.map((sample) => ({
		sample,
		metrics: ["rtf", "peak-memory-mb", "hallucination-points"] as const,
		models: [...validModels],
	}));
}

/**
 * RTF(Real-Time Factor) 계산: 처리 시간(초) / 오디오 길이(초).
 * 값이 작을수록 빠르다. 입력이 유효하지 않으면 Infinity.
 */
export function computeRtf(audioSeconds: number, processingSeconds: number): number {
	if (!Number.isFinite(audioSeconds) || audioSeconds <= 0) return Infinity;
	if (!Number.isFinite(processingSeconds) || processingSeconds < 0) return Infinity;
	return processingSeconds / audioSeconds;
}

/**
 * 모델별 결과를 요약한다. 기준 모델(첫 항목) 대비 가속 배율을 계산한다.
 */
export function summarizeBenchmarkResults(results: BenchmarkResultEntry[]): BenchmarkSummary {
	const averageRtfByModel: Record<string, number> = {};
	const speedByModel: Record<string, number> = {};
	for (const entry of results) {
		const speed = Number.isFinite(entry.processingSpeed) && entry.processingSpeed > 0 ? entry.processingSpeed : 0;
		speedByModel[entry.model] = (speedByModel[entry.model] ?? 0) + speed;
	}
	const models = Object.keys(speedByModel);
	for (const model of models) {
		const count = results.filter((r) => r.model === model).length || 1;
		const avgSpeed = speedByModel[model] / count;
		averageRtfByModel[model] = avgSpeed > 0 ? 1 / avgSpeed : Infinity;
	}
	const speedupVsBaseline: Record<string, number> = {};
	const baseline = models[0];
	const baselineSpeed = baseline !== undefined ? speedByModel[baseline] / (results.filter((r) => r.model === baseline).length || 1) : 0;
	for (const model of models) {
		const avgSpeed = speedByModel[model] / (results.filter((r) => r.model === model).length || 1);
		speedupVsBaseline[model] = baselineSpeed > 0 ? avgSpeed / baselineSpeed : 0;
	}
	let fastestModel: string | null = null;
	let fastestSpeed = -1;
	for (const model of models) {
		const avgSpeed = speedByModel[model] / (results.filter((r) => r.model === model).length || 1);
		if (avgSpeed > fastestSpeed) {
			fastestSpeed = avgSpeed;
			fastestModel = model;
		}
	}
	return { averageRtfByModel, speedupVsBaseline, fastestModel };
}

export interface SampleManifestEntry {
	fileName: string;
	durationSeconds: number;
	license: string;
	source: string;
}

/**
 * samples/standard/ 매니페스트를 검증한다.
 * 표준 구간별 파일 존재(매니페스트 등록), 공개 라이선스, 유효 길이를 확인하고
 * 문제 목록을 반환한다(문제 없으면 빈 배열).
 */
export function validateSampleManifest(entries: SampleManifestEntry[]): string[] {
	const problems: string[] = [];
	const allowedLicenses = new Set(["cc0", "cc-by", "cc-by-sa", "public-domain", "aihub"]);
	const seenLabels = new Set<string>();
	for (const entry of entries) {
		if (!entry.fileName || !entry.fileName.endsWith(".wav")) {
			problems.push(`invalid file name: ${String(entry.fileName)}`);
			continue;
		}
		const spec = STANDARD_DURATIONS.find((s) => s.durationSeconds === entry.durationSeconds);
		if (!spec) {
			problems.push(`non-standard duration: ${entry.fileName} (${entry.durationSeconds}s)`);
			continue;
		}
		if (seenLabels.has(spec.label)) {
			problems.push(`duplicate duration segment: ${spec.label}`);
		}
		seenLabels.add(spec.label);
		if (!allowedLicenses.has((entry.license ?? "").toLowerCase())) {
			problems.push(`non-public license: ${entry.fileName} (${entry.license})`);
		}
		if (!entry.source || entry.source.trim().length === 0) {
			problems.push(`missing source: ${entry.fileName}`);
		}
	}
	for (const spec of STANDARD_DURATIONS) {
		if (!seenLabels.has(spec.label)) {
			problems.push(`missing standard sample: ${spec.label}`);
		}
	}
	return problems;
}