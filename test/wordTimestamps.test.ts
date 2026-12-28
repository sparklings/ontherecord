import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
	buildWordTimestamps,
	findActiveWordIndex,
	renderKaraokeMarkdown,
	wordRangeForSegment,
} from "../src/wordTimestamps.ts";
import type { TranscriptionSegment } from "../src/provider.ts";

function segment(text: string, startSeconds: number, endSeconds: number): TranscriptionSegment {
	return { text, startSeconds, endSeconds };
}

describe("buildWordTimestamps (3-QUAL-03)", () => {
	it("단어를 공백 기준으로 분해하고 세그먼트 구간에 균등 분배한다", () => {
		const words = buildWordTimestamps([segment("hello world again", 0, 3)]);
		assert.equal(words.length, 3);
		assert.deepEqual(
			words.map((word) => word.word),
			["hello", "world", "again"],
		);
		assert.equal(words[0].startSeconds, 0);
		assert.equal(words[0].endSeconds, 1);
		assert.equal(words[1].startSeconds, 1);
		assert.equal(words[2].endSeconds, 3);
		assert.equal(words[0].segmentIndex, 0);
	});

	it("빈 세그먼트와 공백만 있는 세그먼트는 건너뛴다", () => {
		const words = buildWordTimestamps([segment("", 0, 1), segment("   ", 1, 2), segment("ok", 2, 3)]);
		assert.equal(words.length, 1);
		assert.equal(words[0].word, "ok");
		assert.equal(words[0].segmentIndex, 2);
	});

	it("종료 시각이 시작 이하인 세그먼트는 0 길이로 보간해도 예외가 없다", () => {
		const words = buildWordTimestamps([segment("a b", 5, 5)]);
		assert.equal(words.length, 2);
		assert.equal(words[0].startSeconds, 5);
		assert.equal(words[1].endSeconds, 5);
	});

	it("여러 세그먼트가 이어지면 segmentIndex가 유지된다", () => {
		const words = buildWordTimestamps([segment("one two", 0, 2), segment("three", 2, 5)]);
		assert.equal(words.length, 3);
		assert.deepEqual(
			words.map((word) => word.segmentIndex),
			[0, 0, 1],
		);
		assert.equal(words[2].startSeconds, 2);
		assert.equal(words[2].endSeconds, 5);
	});
});

describe("findActiveWordIndex", () => {
	const words = buildWordTimestamps([segment("a b c", 0, 3)]);

	it("단어 구간 내 재생 시각에 해당 단어 인덱스를 반환한다", () => {
		assert.equal(findActiveWordIndex(words, 0), 0);
		assert.equal(findActiveWordIndex(words, 1.5), 1);
		assert.equal(findActiveWordIndex(words, 2.999), 2);
	});

	it("첫 단어 이전 시각은 0을 반환한다", () => {
		assert.equal(findActiveWordIndex(words, -1), 0);
	});

	it("마지막 단어 이후 시각은 -1을 반환한다", () => {
		assert.equal(findActiveWordIndex(words, 3), -1);
		assert.equal(findActiveWordIndex(words, 100), -1);
	});

	it("빈 단어 목록은 -1을 반환한다", () => {
		assert.equal(findActiveWordIndex([], 0), -1);
	});
});

describe("renderKaraokeMarkdown", () => {
	it("현재 단어에 == 하이라이트를 적용한다", () => {
		const words = buildWordTimestamps([segment("hello world", 0, 2)]);
		assert.equal(renderKaraokeMarkdown(words, 0.5), "==hello== world");
		assert.equal(renderKaraokeMarkdown(words, 1.5), "hello ==world==");
	});

	it("재생 범위를 벗어나면 하이라이트 없이 원문을 반환한다", () => {
		const words = buildWordTimestamps([segment("hello world", 0, 2)]);
		assert.equal(renderKaraokeMarkdown(words, 5), "hello world");
	});
});

describe("wordRangeForSegment", () => {
	it("세그먼트에 속한 단어 인덱스 범위를 반환한다", () => {
		const words = buildWordTimestamps([segment("a b", 0, 2), segment("c", 2, 3)]);
		assert.deepEqual(wordRangeForSegment(words, 0), { start: 0, end: 1 });
		assert.deepEqual(wordRangeForSegment(words, 1), { start: 2, end: 2 });
	});

	it("존재하지 않는 세그먼트는 -1 범위를 반환한다", () => {
		const words = buildWordTimestamps([segment("a", 0, 1)]);
		assert.deepEqual(wordRangeForSegment(words, 9), { start: -1, end: -1 });
	});
});