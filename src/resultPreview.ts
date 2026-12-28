import type { TranscriptionResult } from "./provider.ts";
import { assignSpeakerLabels } from "./speakerDiarization.ts";

export type ExistingResultChoice = "replace" | "append";

export interface AudioEmbedPosition {
	start: { line: number; ch: number };
	end: { line: number; ch: number };
	link: string;
}

export function prioritizeAudioEmbeds<T extends { position: { start: { line: number; col: number } } }>(
	embeds: readonly T[],
	cursor: { line: number; ch: number },
): T[] {
	const comparePosition = (left: T, right: T) =>
		left.position.start.line - right.position.start.line ||
		left.position.start.col - right.position.start.col;
	const atOrAbove = embeds
		.filter((embed) =>
			embed.position.start.line < cursor.line ||
			(embed.position.start.line === cursor.line && embed.position.start.col <= cursor.ch),
		)
		.sort((left, right) => comparePosition(right, left));
	const below = embeds
		.filter((embed) =>
			embed.position.start.line > cursor.line ||
			(embed.position.start.line === cursor.line && embed.position.start.col > cursor.ch),
		)
		.sort(comparePosition);
	return [...atOrAbove, ...below];
}

export function formatTimestamp(seconds: number): string {
	const total = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
	const hours = Math.floor(total / 3600);
	const minutes = Math.floor((total % 3600) / 60);
	const secs = total % 60;
	const pad = (value: number) => String(value).padStart(2, "0");
	return hours > 0 ? `${hours}:${pad(minutes)}:${pad(secs)}` : `${pad(minutes)}:${pad(secs)}`;
}

export function formatResultMarkdown(
	result: TranscriptionResult,
	options: { includeTimestamps: boolean; labelSpeakers?: boolean },
): string {
	const segments = options.labelSpeakers ? assignSpeakerLabels(result.segments) : result.segments;
	const lines = segments
		.map((segment) => ({ start: segment.startSeconds, text: segment.text.trim() }))
		.filter((segment) => segment.text.length > 0)
		.map((segment) =>
			options.includeTimestamps ? `- [${formatTimestamp(segment.start)}] ${segment.text}` : `- ${segment.text}`,
		);
	if (lines.length === 0 && result.text.trim().length > 0) return result.text.trim();
	return lines.join("\n");
}

export function stripCommentMarkersFromNote(content: string): string {
	// 1. on-the-record 관련 HTML 주석 태그 모두 제거 (start, end, begin 등 모든 내부 마커)
	const withoutComments = content.replace(/<!--\s*on-the-record:[^>]*-->[ \t]*\r?\n?/gi, "");
	// 2. 주석 제거로 인해 빈 껍데기만 남은 중복 '## 녹음 기록' 섹션 정리
	return withoutComments.replace(/## 녹음 기록\s*\r?\n(?:\s*\r?\n)?(?=##|\n*$)/g, "");
}

function beginMarker(audioPath: string): string {
	return `<!-- on-the-record:begin audio="${encodeURIComponent(audioPath)}" -->`;
}

const END_MARKER = "<!-- on-the-record:end -->";

export function wrapResultBlock(audioPath: string, markdown: string): string {
	return `${beginMarker(audioPath)}\n${markdown.trim()}\n${END_MARKER}`;
}

export interface BlockRange {
	start: number;
	end: number;
}

export function findResultBlock(content: string, audioPath: string): BlockRange | null {
	const begin = beginMarker(audioPath);
	const start = content.indexOf(begin);
	if (start < 0) return null;
	const endIndex = content.indexOf(END_MARKER, start + begin.length);
	if (endIndex < 0) return null;
	return { start, end: endIndex + END_MARKER.length };
}

export function hasExistingResult(content: string, audioPath: string): boolean {
	return findResultBlock(content, audioPath) !== null;
}

export function applyAudioEmbedInsertion(
	content: string,
	options: {
		audioPath: string;
		markdown: string;
		embed: AudioEmbedPosition;
		existing?: ExistingResultChoice;
	},
): string {
	const lineStarts = [0];
	for (let index = 0; index < content.length; index += 1) {
		if (content[index] === "\n") lineStarts.push(index + 1);
	}
	let embedLine = options.embed.end.ch === 0 && options.embed.end.line > options.embed.start.line
		? options.embed.end.line - 1
		: options.embed.end.line;

	let positionValid = false;
	const startLine = lineStarts[options.embed.start.line];
	const endLine = lineStarts[options.embed.end.line];
	if (startLine !== undefined && endLine !== undefined) {
		const embedStart = startLine + options.embed.start.ch;
		const embedEnd = endLine + options.embed.end.ch;
		if (embedStart >= 0 && embedEnd >= embedStart && embedEnd <= content.length) {
			const embedText = content.slice(embedStart, embedEnd);
			const hasEmbedPrefix = embedText.startsWith("!") || (embedStart > 0 && content[embedStart - 1] === "!");
			if (hasEmbedPrefix && embedText.includes(options.embed.link)) {
				positionValid = true;
			}
		}
	}

	// 사용자가 전사 도중 상단에 텍스트를 추가/삭제하여 라인 번호가 어긋난 경우,
	// 본문 전체에서 해당 오디오 링크가 포함된 embed를 동적으로 재탐색
	if (!positionValid) {
		const escapedLink = escapeRegExp(options.embed.link);
		const regex = new RegExp(`!\\[\\[[^\\]]*${escapedLink}[^\\]]*\\]\\]`, "i");
		const match = regex.exec(content);
		if (match) {
			const matchPos = match.index;
			let foundLine = 0;
			for (let i = 0; i < lineStarts.length; i += 1) {
				if (lineStarts[i] <= matchPos) {
					foundLine = i;
				} else {
					break;
				}
			}
			embedLine = foundLine;
			positionValid = true;
		}
	}

	if (!positionValid) {
		throw new Error("노트의 오디오 embed가 변경되었습니다. 검색 후 다시 시도하세요.");
	}
	const lineStart = lineStarts[embedLine];
	if (lineStart === undefined) throw new Error("오디오 embed 행을 찾을 수 없습니다.");
	const nextNewline = content.indexOf("\n", lineStart);
	const anchor = nextNewline < 0 ? content.length : nextNewline + 1;
	const existingBlocks: BlockRange[] = [];
	const marker = new RegExp(
		`<!-- on-the-record:begin audio="${escapeRegExp(encodeURIComponent(options.audioPath))}" -->[\\s\\S]*?<!-- on-the-record:end -->`,
		"g",
	);
	for (const match of content.matchAll(marker)) {
		const start = match.index;
		existingBlocks.push({ start, end: start + match[0].length });
	}
	if (existingBlocks.length > 0 && options.existing === undefined) {
		throw new Error("기존 전사 결과의 처리 방법을 선택하세요.");
	}

	let adjustedAnchor = anchor;
	let result = content;
	for (const range of [...existingBlocks].reverse()) {
		result = result.slice(0, range.start) + result.slice(range.end);
		if (range.end <= anchor) adjustedAnchor -= range.end - range.start;
	}

	const blocks = options.existing === "append"
		? [...existingBlocks.map((range) => content.slice(range.start, range.end)), wrapResultBlock(options.audioPath, options.markdown)]
		: [wrapResultBlock(options.audioPath, options.markdown)];
	const before = result.slice(0, adjustedAnchor);
	const after = result.slice(adjustedAnchor);
	const prefix = before.endsWith("\n") ? "\n" : "\n\n";
	return `${before}${prefix}${blocks.join("\n\n")}\n${after}`;
}

function escapeRegExp(value: string): string {
	return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
