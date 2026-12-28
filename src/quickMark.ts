/**
 * 녹음 중 실시간 중요 안건 퀵 마킹 (3-REC-12).
 *
 * 활성 노트에 현재 녹음 경과 시간 타임스탬프가 포함된
 * 챕터 북마크 행을 즉시 생성하기 위한 순수 모듈.
 * Obsidian API·네트워크에 의존하지 않는다.
 */

import { formatTimestamp } from "./resultPreview.ts";

/** 퀵 마킹 북마크 행의 접두사 (TODO.md 3-REC-12 사양) */
export const QUICK_MARK_PREFIX = "- [ ] [";

/** 퀵 마킹 북마크 행의 접미사 (타임스탬프 다음부터 행 끝까지) */
export const QUICK_MARK_SUFFIX = "] ★ 중요 안건: ";

/**
 * 경과 시간(초)으로 퀵 마킹 북마크 행을 생성한다.
 * 예: `buildQuickMarkLine(125)` → `- [ ] [02:05] ★ 중요 안건: `
 */
export function buildQuickMarkLine(elapsedSeconds: number): string {
	return `${QUICK_MARK_PREFIX}${formatTimestamp(elapsedSeconds)}${QUICK_MARK_SUFFIX}`;
}

/**
 * 노트 본문 끝에 퀵 마킹 행을 추가한 새 본문을 반환한다.
 * 본문 끝의 빈 줄을 정리하고 행을 새 줄로 붙인다.
 */
export function appendQuickMarkLine(content: string, line: string): string {
	const trimmed = content.replace(/\s+$/, "");
	if (trimmed.length === 0) {
		return `${line}\n`;
	}
	return `${trimmed}\n${line}\n`;
}