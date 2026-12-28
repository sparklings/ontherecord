/**
 * 3-PERF-01: 저전력·발열 완화 및 프로세스 우선순위 스케줄링 순수 모듈.
 * 배터리 구동 시 스레드 수 자동 축소와 whisper-cli 프로세스 우선순위 격리
 * 명령 생성을 담당한다. Obsidian API·네트워크 의존 없이 동작한다(에어갭 가드레일).
 */

export type WhisperProcessPriority = "below-normal" | "idle" | "normal";

export interface PowerSchedulingOptions {
	/** 배터리 구동 여부 */
	onBattery: boolean;
	/** 설정된 기본 스레드 수 */
	configuredThreads: number;
	/** 배터리 구동 시 스레드 절반 축소 여부 */
	reduceThreadsOnBattery: boolean;
}

/**
 * 프로세스 우선순위 문자열을 정규화한다. 알 수 없으면 null.
 */
export function normalizeProcessPriority(value: unknown): WhisperProcessPriority | null {
	if (typeof value !== "string") return null;
	const normalized = value.trim().toLowerCase();
	if (normalized === "below-normal" || normalized === "idle" || normalized === "normal") {
		return normalized;
	}
	return null;
}

/**
 * 권장 스레드 수를 계산한다.
 * - 배터리 구동이 아니고 축소 미사용: 설정값 그대로(최소 1).
 * - 배터리 구동 + 축소 사용: 설정값의 절반(0.5 이상 반올림, 최소 1).
 */
export function resolveThreadCountForPower(options: PowerSchedulingOptions): number {
	const configured = Math.max(1, Math.floor(options.configuredThreads) || 1);
	if (!options.onBattery || !options.reduceThreadsOnBattery) return configured;
	return Math.max(1, Math.round(configured / 2));
}

/**
 * 최종 실행 스레드 수를 산출한다. 설정 검증 실패 등으로 configuredThreads가
 * 유효하지 않으면 4를 기본값으로 사용한다.
 */
export function resolveEffectiveThreads(options: PowerSchedulingOptions): number {
	if (!Number.isFinite(options.configuredThreads) || options.configuredThreads < 1) {
		return resolveThreadCountForPower({ ...options, configuredThreads: 4 });
	}
	return resolveThreadCountForPower(options);
}

/**
 * Windows에서 whisper-cli 프로세스 우선순위를 낮추는 명령 인자를 생성한다.
 * powershell.exe -Command "..." 형태로 실행 가능한 인자 배열을 반환한다.
 * - below-normal: 우선순위를 BelowNormal로 변경
 * - idle: 우선순위를 Idle로 변경
 * - normal: 변경 없음(null)
 */
export function buildPriorityCommand(pid: number, priority: WhisperProcessPriority): string[] | null {
	if (!Number.isInteger(pid) || pid <= 0) return null;
	if (priority === "normal") return null;
	const priorityClass = priority === "idle" ? "Idle" : "BelowNormal";
	const script = `(Get-Process -Id ${pid}).PriorityClass = '${priorityClass}'`;
	return ["-NoProfile", "-NonInteractive", "-Command", script];
}