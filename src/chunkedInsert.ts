/**
 * 3-PERF-02: 대용량 전사문 비동기 청크 분할 삽입 및 렌더링 캐싱 순수 모듈.
 * 수만 자의 전사문을 라인 경계 기준으로 청크 분할하고, 삽입 계획과
 * 마크다운 렌더링 캐시를 관리한다. Obsidian API·네트워크 의존 없이 동작한다.
 */

export interface InsertChunk {
	/** 0-based 청크 순서 */
	index: number;
	/** 청크 텍스트(라인 끝 개행 포함, 마지막 청크 제외) */
	text: string;
	/** 원문 내 시작 라인(0-based) */
	startLine: number;
	/** 원문 내 끝 라인(포함) */
	endLine: number;
}

export interface ChunkedInsertPlan {
	chunks: InsertChunk[];
	/** 청크 사이 권장 대기 시간(ms) — UI 이벤트 루프에 삽입할 여유 */
	interChunkDelayMs: number;
}

export interface ChunkTranscriptOptions {
	/** 청크당 최대 라인 수(기본 200) */
	maxLinesPerChunk?: number;
	/** 청크당 최대 문자 수(기본 8000, 라인 한도보다 먼저 도달하면 분할) */
	maxCharsPerChunk?: number;
}

const DEFAULT_MAX_LINES = 200;
const DEFAULT_MAX_CHARS = 8000;

/**
 * 전사문 텍스트를 라인 경계를 보존하며 청크로 분할한다.
 * 빈 텍스트는 빈 배열을 반환한다.
 */
export function chunkTranscriptForInsert(text: string, options: ChunkTranscriptOptions = {}): InsertChunk[] {
	const maxLines = Math.max(1, Math.floor(options.maxLinesPerChunk ?? DEFAULT_MAX_LINES));
	const maxChars = Math.max(1, Math.floor(options.maxCharsPerChunk ?? DEFAULT_MAX_CHARS));
	if (!text) return [];

	const lines = text.split("\n");
	const chunks: InsertChunk[] = [];
	let currentLines: string[] = [];
	let currentChars = 0;
	let startLine = 0;

	const flush = (): void => {
		if (currentLines.length === 0) return;
		const endLine = startLine + currentLines.length - 1;
		chunks.push({
			index: chunks.length,
			text: currentLines.join("\n") + "\n",
			startLine,
			endLine,
		});
		currentLines = [];
		currentChars = 0;
		startLine = endLine + 1;
	};

	for (let i = 0; i < lines.length; i++) {
		const line = lines[i];
		const wouldExceedLines = currentLines.length >= maxLines;
		const wouldExceedChars = currentChars + line.length + 1 > maxChars && currentLines.length > 0;
		if (wouldExceedLines || wouldExceedChars) flush();
		currentLines.push(line);
		currentChars += line.length + 1;
	}
	flush();
	return chunks;
}

/**
 * 청크 분할 삽입 계획을 생성한다.
 * - 전체 길이가 작으면(기본 2000자 미만) 단일 청크로 즉시 삽입(지연 0).
 * - 그 외에는 interChunkDelayMs 간격으로 순차 삽입.
 */
export function planChunkedInsert(text: string, options: ChunkTranscriptOptions & { interChunkDelayMs?: number } = {}): ChunkedInsertPlan {
	const delay = Math.max(0, Math.floor(options.interChunkDelayMs ?? 16));
	const chunks = chunkTranscriptForInsert(text, options);
	const totalChars = text.length;
	return {
		chunks,
		interChunkDelayMs: totalChars < 2000 ? 0 : delay,
	};
}

/**
 * 렌더링 캐싱: 마크다운 포스트 프로세서 결과를 키 기반으로 재사용한다.
 * 최대 항목 수를 초과하면 삽입 순서 기준 가장 오래된 항목을 제거한다.
 */
export class RenderCache {
	private readonly entries = new Map<string, string>();
	private readonly maxEntries: number;

	constructor(maxEntries: number = 128) {
		this.maxEntries = maxEntries;
	}

	get(key: string): string | undefined {
		return this.entries.get(key);
	}

	has(key: string): boolean {
		return this.entries.has(key);
	}

	set(key: string, value: string): void {
		if (this.entries.has(key)) this.entries.delete(key);
		this.entries.set(key, value);
		while (this.entries.size > Math.max(1, this.maxEntries)) {
			const oldest = this.entries.keys().next();
			if (oldest.done || oldest.value === undefined) break;
			this.entries.delete(oldest.value);
		}
	}

	get size(): number {
		return this.entries.size;
	}

	clear(): void {
		this.entries.clear();
	}
}