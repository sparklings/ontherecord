import { test } from "node:test";
import assert from "node:assert/strict";
import {
	buildPriorityCommand,
	normalizeProcessPriority,
	resolveEffectiveThreads,
	resolveThreadCountForPower,
} from "../src/powerScheduling.ts";

test("normalizeProcessPriority: 3종 허용, 대소문자·공백 무시", () => {
	assert.equal(normalizeProcessPriority("Below-Normal"), "below-normal");
	assert.equal(normalizeProcessPriority(" idle "), "idle");
	assert.equal(normalizeProcessPriority("NORMAL"), "normal");
	assert.equal(normalizeProcessPriority("high"), null);
	assert.equal(normalizeProcessPriority(undefined), null);
});

test("resolveThreadCountForPower: 콘솔 전원(축소 설정 무관)은 설정값 유지", () => {
	assert.equal(resolveThreadCountForPower({ onBattery: false, configuredThreads: 8, reduceThreadsOnBattery: true }), 8);
	assert.equal(resolveThreadCountForPower({ onBattery: false, configuredThreads: 8, reduceThreadsOnBattery: false }), 8);
});

test("resolveThreadCountForPower: 배터리 + 축소 시 절반", () => {
	assert.equal(resolveThreadCountForPower({ onBattery: true, configuredThreads: 8, reduceThreadsOnBattery: true }), 4);
	assert.equal(resolveThreadCountForPower({ onBattery: true, configuredThreads: 7, reduceThreadsOnBattery: true }), 4);
	assert.equal(resolveThreadCountForPower({ onBattery: true, configuredThreads: 3, reduceThreadsOnBattery: true }), 2);
});

test("resolveThreadCountForPower: 배터리 + 축소 OFF면 설정값 유지", () => {
	assert.equal(resolveThreadCountForPower({ onBattery: true, configuredThreads: 8, reduceThreadsOnBattery: false }), 8);
});

test("resolveThreadCountForPower: 최소 1 보장", () => {
	assert.equal(resolveThreadCountForPower({ onBattery: true, configuredThreads: 1, reduceThreadsOnBattery: true }), 1);
	assert.equal(resolveThreadCountForPower({ onBattery: true, configuredThreads: 0, reduceThreadsOnBattery: true }), 1);
});

test("resolveEffectiveThreads: 잘못된 설정값은 기본 4로 대체", () => {
	assert.equal(resolveEffectiveThreads({ onBattery: false, configuredThreads: -1, reduceThreadsOnBattery: false }), 4);
	assert.equal(resolveEffectiveThreads({ onBattery: true, configuredThreads: NaN, reduceThreadsOnBattery: true }), 2);
	assert.equal(resolveEffectiveThreads({ onBattery: false, configuredThreads: 6, reduceThreadsOnBattery: true }), 6);
});

test("buildPriorityCommand: below-normal은 PowerShell 명령 생성", () => {
	const args = buildPriorityCommand(1234, "below-normal");
	assert.ok(args !== null);
	assert.equal(args![0], "-NoProfile");
	assert.ok(args![3].includes("1234"));
	assert.ok(args![3].includes("BelowNormal"));
});

test("buildPriorityCommand: idle은 Idle 우선순위 명령 생성", () => {
	const args = buildPriorityCommand(99, "idle");
	assert.ok(args !== null);
	assert.ok(args![3].includes("Idle"));
});

test("buildPriorityCommand: normal·잘못된 PID는 null", () => {
	assert.equal(buildPriorityCommand(1234, "normal"), null);
	assert.equal(buildPriorityCommand(0, "idle"), null);
	assert.equal(buildPriorityCommand(-5, "idle"), null);
	assert.equal(buildPriorityCommand(1.5, "idle"), null);
});