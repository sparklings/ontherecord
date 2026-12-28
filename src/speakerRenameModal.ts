import { App, Modal, Notice } from "obsidian";
import {
	buildSpeakerRenamePreview,
	listSpeakerTokens,
	normalizeSpeakerMappings,
	renameSpeakersInContent,
	type SpeakerRenameMapping,
} from "./speakerDiarization.ts";

/**
 * 3-QUAL-02: 화자 라벨([화자 N])을 실제 참여자 인명으로 일괄 치환하는 미리보기 모달.
 * 순수 로직은 src/speakerDiarization.ts에 위임하고, 이 모달은 UI 어댑터다.
 */
export class SpeakerRenameModal extends Modal {
	private readonly file: import("obsidian").TFile;
	private readonly tokens: string[];
	private readonly inputs = new Map<string, HTMLInputElement>();
	private readonly counts = new Map<string, number>();
	private readonly onApplied: () => void;

	constructor(app: App, file: import("obsidian").TFile, content: string, onApplied: () => void) {
		super(app);
		this.file = file;
		this.tokens = listSpeakerTokens(content);
		this.onApplied = onApplied;
		for (const token of this.tokens) {
			this.counts.set(token, content.split(token).length - 1);
		}
	}

	onOpen(): void {
		const { contentEl } = this;
		contentEl.empty();
		contentEl.createEl("h3", { text: "화자 라벨 일괄 치환" });
		if (this.tokens.length === 0) {
			contentEl.createEl("p", { text: "이 노트에서 치환할 [화자 n] 라벨을 찾지 못했습니다." });
			return;
		}

		const list = contentEl.createDiv();
		for (const token of this.tokens) {
			const row = list.createDiv({ cls: "otr-speaker-rename-row" });
			row.createSpan({ text: `${token} (${this.counts.get(token) ?? 0}회) → ` });
			const input = row.createEl("input", {
				type: "text",
				attr: { placeholder: "실제 참여자 이름", "aria-label": `${token} 치환명` },
			});
			this.inputs.set(token, input);
		}

		const previewEl = contentEl.createEl("pre", { cls: "otr-speaker-rename-preview" });
		const updatePreview = (): void => {
			const mappings = this.collectMappings();
			if (mappings.length === 0) {
				previewEl.setText("미리보기: 치환할 이름을 입력하세요.");
				return;
			}
			void this.app.vault.read(this.file).then((content) => {
				const previews = buildSpeakerRenamePreview(content, mappings);
				const lines = previews.map((p) => `${p.token} → ${mappings.find((m) => m.token === p.token)?.name ?? ""} (${p.count}회)`);
				previewEl.setText(`미리보기:\n${lines.join("\n")}`);
			});
		};
		for (const input of this.inputs.values()) {
			input.addEventListener("input", updatePreview);
		}
		updatePreview();

		const buttonRow = contentEl.createDiv();
		const applyButton = buttonRow.createEl("button", { text: "치환 적용", cls: "mod-cta" });
		applyButton.addEventListener("click", () => {
			void this.apply();
		});
		const cancelButton = buttonRow.createEl("button", { text: "취소" });
		cancelButton.addEventListener("click", () => this.close());
	}

	private collectMappings(): SpeakerRenameMapping[] {
		const mappings: SpeakerRenameMapping[] = [];
		for (const [token, input] of this.inputs) {
			mappings.push({ token, name: input.value });
		}
		return normalizeSpeakerMappings(mappings);
	}

	private async apply(): Promise<void> {
		const mappings = this.collectMappings();
		if (mappings.length === 0) {
			new Notice("치환할 이름을 입력하세요.");
			return;
		}
		try {
			await this.app.vault.process(this.file, (content) => renameSpeakersInContent(content, mappings));
			const total = mappings.reduce((sum, m) => sum + (this.counts.get(m.token) ?? 0), 0);
			new Notice(`화자 라벨 ${total}건을 치환했습니다.`);
			this.onApplied();
			this.close();
		} catch (error: unknown) {
			const msg = error instanceof Error ? error.message : String(error);
			new Notice(`[On the Record] 화자 치환 실패: ${msg}`);
		}
	}

	onClose(): void {
		this.contentEl.empty();
	}
}