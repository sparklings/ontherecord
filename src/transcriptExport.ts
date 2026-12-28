export type TranscriptExportFormat = "srt" | "vtt" | "txt" | "csv";

export const TRANSCRIPT_EXPORT_FORMATS: readonly TranscriptExportFormat[] = ["srt", "vtt", "txt", "csv"];

export interface TranscriptExportSegment {
	startSeconds: number;
	endSeconds: number;
	text: string;
}

function normalizeSeconds(value: number): number {
	return Number.isFinite(value) && value > 0 ? value : 0;
}

function pad(value: number, length: number): string {
	return String(value).padStart(length, "0");
}

/** SRT/VTT용 타임스탬프: HH:MM:SS,mmm (SRT) 또는 HH:MM:SS.mmm (VTT) */
function formatSubtitleTimestamp(seconds: number, separator: "," | "."): string {
	const totalMs = Math.round(normalizeSeconds(seconds) * 1000);
	const hours = Math.floor(totalMs / 3_600_000);
	const minutes = Math.floor((totalMs % 3_600_000) / 60_000);
	const secs = Math.floor((totalMs % 60_000) / 1000);
	const ms = totalMs % 1000;
	return `${pad(hours, 2)}:${pad(minutes, 2)}:${pad(secs, 2)}${separator}${pad(ms, 3)}`;
}

function usableSegments(segments: readonly TranscriptExportSegment[]): TranscriptExportSegment[] {
	return segments
		.map((segment) => ({
			startSeconds: normalizeSeconds(segment.startSeconds),
			endSeconds: normalizeSeconds(segment.endSeconds),
			text: segment.text.trim(),
		}))
		.filter((segment) => segment.text.length > 0);
}

function effectiveEnd(segment: TranscriptExportSegment): number {
	return segment.endSeconds > segment.startSeconds ? segment.endSeconds : segment.startSeconds + 2;
}

export function toSrt(segments: readonly TranscriptExportSegment[]): string {
	const usable = usableSegments(segments);
	return usable
		.map((segment, index) => {
			const start = formatSubtitleTimestamp(segment.startSeconds, ",");
			const end = formatSubtitleTimestamp(effectiveEnd(segment), ",");
			return `${index + 1}\n${start} --> ${end}\n${segment.text}`;
		})
		.join("\n\n");
}

export function toVtt(segments: readonly TranscriptExportSegment[]): string {
	const usable = usableSegments(segments);
	const cues = usable
		.map((segment) => {
			const start = formatSubtitleTimestamp(segment.startSeconds, ".");
			const end = formatSubtitleTimestamp(effectiveEnd(segment), ".");
			return `${start} --> ${end}\n${segment.text}`;
		})
		.join("\n\n");
	return cues.length > 0 ? `WEBVTT\n\n${cues}\n` : "WEBVTT\n";
}

export function toTxt(segments: readonly TranscriptExportSegment[], fallbackText = ""): string {
	const usable = usableSegments(segments);
	if (usable.length === 0) return fallbackText.trim();
	return usable.map((segment) => segment.text).join("\n");
}

function escapeCsvField(value: string): string {
	if (/[",\n\r]/.test(value)) {
		return `"${value.replace(/"/g, '""')}"`;
	}
	return value;
}

export function toCsv(segments: readonly TranscriptExportSegment[], fallbackText = ""): string {
	const usable = usableSegments(segments);
	const rows = usable.length > 0
		? usable.map((segment) => [
				formatTimestampForExport(segment.startSeconds),
				formatTimestampForExport(effectiveEnd(segment)),
				segment.startSeconds.toFixed(3),
				effectiveEnd(segment).toFixed(3),
				segment.text,
			])
		: fallbackText.trim().length > 0
			? [["", "", "", "", fallbackText.trim()]]
			: [];
	const header = ["start_time", "end_time", "start_seconds", "end_seconds", "text"];
	return [header, ...rows].map((row) => row.map(escapeCsvField).join(",")).join("\n");
}

function formatTimestampForExport(seconds: number): string {
	const totalMs = Math.round(normalizeSeconds(seconds) * 1000);
	const hours = Math.floor(totalMs / 3_600_000);
	const minutes = Math.floor((totalMs % 3_600_000) / 60_000);
	const secs = Math.floor((totalMs % 60_000) / 1000);
	return `${pad(hours, 2)}:${pad(minutes, 2)}:${pad(secs, 2)}.${pad(totalMs % 1000, 3)}`;
}

export function serializeTranscript(
	format: TranscriptExportFormat,
	segments: readonly TranscriptExportSegment[],
	fallbackText = "",
): string {
	switch (format) {
		case "srt":
			return toSrt(segments);
		case "vtt":
			return toVtt(segments);
		case "txt":
			return toTxt(segments, fallbackText);
		case "csv":
			return toCsv(segments, fallbackText);
	}
}

export function exportFileName(baseName: string, format: TranscriptExportFormat): string {
	const safe = baseName.replace(/[\\/:*?"<>|]/g, "_").trim() || "transcript";
	return `${safe}.${format}`;
}