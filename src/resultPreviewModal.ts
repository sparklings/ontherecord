import { App, Modal, Notice, Setting, TFile, setIcon } from "obsidian";
import type { EmbedCache } from "obsidian";
import type { TranscriptionResult, TranscriptionSegment } from "./provider.ts";
import { formatResultMarkdown, formatTimestamp } from "./resultPreview.ts";
import type { ExistingResultChoice } from "./resultPreview.ts";
import { syncAudioPlayback } from "./audioPlaybackSync.ts";
import {
	TRANSCRIPT_EXPORT_FORMATS,
	exportFileName,
	serializeTranscript,
} from "./transcriptExport.ts";
import type { TranscriptExportFormat } from "./transcriptExport.ts";

export interface ApprovedResult {
	markdown: string;
	choice?: ExistingResultChoice;
}

export interface AudioEmbedTarget {
	note: TFile;
	embed: EmbedCache;
	audioFile: TFile;
}

export class AudioEmbedTargetPickerModal extends Modal {
	private selectedIndex = 0;
	private readonly rows: HTMLElement[] = [];
	private readonly buttons: HTMLButtonElement[] = [];

	constructor(
		app: App,
		private readonly targets: readonly AudioEmbedTarget[],
		private readonly onChoose: (target: AudioEmbedTarget) => void,
	) {
		super(app);
	}

	onOpen(): void {
		this.modalEl.addClass("otr-audio-embed-picker");
		this.setTitle("현재 노트의 녹음 선택");
		this.contentEl.createEl("p", {
			text: "커서 위에 있는 가장 가까운 녹음이 먼저 선택됩니다. 화살표 키로 목록을 이동하고 enter로 선택하세요.",
		});
		this.targets.forEach((target, index) => {
			const row = new Setting(this.contentEl)
				.setName(target.audioFile.path)
				.setDesc(`${target.embed.position.start.line + 1}행`)
				.addButton((button) =>
					button.setButtonText(index === 0 ? "선택됨" : "선택").onClick(() => this.choose(index)),
				);
			row.settingEl.addClass("otr-audio-embed-picker-row");
			this.rows.push(row.settingEl);
			const button = row.settingEl.querySelector("button");
			if (!button) throw new Error("오디오 선택 버튼을 만들지 못했습니다.");
			this.buttons.push(button);
		});
		this.select(0);
		this.contentEl.addEventListener("keydown", this.handleKeyDown);
		this.buttons[0]?.focus();
	}

	onClose(): void {
		this.contentEl.removeEventListener("keydown", this.handleKeyDown);
		this.contentEl.empty();
	}

	private readonly handleKeyDown = (event: KeyboardEvent): void => {
		if (event.key === "ArrowDown" || event.key === "ArrowUp") {
			event.preventDefault();
			const delta = event.key === "ArrowDown" ? 1 : -1;
			this.select((this.selectedIndex + delta + this.targets.length) % this.targets.length);
			this.buttons[this.selectedIndex]?.focus();
		} else if (event.key === "Enter") {
			event.preventDefault();
			this.choose(this.selectedIndex);
		}
	};

	private select(index: number): void {
		this.selectedIndex = index;
		this.rows.forEach((row, rowIndex) => {
			row.toggleClass("is-selected", rowIndex === index);
			const button = this.buttons[rowIndex];
			if (button) button.textContent = rowIndex === index ? "선택됨" : "선택";
			button?.setAttribute("aria-pressed", String(rowIndex === index));
		});
	}

	private choose(index: number): void {
		const target = this.targets[index];
		if (!target) return;
		this.close();
		this.onChoose(target);
	}
}

const PLAYBACK_SPEEDS = [1.0, 1.25, 1.5, 2.0] as const;

export class ResultPreviewModal extends Modal {
	private resolve: (value: ApprovedResult | null) => void = () => undefined;
	private settled = false;
	private includeTimestamps = true;
	private existingChoice: ExistingResultChoice = "replace";
	private editableSegments: Array<{ startSeconds: number; endSeconds: number; text: string }> = [];
	private audioEl: HTMLAudioElement | null = null;
	private speedIndex = 0;
	private segmentRows: HTMLElement[] = [];
	private activeSegmentIndex = -1;
	private syncLabelEl: HTMLElement | null = null;

	constructor(
		app: App,
		private readonly result: TranscriptionResult,
		private readonly targetName: string,
		private readonly audioFile?: TFile,
	) {
		super(app);
		this.editableSegments = result.segments.map((seg: TranscriptionSegment) => ({
			startSeconds: seg.startSeconds,
			endSeconds: seg.endSeconds,
			text: seg.text,
		}));
	}

	prompt(): Promise<ApprovedResult | null> {
		return new Promise((resolve) => {
			this.resolve = resolve;
			this.open();
		});
	}

	onOpen(): void {
		this.modalEl.addClass("otr-review-modal");
		this.titleEl.addClass("is-hidden");
		this.render();

			// Keyboard shortcuts for modal navigation
			this.contentEl.addEventListener("keydown", this.handleKeyDown);
		}

		private readonly handleKeyDown = (event: KeyboardEvent): void => {
			// Escape key: close with confirmation if unsaved edits
			if (event.key === "Escape") {
				event.preventDefault();
				if (this.hasUnsavedEdits()) {
					if (!window.confirm("아직 저장되지 않은 변경사항이 있습니다. Discard하고 닫겠습니까?")) {
						return;
					}
				}
				this.close();
			}
			// Enter key: trigger insert (same as clicking Insert button)
			else if (event.key === "Enter") {
				event.preventDefault();
				const insertBtn = this.contentEl.querySelector(".otr-btn-primary.mod-cta");
				if (insertBtn) insertBtn.click();
			}
			// Modifiers for segment navigation
			else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
				event.preventDefault();
				const delta = event.key === "ArrowDown" ? 1 : -1;
				const total = this.editableSegments.length;
				if (total > 0) {
					const newIndex = (this.activeSegmentIndex + delta + total) % total;
					this.jumpToSegment(newIndex);
				}
			}
		};

		private jumpToSegment(index: number): void {
			const total = this.editableSegments.length;
			if (total === 0) return;
			this.activeSegmentIndex = index;
			const row = this.contentEl.querySelector(`.otr-segment-row:nth-child(${index + 1})`);
			if (row) {
				row.scrollIntoView({ behavior: "smooth", block: "center" });
			}
	}

	onClose(): void {
		if (this.audioEl) {
			this.audioEl.pause();
			this.audioEl.src = "";
			this.audioEl = null;
		}
			// Check if there are unsaved edits - show confirmation if needed
			if (this.hasUnsavedEdits()) {
				event.preventDefault();
				const unsavedChanges = this.buildCurrentMarkdown();
				if (!window.confirm(`아직 저장되지 않은 변경사항이 있습니다. "\${unsavedChanges.substring(0, 50)}..."을(를) Discard하고 닫겠습니까?`)) {
					event.preventDefault();
					return;
				}
			}
		this.segmentRows = [];
		this.contentEl.empty();
		this.finish(null);
	}

	private hasUnsavedEdits(): boolean {
			// Check if any segment text has been modified from original
			if (this.editableSegments.length === 0) return false;
			return this.editableSegments.some(
				(seg, idx) => seg.text !== this.result.segments[idx]?.text,
			);
		}

		private finish(value: ApprovedResult | null): void {
		if (this.settled) return;
		this.settled = true;
		this.resolve(value);
	}

	private buildCurrentMarkdown(): string {
		if (this.editableSegments.length === 0) {
			return this.result.text.trim();
		}
		return formatResultMarkdown(
			{
				...this.result,
				segments: this.editableSegments,
				text: this.editableSegments.map((s) => s.text.trim()).filter(Boolean).join(" "),
			},
			{ includeTimestamps: this.includeTimestamps, labelSpeakers: false },
		);
	}

	private buildExportContent(format: TranscriptExportFormat): string {
		return serializeTranscript(format, this.editableSegments, this.result.text);
	}

	private async writeExportFile(format: TranscriptExportFormat): Promise<string> {
		const content = this.buildExportContent(format);
		if (content.trim().length === 0) throw new Error("내보낼 전사 내용이 없습니다.");
		const baseName = this.audioFile ? this.audioFile.basename : this.targetName;
		const fileName = exportFileName(baseName, format);
		const path = await this.resolveUniquePath(fileName);
		// BOM 없는 UTF-8: SRT/VTT는 BOM이 일부 플레이어에서 자막 인식 실패를 유발
		const bytes = new TextEncoder().encode(content.endsWith("\n") ? content : `${content}\n`);
		await this.app.vault.createBinary(path, bytes.buffer);
		return path;
	}

	private async resolveUniquePath(fileName: string): Promise<string> {
		const adapter = this.app.vault.adapter;
		const root = (this.app.vault as unknown as { configDir?: string }).configDir ?? "";
		let candidate = root ? `${root}/${fileName}` : fileName;
		let index = 1;
		while (await adapter.exists(candidate)) {
			const dot = fileName.lastIndexOf(".");
			const stem = dot > 0 ? fileName.slice(0, dot) : fileName;
			const ext = dot > 0 ? fileName.slice(dot) : "";
			candidate = root ? `${root}/${stem}-${index}${ext}` : `${stem}-${index}${ext}`;
			index += 1;
		}
		return candidate;
	}

	private renderAudioSyncBar(containerEl: HTMLElement): void {
		if (!this.audioFile) return;

		const resourceUrl = this.app.vault.getResourcePath(this.audioFile);
		const audio = containerEl.createEl("audio", { cls: "is-hidden" });
		audio.src = resourceUrl;
		audio.preload = "metadata";
		this.audioEl = audio;

		const bar = containerEl.createDiv({ cls: "otr-audio-sync-bar" });

		// 원형 재생/일시정지 버튼 (36px, bg #7b6cd9)
		const playBtn = bar.createEl("button", {
			cls: "otr-sync-play-btn",
			title: "오디오 재생 / 일시정지",
		});
		setIcon(playBtn, "play");

		// 파형 / 스크러버 영역
		const infoCol = bar.createDiv({ cls: "otr-sync-info-col" });
		const topRow = infoCol.createDiv({ cls: "otr-sync-top-row" });
		const timeEl = topRow.createSpan({ cls: "otr-sync-time", text: "00:00 / 00:00" });

		const activeBadge = topRow.createSpan({ cls: "otr-sync-active-badge" });
		const sparkIcon = activeBadge.createSpan({ cls: "otr-inline-icon" });
		setIcon(sparkIcon, "sparkles");
		this.syncLabelEl = activeBadge.createSpan({ text: "타임스탬프 클릭 시 싱크 이동" });

		const seekbar = infoCol.createEl("input", {
			cls: "otr-sync-seekbar",
			type: "range",
		});
		seekbar.min = "0";
		seekbar.max = "100";
		seekbar.step = "0.1";
		seekbar.value = "0";

		// 재생 속도 버튼 (1.0x, 1.25x, 1.5x, 2.0x)
		const speedBtn = bar.createEl("button", {
			cls: "otr-sync-speed-btn font-mono-tabular",
			text: `${PLAYBACK_SPEEDS[this.speedIndex].toFixed(1)}x`,
			title: "재생 속도 전환",
		});

		playBtn.onclick = () => {
			if (audio.paused) {
				void audio.play();
			} else {
				audio.pause();
			}
		};

		speedBtn.onclick = () => {
			this.speedIndex = (this.speedIndex + 1) % PLAYBACK_SPEEDS.length;
			const nextSpeed = PLAYBACK_SPEEDS[this.speedIndex];
			audio.playbackRate = nextSpeed;
			speedBtn.setText(`${nextSpeed.toFixed(1)}x`);
		};

		seekbar.addEventListener("input", () => {
			const nextTime = Number(seekbar.value);
			if (Number.isFinite(nextTime)) {
				audio.currentTime = nextTime;
			}
		});

		const syncUi = () => {
			const duration = Number.isFinite(audio.duration) ? audio.duration : 0;
			const current = Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
			if (duration > 0) {
				seekbar.max = String(duration);
			}
			seekbar.value = String(current);
			timeEl.setText(`${formatTimestamp(current)} / ${formatTimestamp(duration)}`);

			playBtn.empty();
			setIcon(playBtn, audio.paused ? "play" : "pause");

			// 현재 재생 시각에 해당하는 세그먼트 행 강조
			let activeSegmentIndex = -1;
			this.segmentRows.forEach((row, idx) => {
				const seg = this.editableSegments[idx];
				if (!seg) return;
				const isActive =
					!audio.paused &&
					current >= seg.startSeconds &&
					current <= Math.max(seg.endSeconds, seg.startSeconds + 0.5);
				if (isActive) activeSegmentIndex = idx + 1;
				row.toggleClass("is-active", isActive);

				// 활성 행의 타임스탬프 펄스 뱃지 토글
				const pulseDot = row.querySelector(".otr-pulse-dot");
				if (pulseDot) {
					pulseDot.classList.toggle("is-active", isActive);
				}
			});
			this.activeSegmentIndex = activeSegmentIndex;
			if (this.syncLabelEl) {
				this.syncLabelEl.setText(
					activeSegmentIndex > 0 ? `Synced to segment ${activeSegmentIndex}` : "타임스탬프 클릭 시 싱크 이동",
				);
			}
		};

		audio.addEventListener("loadedmetadata", syncUi);
		audio.addEventListener("timeupdate", syncUi);
		audio.addEventListener("play", syncUi);
		audio.addEventListener("pause", syncUi);
		audio.addEventListener("ended", syncUi);
	}

	private render(): void {
		const { contentEl } = this;
		contentEl.empty();
		this.segmentRows = [];

		// Stitch Header (px-6 py-4 bg-[#1a1a1a] border-b)
		const header = contentEl.createDiv({ cls: "otr-review-header" });
		const headerLeft = header.createDiv({ cls: "otr-review-header-left" });

		const iconBox = headerLeft.createDiv({ cls: "otr-review-icon-box" });
		setIcon(iconBox, "file-text");

		const headerMeta = headerLeft.createDiv({ cls: "otr-review-header-meta" });
		const titleRow = headerMeta.createDiv({ cls: "otr-review-title-row" });
		titleRow.createEl("h2", { text: "Review transcription result", cls: "otr-review-title" });
		titleRow.createSpan({ text: "Whisper GGML", cls: "otr-review-tag font-mono-tabular" });

		const subText = this.audioFile
			? `${this.audioFile.name} • ${this.editableSegments.length} segments`
			: `Target: ${this.targetName} • ${this.editableSegments.length} segments`;
		headerMeta.createDiv({ text: subText, cls: "otr-review-sub font-mono-tabular" });

		for (const warning of this.result.warnings) {
			contentEl.createEl("p", { text: `경고: ${warning}`, cls: "otr-review-warning" });
		}

		// Audio Sync Control Bar (Stitch lines 51-77)
		this.renderAudioSyncBar(contentEl);

		// Segment List Container
		const listContainer = contentEl.createDiv({ cls: "otr-segment-list-container" });

		// Segment Header Bar: hint on left, segments count & options on right
		const headerBar = listContainer.createDiv({ cls: "otr-segment-header-bar" });
		const hint = headerBar.createSpan({ cls: "otr-segment-hint" });
		const hintIcon = hint.createSpan({ cls: "otr-inline-icon" });
		setIcon(hintIcon, "edit-3");
		hint.createSpan({ text: "Click timestamp to jump audio • Edit inline before saving" });

		const optionsRight = headerBar.createDiv({ cls: "otr-segment-header-right" });

		// 타임스탬프 토글 버튼
		const tsToggleBtn = optionsRight.createEl("button", {
			cls: `otr-segment-option-btn ${this.includeTimestamps ? "is-active" : ""}`,
			text: this.includeTimestamps ? "시간 표시 ON" : "시간 표시 OFF",
			title: "전사 결과 내 시간 태그 포함 여부",
		});
		tsToggleBtn.onclick = () => {
			this.includeTimestamps = !this.includeTimestamps;
			tsToggleBtn.setText(this.includeTimestamps ? "시간 표시 ON" : "시간 표시 OFF");
			tsToggleBtn.toggleClass("is-active", this.includeTimestamps);
			this.renderSegmentsOnly(segmentsEl);
		};

		// 원문 복사 버튼
		const copyRawBtn = optionsRight.createEl("button", {
			cls: "otr-segment-option-btn",
			text: "원문 복사",
			title: "전사 내용 전체를 마크다운으로 클립보드에 복사",
		});
		copyRawBtn.onclick = async () => {
			await navigator.clipboard.writeText(this.buildCurrentMarkdown());
			new Notice("전사 내용을 클립보드에 복사했습니다.");
		};

		// 다중 포맷 내보내기 (SRT/VTT/TXT/CSV) 및 포맷별 클립보드 복사
		const exportSelect = optionsRight.createEl("select", {
			cls: "otr-export-format-select",
			title: "내보내기 포맷 선택",
		});
		for (const format of TRANSCRIPT_EXPORT_FORMATS) {
			exportSelect.createEl("option", { value: format, text: format.toUpperCase() });
		}

		const exportCopyBtn = optionsRight.createEl("button", {
			cls: "otr-segment-option-btn",
			text: "포맷 복사",
			title: "선택한 포맷의 전사문을 클립보드에 복사",
		});
		exportCopyBtn.onclick = async () => {
			const format = exportSelect.value as TranscriptExportFormat;
			await navigator.clipboard.writeText(this.buildExportContent(format));
			new Notice(`${format.toUpperCase()} 형식을 클립보드에 복사했습니다.`);
		};

		const exportFileBtn = optionsRight.createEl("button", {
			cls: "otr-segment-option-btn",
			text: "파일 내보내기",
			title: "선택한 포맷으로 노트 폴더에 파일 저장",
		});
		exportFileBtn.onclick = async () => {
			const format = exportSelect.value as TranscriptExportFormat;
			try {
				const path = await this.writeExportFile(format);
				new Notice(`${path} 저장 완료`);
			} catch (error) {
				new Notice(`내보내기 실패: ${error instanceof Error ? error.message : String(error)}`);
			}
		};

		optionsRight.createSpan({
			text: `${this.editableSegments.length} segments`,
			cls: "otr-segment-count font-mono-tabular",
		});

		// Scrollable Segment List (Stitch lines 79-132)
		const segmentsEl = listContainer.createDiv({ cls: "otr-segment-list" });
		this.renderSegmentsOnly(segmentsEl);

		// Insertion Mode Selector (Stitch lines 134-147)
		const choiceBar = contentEl.createDiv({ cls: "otr-insert-choice-bar" });
		choiceBar.createSpan({ text: "Insertion mode:", cls: "otr-insert-choice-label" });
		const choiceGroup = choiceBar.createDiv({ cls: "otr-insert-choice-group" });

		const replaceBtn = choiceGroup.createEl("button", {
			cls: `otr-choice-pill ${this.existingChoice === "replace" ? "is-selected" : ""}`,
		});
		const replaceIcon = replaceBtn.createSpan({ cls: "otr-inline-icon" });
		setIcon(replaceIcon, "refresh-cw");
		replaceBtn.createSpan({ text: "Replace existing block" });

		const appendBtn = choiceGroup.createEl("button", {
			cls: `otr-choice-pill ${this.existingChoice === "append" ? "is-selected" : ""}`,
		});
		const appendIcon = appendBtn.createSpan({ cls: "otr-inline-icon" });
		setIcon(appendIcon, "arrow-down-to-line");
		appendBtn.createSpan({ text: "Append below" });

		replaceBtn.onclick = () => {
			this.existingChoice = "replace";
			replaceBtn.addClass("is-selected");
			appendBtn.removeClass("is-selected");
		};
		appendBtn.onclick = () => {
			this.existingChoice = "append";
			appendBtn.addClass("is-selected");
			replaceBtn.removeClass("is-selected");
		};

		// Modal Footer Actions (Stitch lines 149-164)
		const footer = contentEl.createDiv({ cls: "otr-review-footer" });
		const targetInfo = footer.createDiv({ cls: "otr-review-target-info font-mono-tabular" });
		const targetIcon = targetInfo.createSpan({ cls: "otr-inline-icon" });
		setIcon(targetIcon, "file-text");
		targetInfo.createSpan({ text: `Target: ${this.targetName}` });

		const footerActions = footer.createDiv({ cls: "otr-review-footer-actions" });

		const cancelBtn = footerActions.createEl("button", {
			text: "Cancel",
			cls: "otr-btn-secondary",
		});
		cancelBtn.onclick = () => this.close();

		const insertBtn = footerActions.createEl("button", {
			cls: "otr-btn-primary mod-cta",
		});
		const checkIcon = insertBtn.createSpan({ cls: "otr-inline-icon" });
		setIcon(checkIcon, "check");
		insertBtn.createSpan({ text: "Insert into note" });

		insertBtn.onclick = () => {
			const finalMarkdown = this.buildCurrentMarkdown();
			if (finalMarkdown.trim().length === 0) return;
			this.finish({ markdown: finalMarkdown, choice: this.existingChoice });
			this.close();
		};
	}

	private renderSegmentsOnly(listContainer: HTMLElement): void {
		listContainer.empty();
		this.segmentRows = [];

		if (this.editableSegments.length === 0) {
			const fallbackArea = listContainer.createEl("textarea", { cls: "otr-segment-fallback-area" });
			fallbackArea.value = this.result.text;
			fallbackArea.rows = 8;
			fallbackArea.addEventListener("input", () => {
				this.result.text = fallbackArea.value;
			});
			return;
		}

		this.editableSegments.forEach((seg, index) => {
			const row = listContainer.createDiv({ cls: "otr-segment-row" });
			this.segmentRows.push(row);

			// Timestamp Jump Button
			const tsBtn = row.createEl("button", {
				cls: "otr-segment-ts-btn font-mono-tabular",
				title: this.audioEl ? `${formatTimestamp(seg.startSeconds)} 위치부터 오디오 동기화 재생` : "타임스탬프",
			});

			tsBtn.createSpan({ cls: "otr-pulse-dot" });
			const playIcon = tsBtn.createSpan({ cls: "otr-inline-icon" });
			setIcon(playIcon, "play");
			tsBtn.createSpan({ text: formatTimestamp(seg.startSeconds) });

			tsBtn.onclick = () => {
				if (this.audioEl) {
					syncAudioPlayback(this.audioEl, seg.startSeconds);
				}
			};

			// Content Editable Textarea (auto-resizing)
			const input = row.createEl("textarea", { cls: "otr-segment-input" });
			input.value = seg.text;
			input.rows = Math.max(1, Math.min(5, Math.ceil(seg.text.length / 55)));
			input.addEventListener("input", () => {
				this.editableSegments[index].text = input.value;
			});
		});
	}
}

export class ExistingResultModal extends Modal {
	private resolve: (value: ExistingResultChoice | null) => void = () => undefined;
	private settled = false;

	prompt(): Promise<ExistingResultChoice | null> {
		return new Promise((resolve) => {
			this.resolve = resolve;
			this.open();
		});
	}

	onOpen(): void {
		this.setTitle("기존 전사 결과 발견");
		this.contentEl.createEl("p", {
			text: "이 오디오의 전사 결과가 노트에 이미 있습니다. 기존 결과를 교체할지, 새 결과를 추가할지 선택하세요.",
		});
		new Setting(this.contentEl)
			.addButton((button) => button.setButtonText("교체").onClick(() => this.choose("replace")))
			.addButton((button) => button.setButtonText("추가").onClick(() => this.choose("append")))
			.addButton((button) => button.setButtonText("취소").onClick(() => this.close()));
	}

	onClose(): void {
		this.contentEl.empty();
		this.finish(null);
	}

	private choose(choice: ExistingResultChoice): void {
		this.finish(choice);
		this.close();
	}

	private finish(value: ExistingResultChoice | null): void {
		if (this.settled) return;
		this.settled = true;
		this.resolve(value);
	}
}
