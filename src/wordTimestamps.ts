import type { TranscriptionSegment } from "./provider.ts";

/**
 * 3-QUAL-03: 단어 수준 타임스탬프 및 가라오케 하이라이트 동기화 순수 모듈.
 * whisper.cpp 세그먼트 시각을 기준으로 단어 단위 발화 시각을 보간 분배한다.
 * Obsidian API·네트워크 의존 없이 동작한다(에어갭 가드레일).
 */

export interface WordTimestamp {
	word: string;
	startSeconds: number;
	endSeconds: number;
	/** 소속 세그먼트 인덱스 */
	segmentIndex: number;
}

/**
 * 세그먼트 목록에서 단어 단위 타임스탬프를 생성한다.
 * 각 세그먼트의 단어가 세그먼트 구간(시작~종료)에 균등 분배되도록 보간한다.
 * 단어는 공백 기준으로 분해하며 앞뒤 공백은 제거한다.
 */
export function buildWordTimestamps(segments: readonly TranscriptionSegment[]): WordTimestamp[] {
	const words: WordTimestamp[] = [];
	segments.forEach((segment, segmentIndex) => {
		const tokens = (segment.text || "").split(/\s+/).filter((token) => token.length > 0);
		if (tokens.length === 0) return;
		const duration = Math.max(0, segment.endSeconds - segment.startSeconds);
		const perWord = duration / tokens.length;
		tokens.forEach((token, wordIndex) => {
			words.push({
				word: token,
				startSeconds: segment.startSeconds + perWord * wordIndex,
				endSeconds: segment.startSeconds + perWord * (wordIndex + 1),
				segmentIndex,
			});
		});
	});
	return words;
}

/**
 * 재생 시각(초)에서 현재 발화 중인 단어 인덱스를 반환한다.
 * - 재생 시각이 모든 단어 이전이면 0, 이후면 -1(하이라이트 없음).
 * - 단어 경계는 [start, end) 반열린 구간으로 판정.
 */
export function findActiveWordIndex(words: readonly WordTimestamp[], playbackSeconds: number): number {
	if (words.length === 0) return -1;
	if (playbackSeconds < words[0].startSeconds) return 0;
	for (let index = 0; index < words.length; index += 1) {
		const word = words[index];
		if (playbackSeconds >= word.startSeconds && playbackSeconds < word.endSeconds) {
			return index;
		}
	}
	return -1;
}

/**
 * 단어 타임스탬프 목록을 가라오케 하이라이트용 마크다운으로 렌더링한다.
 * 재생 시각 기준 현재 단어에 `==단어==` 하이라이트 마크를 적용한다.
 */
export function renderKaraokeMarkdown(words: readonly WordTimestamp[], playbackSeconds: number): string {
	const activeIndex = findActiveWordIndex(words, playbackSeconds);
	return words
		.map((word, index) => (index === activeIndex ? `==${word.word}==` : word.word))
		.join(" ");
}

/**
 * 세그먼트 인덱스로부터 해당 세그먼트에 속한 단어 인덱스 범위를 반환한다.
 */
export function wordRangeForSegment(words: readonly WordTimestamp[], segmentIndex: number): { start: number; end: number } {
	let start = -1;
	let end = -1;
	words.forEach((word, index) => {
		if (word.segmentIndex !== segmentIndex) return;
		if (start === -1) start = index;
		end = index;
	});
	return { start, end };
}