import { MarkdownView, Modal, Setting, TFile } from "obsidian";
import type { App } from "obsidian";
import { transcriptSearchPage, type TranscriptSearchMatch } from "./transcriptSearch.ts";

export class TranscriptSearchModal extends Modal {
	constructor(
		app: App,
		private readonly savedTerms: readonly string[],
		private readonly search: (query: string) => void,
	) {
		super(app);
	}

	onOpen(): void {
		this.setTitle("전사문 검색");
		this.contentEl.createEl("p", {
			text: "저장된 전사 결과의 segment에서 검색어를 찾고 해당 timestamp 위치로 이동합니다.",
		});
		const input = this.contentEl.createEl("input", {
			type: "text",
			placeholder: "검색어 입력",
		});
		input.setAttribute("list", "otr-transcript-search-terms");
		input.addEventListener("keydown", (event) => {
			if (event.key === "Enter") this.submit(input.value);
		});
		const suggestions = this.contentEl.createEl("datalist", { attr: { id: "otr-transcript-search-terms" } });
		for (const term of this.savedTerms) suggestions.createEl("option", { attr: { value: term } });

		new Setting(this.contentEl)
			.addButton((button) =>
				button
					.setButtonText("검색")
					.setCta()
					.onClick(() => this.submit(input.value)),
			)
			.addButton((button) => button.setButtonText("취소").onClick(() => this.close()));
		input.focus();
	}

	private submit(query: string): void {
		if (!query.trim()) return;
		this.close();
		this.search(query.trim());
	}
}

export class TranscriptSearchResultsModal extends Modal {
	constructor(
		app: App,
		private readonly query: string,
		private readonly matches: readonly TranscriptSearchMatch[],
		private readonly openMatch: (match: TranscriptSearchMatch) => void,
	) {
		super(app);
	}

	onOpen(): void {
		this.setTitle(`전사문 검색 결과: ${this.query}`);
		if (this.matches.length === 0) {
			this.contentEl.createEl("p", { text: "일치하는 전사 segment가 없습니다." });
			return;
		}
		const summary = this.contentEl.createEl("p", { attr: { "aria-live": "polite" } });
		let current = transcriptSearchPage(this.matches, 0);
		if (current.last === 0) {
			summary.setText(`${this.matches.length}개 segment에서 찾았습니다.`);
			this.renderRows(this.contentEl, current.rows);
			return;
		}

		const controls = this.contentEl.createDiv();
		const first = controls.createEl("button", { text: "처음" });
		const previous = controls.createEl("button", { text: "이전" });
		const next = controls.createEl("button", { text: "다음" });
		const last = controls.createEl("button", { text: "마지막" });
		const results = this.contentEl.createDiv();

		const show = (index: number) => {
			current = transcriptSearchPage(this.matches, index);
			const { page, last: lastPage, start, rows } = current;
			first.disabled = previous.disabled = page === 0;
			last.disabled = next.disabled = page === lastPage;
			summary.setText(`검색 결과 ${this.matches.length}개 중 ${start + 1}–${start + rows.length}번째`);
			results.empty();
			this.renderRows(results, rows);
		};
		first.addEventListener("click", () => show(0));
		previous.addEventListener("click", () => show(current.page - 1));
		next.addEventListener("click", () => show(current.page + 1));
		last.addEventListener("click", () => show(current.last));
		show(0);
	}

	onClose(): void {
		this.contentEl.empty();
	}

	private renderRows(container: HTMLElement, matches: readonly TranscriptSearchMatch[]): void {
		for (const match of matches) {
			new Setting(container)
				.setName(`${match.notePath} · ${match.timestamp}`)
				.setDesc(`${match.audioPath}\n${match.text}`)
				.addButton((button) =>
					button.setButtonText("열기").onClick(() => {
						this.close();
						this.openMatch(match);
					}),
				);
		}
	}
}

export async function openTranscriptMatch(app: App, match: TranscriptSearchMatch): Promise<void> {
	const file = app.vault.getAbstractFileByPath(match.notePath);
	if (!(file instanceof TFile)) throw new Error(`검색 결과 노트를 찾을 수 없습니다: ${match.notePath}`);

	const leaf = app.workspace.getLeaf(false);
	await leaf.openFile(file);
	if (!(leaf.view instanceof MarkdownView)) {
		throw new Error(`검색 결과 노트를 Markdown 편집기로 열지 못했습니다: ${match.notePath}`);
	}
	const position = { line: match.line, ch: 0 };
	leaf.view.editor.setCursor(position);
	leaf.view.editor.scrollIntoView({ from: position, to: position }, true);
}
