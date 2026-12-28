/**
 * 3-SEC-01: 콘솔/로그 원문 노출 마스킹 순수 모듈.
 * 전사 원문·LLM 응답 등 민감 텍스트가 로그에 원문으로 남지 않도록
 * 요약 마스킹 유틸을 제공한다. Obsidian API·네트워크 의존 없이 동작한다.
 */

const DEFAULT_MAX_LENGTH = 40;

/**
 * 텍스트를 로그-safe 요약으로 마스킹한다.
 * - 빈 값은 "(빈 값)"
 * - 최대 길이 초과 시 앞부분만 남기고 "...(N자)" 형태로 대체
 * - 줄바꿈·탭은 공백으로 정규화해 로그 한 줄 유지
 */
export function maskForLog(text: string | null | undefined, maxLength: number = DEFAULT_MAX_LENGTH): string {
	if (text === null || text === undefined || text.trim().length === 0) {
		return "(빈 값)";
	}
	const normalized = text.replace(/[\r\n\t]+/g, " ").trim();
	if (normalized.length <= maxLength) {
		return normalized;
	}
	return `${normalized.slice(0, maxLength)}...(${normalized.length}자)`;
}

/**
 * 에러 객체를 로그-safe 문자열로 변환한다.
 * Error는 message만, 그 외에는 타입명만 노출해 원문 유출을 차단한다.
 */
export function maskErrorForLog(error: unknown): string {
	if (error instanceof Error) {
		return maskForLog(error.message);
	}
	if (error === null || error === undefined) {
		return "(없음)";
	}
	return `[${typeof error}]`;
}