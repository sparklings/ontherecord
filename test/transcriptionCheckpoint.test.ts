import assert from "node:assert/strict";
import test from "node:test";

import {
	appendSegments,
	buildAudioFingerprint,
	CHECKPOINT_FORMAT_VERSION,
	checkpointFileName,
	computeResumeOffsetSeconds,
	createCheckpoint,
	deserializeCheckpoint,
	mergeCheckpointSegments,
	normalizeCheckpointPath,
	serializeCheckpoint,
	validateCheckpoint,
} from "../src/transcriptionCheckpoint.ts";
import type { CheckpointIdentity, TranscriptionCheckpoint } from "../src/transcriptionCheckpoint.ts";
import { TranscriptionCheckpointStore } from "../src/transcriptionCheckpointStore.ts";
import type { CheckpointStoreDeps } from "../src/transcriptionCheckpointStore.ts";
import type { TranscriptionSegment } from "../src/provider.ts";

const IDENTITY: CheckpointIdentity = {
	audioPath: "C:/vault/recordings/meeting.m4a",
	audioFingerprint: "1024:1700000000000",
	modelId: "ggml-small.bin",
	language: "ko",
};

function makeSegments(): TranscriptionSegment[] {
	return [
		{ startSeconds: 0, endSeconds: 2.5, text: "안녕하세요" },
		{ startSeconds: 2.5, endSeconds: 5, text: "회의를 시작하겠습니다" },
	];
}

// --- 순수 모듈 테스트 ---

test("normalizeCheckpointPath: 역슬래시를 슬래시로 정규화", () => {
	assert.equal(normalizeCheckpointPath("C:\\vault\\a.m4a"), "C:/vault/a.m4a");
	assert.equal(normalizeCheckpointPath("C:/vault/a.m4a"), "C:/vault/a.m4a");
});

test("buildAudioFingerprint: size:mtime 형식 지문 생성", () => {
	assert.equal(buildAudioFingerprint(1024, 1700000000123.4), "1024:1700000000123");
});

test("createCheckpoint: 버전·정규화 경로·세그먼트 복사본 저장", () => {
	const cp = createCheckpoint({ ...IDENTITY, audioPath: "C:\\vault\\recordings\\meeting.m4a" }, makeSegments(), 1000);
	assert.equal(cp.version, CHECKPOINT_FORMAT_VERSION);
	assert.equal(cp.audioPath, "C:/vault/recordings/meeting.m4a");
	assert.equal(cp.savedAt, 1000);
	assert.deepEqual(cp.segments, makeSegments());
	// 세그먼트는 복사본이므로 원본 수정이 체크포인트에 영향 없음
	cp.segments[0].text = "변조";
	assert.equal(makeSegments()[0].text, "안녕하세요");
});

test("validateCheckpoint: 동일 식별자면 유효", () => {
	const cp = createCheckpoint(IDENTITY, makeSegments());
	assert.deepEqual(validateCheckpoint(cp, IDENTITY), { valid: true });
});

test("validateCheckpoint: 없음/손상/오디오·모델·언어 변경 감지", () => {
	const cp = createCheckpoint(IDENTITY, makeSegments());
	assert.deepEqual(validateCheckpoint(null, IDENTITY), { valid: false, reason: "not-found" });
	assert.deepEqual(validateCheckpoint({ ...cp, version: 99 }, IDENTITY), { valid: false, reason: "corrupt" });
	assert.deepEqual(
		validateCheckpoint(cp, { ...IDENTITY, audioFingerprint: "9999:1" }),
		{ valid: false, reason: "audio-changed" },
	);
	assert.deepEqual(
		validateCheckpoint(cp, { ...IDENTITY, modelId: "ggml-large.bin" }),
		{ valid: false, reason: "model-changed" },
	);
	assert.deepEqual(
		validateCheckpoint(cp, { ...IDENTITY, language: "en" }),
		{ valid: false, reason: "language-changed" },
	);
});

test("computeResumeOffsetSeconds: 마지막 세그먼트 끝 시각, 없으면 0", () => {
	assert.equal(computeResumeOffsetSeconds(null), 0);
	assert.equal(computeResumeOffsetSeconds(createCheckpoint(IDENTITY, [])), 0);
	assert.equal(computeResumeOffsetSeconds(createCheckpoint(IDENTITY, makeSegments())), 5);
});

test("appendSegments: 중복 제거 후 시작 시각 정렬", () => {
	const cp = createCheckpoint(IDENTITY, makeSegments());
	const updated = appendSegments(
		cp,
		[
			{ startSeconds: 2.5, endSeconds: 5, text: "중복 세그먼트" },
			{ startSeconds: 5, endSeconds: 7.5, text: "다음 발언" },
		],
		2000,
	);
	assert.equal(updated.segments.length, 3);
	assert.equal(updated.segments[2].text, "다음 발언");
	assert.equal(updated.savedAt, 2000);
	// 정렬 유지 확인
	for (let i = 1; i < updated.segments.length; i++) {
		assert.ok(updated.segments[i].startSeconds >= updated.segments[i - 1].startSeconds);
	}
});

test("mergeCheckpointSegments: 세그먼트 복사본 반환", () => {
	const cp = createCheckpoint(IDENTITY, makeSegments());
	const merged = mergeCheckpointSegments(cp);
	assert.deepEqual(merged, makeSegments());
	assert.notEqual(merged[0], cp.segments[0]);
});

test("serialize/deserializeCheckpoint: 왕복 및 손상 데이터 거부", () => {
	const cp = createCheckpoint(IDENTITY, makeSegments());
	const raw = serializeCheckpoint(cp);
	assert.deepEqual(deserializeCheckpoint(raw), cp);
	assert.equal(deserializeCheckpoint("{not json"), null);
	assert.equal(deserializeCheckpoint(JSON.stringify({ version: 99 })), null);
	assert.equal(
		deserializeCheckpoint(JSON.stringify({ ...cp, segments: [{ startSeconds: 0, endSeconds: 1 }] })),
		null,
	);
});

test("checkpointFileName: 오디오 파일명 기반 체크포인트 파일명", () => {
	assert.equal(checkpointFileName("C:\\vault\\rec\\meeting.m4a"), "meeting.m4a.otr-checkpoint.json");
});

// --- 저장소 테스트 (가짜 fs 의존성 주입) ---

function createFakeDeps(initial: Record<string, string> = {}): CheckpointStoreDeps & { files: Record<string, string> } {
	const files: Record<string, string> = { ...initial };
	return {
		files,
		readFile: async (p) => {
			if (!(p in files)) throw new Error(`ENOENT: ${p}`);
			return files[p];
		},
		writeFile: async (p, data) => {
			files[p] = data;
		},
		unlink: async (p) => {
			if (!(p in files)) throw new Error(`ENOENT: ${p}`);
			delete files[p];
		},
		stat: async () => ({ size: 1024, mtimeMs: 1700000000000 }),
	};
}

test("store: save → load 왕복", async () => {
	const deps = createFakeDeps();
	const store = new TranscriptionCheckpointStore(deps);
	const cp = createCheckpoint(IDENTITY, makeSegments(), 1000);
	await store.save(cp);
	const loaded = await store.load(IDENTITY.audioPath);
	assert.deepEqual(loaded, cp);
});

test("store: load는 파일 없거나 손상 시 null", async () => {
	const deps = createFakeDeps();
	const store = new TranscriptionCheckpointStore(deps);
	assert.equal(await store.load(IDENTITY.audioPath), null);
	deps.files["C:/vault/recordings/meeting.m4a.otr-checkpoint.json"] = "broken";
	assert.equal(await store.load(IDENTITY.audioPath), null);
});

test("store: clear는 파일 삭제, 없어도 예외 없음", async () => {
	const deps = createFakeDeps();
	const store = new TranscriptionCheckpointStore(deps);
	await store.clear(IDENTITY.audioPath); // 없음 → 무시
	await store.save(createCheckpoint(IDENTITY, makeSegments()));
	await store.clear(IDENTITY.audioPath);
	assert.equal(await store.load(IDENTITY.audioPath), null);
});

test("store: loadValid는 오디오 지문 일치 시에만 반환", async () => {
	const deps = createFakeDeps();
	const store = new TranscriptionCheckpointStore(deps);
	await store.save(createCheckpoint(IDENTITY, makeSegments()));
	const valid = await store.loadValid(IDENTITY.audioPath, IDENTITY.modelId, IDENTITY.language);
	assert.ok(valid);
	// 모델이 다르면 무효
	assert.equal(await store.loadValid(IDENTITY.audioPath, "ggml-large.bin", "ko"), null);
	// 오디오가 바뀌면 무효
	deps.stat = async () => ({ size: 2048, mtimeMs: 1700000000000 });
	assert.equal(await store.loadValid(IDENTITY.audioPath, IDENTITY.modelId, "ko"), null);
});

test("store: saveSegments는 기존 체크포인트에 이어 붙이고 정렬·중복 제거", async () => {
	const deps = createFakeDeps();
	const store = new TranscriptionCheckpointStore(deps);
	const first = await store.saveSegments(IDENTITY.audioPath, IDENTITY.modelId, "ko", makeSegments(), 1000);
	assert.equal(first.segments.length, 2);
	const second = await store.saveSegments(
		IDENTITY.audioPath,
		IDENTITY.modelId,
		"ko",
		[{ startSeconds: 5, endSeconds: 8, text: "세 번째 발언" }],
		2000,
	);
	assert.equal(second.segments.length, 3);
	assert.equal(second.segments[2].text, "세 번째 발언");
	// 디스크에도 저장 확인
	const reloaded = await store.load(IDENTITY.audioPath);
	assert.deepEqual(reloaded, second);
});

test("store: 오디오가 바뀐 뒤 saveSegments는 새 체크포인트로 재시작", async () => {
	const deps = createFakeDeps();
	const store = new TranscriptionCheckpointStore(deps);
	await store.saveSegments(IDENTITY.audioPath, IDENTITY.modelId, "ko", makeSegments(), 1000);
	deps.stat = async () => ({ size: 9999, mtimeMs: 1700000000000 });
	const fresh = await store.saveSegments(IDENTITY.audioPath, IDENTITY.modelId, "ko", makeSegments(), 2000);
	assert.equal(fresh.segments.length, 2); // 이전 세그먼트 이월 없음
	assert.equal(fresh.audioFingerprint, "9999:1700000000000");
});

test("store: 체크포인트 파일은 오디오와 같은 폴더에 생성", async () => {
	const deps = createFakeDeps();
	const store = new TranscriptionCheckpointStore(deps);
	await store.save(createCheckpoint(IDENTITY, makeSegments()));
	const keys = Object.keys(deps.files);
	assert.equal(keys.length, 1);
	assert.equal(keys[0], "C:/vault/recordings/meeting.m4a.otr-checkpoint.json");
});