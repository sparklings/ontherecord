/**
 * 3-GPU-01: whisper.cpp CUDA 가속 빌드·추론 인자 및 성능 비교 순수 모듈.
 * cuBLAS/CUDA 빌드 인자, GPU 레이어 오프로드 추론 인자 생성과
 * CPU 대비 가속 배율 계산을 담당한다. Obsidian API·네트워크 의존 없이 동작한다.
 */

export interface CudaBuildOptions {
	/** cuBLAS 클립벡터 사용 여부 */
	useCuBlas?: boolean;
	/** 빌드 타입(기본 Release) */
	buildType?: "Release" | "Debug";
}

export interface GpuInferenceOptions {
	/** GPU에 오프로드할 레이어 수(-ngl). 0이면 CPU 전용 */
	gpuLayers: number;
	/** 스레드 수 */
	threads?: number;
}

export interface GpuBenchmarkEntry {
	model: string;
	/** CPU 처리율(오디오 초 / 연산 초) */
	cpuSpeed: number;
	/** GPU 처리율(오디오 초 / 연산 초) */
	gpuSpeed: number;
	/** VRAM 사용량(MB) */
	vramUsedMb: number;
}

export interface GpuBenchmarkSummary {
	/** 모델별 가속 배율(GPU 처리율 / CPU 처리율) */
	speedupByModel: Record<string, number>;
	/** 평균 가속 배율 */
	averageSpeedup: number;
	/** 최고 가속 배율 모델 */
	bestModel: string | null;
}

/**
 * whisper.cpp CUDA 빌드 인자를 생성한다.
 */
export function buildCudaBuildArgs(options: CudaBuildOptions = {}): string[] {
	const buildType = options.buildType ?? "Release";
	const args = [`-DCMAKE_BUILD_TYPE=${buildType}`, "-DGGML_CUDA=ON"];
	if (options.useCuBlas !== false) {
		args.push("-DGGML_CUDA_FORCE_CUBLAS=ON");
	}
	return args;
}

/**
 * GPU 레이어 오프로드 추론 인자를 생성한다.
 * - gpuLayers <= 0: CPU 전용(-ngl 0)
 * - gpuLayers > 0: -ngl <layers>
 */
export function buildGpuInferenceArgs(options: GpuInferenceOptions): string[] {
	const layers = Math.max(0, Math.floor(options.gpuLayers) || 0);
	const args = ["-ngl", String(layers)];
	if (options.threads !== undefined && Number.isFinite(options.threads) && options.threads > 0) {
		args.push("-t", String(Math.floor(options.threads)));
	}
	return args;
}

/**
 * 단일 모델의 가속 배율을 계산한다. 잘못된 입력은 0.
 */
export function computeGpuSpeedup(cpuSpeed: number, gpuSpeed: number): number {
	if (!Number.isFinite(cpuSpeed) || cpuSpeed <= 0) return 0;
	if (!Number.isFinite(gpuSpeed) || gpuSpeed <= 0) return 0;
	return gpuSpeed / cpuSpeed;
}

/**
 * GPU 벤치마크 결과를 요약한다.
 */
export function summarizeGpuBenchmark(entries: GpuBenchmarkEntry[]): GpuBenchmarkSummary {
	const speedupByModel: Record<string, number> = {};
	let bestModel: string | null = null;
	let bestSpeedup = -1;
	let total = 0;
	let count = 0;
	for (const entry of entries) {
		const speedup = computeGpuSpeedup(entry.cpuSpeed, entry.gpuSpeed);
		speedupByModel[entry.model] = speedup;
		total += speedup;
		count += 1;
		if (speedup > bestSpeedup) {
			bestSpeedup = speedup;
			bestModel = entry.model;
		}
	}
	return {
		speedupByModel,
		averageSpeedup: count > 0 ? total / count : 0,
		bestModel,
	};
}