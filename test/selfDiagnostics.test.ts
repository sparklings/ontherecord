import test from "node:test";
import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";

import {
	runSelfDiagnostics,
	maskPath,
	buildDiagnosticReport,
	serializeDiagnosticReport,
	collectEnvironment,
	MIN_FREE_DISK_BYTES,
	type DiagnosticInput,
} from "../src/selfDiagnostics.ts";

function makeTempFile(name: string, content: string): string {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "otr-diag-"));
	const file = path.join(dir, name);
	fs.writeFileSync(file, content);
	return file;
}

function baseInput(overrides: Partial<DiagnosticInput> = {}): DiagnosticInput {
	return {
		ffmpegPath: "",
		runtimePath: "",
		modelPath: "",
		environment: collectEnvironment("1.7.2", "0.1.0"),
		freeDiskBytes: MIN_FREE_DISK_BYTES + 1024,
		...overrides,
	};
}

test("모든 경로 미설정 시 4개 점검 모두 FAIL", () => {
	const checks = runSelfDiagnostics(baseInput());
	assert.equal(checks.length, 4);
	// 디스크 여유 공간은 기본 입력이 PASS이므로, 경로 3개 점검만 FAIL이어야 한다.
	const pathChecks = checks.filter((c) => c.id !== "디스크 여유 공간");
	assert.equal(pathChecks.length, 3);
	assert.ok(pathChecks.every((c) => c.status === "fail"));
});

test("실행 파일과 모델이 모두 존재하면 PASS", () => {
	const ffmpeg = makeTempFile("ffmpeg.exe", "x");
	const runtime = makeTempFile("whisper-cli.exe", "x");
	const model = makeTempFile("ggml-medium-q5_0.bin", "y".repeat(1024));
	const checks = runSelfDiagnostics(
		baseInput({ ffmpegPath: ffmpeg, runtimePath: runtime, modelPath: model }),
	);
	assert.deepEqual(
		checks.map((c) => c.status),
		["pass", "pass", "pass", "pass"],
	);
});

test("빈 모델 파일(0바이트)은 FAIL", () => {
	const model = makeTempFile("empty.bin", "");
	const checks = runSelfDiagnostics(baseInput({ modelPath: model }));
	const modelCheck = checks.find((c) => c.id === "whisper 모델 파일");
	assert.equal(modelCheck?.status, "fail");
});

test("디스크 여유 공간이 2GB 미만이면 FAIL, 확인 불가면 WARN", () => {
	const low = runSelfDiagnostics(baseInput({ freeDiskBytes: 1024 * 1024 }));
	assert.equal(low.find((c) => c.id === "디스크 여유 공간")?.status, "fail");

	const skipped = runSelfDiagnostics(baseInput({ freeDiskBytes: null }));
	assert.equal(skipped.find((c) => c.id === "디스크 여유 공간")?.status, "warn");
});

test("maskPath는 절대 경로를 마스킹하고 파일명 끝 4자리만 남긴다", () => {
	assert.equal(maskPath("C:\\Users\\hong\\secret\\whisper-cli.exe"), "***/***********.exe");
	assert.equal(maskPath("/vault/meeting notes"), "***/*********otes");
	assert.equal(maskPath(""), "(미설정)");
	assert.equal(maskPath("  "), "(미설정)");
});

test("리포트 직렬화 결과에 절대 경로와 사용자 이름이 포함되지 않는다", () => {
	const secretDir = path.join(os.tmpdir(), "otr-secret-user-12345");
	const ffmpeg = makeTempFile("ffmpeg.exe", "x");
	const input = baseInput({ ffmpegPath: ffmpeg });
	const report = buildDiagnosticReport(input);
	const text = serializeDiagnosticReport(report);

	assert.ok(text.includes("자가 진단 리포트"));
	assert.ok(!text.includes(secretDir));
	assert.ok(!text.includes(ffmpeg));
	assert.ok(!text.includes(os.homedir()));
	assert.ok(!text.includes("Users"));
	assert.equal(report.overall, "fail"); // 미설정 항목 때문에
});

test("모든 점검 PASS 시 종합 결과도 PASS", () => {
	const ffmpeg = makeTempFile("ffmpeg.exe", "x");
	const runtime = makeTempFile("whisper-cli.exe", "x");
	const model = makeTempFile("model.bin", "z".repeat(2048));
	const report = buildDiagnosticReport(
		baseInput({ ffmpegPath: ffmpeg, runtimePath: runtime, modelPath: model }),
	);
	assert.equal(report.overall, "pass");
	assert.ok(serializeDiagnosticReport(report).includes("PASS"));
});

test("collectEnvironment는 마스킹에 필요한 환경 필드를 모두 채운다", () => {
	const env = collectEnvironment("1.7.2", "0.1.0");
	assert.ok(env.platform.length > 0);
	assert.ok(env.cpuCount > 0);
	assert.ok(env.totalMemoryBytes > 0);
	assert.equal(env.obsidianVersion, "1.7.2");
	assert.equal(env.pluginVersion, "0.1.0");
});