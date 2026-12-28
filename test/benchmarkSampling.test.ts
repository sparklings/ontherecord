import { test } from "node:test";
import assert from "node:assert/strict";
import {
	STANDARD_DURATIONS,
	computeRtf,
	planBenchmarkSamples,
	summarizeBenchmarkResults,
	validateSampleManifest,
} from "../src/benchmarkSampling.ts";

test("STANDARD_DURATIONS: 5개 표준 구간 정의", () => {
	assert.equal(STANDARD_DURATIONS.length, 5);
	assert.deepEqual(STANDARD_DURATIONS.map((s) => s.durationSeconds), [60, 300, 600, 1800, 3600]);
});

test("planBenchmarkSamples: 표본×모델 측정 계획 생성", () => {
	const plans = planBenchmarkSamples(["base", "small", "medium"]);
	assert.equal(plans.length, 5);
	assert.deepEqual(plans[0].models, ["base", "small", "medium"]);
	assert.deepEqual(plans[0].metrics, ["rtf", "peak-memory-mb", "hallucination-points"]);
	assert.deepEqual(planBenchmarkSamples(["", "  "])[0].models, []);
});

test("computeRtf: 정상 계산 및 잘못된 입력은 Infinity", () => {
	assert.equal(computeRtf(60, 30), 0.5);
	assert.equal(computeRtf(0, 30), Infinity);
	assert.equal(computeRtf(60, -1), Infinity);
	assert.equal(computeRtf(NaN, 30), Infinity);
});

test("summarizeBenchmarkResults: 평균 RTF·가속 배율·최고 속도 모델", () => {
	const summary = summarizeBenchmarkResults([
		{ model: "base", processingSpeed: 2, peakMemoryMb: 500, hallucinationPoints: 1 },
		{ model: "small", processingSpeed: 4, peakMemoryMb: 800, hallucinationPoints: 0 },
	]);
	assert.equal(summary.averageRtfByModel.base, 0.5);
	assert.equal(summary.averageRtfByModel.small, 0.25);
	assert.equal(summary.speedupVsBaseline.base, 1);
	assert.equal(summary.speedupVsBaseline.small, 2);
	assert.equal(summary.fastestModel, "small");
});

test("summarizeBenchmarkResults: 빈 결과는 fastestModel null", () => {
	const summary = summarizeBenchmarkResults([]);
	assert.equal(summary.fastestModel, null);
	assert.deepEqual(summary.averageRtfByModel, {});
});

test("validateSampleManifest: 전체 표준 구간 + 공개 라이선스는 문제 없음", () => {
	const problems = validateSampleManifest(
		STANDARD_DURATIONS.map((s) => ({
			fileName: s.expectedFileName,
			durationSeconds: s.durationSeconds,
			license: "CC-BY",
			source: "AI Hub",
		})),
	);
	assert.deepEqual(problems, []);
});

test("validateSampleManifest: 누락 구간·비공개 라이선스·잘못된 파일명 감지", () => {
	const problems = validateSampleManifest([
		{ fileName: "standard-01min.wav", durationSeconds: 60, license: "CC-BY", source: "AI Hub" },
		{ fileName: "standard-05min.mp3", durationSeconds: 300, license: "CC-BY", source: "AI Hub" },
		{ fileName: "standard-10min.wav", durationSeconds: 600, license: "proprietary", source: "" },
	]);
	assert.ok(problems.some((p) => p.includes("invalid file name")));
	assert.ok(problems.some((p) => p.includes("non-public license")));
	assert.ok(problems.some((p) => p.includes("missing source")));
	assert.ok(problems.some((p) => p.includes("missing standard sample: 30min")));
});