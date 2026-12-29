/**
 * 자가 진단(Self-Diagnostics) 및 익명 진단 리포트 생성기 (3-UX-16 / NFR-05).
 *
 * - FFmpeg / whisper-cli 런타임 / 모델 파일 존재 및 실행 권한 점검
 * - 볼트 저장소 디스크 여유 공간 2GB 확보 여부 점검
 * - 개인정보 및 대화 내용을 100% 마스킹한 익명 진단 리포트 생성
 *
 * 이 모듈은 Obsidian API에 의존하지 않는 순수 로직만 제공하며,
 * UI 배선은 settingsTab.ts에서 담당한다.
 */

import * as fs from "fs";
import * as os from "os";
import { t } from "./i18n.ts";

/** 최소 요구 디스크 여유 공간 (2GB) */
export const MIN_FREE_DISK_BYTES = 2 * 1024 * 1024 * 1024;

export type DiagnosticStatus = "pass" | "fail" | "warn";

export interface DiagnosticCheck {
	id: string;
	label: string;
	status: DiagnosticStatus;
	detail: string;
}

export interface DiagnosticEnvironment {
	platform: string;
	release: string;
	arch: string;
	cpuCount: number;
	totalMemoryBytes: number;
	obsidianVersion: string;
	pluginVersion: string;
}

export interface DiagnosticInput {
	ffmpegPath: string;
	runtimePath: string;
	modelPath: string;
	environment: DiagnosticEnvironment;
	/** 볼트 여유 공간(bytes). null이면 점검 불가(모바일/원격 볼트) */
	freeDiskBytes: number | null;
	/** 점검 불가 사유 (freeDiskBytes가 null일 때) */
	diskCheckSkippedReason?: string;
}

export interface DiagnosticReport {
	generatedAt: string;
	environment: DiagnosticEnvironment;
	checks: DiagnosticCheck[];
	overall: "pass" | "fail";
}

function checkExecutable(filePath: string, label: string): DiagnosticCheck {
	if (!filePath || filePath.trim().length === 0) {
		return { id: label, label, status: "fail", detail: t("settings.diag.copyFailed") };
	}
	try {
		if (!fs.existsSync(filePath)) {
			return { id: label, label, status: "fail", detail: "파일이 존재하지 않습니다." };
		}
		fs.accessSync(filePath, fs.constants.F_OK);
		return { id: label, label, status: "pass", detail: "실행 파일 확인됨" };
	} catch {
		return { id: label, label, status: "fail", detail: "파일 접근 권한이 없거나 읽을 수 없습니다." };
	}
}

function checkModelFile(filePath: string): DiagnosticCheck {
	const label = "whisper 모델 파일";
	if (!filePath || filePath.trim().length === 0) {
		return { id: label, label, status: "fail", detail: t("settings.diag.copyFailed") };
	}
	try {
		if (!fs.existsSync(filePath)) {
				return { id: label, label, status: "fail", detail: t("settings.diag.copyFailed") };
		}
		const stat = fs.statSync(filePath);
		if (!stat.isFile()) {
			return { id: label, label, status: "fail", detail: "일반 파일이 아닙니다." };
		}
		if (stat.size === 0) {
			return { id: label, label, status: "fail", detail: "모델 파일이 비어 있습니다(0바이트)." };
		}
		const sizeGb = stat.size / (1024 * 1024 * 1024);
		return {
			id: label,
			label,
			status: "pass",
			detail: `모델 확인됨 (${sizeGb.toFixed(2)} GB)`,
		};
	} catch {
		return { id: label, label, status: "fail", detail: "파일 상태를 확인할 수 없습니다." };
	}
}

function checkDiskSpace(freeDiskBytes: number | null, skippedReason?: string): DiagnosticCheck {
	const label = "디스크 여유 공간";
	if (freeDiskBytes === null) {
		return {
			id: label,
			label,
			status: "warn",
			detail: skippedReason ?? "여유 공간을 확인할 수 없습니다.",
		};
	}
	if (freeDiskBytes >= MIN_FREE_DISK_BYTES) {
		const freeGb = freeDiskBytes / (1024 * 1024 * 1024);
		return { id: label, label, status: "pass", detail: `여유 공간 ${freeGb.toFixed(1)} GB (요구 2 GB)` };
	}
	const freeGb = freeDiskBytes / (1024 * 1024 * 1024);
	return {
		id: label,
		label,
		status: "fail",
		detail: `여유 공간 ${freeGb.toFixed(1)} GB — 최소 2 GB 필요`,
	};
}

/**
 * 입력된 환경에서 자가 진단 점검을 실행한다.
 */
export function runSelfDiagnostics(input: DiagnosticInput): DiagnosticCheck[] {
	return [
		checkExecutable(input.ffmpegPath, "FFmpeg"),
		checkExecutable(input.runtimePath, "whisper-cli 런타임"),
		checkModelFile(input.modelPath),
		checkDiskSpace(input.freeDiskBytes, input.diskCheckSkippedReason),
	];
}

/**
 * 리포트에 절대 경로 등 개인정보가 포함되지 않도록 경로를 마스킹한다.
 * 파일명 끝 4자리만 남기고 전부 `***`로 치환한다.
 */
export function maskPath(filePath: string): string {
	if (!filePath || filePath.trim().length === 0) return "(미설정)";
	const normalized = filePath.replace(/[\\/]+/g, "/");
	const segments = normalized.split("/");
	const fileName = segments[segments.length - 1] ?? "";
	if (fileName.length <= 4) return `***/${"*".repeat(fileName.length)}`;
	return `***/${"*".repeat(fileName.length - 4)}${fileName.slice(-4)}`;
}

/**
 * 개인정보 및 대화 내용을 포함하지 않는 익명 진단 리포트를 생성한다.
 * - 절대 경로, 볼트 이름, 사용자 이름, 대화/전사 내용은 리포트에 포함되지 않는다.
 * - OS/CPU/메모리/플러그인 버전 및 점검 결과 상태만 기록한다.
 */
export function buildDiagnosticReport(
	input: DiagnosticInput,
	checks: DiagnosticCheck[] = runSelfDiagnostics(input),
	now: Date = new Date(),
): DiagnosticReport {
	const overall = checks.some((c) => c.status === "fail") ? "fail" : "pass";
	return {
		generatedAt: now.toISOString(),
		environment: input.environment,
		checks,
		overall,
	};
}

/**
 * 진단 리포트를 개발자에게 전달 가능한 텍스트로 직렬화한다.
 * 마스킹된 경로와 점검 상태만 포함하며 개인정보는 포함하지 않는다.
 */
export function serializeDiagnosticReport(report: DiagnosticReport): string {
	const lines: string[] = [];
	lines.push("== On the Record 자가 진단 리포트 ==");
	lines.push(`생성 시각: ${report.generatedAt}`);
	lines.push(`종합 결과: ${report.overall === "pass" ? "PASS" : "FAIL"}`);
	lines.push("");
	lines.push("[환경]");
	lines.push(`- OS: ${report.environment.platform} ${report.environment.release} (${report.environment.arch})`);
	lines.push(`- CPU 코어 수: ${report.environment.cpuCount}`);
	lines.push(`- 총 메모리: ${(report.environment.totalMemoryBytes / (1024 * 1024 * 1024)).toFixed(1)} GB`);
	lines.push(`- Obsidian: ${report.environment.obsidianVersion}`);
	lines.push(`- 플러그인: ${report.environment.pluginVersion}`);
	lines.push("");
	lines.push("[점검 결과]");
	for (const check of report.checks) {
		const mark = check.status === "pass" ? "PASS" : check.status === "warn" ? "WARN" : "FAIL";
		lines.push(`- [${mark}] ${check.label}: ${check.detail}`);
	}
	lines.push("");
	lines.push("※ 이 리포트에는 파일 절대 경로, 볼트 이름, 대화 내용이 포함되지 않습니다.");
	return lines.join("\n");
}

/**
 * 현재 프로세스 환경 정보를 수집한다. (테스트에서 주입 가능하도록 순수 함수 분리)
 */
export function collectEnvironment(
	obsidianVersion: string,
	pluginVersion: string,
): DiagnosticEnvironment {
	return {
		platform: os.platform(),
		release: os.release(),
		arch: os.arch(),
		cpuCount: os.cpus().length,
		totalMemoryBytes: os.totalmem(),
		obsidianVersion,
		pluginVersion,
	};
}