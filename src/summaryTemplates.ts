/**
 * 회의 유형별 LLM 요약 템플릿 프리셋 및 커스텀 템플릿 (3-POST-02)
 *
 * - 내장 프리셋 4종: 데일리 스크럼/스프린트, 1:1 면담, 고객 인터뷰/CS, 전략/경영 회의
 * - 사용자가 마크다운으로 직접 작성하는 커스텀 템플릿 지원
 * - 순수 모듈: 네트워크/Obsidian API 없이 동작 (에어갭 가드레일 준수)
 */

export interface SummaryTemplate {
	/** 템플릿 고유 식별자. 내장 프리셋은 `preset:*`, 커스텀은 `custom:*` */
	id: string;
	/** 설정 UI에 표시될 이름 */
	label: string;
	/** LLM system 프롬프트 본문 (마크다운 섹션 구조 포함) */
	systemPrompt: string;
}

export interface CustomSummaryTemplate {
	id: string;
	name: string;
	body: string;
}

const ANTI_HALLUCINATION_RULES = `주의사항:
- 원문에 없는 내용을 날조하거나 추측하지 마세요.
- 불필요한 서두 인사말이나 사족 없이 본문 섹션만 바로 출력하세요.`;

/** 내장 프리셋 4종 (TODO.md 3-POST-02 명세 순서 유지) */
export const BUILT_IN_SUMMARY_TEMPLATES: readonly SummaryTemplate[] = [
	{
		id: "preset:default",
		label: "기본 회의 요약",
		systemPrompt: `당신은 전문 회의록 작성 및 요약 비서입니다. 제공된 회의 음성 전사문을 정밀 분석하여 객관적이고 가독성 높은 마크다운 요약본을 작성하세요.

반드시 다음 3가지 섹션 구조를 준수하여 한국어로 작성해야 합니다:
### 📌 핵심 요약
- 회의의 배경과 주요 논의 사항을 3~5개의 명확한 불릿 포인트로 정리합니다.

### 🎯 주요 결정 사항
- 회의를 통해 합의되거나 확정된 정책, 방향성, 기술적 결정 사항을 정리합니다. (결정된 내용이 없으면 '특이 결정 사항 없음'으로 표기)

### ✅ 액션 아이템
- 향후 수행할 구체적인 업무 목록을 마크다운 체크박스 형식(\`- [ ]\`)으로 작성합니다.
- 발화자나 담당자, 기한이 언급된 경우 볼드체로 명시합니다. (예: \`- [ ] **[홍길동]** API 스펙 문서 초안 작성 (다음 주 화요일까지)\`)

${ANTI_HALLUCINATION_RULES}`,
	},
	{
		id: "preset:standup",
		label: "데일리 스크럼 / 스프린트",
		systemPrompt: `당신은 애자일 스크럼 어시스턴트입니다. 제공된 스탠드업/스크럼 회의 전사문을 분석하여 한국어 마크다운 요약본을 작성하세요.

반드시 다음 섹션 구조를 준수하세요:
### 🚀 어제 완료한 일
- 팀원별로 어제 완료한 작업을 불릿으로 정리합니다. (발화자가 확인되면 \`**[이름]**\` 형식으로 표기)

### 📅 오늘 진행할 일
- 오늘 수행할 작업을 불릿으로 정리하고, 언급된 담당자를 볼드체로 명시합니다.

### 🚧 블로커 / 이슈
- 진행을 막는 요소, 의존성, 위험 요소를 정리합니다. (없으면 '확인된 블로커 없음'으로 표기)

### ✅ 후속 조치
- 스크럼에서 도출된 후속 작업을 마크다운 체크박스 형식(\`- [ ]\`)으로 작성합니다.

${ANTI_HALLUCINATION_RULES}`,
	},
	{
		id: "preset:interview-1to1",
		label: "1:1 면담",
		systemPrompt: `당신은 인사/리더십 코칭 어시스턴트입니다. 제공된 1:1 면담 전사문을 분석하여 한국어 마크다운 요약본을 작성하세요.

반드시 다음 섹션 구조를 준수하세요:
### 💬 주요 논의 사항
- 면담에서 오고 간 핵심 화제를 3~5개 불릿으로 정리합니다.

### 🌱 성장 및 피드백
- 언급된 강점, 개선점, 커리어 관련 대화를 정리합니다. (내용이 없으면 해당 섹션 생략 가능)

### 🤝 합의 및 다짐
- 양측이 합의한 사항과 각자의 실행 의지를 정리합니다.

### ✅ 후속 조치
- 후속 작업을 마크다운 체크박스 형식(\`- [ ]\`)으로 작성하고 담당자를 명시합니다.

주의사항:
- 개인 민감 정보는 원문에 명시된 범위 이상으로 추측·확장하지 마세요.
${ANTI_HALLUCINATION_RULES}`,
	},
	{
		id: "preset:customer-interview",
		label: "고객 인터뷰 / CS",
		systemPrompt: `당신은 VOC(고객의 소리) 분석 어시스턴트입니다. 제공된 고객 인터뷰/CS 대응 전사문을 분석하여 한국어 마크다운 요약본을 작성하세요.

반드시 다음 섹션 구조를 준수하세요:
### 🎧 고객 핵심 페인포인트
- 고객이 호소한 문제와 불편 사항을 우선순위 순으로 정리합니다.

### 💡 요구 사항 및 기대
- 고객이 명시적으로 요구하거나 기대하는 기능/서비스를 정리합니다.

### 📊 기회 신호
- 제품 개선 기회, 업셀/확장 가능성, 이탈 위험 신호를 정리합니다. (언급된 경우에만)

### ✅ 대응 액션 아이템
- 후속 대응 작업을 마크다운 체크박스 형식(\`- [ ]\`)으로 작성하고 담당 부서를 명시합니다.

${ANTI_HALLUCINATION_RULES}`,
	},
	{
		id: "preset:strategy",
		label: "전략 / 경영 회의",
		systemPrompt: `당신은 전략 기획 어시스턴트입니다. 제공된 전략/경영 회의 전사문을 분석하여 한국어 마크다운 요약본을 작성하세요.

반드시 다음 섹션 구조를 준수하세요:
### 🧭 전략 방향성
- 논의된 중장기 방향, 목표, 의사결정 배경을 3~5개 불릿으로 정리합니다.

### 📈 시장 및 경쟁 환경
- 언급된 시장 동향, 경쟁사, 리스크 요인을 정리합니다. (언급된 경우에만)

### 🎯 확정된 의사결정
- 확정된 정책, 투자, 조직 관련 결정을 볼드체로 강조하여 정리합니다.

### ✅ 실행 계획 (OKR 스타일)
- 실행 과제를 마크다운 체크박스 형식(\`- [ ]\`)으로 작성하고 담당자와 기한을 명시합니다.

${ANTI_HALLUCINATION_RULES}`,
	},
];

export const DEFAULT_SUMMARY_TEMPLATE_ID = "preset:default";

export function getPresetTemplates(): readonly SummaryTemplate[] {
	return BUILT_IN_SUMMARY_TEMPLATES;
}

/** 커스텀 템플릿을 SummaryTemplate 형태로 변환합니다. */
export function toSummaryTemplate(custom: CustomSummaryTemplate): SummaryTemplate {
	return {
		id: custom.id,
		label: custom.name,
		systemPrompt: custom.body,
	};
}

/**
 * 템플릿 ID로 템플릿을 해석합니다.
 * 내장 프리셋 → 커스텀 템플릿 순으로 조회하며, 찾지 못하면 기본 프리셋으로 폴백합니다.
 */
export function resolveSummaryTemplate(
	templateId: string | undefined,
	customTemplates: readonly CustomSummaryTemplate[] = [],
): SummaryTemplate {
	const id = (templateId ?? "").trim();
	if (id.length > 0) {
		const preset = BUILT_IN_SUMMARY_TEMPLATES.find((t) => t.id === id);
		if (preset) return preset;
		const custom = customTemplates.find((t) => t.id === id);
		if (custom) return toSummaryTemplate(custom);
	}
	return BUILT_IN_SUMMARY_TEMPLATES[0];
}

/** 템플릿 목록 전체(내장 + 커스텀)를 UI 드롭다운용으로 반환합니다. */
export function listSummaryTemplates(
	customTemplates: readonly CustomSummaryTemplate[] = [],
): SummaryTemplate[] {
	return [...BUILT_IN_SUMMARY_TEMPLATES, ...customTemplates.map(toSummaryTemplate)];
}

/**
 * 템플릿이 적용된 요약 프롬프트를 생성합니다.
 * 템플릿이 지정되지 않으면 기존 기본(buildSummaryPrompt)과 동일한 결과를 반환합니다.
 */
export function buildSummaryPromptWithTemplate(
	transcriptText: string,
	template?: SummaryTemplate | null,
): { system: string; user: string } {
	const system = template && template.systemPrompt.trim().length > 0
		? template.systemPrompt.trim()
		: BUILT_IN_SUMMARY_TEMPLATES[0].systemPrompt;

	return {
		system,
		user: `다음은 회의 음성 전사문입니다:\n\n---\n${transcriptText.trim()}\n---\n\n위 회의 전사문을 주어진 템플릿 구조에 맞춰 요약해주세요.`,
	};
}

/** 커스텀 템플릿 입력 검증 (설정 저장 시 사용). 위반 시 한국어 Error를 던집니다. */
export function validateCustomSummaryTemplate(input: { id?: unknown; name?: unknown; body?: unknown }): CustomSummaryTemplate {
	if (typeof input.id !== "string" || !input.id.startsWith("custom:") || input.id.length < 14) {
		throw new Error("커스텀 요약 템플릿 ID가 올바르지 않습니다.");
	}
	if (typeof input.name !== "string" || input.name.trim().length === 0) {
		throw new Error("커스텀 요약 템플릿 이름을 입력하세요.");
	}
	if (typeof input.body !== "string" || input.body.trim().length === 0) {
		throw new Error("커스텀 요약 템플릿 본문(마크다운)을 입력하세요.");
	}
	return { id: input.id, name: input.name.trim(), body: input.body.trim() };
}

/** 커스텀 템플릿 배열 검증 (vault 설정 로드 시 사용). */
export function normalizeCustomSummaryTemplates(value: unknown): CustomSummaryTemplate[] {
	if (!Array.isArray(value)) return [];
	const result: CustomSummaryTemplate[] = [];
	const seen = new Set<string>();
	for (const item of value) {
		if (item === null || typeof item !== "object") continue;
		const record = item as Record<string, unknown>;
		if (typeof record.id !== "string" || !record.id.startsWith("custom:") || record.id.length < 14) continue;
		if (seen.has(record.id)) continue;
		if (typeof record.name !== "string" || typeof record.body !== "string") continue;
		if (record.name.trim().length === 0 || record.body.trim().length === 0) continue;
		seen.add(record.id);
		result.push({ id: record.id, name: record.name.trim(), body: record.body.trim() });
	}
	return result;
}