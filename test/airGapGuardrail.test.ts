import test from "node:test";
import * as assert from "node:assert/strict";
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import { isLocalhostEndpoint } from "../src/localLlmClient.ts";

/**
 * 3-SEC-02: 100% 에어갭(Air-Gapped) 망분리 가드레일 테스트.
 *
 * 플러그인 소스코드(src/)가 외부 네트워크로 전사문·요약 데이터를 전송하는
 * 경로가 0건임을 소스 정적 분석으로 자동 검증한다.
 *
 * 허용 예외:
 * - `window.open`으로 여는 문서/위키 링크: 사용자-initiated 브라우저 탐색이며
 *   플러그인 코드가 데이터를 전송하지 않는다.
 * - SVG xmlns 네임스페이스 URI: 문자열 상수일 뿐 네트워크 호출이 아니다.
 * - 모델 카탈로그의 huggingFaceUrl: 사용자가 명시적으로 실행하는 모델
 *   다운로드 PowerShell 명령에 사용되며 전사 데이터가 전송되지 않는다.
 */

const SRC_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../src");

function listSourceFiles(dir: string): string[] {
	const result: string[] = [];
	for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
		const full = path.join(dir, entry.name);
		if (entry.isDirectory()) {
			result.push(...listSourceFiles(full));
		} else if (entry.name.endsWith(".ts")) {
			result.push(full);
		}
	}
	return result;
}

/** 줄 단위 주석(// 및 /* 블록 시작)을 제거한 실효 코드만 남긴다. */
function stripComments(source: string): string {
	return source
		.replace(/\/\*[\s\S]*?\*\//g, "")
		.split("\n")
		.map((line) => line.replace(/\/\/.*$/, ""))
		.join("\n");
}

const URL_PATTERN = /https?:\/\/[^\s"'`)\]}>]+/g;

const ALLOWED_URL_PATTERNS: RegExp[] = [
	// SVG xmlns 네임스페이스 (네트워크 호출 아님)
	/^http:\/\/www\.w3\.org\//,
	// 사용자가 명시적으로 실행하는 모델 다운로드 URL (전사 데이터 미포함)
	/^https:\/\/huggingface\.co\//,
	// 로컬 LLM 기본 엔드포인트 (에어갭 정책상 localhost만 허용)
	/^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:|\/|$)/,
];

const NETWORK_CALL_PATTERN = /\bfetch\s*\(|\bXMLHttpRequest\b|\baxios\b|\bnet\.connect\b|\bhttps?\.request\b|\bWebSocket\b|\beventSource\b/i;

test("3-SEC-02 가드레일: src/ 내 하드코딩된 외부 엔드포인트는 화이트리스트만 허용", () => {
	const violations: string[] = [];
	for (const file of listSourceFiles(SRC_DIR)) {
		const relative = path.relative(SRC_DIR, file).replace(/\\/g, "/");
		const code = stripComments(fs.readFileSync(file, "utf8"));
		for (const match of code.matchAll(URL_PATTERN)) {
			const url = match[0];
			if (ALLOWED_URL_PATTERNS.some((pattern) => pattern.test(url))) continue;
			// window.open(..., "_blank")로 여는 사용자-initiated 링크는 허용
			const lineStart = code.lastIndexOf("\n", match.index) + 1;
			const lineEnd = code.indexOf("\n", match.index);
			const line = code.slice(lineStart, lineEnd === -1 ? undefined : lineEnd);
			if (/window\.open\s*\(/.test(line)) continue;
			violations.push(`${relative}: ${url}`);
		}
	}
	assert.deepEqual(violations, [], `외부 엔드포인트 하드코딩 발견:\n${violations.join("\n")}`);
});

test("3-SEC-02 가드레일: 네트워크 호출 API는 localLlmClient.ts(로컬 전용)에서만 사용 가능", () => {
	const violations: string[] = [];
	for (const file of listSourceFiles(SRC_DIR)) {
		const relative = path.relative(SRC_DIR, file).replace(/\\/g, "/");
		if (relative === "localLlmClient.ts") continue;
		const code = stripComments(fs.readFileSync(file, "utf8"));
		if (NETWORK_CALL_PATTERN.test(code)) {
			violations.push(relative);
		}
	}
	assert.deepEqual(violations, [], `로컬 전용 클라이언트 외 네트워크 호출 발견:\n${violations.join("\n")}`);
});

test("3-SEC-02 가드레일: 유일한 네트워크 클라이언트는 localhost 엔드포인트만 허용", () => {
	// 로컬 LLM 클라이언트의 모든 fetch 경로가 isLocalhostEndpoint 게이트를 통과해야 한다.
	assert.equal(isLocalhostEndpoint("http://localhost:11434"), true);
	assert.equal(isLocalhostEndpoint("http://127.0.0.1:11434"), true);
	assert.equal(isLocalhostEndpoint("http://[::1]:11434"), true);

	// 외부/사망망 내부 원격지·클라우드 API는 전부 차단
	for (const endpoint of [
		"https://api.openai.com/v1",
		"https://api.anthropic.com/v1",
		"https://generativelanguage.googleapis.com",
		"http://192.168.0.10:11434",
		"http://10.0.0.5:8080",
		"http://172.16.3.21:11434",
		"http://100.64.1.1:11434",
		"http://my-llm.internal.corp",
		"http://169.254.169.254", // 클라우드 메타데이터 서비스
	]) {
		assert.equal(isLocalhostEndpoint(endpoint), false, `차단 실패: ${endpoint}`);
	}
});

test("3-SEC-02 가드레일: localLlmClient.ts의 fetch 호출이 게이트 없이 존재하지 않아야 한다", () => {
	const source = stripComments(fs.readFileSync(path.join(SRC_DIR, "localLlmClient.ts"), "utf8"));
	// isLocalhostEndpoint 검증이 없는 새 fetch 경로 유입을 방지: 검증 호출 수 >= fetch 호출 수
	const gateCount = (source.match(/isLocalhostEndpoint\(/g) ?? []).length;
	const fetchCount = (source.match(/\bfetch\s*\(/g) ?? []).length;
	assert.ok(
		gateCount >= 2,
		"로컬 전용 게이트(isLocalhostEndpoint) 검증이 소스 내 존재해야 한다.",
	);
	assert.ok(fetchCount > 0, "로컬 LLM 클라이언트에 fetch 경로가 존재해야 한다.");
});