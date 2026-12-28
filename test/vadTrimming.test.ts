import { test } from "node:test";
import assert from "node:assert/strict";
import {
	buildTrimPlan,
	computeFrameRms,
	detectSilenceRegions,
	mergeSilenceRegions,
} from "../src/vadTrimming.ts";

/** 사인파 PCM(16bit LE) 생성 헬퍼 */
function makeTonePcm(seconds: number, sampleRate: number, amplitude: number): Uint8Array {
	const bytes = new Uint8Array(Math.floor(seconds * sampleRate) * 2);
	const view = new DataView(bytes.buffer);
	const frames = Math.floor(seconds * sampleRate);
	for (let i = 0; i < frames; i++) {
		const sample = Math.round(Math.sin((2 * Math.PI * 440 * i) / sampleRate) * amplitude * 32767);
		view.setInt16(i * 2, sample, true);
	}
	return bytes;
}

/** 무음 PCM 생성 헬퍼 */
function makeSilentPcm(seconds: number, sampleRate: number): Uint8Array {
	return new Uint8Array(Math.floor(seconds * sampleRate) * 2);
}

test("computeFrameRms: 사인파 프레임 RMS는 0보다 크고 1 이하", () => {
	const pcm = makeTonePcm(0.1, 16000, 0.5);
	const rms = computeFrameRms(pcm, 0, 320);
	assert.ok(rms > 0.3 && rms <= 1, `rms=${rms}`);
});

test("computeFrameRms: 무음 프레임 RMS는 0", () => {
	const pcm = makeSilentPcm(0.1, 16000);
	assert.equal(computeFrameRms(pcm, 0, 320), 0);
});

test("detectSilenceRegions: 긴 무음 구간을 감지한다", () => {
	const sampleRate = 16000;
	const pcm = new Uint8Array(
		(makeTonePcm(2, sampleRate, 0.5).byteLength + makeSilentPcm(3, sampleRate).byteLength + makeTonePcm(2, sampleRate, 0.5).byteLength),
	);
	pcm.set(makeTonePcm(2, sampleRate, 0.5), 0);
	pcm.set(makeSilentPcm(3, sampleRate), makeTonePcm(2, sampleRate, 0.5).byteLength);
	pcm.set(makeTonePcm(2, sampleRate, 0.5), makeTonePcm(2, sampleRate, 0.5).byteLength + makeSilentPcm(3, sampleRate).byteLength);

	const regions = detectSilenceRegions(pcm, sampleRate, { minSilenceSeconds: 1.0 });
	assert.equal(regions.length, 1);
	assert.ok(regions[0].startSeconds >= 1.8 && regions[0].startSeconds <= 2.2, `start=${regions[0].startSeconds}`);
	assert.ok(regions[0].endSeconds <= 5.2 && regions[0].endSeconds >= 4.8, `end=${regions[0].endSeconds}`);
});

test("detectSilenceRegions: 짧은 쉼표(최소 길이 미만)는 제외", () => {
	const sampleRate = 16000;
	const tone = makeTonePcm(1, sampleRate, 0.5);
	const shortGap = makeSilentPcm(0.3, sampleRate);
	const pcm = new Uint8Array(tone.byteLength + shortGap.byteLength + tone.byteLength);
	pcm.set(tone, 0);
	pcm.set(shortGap, tone.byteLength);
	pcm.set(tone, tone.byteLength + shortGap.byteLength);

	const regions = detectSilenceRegions(pcm, sampleRate, { minSilenceSeconds: 1.0 });
	assert.equal(regions.length, 0);
});

test("detectSilenceRegions: 끝부분 무음도 감지", () => {
	const sampleRate = 16000;
	const tone = makeTonePcm(2, sampleRate, 0.5);
	const tail = makeSilentPcm(2, sampleRate);
	const pcm = new Uint8Array(tone.byteLength + tail.byteLength);
	pcm.set(tone, 0);
	pcm.set(tail, tone.byteLength);

	const regions = detectSilenceRegions(pcm, sampleRate, { minSilenceSeconds: 1.0 });
	assert.equal(regions.length, 1);
	assert.ok(regions[0].endSeconds <= 4.05);
});

test("mergeSilenceRegions: 패딩 적용 후 중복 구간 병합", () => {
	const merged = mergeSilenceRegions(
		[
			{ startSeconds: 5, endSeconds: 8 },
			{ startSeconds: 8.1, endSeconds: 9 },
		],
		0.2,
	);
	assert.equal(merged.length, 1);
	assert.equal(merged[0].startSeconds, 4.8);
	assert.equal(merged[0].endSeconds, 9.2);
});

test("mergeSilenceRegions: 시작은 0 미만으로 내려가지 않음", () => {
	const merged = mergeSilenceRegions([{ startSeconds: 0, endSeconds: 1 }], 0.5);
	assert.equal(merged[0].startSeconds, 0);
});

test("buildTrimPlan: 무음 제거 후 발화 구간만 남기고 오프셋 보존", () => {
	const plan = buildTrimPlan(10, [{ startSeconds: 3, endSeconds: 6 }], { paddingSeconds: 0 });
	assert.equal(plan.segments.length, 2);
	assert.deepEqual(plan.segments[0], { startSeconds: 0, endSeconds: 3 });
	assert.deepEqual(plan.segments[1], { startSeconds: 6, endSeconds: 10 });
	assert.equal(plan.removedSeconds, 3);
	assert.equal(plan.totalSeconds, 10);
});

test("buildTrimPlan: 전체가 무음이면 빈 구간 목록", () => {
	const plan = buildTrimPlan(5, [{ startSeconds: 0, endSeconds: 5 }], { paddingSeconds: 0 });
	assert.equal(plan.segments.length, 0);
	assert.equal(plan.removedSeconds, 5);
});

test("buildTrimPlan: 패딩이 구간을 겹치게 만들어도 안전", () => {
	const plan = buildTrimPlan(10, [
		{ startSeconds: 2, endSeconds: 4 },
		{ startSeconds: 5, endSeconds: 6 },
	], { paddingSeconds: 0.5 });
	// 패딩 후 무음: [1.5,4.5] + [4.5,6.5] → 병합 [1.5,6.5]
	assert.equal(plan.segments.length, 2);
	assert.deepEqual(plan.segments[0], { startSeconds: 0, endSeconds: 1.5 });
	assert.deepEqual(plan.segments[1], { startSeconds: 6.5, endSeconds: 10 });
});

test("buildTrimPlan: 빈 무음 목록이면 전체 구간 유지", () => {
	const plan = buildTrimPlan(8, [], {});
	assert.equal(plan.segments.length, 1);
	assert.deepEqual(plan.segments[0], { startSeconds: 0, endSeconds: 8 });
	assert.equal(plan.removedSeconds, 0);
});

test("detectSilenceRegions: 빈 PCM은 빈 결과", () => {
	assert.deepEqual(detectSilenceRegions(new Uint8Array(0), 16000, {}), []);
});