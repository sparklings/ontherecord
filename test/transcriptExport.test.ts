import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
	exportFileName,
	serializeTranscript,
	toCsv,
	toSrt,
	toTxt,
	toVtt,
} from "../src/transcriptExport.ts";

const segments = [
	{ startSeconds: 0, endSeconds: 2.5, text: "첫 번째 발언" },
	{ startSeconds: 65.25, endSeconds: 70, text: "두 번째, 발언\n줄바꿈" },
	{ startSeconds: 3661, endSeconds: 3661, text: "긴 회의 세그먼트" },
];

describe("transcriptExport", () => {
	it("SRT는 인덱스와 쉼표 밀리초 타임스탬프를 생성한다", () => {
		const srt = toSrt(segments);
		assert.match(srt, /^1\n00:00:00,000 --> 00:00:02,500\n첫 번째 발언/);
		assert.match(srt, /2\n00:01:05,250 --> 00:01:10,000\n두 번째, 발언\n줄바꿈/);
		// endSeconds == startSeconds면 최소 2초 보정
		assert.match(srt, /3\n01:01:01,000 --> 01:01:03,000\n긴 회의 세그먼트/);
	});

	it("VTT는 WEBVTT 헤더와 점 밀리초 타임스탬프를 생성한다", () => {
		const vtt = toVtt(segments);
		assert.ok(vtt.startsWith("WEBVTT\n\n"));
		assert.match(vtt, /00:00:00\.000 --> 00:00:02\.500\n첫 번째 발언/);
		assert.equal(toVtt([]), "WEBVTT\n");
	});

	it("TXT는 세그먼트 텍스트를 줄바꿈으로 연결하고 세그먼트가 없으면 fallback을 쓴다", () => {
		assert.equal(toTxt(segments), "첫 번째 발언\n두 번째, 발언\n줄바꿈\n긴 회의 세그먼트");
		assert.equal(toTxt([], "단일 텍스트 결과"), "단일 텍스트 결과");
	});

	it("CSV는 헤더와 RFC4180 이스케이프를 포함한다", () => {
		const csv = toCsv(segments);
		const lines = csv.split("\n");
		assert.equal(lines[0], "start_time,end_time,start_seconds,end_seconds,text");
		// 쉼표/줄바꿈 포함 필드는 따옴표로 감싸야 하므로 물리 줄 수가 세그먼트 수보다 많다
		assert.match(csv, /"두 번째, 발언\n줄바꿈"/);
		assert.match(csv, /00:01:05\.250,00:01:10\.000,65\.250,70\.000/);
	});

	it("빈 세그먼트와 공백 텍스트는 제외한다", () => {
		const srt = toSrt([
			{ startSeconds: 0, endSeconds: 1, text: "  " },
			{ startSeconds: 2, endSeconds: 3, text: "유효" },
		]);
		assert.ok(srt.startsWith("1\n"));
		assert.ok(!srt.includes("2\n"));
	});

	it("serializeTranscript는 포맷별 출력을 위임한다", () => {
		assert.ok(serializeTranscript("srt", segments).includes("-->"));
		assert.ok(serializeTranscript("vtt", segments).startsWith("WEBVTT"));
		assert.ok(!serializeTranscript("txt", segments).includes("-->"));
		assert.ok(serializeTranscript("csv", segments).startsWith("start_time"));
	});

	it("파일명은 위험 문자를 정리하고 확장자를 붙인다", () => {
		assert.equal(exportFileName("회의: 기록/2026", "srt"), "회의_ 기록_2026.srt");
		assert.equal(exportFileName("", "vtt"), "transcript.vtt");
	});
});