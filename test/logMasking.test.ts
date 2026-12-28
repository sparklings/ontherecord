import { test } from "node:test";
import assert from "node:assert/strict";
import { maskForLog, maskErrorForLog } from "../src/logMasking.ts";

test("maskForLog: 빈 값은 (빈 값)", () => {
	assert.equal(maskForLog(""), "(빈 값)");
	assert.equal(maskForLog(null), "(빈 값)");
	assert.equal(maskForLog(undefined), "(빈 값)");
	assert.equal(maskForLog("   "), "(빈 값)");
});

test("maskForLog: 짧은 텍스트는 그대로, 줄바꿈은 공백 정규화", () => {
	assert.equal(maskForLog("안녕"), "안녕");
	assert.equal(maskForLog("줄1\n줄2\t줄3"), "줄1 줄2 줄3");
});

test("maskForLog: 최대 길이 초과 시 마스킹", () => {
	const long = "가".repeat(100);
	const masked = maskForLog(long, 10);
	assert.equal(masked, `${"가".repeat(10)}...(100자)`);
});

test("maskErrorForLog: Error는 message만 마스킹", () => {
	assert.equal(maskErrorForLog(new Error("실패")), "실패");
});

test("maskErrorForLog: Error 외 타입은 타입명만 노출", () => {
	assert.equal(maskErrorForLog("문자열"), "[string]");
	assert.equal(maskErrorForLog(42), "[number]");
	assert.equal(maskErrorForLog(null), "(없음)");
});