import assert from "node:assert/strict";
import test from "node:test";

import { appendQuickMarkLine, buildQuickMarkLine, QUICK_MARK_PREFIX, QUICK_MARK_SUFFIX } from "../src/quickMark.ts";

test("buildQuickMarkLine: 경과 시간으로 북마크 행 생성 (MM:SS)", () => {
	assert.equal(buildQuickMarkLine(0), "- [ ] [00:00] ★ 중요 안건: ");
	assert.equal(buildQuickMarkLine(125), "- [ ] [02:05] ★ 중요 안건: ");
	assert.equal(buildQuickMarkLine(59), "- [ ] [00:59] ★ 중요 안건: ");
});

test("buildQuickMarkLine: 1시간 초과 시 HH:MM:SS 형식", () => {
	assert.equal(buildQuickMarkLine(3661), "- [ ] [1:01:01] ★ 중요 안건: ");
});

test("buildQuickMarkLine: 음수·비유한 값은 00:00으로 폴백", () => {
	assert.equal(buildQuickMarkLine(-5), "- [ ] [00:00] ★ 중요 안건: ");
	assert.equal(buildQuickMarkLine(Number.NaN), "- [ ] [00:00] ★ 중요 안건: ");
});

test("buildQuickMarkLine: TODO.md 사양 접두사·접미사 준수", () => {
	const line = buildQuickMarkLine(65);
	assert.ok(line.startsWith(QUICK_MARK_PREFIX));
	assert.ok(line.endsWith(QUICK_MARK_SUFFIX));
	assert.equal(line, `- [ ] [${"01:05"}] ★ 중요 안건: `);
});

test("appendQuickMarkLine: 본문 끝에 행 추가", () => {
	const content = "# 회의록\n\n본문\n";
	const result = appendQuickMarkLine(content, buildQuickMarkLine(30));
	assert.equal(result, "# 회의록\n\n본문\n- [ ] [00:30] ★ 중요 안건: \n");
});

test("appendQuickMarkLine: 끝 공허 줄 정리 후 추가", () => {
	const content = "# 회의록\n\n본문\n\n\n";
	const result = appendQuickMarkLine(content, buildQuickMarkLine(10));
	assert.equal(result, "# 회의록\n\n본문\n- [ ] [00:10] ★ 중요 안건: \n");
});

test("appendQuickMarkLine: 빈 본문에도 행 추가", () => {
	const result = appendQuickMarkLine("", buildQuickMarkLine(5));
	assert.equal(result, "- [ ] [00:05] ★ 중요 안건: \n");
});