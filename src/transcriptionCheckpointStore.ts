import {
	appendSegments,
	buildAudioFingerprint,
	checkpointFileName,
	createCheckpoint,
	deserializeCheckpoint,
	normalizeCheckpointPath,
	serializeCheckpoint,
	validateCheckpoint,
} from "./transcriptionCheckpoint.ts";
import type { CheckpointIdentity, TranscriptionCheckpoint } from "./transcriptionCheckpoint.ts";
import type { TranscriptionSegment } from "./provider.ts";

/**
 * 전사 체크포인트 저장소 (3-REL-01).
 *
 * 오디오 파일과 같은 폴더에 `.otr-checkpoint.json` 파일을 저장/로드한다.
 * fs 기반이므로 Node 환경(옵시디언 플러그인 메인 스레드)에서만 동작한다.
 */

export interface CheckpointStoreDeps {
	readFile: (path: string) => Promise<string>;
	writeFile: (path: string, data: string) => Promise<void>;
	unlink: (path: string) => Promise<void>;
	stat: (path: string) => Promise<{ size: number; mtimeMs: number } | null>;
}

export class TranscriptionCheckpointStore {
	private readonly deps: CheckpointStoreDeps;

	constructor(deps: CheckpointStoreDeps) {
		this.deps = deps;
	}

	private checkpointPath(audioPath: string): string {
		const dir = normalizeCheckpointPath(audioPath).split("/").slice(0, -1).join("/");
		return `${dir}/${checkpointFileName(audioPath)}`;
	}

	async load(audioPath: string): Promise<TranscriptionCheckpoint | null> {
		try {
			const raw = await this.deps.readFile(this.checkpointPath(audioPath));
			return deserializeCheckpoint(raw);
		} catch {
			return null;
		}
	}

	async save(checkpoint: TranscriptionCheckpoint): Promise<void> {
		await this.deps.writeFile(this.checkpointPath(checkpoint.audioPath), serializeCheckpoint(checkpoint));
	}

	async clear(audioPath: string): Promise<void> {
		try {
			await this.deps.unlink(this.checkpointPath(audioPath));
		} catch {
			// 파일이 없으면 무시
		}
	}

	/**
	 * 현재 오디오 파일 상태와 일치하는 유효한 체크포인트를 반환한다.
	 * 오디오가 변경되었거나 체크포인트가 없으면 null.
	 */
	async loadValid(audioPath: string, modelId: string, language: string): Promise<TranscriptionCheckpoint | null> {
		const stat = await this.deps.stat(audioPath).catch(() => null);
		if (!stat) return null;
		const identity: CheckpointIdentity = {
			audioPath,
			audioFingerprint: buildAudioFingerprint(stat.size, stat.mtimeMs),
			modelId,
			language,
		};
		const existing = await this.load(audioPath);
		const validation = validateCheckpoint(existing, identity);
		return validation.valid ? existing : null;
	}

	/**
	 * 세그먼트를 저장하고 새 체크포인트를 반환한다.
	 * 기존 체크포인트가 유효하면 이어서 저장, 아니면 새로 생성한다.
	 */
	async saveSegments(
		audioPath: string,
		modelId: string,
		language: string,
		segments: TranscriptionSegment[],
		now: number = Date.now(),
	): Promise<TranscriptionCheckpoint> {
		const stat = await this.deps.stat(audioPath).catch(() => null);
		const identity: CheckpointIdentity = {
			audioPath,
			audioFingerprint: stat ? buildAudioFingerprint(stat.size, stat.mtimeMs) : "unknown",
			modelId,
			language,
		};
		const existing = await this.load(audioPath);
		const validation = validateCheckpoint(existing, identity);
		const base = validation.valid && existing ? existing : createCheckpoint(identity, [], now);
		const updated = appendSegments(base, segments, now);
		await this.save(updated);
		return updated;
	}
}