import { test } from "node:test";
import assert from "node:assert/strict";
import {
	buildCompressedFileName,
	buildCompressionArgs,
	COMPRESSION_PRESETS,
	normalizeCompressionCodec,
	normalizeRetentionPolicy,
	planPostCompressionCleanup,
} from "../src/audioRetention.ts";

test("normalizeCompressionCodec: opus/aac 허용, 대소문자·공백 무시", () => {
	assert.equal(normalizeCompressionCodec("opus"), "opus");
	assert.equal(normalizeCompressionCodec(" AAC "), "aac");
	assert.equal(normalizeCompressionCodec("mp3"), null);
	assert.equal(normalizeCompressionCodec(42), null);
});

test("normalizeRetentionPolicy: keep/archive/trash 허용, 그 외 null", () => {
	assert.equal(normalizeRetentionPolicy("Keep"), "keep");
	assert.equal(normalizeRetentionPolicy("archive"), "archive");
	assert.equal(normalizeRetentionPolicy("trash"), "trash");
	assert.equal(normalizeRetentionPolicy("delete"), null);
	assert.equal(normalizeRetentionPolicy(null), null);
});

test("buildCompressionArgs: opus 프리셋 인자 생성", () => {
	const args = buildCompressionArgs("in.wav", "out.opus", "opus");
	assert.deepEqual(args, ["-y", "-i", "in.wav", "-vn", "-acodec", "libopus", "-b:a", "32k", "-ac", "1", "out.opus"]);
});

test("buildCompressionArgs: aac 프리셋 인자 생성", () => {
	const args = buildCompressionArgs("in.wav", "out.m4a", "aac");
	assert.deepEqual(args, ["-y", "-i", "in.wav", "-vn", "-acodec", "aac", "-b:a", "64k", "-ac", "1", "out.m4a"]);
});

test("COMPRESSION_PRESETS: 확장자와 압축률 정의 확인", () => {
	assert.equal(COMPRESSION_PRESETS.opus.extension, "opus");
	assert.equal(COMPRESSION_PRESETS.aac.extension, "m4a");
	assert.ok(COMPRESSION_PRESETS.opus.estimatedSavingsRatio >= 0.9);
	assert.ok(COMPRESSION_PRESETS.aac.estimatedSavingsRatio >= 0.8);
});

test("planPostCompressionCleanup: 정책별 정리 동작", () => {
	assert.deepEqual(planPostCompressionCleanup("trash"), { trashOriginal: true, archiveOriginal: false, keepOriginal: false });
	assert.deepEqual(planPostCompressionCleanup("archive"), { trashOriginal: false, archiveOriginal: true, keepOriginal: false });
	assert.deepEqual(planPostCompressionCleanup("keep"), { trashOriginal: false, archiveOriginal: false, keepOriginal: true });
});

test("buildCompressedFileName: 확장자 교체", () => {
	assert.equal(buildCompressedFileName("회의 녹음.wav", "opus"), "회의 녹음.opus");
	assert.equal(buildCompressedFileName("meeting.m4a", "aac"), "meeting.m4a");
	assert.equal(buildCompressedFileName("noext", "opus"), "noext.opus");
});

test("buildCompressedFileName: 복수 확장자는 마지막만 제거", () => {
	assert.equal(buildCompressedFileName("backup.tar.wav", "opus"), "backup.tar.opus");
});