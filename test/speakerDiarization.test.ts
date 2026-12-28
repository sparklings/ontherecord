import assert from "node:assert/strict";
import test from "node:test";

import {
	assignSpeakerLabels,
	buildSpeakerRenamePreview,
	listSpeakerTokens,
	normalizeSpeakerMappings,
	renameSpeakersInContent,
	speakerLabel,
} from "../src/speakerDiarization.ts";

test("speakerLabel: 번호로 라벨 토큰 생성", () => {
	assert.equal(speakerLabel(1), "[화자 1]");
	assert.equal(speakerLabel(12), "[화자 12]");
});

test("assignSpeakerLabels: 첫 세그먼트는 화자 1 부여", () => {
	const result = assignSpeakerLabels([
		{ startSeconds: 0, endSeconds: 2, text: "안녕하세요." },
	]);
	assert.equal(result[0].text, "[화자 1] 안녕하세요.");
});

test("assignSpeakerLabels: 시작 시각이 다르면 화자 전환으로 간주", () => {
	const result = assignSpeakerLabels([
		{ startSeconds: 0, endSeconds: 2, text: "첫 발화" },
		{ startSeconds: 2.5, endSeconds: 4, text: "두 번째 발화" },
		{ startSeconds: 4.5, endSeconds: 6, text: "세 번째 발화" },
	]);
	assert.equal(result[0].text, "[화자 1] 첫 발화");
	assert.equal(result[1].text, "[화자 2] 두 번째 발화");
	assert.equal(result[2].text, "[화자 3] 세 번째 발화");
});

test("assignSpeakerLabels: 동일 시작 시각 세그먼트는 같은 화자로 유지", () => {
	const result = assignSpeakerLabels([
		{ startSeconds: 0, endSeconds: 2, text: "가" },
		{ startSeconds: 0, endSeconds: 2, text: "나" },
	]);
	assert.equal(result[0].text, "[화자 1] 가");
	assert.equal(result[1].text, "[화자 1] 나");
});

test("assignSpeakerLabels: 기존 수동 라벨은 유지되고 화자 번호 추적에 사용", () => {
	const result = assignSpeakerLabels([
		{ startSeconds: 0, endSeconds: 2, text: "[화자 3] 이미 라벨됨" },
		{ startSeconds: 2.5, endSeconds: 4, text: "다음 발화" },
	]);
	assert.equal(result[0].text, "[화자 3] 이미 라벨됨");
	assert.equal(result[1].text, "[화자 4] 다음 발화");
});

test("listSpeakerTokens: 등장 순서대로 중복 제거된 토큰 반환", () => {
	const content = "[화자 1] 인사\n[화자 2] 답변\n[화자 1] 다시\n[화자 10] 끝";
	assert.deepEqual(listSpeakerTokens(content), ["[화자 1]", "[화자 2]", "[화자 10]"]);
});

test("listSpeakerTokens: 라벨 없으면 빈 배열", () => {
	assert.deepEqual(listSpeakerTokens("일반 텍스트만 있습니다."), []);
});

test("normalizeSpeakerMappings: 빈 이름/토큰 제거 및 중복 토큰 무시", () => {
	const result = normalizeSpeakerMappings([
		{ token: "[화자 1]", name: "홍길동" },
		{ token: "[화자 1]", name: "무시됨" },
		{ token: "[화자 2]", name: "  " },
		{ token: "", name: "김철수" },
		{ token: "[화자 3]", name: " 김철수 " },
	]);
	assert.deepEqual(result, [
		{ token: "[화자 1]", name: "홍길동" },
		{ token: "[화자 3]", name: "김철수" },
	]);
});

test("renameSpeakersInContent: 전체 토큰 단위로 평문 치환", () => {
	const content = "- [00:00] [화자 1] 안녕하세요\n- [00:05] [화자 2] 반갑습니다\n- [00:10] [화자 1] 다시";
	const result = renameSpeakersInContent(content, [
		{ token: "[화자 1]", name: "홍길동" },
		{ token: "[화자 2]", name: "김철수" },
	]);
	assert.equal(result, "- [00:00] 홍길동 안녕하세요\n- [00:05] 김철수 반갑습니다\n- [00:10] 홍길동 다시");
});

test("renameSpeakersInContent: 부분 문자열 오탐 방지", () => {
	const content = "[화자 1] 본문과 유사한 [화자 12]는 별개 토큰";
	const result = renameSpeakersInContent(content, [{ token: "[화자 1]", name: "에이" }]);
	assert.equal(result, "에이 본문과 유사한 [화자 12]는 별개 토큰");
});

test("renameSpeakersInContent: 매핑에 없는 토큰은 유지", () => {
	const content = "[화자 1] 가요\n[화자 2] 도요";
	const result = renameSpeakersInContent(content, [{ token: "[화자 1]", name: "가" }]);
	assert.equal(result, "가 가요\n[화자 2] 도요");
});

test("renameSpeakersInContent: 빈 매핑이면 원문 그대로", () => {
	const content = "[화자 1] 그대로";
	assert.equal(renameSpeakersInContent(content, []), content);
	assert.equal(renameSpeakersInContent(content, [{ token: "[화자 1]", name: " " }]), content);
});

test("buildSpeakerRenamePreview: 토큰별 등장 횟수 반환", () => {
	const content = "[화자 1] a\n[화자 1] b\n[화자 2] c";
	const previews = buildSpeakerRenamePreview(content, [
		{ token: "[화자 1]", name: "홍길동" },
		{ token: "[화자 2]", name: "김철수" },
		{ token: "[화자 9]", name: "없음" },
	]);
	assert.equal(previews.length, 3);
	assert.equal(previews[0].count, 2);
	assert.equal(previews[1].count, 1);
	assert.equal(previews[2].count, 0);
	assert.ok(previews[0].preview.includes("홍길동 a"));
});

test("assignSpeakerLabels + renameSpeakersInContent 왕복: 라벨 부여 후 일괄 치환", () => {
	const labeled = assignSpeakerLabels([
		{ startSeconds: 0, endSeconds: 2, text: "첫 발화" },
		{ startSeconds: 2.5, endSeconds: 4, text: "두 번째 발화" },
	]);
	const content = labeled.map((s) => `- [00:0${Math.round(s.startSeconds)}] ${s.text}`).join("\n");
	const renamed = renameSpeakersInContent(content, [
		{ token: "[화자 1]", name: "홍길동" },
		{ token: "[화자 2]", name: "김철수" },
	]);
	assert.ok(renamed.includes("홍길동 첫 발화"));
	assert.ok(renamed.includes("김철수 두 번째 발화"));
	assert.ok(!renamed.includes("[화자"));
});