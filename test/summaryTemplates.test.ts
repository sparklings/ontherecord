import test from "node:test";
import assert from "node:assert/strict";

import {
	BUILT_IN_SUMMARY_TEMPLATES,
	DEFAULT_SUMMARY_TEMPLATE_ID,
	buildSummaryPromptWithTemplate,
	getPresetTemplates,
	listSummaryTemplates,
	resolveSummaryTemplate,
	validateCustomSummaryTemplate,
	normalizeCustomSummaryTemplates,
	type CustomSummaryTemplate,
} from "../src/summaryTemplates.ts";
import { DEFAULT_SUMMARY_SYSTEM_PROMPT } from "../src/summaryPrompt.ts";

test("내장 요약 템플릿은 4개 유형 프리셋 + 기본 템플릿을 포함한다", () => {
	assert.equal(BUILT_IN_SUMMARY_TEMPLATES.length, 5);
	const ids = BUILT_IN_SUMMARY_TEMPLATES.map((t) => t.id);
	assert.ok(ids.includes(DEFAULT_SUMMARY_TEMPLATE_ID));
	assert.ok(ids.includes("preset:standup"));
	assert.ok(ids.includes("preset:interview-1to1"));
	assert.ok(ids.includes("preset:customer-interview"));
	assert.ok(ids.includes("preset:strategy"));
	// 모든 템플릿은 날조 방지 규칙을 포함해야 한다
	for (const tpl of BUILT_IN_SUMMARY_TEMPLATES) {
		assert.ok(tpl.systemPrompt.includes("날조"), `${tpl.id}에 날조 방지 규칙 누락`);
	}
});

test("기본 템플릿의 systemPrompt는 기존 기본 프롬프트와 동일하다", () => {
	const preset = getPresetTemplates().find((t) => t.id === DEFAULT_SUMMARY_TEMPLATE_ID);
	assert.ok(preset);
	assert.equal(preset?.systemPrompt, DEFAULT_SUMMARY_SYSTEM_PROMPT);
});

test("resolveSummaryTemplate: 기본/프리셋/커스텀 조회 및 폴백", () => {
	const customs: CustomSummaryTemplate[] = [
		{ id: "custom:abc12345", name: "내 템플릿", body: "## 섹션" },
	];
	// 미지정 → 기본 템플릿
	assert.equal(resolveSummaryTemplate(undefined, customs).id, DEFAULT_SUMMARY_TEMPLATE_ID);
	// 프리셋 직접 지정
	assert.equal(resolveSummaryTemplate("preset:standup", customs).id, "preset:standup");
	// 커스텀 지정
	assert.equal(resolveSummaryTemplate("custom:abc12345", customs).id, "custom:abc12345");
	assert.equal(resolveSummaryTemplate("custom:abc12345", customs).label, "내 템플릿");
	// 알 수 없는 id → 기본 템플릿 폴백
	assert.equal(resolveSummaryTemplate("custom:missing1", customs).id, DEFAULT_SUMMARY_TEMPLATE_ID);
});

test("listSummaryTemplates: 프리셋 + 커스텀이 라벨 목록으로 반환된다", () => {
	const customs: CustomSummaryTemplate[] = [
		{ id: "custom:abc12345", name: "내 템플릿", body: "본문" },
	];
	const list = listSummaryTemplates(customs);
	assert.equal(list.length, BUILT_IN_SUMMARY_TEMPLATES.length + 1);
	assert.ok(list.some((t) => t.id === "custom:abc12345" && t.label === "내 템플릿"));
});

test("buildSummaryPromptWithTemplate: 템플릿 system + 구분자 user 메시지", () => {
	const tpl = getPresetTemplates().find((t) => t.id === "preset:standup");
	assert.ok(tpl);
	const { system, user } = buildSummaryPromptWithTemplate("[00:01] 안녕하세요", tpl);
	assert.equal(system, tpl?.systemPrompt);
	assert.ok(user.includes("---"));
	assert.ok(user.includes("[00:01] 안녕하세요"));
});

test("buildSummaryPromptWithTemplate: 템플릿 미지정 시 기본 템플릿 사용", () => {
	const { system } = buildSummaryPromptWithTemplate("본문");
	assert.equal(system, DEFAULT_SUMMARY_SYSTEM_PROMPT);
});

test("validateCustomSummaryTemplate: 유효 입력은 정규화된 템플릿을 반환한다", () => {
	const custom = validateCustomSummaryTemplate({
		id: "custom:abc12345",
		name: "  내 템플릿  ",
		body: "## 회의 요약\n- 항목",
	});
	assert.equal(custom.id, "custom:abc12345");
	assert.equal(custom.name, "내 템플릿");
	assert.ok(custom.body.includes("## 회의 요약"));
});

test("validateCustomSummaryTemplate: 잘못된 입력은 예외를 던진다", () => {
	assert.throws(() => validateCustomSummaryTemplate({ id: "bad", name: "이름", body: "본문" }), /ID/);
	assert.throws(() => validateCustomSummaryTemplate({ id: "custom:shor", name: "이름", body: "본문" }), /ID/);
	assert.throws(() => validateCustomSummaryTemplate({ id: "custom:abc12345", name: "", body: "본문" }), /이름/);
	assert.throws(() => validateCustomSummaryTemplate({ id: "custom:abc12345", name: "이름", body: "  " }), /본문/);
});

test("normalizeCustomSummaryTemplates: 유효 항목만 걸러내고 중복 id를 제거한다", () => {
	const normalized = normalizeCustomSummaryTemplates([
		{ id: "custom:abc12345", name: "유효", body: "본문" },
		{ id: "bad", name: "잘못된 id", body: "본문" },
		{ id: "custom:abc12345", name: "중복", body: "본문" },
		{ id: "custom:def67890", name: "본문 없음", body: "" },
		{ id: "custom:ghi11111", name: "   ", body: "본문" },
		"not-an-object",
	]);
	assert.equal(normalized.length, 1);
	assert.equal(normalized[0].id, "custom:abc12345");
	assert.equal(normalized[0].name, "유효");
});