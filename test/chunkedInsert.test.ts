import { test } from "node:test";
import assert from "node:assert/strict";
import { RenderCache, chunkTranscriptForInsert, planChunkedInsert } from "../src/chunkedInsert.ts";

test("chunkTranscriptForInsert: 빈 텍스트는 빈 배열", () => {
	assert.deepEqual(chunkTranscriptForInsert(""), []);
});

test("chunkTranscriptForInsert: 라인 한도 초과 시 라인 경계 보존 분할", () => {
	const lines = Array.from({ length: 450 }, (_, i) => `line ${i}`);
	const chunks = chunkTranscriptForInsert(lines.join("\n"), { maxLinesPerChunk: 200 });
	assert.equal(chunks.length, 3);
	assert.equal(chunks[0].startLine, 0);
	assert.equal(chunks[0].endLine, 199);
	assert.equal(chunks[1].startLine, 200);
	assert.equal(chunks[1].endLine, 399);
	assert.equal(chunks[2].startLine, 400);
	assert.equal(chunks[2].endLine, 449);
	assert.equal(chunks[2].index, 2);
});

test("chunkTranscriptForInsert: 문자 수 한도 우선 분할", () => {
	const lines = Array.from({ length: 100 }, () => "x".repeat(100));
	const chunks = chunkTranscriptForInsert(lines.join("\n"), { maxLinesPerChunk: 200, maxCharsPerChunk: 500 });
	assert.ok(chunks.length >= 2);
	for (const chunk of chunks) {
		assert.ok(chunk.text.length <= 502, `chunk ${chunk.index} too long: ${chunk.text.length}`);
	}
});

test("chunkTranscriptForInsert: 분할 후 원문 복원 가능", () => {
	const text = "alpha\nbeta\ngamma\ndelta";
	const chunks = chunkTranscriptForInsert(text, { maxLinesPerChunk: 2 });
	assert.equal(chunks.map((c) => c.text).join("").replace(/\n$/, ""), text);
});

test("planChunkedInsert: 짧은 전사문은 지연 0", () => {
	const plan = planChunkedInsert("short text\nsecond line");
	assert.equal(plan.interChunkDelayMs, 0);
	assert.ok(plan.chunks.length >= 1);
});

test("planChunkedInsert: 긴 전사문은 지연 간격 부여", () => {
	const long = Array.from({ length: 500 }, (_, i) => `long line number ${i} with padding`).join("\n");
	const plan = planChunkedInsert(long);
	assert.equal(plan.interChunkDelayMs, 16);
	assert.ok(plan.chunks.length > 1);
});

test("RenderCache: 조회·저장·크기", () => {
	const cache = new RenderCache(2);
	assert.equal(cache.get("a"), undefined);
	cache.set("a", "rendered-a");
	assert.equal(cache.get("a"), "rendered-a");
	assert.equal(cache.has("a"), true);
	assert.equal(cache.size, 1);
});

test("RenderCache: 최대 항목 초과 시 오래된 항목 제거", () => {
	const cache = new RenderCache(2);
	cache.set("a", "1");
	cache.set("b", "2");
	cache.set("c", "3");
	assert.equal(cache.size, 2);
	assert.equal(cache.get("a"), undefined);
	assert.equal(cache.get("b"), "2");
	assert.equal(cache.get("c"), "3");
});

test("RenderCache: 같은 키 재저장 시 최신 값·최신 순서 유지", () => {
	const cache = new RenderCache(2);
	cache.set("a", "1");
	cache.set("b", "2");
	cache.set("a", "updated");
	cache.set("c", "3");
	assert.equal(cache.get("a"), "updated");
	assert.equal(cache.get("b"), undefined);
});