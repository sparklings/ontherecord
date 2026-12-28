import type { TranscriptionSegment } from "./provider.ts";

/**
 * 3-QUAL-02: 화자 분리 라벨링 및 발화자 명칭 일괄 치환 순수 모듈.
 * Obsidian API·네트워크 의존 없이 동작한다(에어갭 가드레일).
 */

export const SPEAKER_LABEL_PREFIX = "[화자 ";
export const SPEAKER_LABEL_SUFFIX = "]";

/** 화자 라벨 토큰: `[화자 1]`, `[화자 12]` 등 숫자만 허용 */
const SPEAKER_TOKEN_PATTERN = /\[화자 (\d+)\]/g;

export function speakerLabel(speakerNumber: number): string {
	return `${SPEAKER_LABEL_PREFIX}${speakerNumber}${SPEAKER_LABEL_SUFFIX}`;
}

/**
 * 세그먼트 목록에서 화자 라벨을 자동 부여한다.
 * - 세그먼트 텍스트에 이미 `[화자 N]` 라벨이 있으면 그대로 유지(수동 라벨 우선).
 * - 새 라벨은 세그먼트 시작 시 부여: 첫 세그먼트는 화자 1, 이후는 직전 세그먼트와
 *   시작 시각이 동일하지 않으면 화자 전환으로 간주해 번호를 증가.
 */
export function assignSpeakerLabels(segments: readonly TranscriptionSegment[]): TranscriptionSegment[] {
	const labeled: TranscriptionSegment[] = [];
	let currentSpeaker = 0;
	let previousStart: number | null = null;
	for (const segment of segments) {
		const text = segment.text ?? "";
		const hasLabel = SPEAKER_TOKEN_PATTERN.test(text);
		SPEAKER_TOKEN_PATTERN.lastIndex = 0;
		let next: TranscriptionSegment;
		if (hasLabel) {
			const match = SPEAKER_TOKEN_PATTERN.exec(text);
			SPEAKER_TOKEN_PATTERN.lastIndex = 0;
			currentSpeaker = match ? Number.parseInt(match[1], 10) : currentSpeaker;
			next = { ...segment, text };
		} else {
			if (previousStart === null || segment.startSeconds !== previousStart) {
				currentSpeaker += 1;
			}
			next = { ...segment, text: `${speakerLabel(currentSpeaker)} ${text}`.trimStart() };
		}
		previousStart = segment.startSeconds;
		labeled.push(next);
	}
	return labeled;
}

/** 본문에 등장하는 화자 라벨 토큰 목록(중복 제거, 등장 순서 유지) */
export function listSpeakerTokens(content: string): string[] {
	const tokens: string[] = [];
	const seen = new Set<string>();
	for (const match of content.matchAll(SPEAKER_TOKEN_PATTERN)) {
		const token = match[0];
		if (!seen.has(token)) {
			seen.add(token);
			tokens.push(token);
		}
	}
	return tokens;
}

export interface SpeakerRenameMapping {
	/** `[화자 1]` 같은 원본 라벨 토큰 */
	token: string;
	/** 치환할 실제 참여자 명칭(예: `홍길동 팀장`) */
	name: string;
}

export function normalizeSpeakerMappings(mappings: readonly SpeakerRenameMapping[]): SpeakerRenameMapping[] {
	const seen = new Set<string>();
	const result: SpeakerRenameMapping[] = [];
	for (const mapping of mappings) {
		const token = mapping.token?.trim();
		const name = mapping.name?.trim();
		if (!token || !name || seen.has(token)) continue;
		seen.add(token);
		result.push({ token, name });
	}
	return result;
}

/**
 * 노트 본문에서 화자 라벨을 실제 인명으로 일괄 치환한다.
 * - 전체 토큰(`[화자 1]`) 단위로만 치환하여 부분 문자열 오탐을 방지.
 * - 치환명은 대괄호 없이 평문으로 치환(예: `홍길동 팀장:`).
 * - 매핑에 없는 토큰은 그대로 유지.
 */
export function renameSpeakersInContent(content: string, mappings: readonly SpeakerRenameMapping[]): string {
	const normalized = normalizeSpeakerMappings(mappings);
	if (normalized.length === 0) return content;
	let result = content;
	for (const { token, name } of normalized) {
		result = result.split(token).join(name);
	}
	return result;
}

/** 치환 미리보기: 본문에서 각 토큰의 등장 횟수와 치환 후 미리보기 문자열 생성 */
export interface SpeakerRenamePreview {
	token: string;
	count: number;
	preview: string;
}

export function buildSpeakerRenamePreview(content: string, mappings: readonly SpeakerRenameMapping[]): SpeakerRenamePreview[] {
	const normalized = normalizeSpeakerMappings(mappings);
	return normalized.map(({ token, name }) => {
		const count = content.split(token).length - 1;
		return { token, count, preview: renameSpeakersInContent(content, [{ token, name }]) };
	});
}