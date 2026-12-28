import { test } from "node:test";
import assert from "node:assert/strict";
import {
	buildCudaBuildArgs,
	buildGpuInferenceArgs,
	computeGpuSpeedup,
	summarizeGpuBenchmark,
} from "../src/gpuBenchmark.ts";

test("buildCudaBuildArgs: 기본 CUDA 빌드 인자", () => {
	const args = buildCudaBuildArgs();
	assert.ok(args.includes("-DGGML_CUDA=ON"));
	assert.ok(args.includes("-DCMAKE_BUILD_TYPE=Release"));
	assert.ok(args.includes("-DGGML_CUDA_FORCE_CUBLAS=ON"));
});

test("buildCudaBuildArgs: cuBLAS 비활성·Debug 빌드", () => {
	const args = buildCudaBuildArgs({ useCuBlas: false, buildType: "Debug" });
	assert.ok(!args.includes("-DGGML_CUDA_FORCE_CUBLAS=ON"));
	assert.ok(args.includes("-DCMAKE_BUILD_TYPE=Debug"));
});

test("buildGpuInferenceArgs: GPU 레이어 오프로드 인자", () => {
	const args = buildGpuInferenceArgs({ gpuLayers: 10, threads: 4 });
	assert.deepEqual(args, ["-ngl", "10", "-t", "4"]);
});

test("buildGpuInferenceArgs: CPU 전용 및 음수 레이어는 0으로 정규화", () => {
	assert.deepEqual(buildGpuInferenceArgs({ gpuLayers: 0 }), ["-ngl", "0"]);
	assert.deepEqual(buildGpuInferenceArgs({ gpuLayers: -5 }), ["-ngl", "0"]);
});

test("computeGpuSpeedup: 정상 계산 및 잘못된 입력은 0", () => {
	assert.equal(computeGpuSpeedup(2, 8), 4);
	assert.equal(computeGpuSpeedup(0, 8), 0);
	assert.equal(computeGpuSpeedup(2, -1), 0);
	assert.equal(computeGpuSpeedup(NaN, 8), 0);
});

test("summarizeGpuBenchmark: 모델별 배율·평균·최고 모델", () => {
	const summary = summarizeGpuBenchmark([
		{ model: "base", cpuSpeed: 2, gpuSpeed: 6, vramUsedMb: 500 },
		{ model: "small", cpuSpeed: 1, gpuSpeed: 5, vramUsedMb: 800 },
	]);
	assert.equal(summary.speedupByModel.base, 3);
	assert.equal(summary.speedupByModel.small, 5);
	assert.equal(summary.averageSpeedup, 4);
	assert.equal(summary.bestModel, "small");
});

test("summarizeGpuBenchmark: 빈 결과는 0/null", () => {
	const summary = summarizeGpuBenchmark([]);
	assert.equal(summary.averageSpeedup, 0);
	assert.equal(summary.bestModel, null);
});