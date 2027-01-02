import test from "node:test";
import assert from "node:assert/strict";
import { findTranscriptMatches, transcriptSearchPage } from "../src/transcriptSearch.ts";

test("searches only timestamped segments inside generated transcript blocks", () => {
	const note = [
		"# Meeting",
		"outside keyword",
		'<!-- on-the-record:begin audio="Recordings%2Fmeeting.m4a" -->',
		"- [00:01] Keyword appears here",
		"- [00:02] 다른 문장",
		"<!-- on-the-record:end -->",
		"- [00:03] keyword outside a result block",
	].join("\n");

	assert.deepEqual(findTranscriptMatches("Meetings/Review.md", note, "keyword"), [{
		notePath: "Meetings/Review.md",
		audioPath: "Recordings/meeting.m4a",
		timestamp: "00:01",
		text: "Keyword appears here",
		line: 3,
	}]);
});

test("matches Korean text without case normalization loss and supports long timestamps", () => {
	const note = [
		'<!-- on-the-record:begin audio="meeting.m4a" -->',
		"- [1:02:03] 중요한 결정 사항",
		"<!-- on-the-record:end -->",
	].join("\n");

	const results = findTranscriptMatches("Meeting.md", note, "결정");
	assert.equal(results.length, 1);
	assert.equal(results[0].timestamp, "1:02:03");
	assert.equal(results[0].line, 1);
});

test("blank queries and un-timestamped transcript text do not produce matches", () => {
	const note = [
		'<!-- on-the-record:begin audio="meeting.m4a" -->',
		"이전 타임스탬프 없는 결과 keyword",
		"<!-- on-the-record:end -->",
	].join("\n");
	assert.deepEqual(findTranscriptMatches("Meeting.md", note, "  "), []);
	assert.deepEqual(findTranscriptMatches("Meeting.md", note, "keyword"), []);
});

test("pages long transcripts without losing the note line or duplicating a result", () => {
	const note = [
		"회의록",
		'<!-- on-the-record:begin audio="meeting.m4a" -->',
		...Array.from({ length: 100 }, (_, i) => `- [1:02:03] 결정 ${i}`),
		"<!-- on-the-record:end -->",
		'<!-- on-the-record:begin audio="later.m4a" -->',
		"- [00:01] 마지막 결정",
		"<!-- on-the-record:end -->",
	].join("\r\n");
	const matches = findTranscriptMatches("Meeting.md", note, "결정");
	const first = transcriptSearchPage(matches, 0);
	const second = transcriptSearchPage(matches, 1);
	const last = transcriptSearchPage(matches, 2);
	assert.equal(first.rows.length, 50);
	assert.equal(second.start, 50);
	assert.equal(last.rows.length, 1);
	assert.equal(last.rows[0].line, 104);
	assert.equal(last.rows[0].audioPath, "later.m4a");
	assert.deepEqual([...first.rows, ...second.rows, ...last.rows], matches);
	assert.deepEqual(transcriptSearchPage(matches, 3), last);
	assert.deepEqual(transcriptSearchPage(matches, -1), first);
	assert.equal(transcriptSearchPage(matches.slice(0, 100), 0).last, 1);
	assert.equal(transcriptSearchPage(matches.slice(0, 50), 0).last, 0);
	assert.deepEqual(transcriptSearchPage([], 0).rows, []);
});
