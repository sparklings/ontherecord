/**
 * 3-UX-14: 도메인 어휘 & 고유명사 사전 순수 모듈.
 * 태그 형태의 어휘 항목 관리, whisper.cpp --prompt 합성, 회의 유형별 프로필 직렬화를 제공한다.
 * Obsidian API·네트워크 의존 없이 동작한다(에어갭 가드레일).
 */

export interface VocabularyEntry {
	/** 어휘 태그 텍스트(팀원 이름, 부서명, 약어, 전문용어 등) */
	term: string;
	/** 회의 유형 프로필 키(예: "dev", "hr"). 빈 문자열이면 전 프로필 공통 */
	profile: string;
}

export interface VocabularyProfile {
	/** 프로필 식별자(예: "dev", "hr", "seminar") */
	id: string;
	/** 표시 이름(예: "개발팀", "인사팀") */
	name: string;
}

const MAX_TERM_LENGTH = 100;
const MAX_PROFILE_LENGTH = 40;

/**
 * 어휘 항목을 정규화한다: 앞뒤 공백 제거, 내부 연속 공백 압축.
 * 빈 항목은 null을 반환해 저장에서 제외한다.
 */
export function normalizeVocabularyEntry(entry: unknown): VocabularyEntry | null {
	if (typeof entry !== "object" || entry === null || Array.isArray(entry)) return null;
	const record = entry as Record<string, unknown>;
	if (typeof record.term !== "string" || typeof record.profile !== "string") return null;
	const term = record.term.replace(/\s+/g, " ").trim();
	const profile = record.profile.replace(/\s+/g, " ").trim();
	if (term.length === 0 || term.length > MAX_TERM_LENGTH) return null;
	return { term, profile: profile.slice(0, MAX_PROFILE_LENGTH) };
}

/**
 * 어휘 항목 배열을 정규화한다.
 * (term, profile) 쌍 기준 중복을 제거하고 등장 순서를 유지한다.
 * 대소문자·공백 차이는 무시하되 원본 표기를 보존한다.
 */
export function normalizeVocabularyEntries(entries: unknown): VocabularyEntry[] {
	if (!Array.isArray(entries)) return [];
	const seen = new Set<string>();
	const result: VocabularyEntry[] = [];
	for (const raw of entries) {
		const entry = normalizeVocabularyEntry(raw);
		if (!entry) continue;
		const key = `${entry.term.toLowerCase()}::${entry.profile.toLowerCase()}`;
		if (seen.has(key)) continue;
		seen.add(key);
		result.push(entry);
	}
	return result;
}

/**
 * 특정 프로필에 적용할 어휘를 추출한다.
 * 공통 어휘(profile 빈 문자열)와 해당 프로필 어휘를 합친다.
 */
export function selectVocabularyForProfile(
	entries: readonly VocabularyEntry[],
	profile: string,
): VocabularyEntry[] {
	const normalizedProfile = profile.trim().toLowerCase();
	return entries.filter(
		(entry) => entry.profile.length === 0 || entry.profile.toLowerCase() === normalizedProfile,
	);
}

/**
 * 어휘 목록을 whisper.cpp --prompt 합성 문자열로 만든다.
 * 쉼표+공백 구분의 짧은 문장 형태로 합성해 인식 정확도를 높인다.
 */
export function buildVocabularyPrompt(entries: readonly VocabularyEntry[]): string {
	if (entries.length === 0) return "";
	return entries.map((entry) => entry.term).join(", ");
}

/**
 * 어휘 항목을 프로필 직렬화 포맷으로 변환한다(설정 저장용).
 */
export function serializeVocabularyEntries(entries: readonly VocabularyEntry[]): VocabularyEntry[] {
	return entries.map((entry) => ({ term: entry.term, profile: entry.profile }));
}

/**
 * 프로필 목록을 정규화한다: id 소문자화, 중복 제거, 빈 id 제외.
 */
export function normalizeVocabularyProfiles(profiles: unknown): VocabularyProfile[] {
	if (!Array.isArray(profiles)) return [];
	const seen = new Set<string>();
	const result: VocabularyProfile[] = [];
	for (const raw of profiles) {
		if (typeof raw !== "object" || raw === null || Array.isArray(raw)) continue;
		const record = raw as Record<string, unknown>;
		if (typeof record.id !== "string" || typeof record.name !== "string") continue;
		const id = record.id.trim().toLowerCase();
		const name = record.name.trim();
		if (id.length === 0 || name.length === 0) continue;
		if (seen.has(id)) continue;
		seen.add(id);
		result.push({ id, name });
	}
	return result;
}