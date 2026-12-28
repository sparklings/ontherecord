import { Notice, PluginSettingTab, Setting, setIcon } from "obsidian";
import type { App, Plugin } from "obsidian";
import type { LocalSettings, VaultSettings } from "./settings.ts";
import { SUPPORTED_MODELS, checkModelFileInstalled, buildModelDownloadCommand } from "./modelCatalog.ts";
import { t } from "./i18n.ts";
import { listSummaryTemplates, validateCustomSummaryTemplate } from "./summaryTemplates.ts";
import {
	runSelfDiagnostics,
	buildDiagnosticReport,
	serializeDiagnosticReport,
	collectEnvironment,
	type DiagnosticCheck,
	type DiagnosticReport,
} from "./selfDiagnostics.ts";
import * as fs from "fs";

function checkPathExists(filePath: string): { exists: boolean; sizeBytes?: number } {
	if (!filePath || filePath.trim().length === 0) return { exists: false };
	try {
		if (fs.existsSync(filePath)) {
			const stat = fs.statSync(filePath);
			return { exists: true, sizeBytes: stat.size };
		}
	} catch {
		// 파일 시스템 오류 또는 권한 문제
	}
	return { exists: false };
}

function renderScopeHeading(containerEl: HTMLElement, title: string, scope: "vault" | "local"): void {
	const setting = new Setting(containerEl).setName(title).setHeading();
	const badge = setting.nameEl.createSpan({ cls: `otr-scope-badge ${scope === "vault" ? "is-vault" : "is-local"}` });
	const iconSpan = badge.createSpan({ cls: "otr-inline-icon" });
	setIcon(iconSpan, scope === "vault" ? "cloud" : "monitor");
	badge.createSpan({ text: scope === "vault" ? t("settings.scope.vault") : t("settings.scope.local") });
}

function openLocalFilePicker(accept: string, onSelected: (filePath: string) => void): void {
	const input = document.body.createEl("input", { cls: "is-hidden" });
	input.type = "file";
	input.accept = accept;
	input.onchange = () => {
		const file = input.files?.[0];
		const selectedPath: unknown = file ? Reflect.get(file, "path") : undefined;
		if (typeof selectedPath === "string" && selectedPath.trim().length > 0) {
			onSelected(selectedPath);
		} else if (file) {
			new Notice("선택한 파일의 로컬 전체 경로를 읽을 수 없습니다. 경로를 직접 붙여넣어 주세요.");
		}
		input.remove();
	};
	input.click();
}

/* eslint obsidianmd/settings-tab/prefer-setting-definitions: off -- Retain compatibility with minAppVersion 1.7.2. */
export class OnTheRecordSettingTab extends PluginSettingTab {
	private activeTab: "transcription" | "workflow" = "transcription";
	private cachedFreeDiskBytes: number | null = null;

	constructor(
		app: App,
		private readonly getVaultSettings: () => VaultSettings,
		private readonly updateVaultSettings: (patch: Partial<VaultSettings>) => Promise<void>,
		private readonly getLocalSettings: () => LocalSettings | null,
		private readonly updateLocalSettings: (patch: Partial<LocalSettings>) => Promise<void>,
		private readonly localSettingsError: string | null,
		private readonly testCpuSetup: () => void,
		private readonly discoverCpuSetup: () => void,
		plugin: Plugin,
	) {
		super(app, plugin);
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();
		containerEl.addClass("otr-settings-container");

		// 1. Stitch 스타일 상단 헤더 + 가이드 버튼
		const heroEl = containerEl.createDiv({ cls: "otr-settings-hero" });
		const heroLeft = heroEl.createDiv({ cls: "otr-settings-hero-left" });
		const heroIcon = heroLeft.createSpan({ cls: "otr-brand-icon-box" });
		setIcon(heroIcon, "otr-record-deck");
		const heroText = heroLeft.createDiv();
		const titleRow = heroText.createDiv();
		titleRow.createSpan({ text: "On the Record", cls: "otr-model-detail-title" });
		titleRow.createSpan({ text: "v0.1.0", cls: "otr-settings-version-pill" });
		heroText.createDiv({
			text: t("settings.hero.desc"),
			cls: "otr-settings-hero-desc",
		});

		const guideBtn = heroEl.createEl("button", { text: t("settings.hero.guide"), cls: "otr-guide-ghost-btn" });
		guideBtn.onclick = () => {
			window.open("https://github.com/sparklings/ontherecord/wiki", "_blank");
		};

		// 2. 상단 탭 세그먼트 네비게이션
		const tabNav = containerEl.createDiv({ cls: "otr-settings-tab-nav" });

		const tabs: Array<{ id: "transcription" | "workflow"; label: string; icon: string }> = [
			{ id: "transcription", label: t("settings.tab.transcription"), icon: "mic" },
			{ id: "workflow", label: t("settings.tab.workflow"), icon: "file-text" },
		];

		for (const t of tabs) {
			const btn = tabNav.createEl("button", {
				cls: `otr-tab-btn ${this.activeTab === t.id ? "is-active" : ""}`,
			});
			const iconSpan = btn.createSpan();
			setIcon(iconSpan, t.icon);
			btn.createSpan({ text: t.label });
			btn.onclick = () => {
				this.activeTab = t.id;
				this.display();
			};
		}

		// 3. 탭별 콘텐츠 렌더링
		const vaultSettings = this.getVaultSettings();
		const localSettings = this.getLocalSettings();

		if (this.activeTab === "workflow") {
			this.renderWorkflowTab(containerEl, vaultSettings);
		} else {
			this.renderTranscriptionTab(containerEl, vaultSettings, localSettings);
		}

		// 4. Stitch 스타일 하단 상태 푸터 바
		const footerEl = containerEl.createDiv({ cls: "otr-settings-footer" });
		const allReady =
			checkPathExists(localSettings?.ffmpegPath ?? "").exists &&
			checkPathExists(localSettings?.runtimePath ?? "").exists &&
			checkPathExists(localSettings?.modelPath ?? "").exists;
		const statusGroup = footerEl.createDiv({ cls: "otr-settings-footer-status" });
		statusGroup.createSpan({ cls: `otr-status-badge-dot ${allReady ? "is-ready" : "is-warning"}` });
		statusGroup.createSpan({
			text: allReady
				? t("settings.footer.ready")
				: t("settings.footer.needsConfig"),
		});

		const wikiLink = footerEl.createEl("button", { text: t("settings.footer.wiki"), cls: "otr-link-btn" });
		wikiLink.onclick = () => {
			window.open("https://github.com/sparklings/ontherecord/wiki", "_blank");
		};
	}

	/**
	 * 탭 1: 회의록 및 녹음 워크플로 설정 (Stitch stitch-workflow-tab.html 1:1 이식)
	 */
	private renderWorkflowTab(containerEl: HTMLElement, vaultSettings: VaultSettings): void {
		renderScopeHeading(containerEl, t("settings.wf.heading"), "vault");

		const stack = containerEl.createDiv({ cls: "otr-settings-card-stack" });

		// Card 1: 녹음 시작 방식
		const card1 = stack.createDiv({ cls: "otr-setting-card" });
		const info1 = card1.createDiv({ cls: "otr-setting-card-info" });
		info1.createDiv({ text: t("settings.wf.startMode.title"), cls: "otr-setting-card-title" });
		info1.createDiv({ text: t("settings.wf.startMode.desc"), cls: "otr-setting-card-desc" });
		const select1 = card1.createEl("select", { cls: "otr-setting-select" });
		const optAuto1 = select1.createEl("option", { text: t("settings.wf.startMode.auto"), value: "auto" });
		const optManual1 = select1.createEl("option", { text: t("settings.wf.startMode.manual"), value: "manual" });
		if (vaultSettings.recordStartMode === "manual") optManual1.selected = true;
		else optAuto1.selected = true;
		select1.onchange = () => {
			const val = select1.value;
			if (val === "auto" || val === "manual") {
				void this.updateVaultSettings({ recordStartMode: val });
			}
		};

		// Card 2: 알림 토글
		const card2 = stack.createDiv({ cls: "otr-setting-card" });
		const info2 = card2.createDiv({ cls: "otr-setting-card-info" });
		info2.createDiv({ text: t("settings.wf.notif.title"), cls: "otr-setting-card-title" });
		info2.createDiv({ text: t("settings.wf.notif.desc"), cls: "otr-setting-card-desc" });
		const toggleLabel2 = card2.createEl("label", { cls: "otr-custom-toggle" });
		const toggleInput2 = toggleLabel2.createEl("input", { type: "checkbox" });
		toggleInput2.checked = vaultSettings.recordStartNotification;
		toggleLabel2.createDiv({ cls: "otr-toggle-slider" });
		toggleInput2.onchange = () => {
			void this.updateVaultSettings({ recordStartNotification: toggleInput2.checked });
		};

		// Card 3: 마크다운 보관 폴더
		const card3 = stack.createDiv({ cls: "otr-setting-card" });
		const info3 = card3.createDiv({ cls: "otr-setting-card-info" });
		info3.createDiv({ text: t("settings.wf.folder.title"), cls: "otr-setting-card-title" });
		info3.createDiv({ text: t("settings.wf.folder.desc"), cls: "otr-setting-card-desc" });
		const input3 = card3.createEl("input", {
			type: "text",
			cls: "otr-setting-input font-mono-tabular",
			value: vaultSettings.autoRecordFolder,
			placeholder: t("settings.wf.folder.placeholder"),
		});
		input3.onchange = () => {
			void this.updateVaultSettings({ autoRecordFolder: input3.value.trim() });
		};

		// Card 4: 새 회의록 기본 템플릿 파일
		const card4 = stack.createDiv({ cls: "otr-setting-card" });
		const info4 = card4.createDiv({ cls: "otr-setting-card-info" });
		info4.createDiv({ text: t("settings.wf.template.title"), cls: "otr-setting-card-title" });
		info4.createDiv({
			text: t("settings.wf.template.desc"),
			cls: "otr-setting-card-desc",
		});
		const input4 = card4.createEl("input", {
			type: "text",
			cls: "otr-setting-input font-mono-tabular",
			value: vaultSettings.meetingNoteTemplatePath,
			placeholder: t("settings.wf.template.placeholder"),
		});
		input4.onchange = () => {
			void this.updateVaultSettings({ meetingNoteTemplatePath: input4.value.trim() });
		};

		// Card 5: 탭 닫힘 동작
		const card5 = stack.createDiv({ cls: "otr-setting-card" });
		const info5 = card5.createDiv({ cls: "otr-setting-card-info" });
		info5.createDiv({ text: t("settings.wf.tabClose.title"), cls: "otr-setting-card-title" });
		info5.createDiv({ text: t("settings.wf.tabClose.desc"), cls: "otr-setting-card-desc" });
		const select5 = card5.createEl("select", { cls: "otr-setting-select" });
		const optStop5 = select5.createEl("option", { text: t("settings.wf.tabClose.stop"), value: "stop-and-attach" });
		const optIgnore5 = select5.createEl("option", { text: t("settings.wf.tabClose.ignore"), value: "ignore" });
		if (vaultSettings.onTabCloseAction === "ignore") optIgnore5.selected = true;
		else optStop5.selected = true;
		select5.onchange = () => {
			const val = select5.value;
			if (val === "stop-and-attach" || val === "ignore") {
				void this.updateVaultSettings({ onTabCloseAction: val });
			}
		};

		// Card 6: 자동 전사 시작
		const card6 = stack.createDiv({ cls: "otr-setting-card" });
		const info6 = card6.createDiv({ cls: "otr-setting-card-info" });
		info6.createDiv({ text: t("settings.wf.autoTranscribe.title"), cls: "otr-setting-card-title" });
		info6.createDiv({ text: t("settings.wf.autoTranscribe.desc"), cls: "otr-setting-card-desc" });
		const toggleLabel6 = card6.createEl("label", { cls: "otr-custom-toggle" });
		const toggleInput6 = toggleLabel6.createEl("input", { type: "checkbox" });
		toggleInput6.checked = vaultSettings.autoTranscribe;
		toggleLabel6.createDiv({ cls: "otr-toggle-slider" });
		toggleInput6.onchange = () => {
			void this.updateVaultSettings({ autoTranscribe: toggleInput6.checked });
		};

		// Card 7: 전사 결과 노트 반영 방식
		const card7 = stack.createDiv({ cls: "otr-setting-card" });
		const info7 = card7.createDiv({ cls: "otr-setting-card-info" });
		info7.createDiv({ text: t("settings.wf.insertMode.title"), cls: "otr-setting-card-title" });
		info7.createDiv({ text: t("settings.wf.insertMode.desc"), cls: "otr-setting-card-desc" });
		const select7 = card7.createEl("select", { cls: "otr-setting-select" });
		const optAuto7 = select7.createEl("option", { text: t("settings.wf.insertMode.auto"), value: "auto" });
		const optReview7 = select7.createEl("option", { text: t("settings.wf.insertMode.review"), value: "review" });
		if (vaultSettings.transcriptionInsertMode === "review") optReview7.selected = true;
		else optAuto7.selected = true;
		select7.onchange = () => {
			void this.updateVaultSettings({ transcriptionInsertMode: select7.value as "auto" | "review" });
		};

		// Card 8: 오디오 저장 안정화 대기 시간
		const card8 = stack.createDiv({ cls: "otr-setting-card" });
		const info8 = card8.createDiv({ cls: "otr-setting-card-info" });
		info8.createDiv({ text: t("settings.wf.stabilization.title"), cls: "otr-setting-card-title" });
		info8.createDiv({ text: t("settings.wf.stabilization.desc"), cls: "otr-setting-card-desc" });
		const input8 = card8.createEl("input", {
			type: "number",
			cls: "otr-setting-input font-mono-tabular otr-input-narrow",
			value: String(vaultSettings.stabilizationSeconds),
		});
		input8.min = "1";
		input8.max = "60";
		input8.onchange = () => {
			const seconds = Number(input8.value);
			if (Number.isInteger(seconds) && seconds >= 1 && seconds <= 60) {
				void this.updateVaultSettings({ stabilizationSeconds: seconds });
			}
		};

		// Card 9: 회의 유형별 LLM 요약 템플릿 (3-POST-02)
		const card9 = stack.createDiv({ cls: "otr-setting-card" });
		const info9 = card9.createDiv({ cls: "otr-setting-card-info" });
		info9.createDiv({ text: t("settings.summaryTpl.title"), cls: "otr-setting-card-title" });
		info9.createDiv({ text: t("settings.summaryTpl.desc"), cls: "otr-setting-card-desc" });

		const select9 = card9.createEl("select", { cls: "otr-setting-select" });
		const templates = listSummaryTemplates(vaultSettings.customSummaryTemplates);
		for (const tpl of templates) {
			const opt = select9.createEl("option", { text: tpl.label, value: tpl.id });
			if (tpl.id === vaultSettings.summaryTemplateId) opt.selected = true;
		}
		select9.onchange = () => {
			void this.updateVaultSettings({ summaryTemplateId: select9.value });
		};

		// 커스텀 템플릿 목록 (삭제 버튼 포함)
		const customList = card9.createDiv({ cls: "otr-summary-tpl-list" });
		for (const custom of vaultSettings.customSummaryTemplates) {
			const row = customList.createDiv({ cls: "otr-summary-tpl-row" });
			row.createSpan({ text: custom.name, cls: "otr-summary-tpl-name" });
			row.createSpan({ text: t("settings.summaryTpl.customBadge"), cls: "otr-model-rec-pill" });
			const delBtn = row.createEl("button", {
				text: t("settings.summaryTpl.delete"),
				cls: "otr-action-badge-btn",
			});
			delBtn.onclick = () => {
				const next = vaultSettings.customSummaryTemplates.filter((c) => c.id !== custom.id);
				const patch: Partial<VaultSettings> = { customSummaryTemplates: next };
				if (vaultSettings.summaryTemplateId === custom.id) {
					patch.summaryTemplateId = "preset:default";
				}
				void this.updateVaultSettings(patch);
				new Notice(t("settings.summaryTpl.removed"));
				this.display();
			};
		}

		// 커스텀 템플릿 추가 버튼
		const addBtn = card9.createEl("button", {
			text: t("settings.summaryTpl.add"),
			cls: "otr-guide-ghost-btn",
		});
		addBtn.onclick = () => {
			const name = window.prompt(t("settings.summaryTpl.addPromptName"));
			if (name === null || name.trim().length === 0) return;
			const body = window.prompt(t("settings.summaryTpl.addPromptBody"));
			if (body === null || body.trim().length === 0) return;
			try {
				const custom = validateCustomSummaryTemplate({
					id: `custom:${Date.now().toString(36)}`,
					name,
					body,
				});
				void this.updateVaultSettings({
					customSummaryTemplates: [...vaultSettings.customSummaryTemplates, custom],
					summaryTemplateId: custom.id,
				});
				new Notice(t("settings.summaryTpl.added"));
				this.display();
			} catch (err: unknown) {
				const msg = err instanceof Error ? err.message : String(err);
				new Notice(msg);
			}
		};
	}

	/**
	 * 탭 2: 음성 전사 모델 및 런타임 설정 (필수 도구 경로 최상단 배치 및 한국어 정리)
	 */
	/** 볼트 기준 여유 디스크 공간(bytes)을 조회한다. 조회 불가 시 null을 반환한다. */
	private getVaultFreeDiskBytes(): number | null {
		try {
			const adapter = (this.app.vault.adapter as unknown as {
				statfs?: (path: string) => Promise<{ avail: number }>;
			});
			if (typeof adapter.statfs !== "function") return null;
			// 동기식 렌더링을 위해 Promise 결과를 기다리지 않고, 호출 시점에는 비동기로 조회 후 캐싱한다.
			return this.cachedFreeDiskBytes;
		} catch {
			return null;
		}
	}

	private async refreshVaultFreeDiskBytes(): Promise<void> {
		try {
			const adapter = (this.app.vault.adapter as unknown as {
				statfs?: (path: string) => Promise<{ avail: number }>;
			});
			if (typeof adapter.statfs !== "function") return;
			const stat = await adapter.statfs("/");
			this.cachedFreeDiskBytes = stat.avail;
		} catch {
			this.cachedFreeDiskBytes = null;
		}
	}

	private renderDiagnosticsPanel(containerEl: HTMLElement, localSettings: LocalSettings | null): void {
		const panel = containerEl.createDiv({ cls: "otr-diagnostics-panel" });
		const heading = panel.createDiv({ cls: "otr-diagnostics-heading", text: t("settings.diag.heading") });
		const headingIcon = heading.createSpan({ cls: "otr-inline-icon" });
		setIcon(headingIcon, "stethoscope");
		heading.prepend(headingIcon);

		const resultsContainer = panel.createDiv({ cls: "otr-diagnostics-results" });
		let lastReport: DiagnosticReport | null = null;

		const runBtn = panel.createEl("button", {
			cls: "otr-tool-action-btn",
			text: t("settings.diag.run"),
		});
		const diagIcon = runBtn.createSpan({ cls: "otr-inline-icon" });
		setIcon(diagIcon, "activity");
		runBtn.prepend(diagIcon);

		const copyBtn = panel.createEl("button", {
			cls: "otr-tool-action-btn",
			text: t("settings.diag.copyReport"),
		});
		const copyIcon = copyBtn.createSpan({ cls: "otr-inline-icon" });
		setIcon(copyIcon, "copy");
		copyBtn.prepend(copyIcon);
		copyBtn.disabled = true;

		runBtn.onclick = () => {
			void this.refreshVaultFreeDiskBytes().then(() => {
				const environment = collectEnvironment(
					(this.app.vault as unknown as { appVersion?: string }).appVersion ?? "unknown",
					(this as unknown as { manifest?: { version?: string } }).manifest?.version ?? "unknown",
				);
				const checks: DiagnosticCheck[] = runSelfDiagnostics({
					ffmpegPath: localSettings?.ffmpegPath ?? "",
					runtimePath: localSettings?.runtimePath ?? "",
					modelPath: localSettings?.modelPath ?? "",
					environment,
					freeDiskBytes: this.getVaultFreeDiskBytes(),
					diskCheckSkippedReason: "이 볼트에서는 여유 공간 조회를 지원하지 않습니다.",
				});
				lastReport = buildDiagnosticReport(
					{
						ffmpegPath: localSettings?.ffmpegPath ?? "",
						runtimePath: localSettings?.runtimePath ?? "",
						modelPath: localSettings?.modelPath ?? "",
						environment,
						freeDiskBytes: this.getVaultFreeDiskBytes(),
						diskCheckSkippedReason: "이 볼트에서는 여유 공간 조회를 지원하지 않습니다.",
					},
					checks,
				);
				copyBtn.disabled = false;

				resultsContainer.empty();
				const overall = resultsContainer.createDiv({
					cls: `otr-diagnostics-overall ${lastReport.overall === "pass" ? "is-pass" : "is-fail"}`,
					text: lastReport.overall === "pass" ? t("settings.diag.overallPass") : t("settings.diag.overallFail"),
				});
				const overallIcon = overall.createSpan({ cls: "otr-inline-icon" });
				setIcon(overallIcon, lastReport.overall === "pass" ? "check-circle" : "x-circle");
				overall.prepend(overallIcon);

				for (const check of lastReport.checks) {
					const row = resultsContainer.createDiv({ cls: `otr-diagnostics-row is-${check.status}` });
					const rowIcon = row.createSpan({ cls: "otr-inline-icon" });
					setIcon(rowIcon, check.status === "pass" ? "check" : check.status === "warn" ? "alert-triangle" : "x");
					row.prepend(rowIcon);
					row.createSpan({ text: check.label, cls: "otr-diagnostics-label" });
					row.createSpan({ text: check.detail, cls: "otr-diagnostics-detail" });
				}
			});
		};

		copyBtn.onclick = () => {
			if (!lastReport) return;
			const text = serializeDiagnosticReport(lastReport);
			void navigator.clipboard
				.writeText(text)
				.then(() => new Notice(t("settings.diag.copied")))
				.catch(() => new Notice(t("settings.diag.copyFailed")));
		};
	}

	private renderTranscriptionTab(containerEl: HTMLElement, vaultSettings: VaultSettings, localSettings: LocalSettings | null): void {
		// 1. 도구 준비 상태 배너 + 즉시 진단/자동 검색 버튼 (최상단)
		const readinessBanner = containerEl.createDiv({ cls: "otr-readiness-banner" });
		const readinessInfo = readinessBanner.createDiv({ cls: "otr-readiness-info" });
		readinessInfo.createDiv({ text: t("settings.readiness.title"), cls: "otr-readiness-title" });

		const pillsContainer = readinessInfo.createDiv({ cls: "otr-readiness-pills" });
		const tools: Array<{ label: string; ok: boolean }> = [
			{ label: "FFmpeg", ok: checkPathExists(localSettings?.ffmpegPath ?? "").exists },
			{ label: "whisper-cli", ok: checkPathExists(localSettings?.runtimePath ?? "").exists },
			{ label: "Model", ok: checkPathExists(localSettings?.modelPath ?? "").exists },
		];
		for (const item of tools) {
			const pill = pillsContainer.createSpan({ cls: `otr-readiness-pill ${item.ok ? "is-ready" : "is-missing"}` });
			const icon = pill.createSpan({ cls: "otr-inline-icon" });
			setIcon(icon, item.ok ? "check" : "alert-circle");
			pill.createSpan({ text: item.label });
		}

		const actionBtnGroupTop = readinessBanner.createDiv({ cls: "otr-tool-actions-group" });

		const discoverBtn = actionBtnGroupTop.createEl("button", {
			cls: "otr-tool-action-btn",
			text: t("settings.readiness.autoDetect"),
		});
		const searchIcon = discoverBtn.createSpan({ cls: "otr-inline-icon" });
		setIcon(searchIcon, "search");
		discoverBtn.prepend(searchIcon);
		discoverBtn.onclick = () => this.discoverCpuSetup();

		const testBtn = actionBtnGroupTop.createEl("button", {
			cls: "otr-tool-action-btn mod-primary",
			text: t("settings.readiness.testRun"),
		});
		const playIcon = testBtn.createSpan({ cls: "otr-inline-icon" });
		setIcon(playIcon, "play");
		testBtn.prepend(playIcon);
		testBtn.onclick = () => this.testCpuSetup();

		// 1-b. 자가 진단 패널 (3-UX-16): 1클릭 점검 + 개인정보 마스킹 리포트 복사
		this.renderDiagnosticsPanel(readinessBanner, localSettings);

		// 2. 기기 전사 도구 경로 3종 (최상단 배치하여 스크롤 없이 즉시 설정 가능)
		renderScopeHeading(containerEl, t("settings.tools.heading"), "local");

		if (!localSettings) {
			containerEl.createEl("p", {
				text: this.localSettingsError ?? "PC별 설정을 불러올 수 없습니다.",
				cls: "mod-warning",
			});
			return;
		}

		const toolsStack = containerEl.createDiv({ cls: "otr-tools-stack" });

		const renderToolCard = (options: {
			title: string;
			versionHint: string;
			filePath: string;
			accept: string;
			placeholder: string;
			onSave: (path: string) => Promise<void>;
		}) => {
			const status = checkPathExists(options.filePath);
			const card = toolsStack.createDiv({ cls: "otr-tool-card" });

			const topRow = card.createDiv({ cls: "otr-tool-card-top" });
			const leftGroup = topRow.createDiv({ cls: "otr-tool-card-left" });
			leftGroup.createSpan({ text: options.title, cls: "otr-tool-card-title" });

			const pill = leftGroup.createSpan({
				cls: `otr-status-badge ${status.exists ? "is-ready" : "is-missing"}`,
			});
			pill.createSpan({ cls: "otr-status-badge-dot" });
			pill.createSpan({ text: status.exists ? t("settings.tools.ready") : t("settings.tools.missing") });

			topRow.createSpan({ text: options.versionHint, cls: "otr-tool-card-hint font-mono-tabular" });

			const inputRow = card.createDiv({ cls: "otr-tool-card-input-row" });
			const inputEl = inputRow.createEl("input", {
				type: "text",
				cls: "otr-tool-card-input font-mono-tabular",
			});
			inputEl.value = options.filePath;
			inputEl.placeholder = options.placeholder;
			inputEl.onchange = () => {
				void options.onSave(inputEl.value.trim());
			};

			const browseBtn = inputRow.createEl("button", {
				text: t("settings.tools.browse"),
				cls: "otr-tool-browse-btn",
			});
			browseBtn.onclick = () => {
				openLocalFilePicker(options.accept, (selectedPath) => {
					void options.onSave(selectedPath).then(() => this.display());
				});
			};
		};

		// 1. Whisper runtime executable
		renderToolCard({
			title: t("settings.tools.runtimeTitle"),
			versionHint: "whisper.cpp v1.5.4+",
			filePath: localSettings.runtimePath,
			accept: ".exe",
			placeholder: "예: C:\\Tools\\whisper-cli.exe",
			onSave: (val) => this.updateLocalSettings({ runtimePath: val }),
		});

		// 2. GGML model file
		renderToolCard({
			title: t("settings.tools.modelTitle"),
			versionHint: "ggml-medium-q5_0.bin",
			filePath: localSettings.modelPath,
			accept: ".bin,.gguf",
			placeholder: "예: C:\\Models\\ggml-medium-q5_0.bin",
			onSave: (val) => this.updateLocalSettings({ modelPath: val }),
		});

		// 3. FFmpeg executable
		renderToolCard({
			title: t("settings.tools.ffmpegTitle"),
			versionHint: "ffmpeg 6.0+",
			filePath: localSettings.ffmpegPath,
			accept: ".exe",
			placeholder: "예: C:\\Tools\\ffmpeg.exe",
			onSave: (val) => this.updateLocalSettings({ ffmpegPath: val }),
		});

		// 3. 기본 전사 언어 및 모델 선택
		renderScopeHeading(containerEl, t("settings.lang.heading"), "vault");

		new Setting(containerEl)
			.setName(t("settings.lang.title"))
			.setDesc(t("settings.lang.desc"))
			.addDropdown((dropdown) =>
				dropdown
					.addOption("ko", t("settings.lang.optKo"))
					.addOption("auto", t("settings.lang.optAuto"))
					.addOption("en", t("settings.lang.optEn"))
					.setValue(vaultSettings.language)
					.onChange((value) => {
						void this.updateVaultSettings({ language: value });
					}),
			);

		// 2열 정밀 모델 셀렉터 그리드
		const modelGrid = containerEl.createDiv({ cls: "otr-model-grid" });
		const selectedModelId = vaultSettings.defaultModelSize || "medium";

		for (const m of SUPPORTED_MODELS) {
			const isSelected = m.id === selectedModelId;
			const installStatus = checkModelFileInstalled(m.id, localSettings?.modelPath);
			const isFullWidth = m.id === "large-v3";
			const shortTitle = m.label.split(" (")[0];

			const card = modelGrid.createDiv({
				cls: `otr-model-card ${isSelected ? "is-selected" : ""} ${isFullWidth ? "is-full-width" : ""}`,
			});

			const header = card.createDiv({ cls: "otr-model-card-header" });
			const titleWrap = header.createDiv({ cls: "otr-model-card-title-wrap" });
			titleWrap.createSpan({ text: shortTitle, cls: "otr-model-card-title" });
			if (m.recommended) {
				titleWrap.createSpan({ text: "권장", cls: "otr-model-rec-pill" });
			}

			const badge = header.createSpan({
				cls: `otr-status-badge ${installStatus.installed ? "is-ready" : "is-missing"}`,
			});
			badge.createSpan({ text: installStatus.installed ? "설치됨" : "미설치" });

			card.createDiv({ text: m.description, cls: "otr-model-card-desc" });

			const footer = card.createDiv({ cls: "otr-model-card-footer" });
			footer.createSpan({ text: `${m.sizeMb.toLocaleString()} MB`, cls: "otr-model-card-meta font-mono-tabular" });

			const footerRight = footer.createDiv({ cls: "otr-model-card-footer-right" });
			if (!installStatus.installed) {
				const copyBtn = footerRight.createEl("button", {
					text: "다운로드 명령 복사",
					cls: "otr-model-dl-btn",
					title: `${shortTitle} (${m.filename}) PowerShell 다운로드 명령 복사`,
				});
				copyBtn.onclick = async (e) => {
					e.stopPropagation();
					const cmd = buildModelDownloadCommand(m.id);
					await navigator.clipboard.writeText(cmd);
					new Notice(`[${shortTitle}] 다운로드 명령어가 복사되었습니다.\nPowerShell 터미널에 붙여넣어 실행하세요.`);
				};
			} else if (localSettings && localSettings.modelPath !== installStatus.resolvedPath) {
				const applyBtn = footerRight.createEl("button", {
					text: "경로 적용",
					cls: "otr-action-badge-btn",
				});
				applyBtn.onclick = async (e) => {
					e.stopPropagation();
					await this.updateLocalSettings({ modelPath: installStatus.resolvedPath });
					new Notice(`[${shortTitle}] 모델 경로가 적용되었습니다.`);
					this.display();
				};
			}
			footerRight.createSpan({ text: m.quantization, cls: "otr-model-quant-pill font-mono-tabular" });

			card.onclick = () => {
				void this.updateVaultSettings({ defaultModelSize: m.id });
				this.display();
			};
		}

		// 맞춤형 어휘 힌트 카드
		const vocabCard = containerEl.createDiv({ cls: "otr-vocab-card" });
		const vocabTop = vocabCard.createDiv({ cls: "otr-vocab-top" });
		const vocabInfo = vocabTop.createDiv();
		vocabInfo.createDiv({ text: t("settings.vocab.title"), cls: "otr-vocab-title" });
		vocabInfo.createDiv({
			text: t("settings.vocab.desc"),
			cls: "otr-vocab-desc",
		});
		vocabTop.createSpan({ text: "--prompt", cls: "otr-model-rec-pill font-mono-tabular" });

		const vocabInput = vocabCard.createEl("input", {
			type: "text",
			cls: "otr-vocab-input font-mono-tabular",
		});
		vocabInput.value = vaultSettings.vocabularyPrompt ?? "";
		vocabInput.placeholder = t("settings.vocab.placeholder");
		vocabInput.oninput = () => {
			void this.updateVaultSettings({ vocabularyPrompt: vocabInput.value.trim() });
		};
	}
}
