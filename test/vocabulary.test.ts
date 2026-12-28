import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
	buildVocabularyPrompt,
	normalizeVocabularyEntries,
	normalizeVocabularyEntry,
	normalizeVocabularyProfiles,
	selectVocabularyForProfile,
	serializeVocabularyEntries,
} from "../src/vocabulary.ts";

describe("normalizeVocabularyEntry (3-UX-14)", () => {
	it("앞뒤 공백을 제거하고 내부 연속 공백을 압축한다", () => {
		assert.deepEqual(
			normalizeVocabularyEntry({ term: "  김철수  ", profile: " dev " }),
			{ term: "김철수", profile: "dev" },
		);
		assert.deepEqual(
			normalizeVocabularyEntry({ term: "서버   사이드  렌더링", profile: "" }),
			{ term: "서버 사이드 렌더링", profile: "" },
		);
	});

	it("빈 항목·잘못된 타입·과도한 길이는 null을 반환한다", () => {
		assert.equal(normalizeVocabularyEntry({ term: "   ", profile: "" }), null);
		assert.equal(normalizeVocabularyEntry({ term: 1, profile: "" }), null);
		assert.equal(normalizeVocabularyEntry(null), null);
		assert.equal(normalizeVocabularyEntry("term"), null);
		assert.equal(normalizeVocabularyEntry({ term: "a".repeat(101), profile: "" }), null);
	});
});

describe("normalizeVocabularyEntries", () => {
	it("(term, profile) 쌍 기준 중복을 제거하고 순서를 유지한다", () => {
		const result = normalizeVocabularyEntries([
			{ term: "김철수", profile: "dev" },
			{ term: "김철수", profile: "dev" },
			{ term: "  김철수 ", profile: "DEV" },
			{ term: "인사팀", profile: "hr" },
		]);
		assert.deepEqual(result, [
			{ term: "김철수", profile: "dev" },
			{ term: "인사팀", profile: "hr" },
		]);
	});

	it("같은 단어라도 프로필이 다르면 모두 유지한다", () => {
		const result = normalizeVocabularyEntries([
			{ term: "API", profile: "dev" },
			{ term: "API", profile: "hr" },
		]);
		assert.equal(result.length, 2);
	});

	it("배열이 아니면 빈 배열을 반환한다", () => {
		assert.deepEqual(normalizeVocabularyEntries("nope"), []);
		assert.deepEqual(normalizeVocabularyEntries(undefined), []);
	});
});

describe("selectVocabularyForProfile", () => {
	const entries = [
		{ term: "공통용어", profile: "" },
		{ term: "도커", profile: "dev" },
		{ term: "평가제도", profile: "hr" },
	];

	it("공통 어휘와 해당 프로필 어휘를 합친다", () => {
		const result = selectVocabularyForProfile(entries, "dev");
		assert.deepEqual(
			result.map((entry) => entry.term),
			["공통용어", "도커"],
		);
	});

	it("프로필 대소문자·공백 차이는 무시한다", () => {
		const result = selectVocabularyForProfile(entries, " DEV ");
		assert.deepEqual(
			result.map((entry) => entry.term),
			["공통용어", "도커"],
		);
	});
});

describe("buildVocabularyPrompt", () => {
	it("쉼표+공백 구분 문자열로 합성한다", () => {
		assert.equal(
			buildVocabularyPrompt([
				{ term: "김철수", profile: "" },
				{ term: "Kubernetes", profile: "dev" },
			]),
			"김철수, Kubernetes",
		);
	});

	it("빈 목록은 빈 문자열을 반환한다", () => {
		assert.equal(buildVocabularyPrompt([]), "");
	});
});

describe("serializeVocabularyEntries", () => {
	it("term/profile만 담은 복사본을 반환한다", () => {
		const result = serializeVocabularyEntries([{ term: "a", profile: "b" }]);
		assert.deepEqual(result, [{ term: "a", profile: "b" }]);
	});
});

describe("normalizeVocabularyProfiles", () => {
	it("id 소문자화·중복 제거·빈 값 제외", () => {
		const result = normalizeVocabularyProfiles([
			{ id: "Dev", name: "개발팀" },
			{ id: "dev", name: "개발팀 사본" },
			{ id: "", name: "빈 id" },
			{ id: "hr", name: "  " },
			"invalid",
		]);
		assert.deepEqual(result, [{ id: "dev", name: "개발팀" }]);
	});

	it("배열이 아니면 빈 배열을 반환한다", () => {
		assert.deepEqual(normalizeVocabularyProfiles(null), []);
	});
});