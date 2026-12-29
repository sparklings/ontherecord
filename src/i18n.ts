export type SupportedLocale = "en" | "ko";

export const DEFAULT_LOCALE: SupportedLocale = "en";

export interface TranslationDict {
	// Commands
	"cmd.startRecording": string;
	"cmd.stopRecording": string;
	"cmd.createMeetingAndRecord": string;
	"cmd.toggleRecording": string;
	"cmd.quickMarkImportant": string;
	"cmd.renameSpeakers": string;
	"cmd.openSidebarPanel": string;
	"cmd.selectAudioFile": string;
	"cmd.previewSampleResult": string;
	"cmd.transcribeAudioInsert": string;
	"cmd.searchTranscripts": string;
	"cmd.recalculateRecordings": string;
	"cmd.checkOrphanAudio": string;
	"cmd.summarizeTranscript": string;

	// Status Bar
	"status.recording": string;
	"status.transcribing": string;
	"status.idle": string;
	"status.queued": string;

	// Notices
	"notice.recordingStarted": string;
	"notice.recordingStopped": string;
	"notice.transcriptionComplete": string;
	"notice.recalculateComplete": string;
	"notice.recalculateEmpty": string;
	"notice.orphanEmpty": string;
	"notice.orphanDetected": string;
	"notice.setupCopied": string;
		// Orphan Audio Modal
		"orphanAudioModal.noOrphans": string;
		"orphanAudioModal.attach": string;
		"orphanAudioModal.connecting": string;
		"orphanAudioModal.attached": string;
		"orphanAudioModal.error": string;
		// Speaker Rename Modal
		"speakerRenameModal.noSpeakers": string;
		"speakerRenameModal.replaceSpeakers": string;
		// Transcript Search Modal
		"transcriptSearchModal.searchPlaceholder": string;
		"transcriptSearchModal.searchDescription": string;
		// CPU Runtime Discovery Modal
		"cpuRuntimeDiscoveryModal.searching": string;
		"cpuRuntimeDiscoveryModal.found": string;
		"cpuRuntimeDiscoveryModal.noTools": string;
		// Additional orphan audio modal keys
		"orphanAudioModal.searching": string;
		"orphanAudioModal.found": string;
		"orphanAudioModal.noTools": string;
		// Additional speaker rename modal keys
		"speakerRenameModal.searching": string;
		"speakerRenameModal.found": string;
		"speakerRenameModal.noTools": string;
		// Additional transcript search modal keys
		"transcriptSearchModal.searching": string;
		"transcriptSearchModal.found": string;
		"transcriptSearchModal.noTools": string;
		// CPU Runtime Discovery Modal additional keys
		"cpuRuntimeDiscoveryModal.rejection": string;
		"cpuRuntimeDiscoveryModal.moreRejections": string;

	// Settings Headings
	"settings.heading.recording": string;
	"settings.heading.transcription": string;
	"settings.heading.localTools": string;
	"settings.heading.setupHelper": string;
	"settings.heading.gpuAcceleration": string;
	"settings.gpuBackend.name": string;
	"settings.gpuBackend.desc": string;
	"settings.gpuLayers.name": string;
	"settings.gpuLayers.desc": string;
	"settings.gpuDeviceId.name": string;
	"settings.gpuDeviceId.desc": string;

	// Settings UI - Readiness & Scope
	"settings.readiness.title": string;
	"settings.readiness.autoDetect": string;
	"settings.readiness.testRun": string;

	// Settings UI - Self-Diagnostics (3-UX-16)
	"settings.diag.heading": string;
	"settings.diag.run": string;
	"settings.diag.copyReport": string;
	"settings.diag.copied": string;
	"settings.diag.copyFailed": string;
	"settings.diag.overallPass": string;
	"settings.diag.overallFail": string;
	"settings.scope.local": string;
	"settings.scope.vault": string;

	// Settings UI - Hero & Tabs & Footer
	"settings.hero.desc": string;
	"settings.hero.guide": string;
	"settings.tab.transcription": string;
	"settings.tab.workflow": string;
	"settings.footer.ready": string;
	"settings.footer.needsConfig": string;
	"settings.footer.wiki": string;

	// Settings UI - Tools & Status
	"settings.tools.heading": string;
	"settings.tools.runtimeTitle": string;
	"settings.tools.modelTitle": string;
	"settings.tools.ffmpegTitle": string;
	"settings.tools.ready": string;
	"settings.tools.missing": string;
	"settings.tools.browse": string;

	// Settings UI - Language & Vocabulary
	"settings.lang.heading": string;
	"settings.lang.title": string;
	"settings.lang.desc": string;
	"settings.lang.optKo": string;
	"settings.lang.optAuto": string;
	"settings.lang.optEn": string;
	"settings.vocab.title": string;
	"settings.vocab.desc": string;
	"settings.vocab.placeholder": string;

	// Settings UI - Summary Templates (3-POST-02)
	"settings.summaryTpl.title": string;
	"settings.summaryTpl.desc": string;
	"settings.summaryTpl.add": string;
	"settings.summaryTpl.addPromptName": string;
	"settings.summaryTpl.addPromptBody": string;
	"settings.summaryTpl.added": string;
	"settings.summaryTpl.removed": string;
	"settings.summaryTpl.delete": string;
	"settings.summaryTpl.customBadge": string;

	// Settings UI - Workflow Tab
	"settings.wf.heading": string;
	"settings.wf.startMode.title": string;
	"settings.wf.startMode.desc": string;
	"settings.wf.startMode.auto": string;
	"settings.wf.startMode.manual": string;
	"settings.wf.notif.title": string;
	"settings.wf.notif.desc": string;
	"settings.wf.folder.title": string;
	"settings.wf.folder.desc": string;
	"settings.wf.folder.placeholder": string;
	"settings.wf.template.title": string;
	"settings.wf.template.desc": string;
	"settings.wf.template.placeholder": string;
	"settings.wf.tabClose.title": string;
	"settings.wf.tabClose.desc": string;
	"settings.wf.tabClose.stop": string;
	"settings.wf.tabClose.ignore": string;
	"settings.wf.autoTranscribe.title": string;
	"settings.wf.autoTranscribe.desc": string;
	"settings.wf.insertMode.title": string;
	"settings.wf.insertMode.desc": string;
	"settings.wf.insertMode.auto": string;
	"settings.wf.insertMode.review": string;
	"settings.wf.stabilization.title": string;
	"settings.wf.stabilization.desc": string;
}

export const translations: Record<SupportedLocale, TranslationDict> = {
	en: {
		"cmd.startRecording": "Start voice recording in active note",
		"cmd.stopRecording": "Stop voice recording",
		"cmd.createMeetingAndRecord": "Create new meeting note and start voice recording",
		"cmd.toggleRecording": "Toggle pause / resume voice recording",
		"cmd.quickMarkImportant": "Quick-mark important agenda item with timestamp",
		"cmd.renameSpeakers": "Batch rename speaker labels in the active note",
		"cmd.openSidebarPanel": "Open meeting notes sidebar panel",
		"cmd.selectAudioFile": "Select audio file to transcribe",
		"cmd.previewSampleResult": "Preview sample transcription",
		"cmd.transcribeAudioInsert": "Transcribe audio and insert result",
		"cmd.searchTranscripts": "Search transcripts",
		"cmd.recalculateRecordings": "Recalculate recording metadata for this note",
		"cmd.checkOrphanAudio": "Check orphan audio recordings",
		"cmd.summarizeTranscript": "Generate local AI summary for active note",

		"status.recording": "🔴 {time} {name}",
		"status.transcribing": "🎙️ Transcribing [{percent}%]: {file}",
		"status.idle": "No ongoing transcription tasks.",
		"status.queued": "{count} recordings waiting in queue.",

		"notice.recordingStarted": "Voice recording started.",
		"notice.recordingStopped": "Voice recording stopped and attached to note.",
		"notice.transcriptionComplete": "Transcription completed and inserted into note.",
		"notice.recalculateComplete": "Recalculation complete: {count} recordings (Total: {time} · {size} MB)",
		"notice.recalculateEmpty": "No recording entries found in this note.",
		"notice.orphanEmpty": "No orphan audio files found. All recordings are linked.",
		"notice.orphanDetected": "Detected unfinished recording session from previous crash.\nTarget note: {note}",
		"notice.setupCopied": "Setup command copied to clipboard.\nPaste and run in your PowerShell terminal.",
				// Orphan Audio Modal (en)
				"orphanAudioModal.noOrphans": "No orphan audio files found. All audio is properly connected.",
				"orphanAudioModal.attach": "Connect orphan audio files to note",
				"orphanAudioModal.connecting": "Connecting...",
				"orphanAudioModal.attached": "'{name}' file attached to '{file}'.",
				"orphanAudioModal.error": "Connection failed: {error}",
				// Speaker Rename Modal (en)
				"speakerRenameModal.noSpeakers": "No speaker labels [speaker N] found in this note.",
				"speakerRenameModal.replaceSpeakers": "{count} speaker labels replaced.",
				// Transcript Search Modal (en)
				"transcriptSearchModal.searchPlaceholder": "Enter search term...",
				"transcriptSearchModal.searchDescription": "Search for a search term in the saved transcript segments and move to the corresponding timestamp.",
				// CPU Runtime Discovery Modal (en)
				"cpuRuntimeDiscoveryModal.searching": "Searching only known local install folders, no installation or file changes will be made.",
				"cpuRuntimeDiscoveryModal.found": "Checked {count} runtime candidates and {count2} model candidates, found {count3} combinations matching the target version and SHA-256. Check the combination to apply and press the [Apply selected combination to settings] button to register all at once.",
				"cpuRuntimeDiscoveryModal.noTools": "No verified combinations found. Enter the path in settings or place tools in the search folder and search again.",
				// Additional orphan audio modal keys (en)
				"orphanAudioModal.searching": "Searching only known local install folders, no installation or file changes will be made.",
				"orphanAudioModal.found": "Found {count} orphan files.",
				"orphanAudioModal.noTools": "No orphan audio files found.",
				// Additional speaker rename modal keys (en)
				"speakerRenameModal.searching": "Searching...",
				"speakerRenameModal.found": "Found {count} speaker labels.",
				"speakerRenameModal.noTools": "No speaker labels found.",
				// Additional transcript search modal keys (en)
				"transcriptSearchModal.searching": "Searching...",
				"transcriptSearchModal.found": "Found in {count} segments.",
				"transcriptSearchModal.noTools": "No matching transcript segments found.",
				// CPU Runtime Discovery Modal additional keys (en)
				"cpuRuntimeDiscoveryModal.rejection": "Verification excluded: {rejection}",
				"cpuRuntimeDiscoveryModal.moreRejections": "The verification failure of {count} other candidates was omitted.",

		"settings.heading.recording": "Voice Recording & Session Lifecycle",
		"settings.heading.transcription": "Speech-to-Text Transcription",
		"settings.heading.localTools": "Local Machine Tools & Status",
		"settings.heading.setupHelper": "One-Click Setup Helper",
		"settings.heading.gpuAcceleration": "Hardware & GPU Acceleration",
		"settings.gpuBackend.name": "GPU Acceleration Backend",
		"settings.gpuBackend.desc": "Select acceleration backend for whisper.cpp (Auto, CPU, NVIDIA CUDA, Vulkan, OpenVINO).",
		"settings.gpuLayers.name": "GPU Offload Layers (-ngl)",
		"settings.gpuLayers.desc": "Number of model layers to offload to GPU VRAM (0: CPU only, 99: full model offload).",
		"settings.gpuDeviceId.name": "GPU Device Index (-dev)",
		"settings.gpuDeviceId.desc": "Target GPU device ID when multiple GPUs are installed (default: 0).",

		"settings.readiness.title": "Tool Readiness",
		"settings.readiness.autoDetect": "Auto-detect Tools",
		"settings.readiness.testRun": "Test Run",
		"settings.diag.heading": "Self-Diagnostics",
		"settings.diag.run": "Run Diagnostics",
		"settings.diag.copyReport": "Copy Diagnostic Report",
		"settings.diag.copied": "Diagnostic report copied to clipboard.",
		"settings.diag.copyFailed": "Failed to copy the diagnostic report.",
		"settings.diag.overallPass": "All checks passed",
		"settings.diag.overallFail": "Issues found — see report",
		"settings.scope.local": "This PC only",
		"settings.scope.vault": "Vault Synced",

		"settings.hero.desc": "Local speech-to-text meeting transcription powered by whisper.cpp",
		"settings.hero.guide": "View Guide",
		"settings.tab.transcription": "Transcription & Tools",
		"settings.tab.workflow": "Recording & Workflow",
		"settings.footer.ready": "Offline Engine: Ready (FFmpeg · whisper-cli · Model)",
		"settings.footer.needsConfig": "Offline Engine: Tool path setup required",
		"settings.footer.wiki": "Docs (Wiki)",

		"settings.tools.heading": "Device Transcription Tools",
		"settings.tools.runtimeTitle": "Whisper Runtime Executable",
		"settings.tools.modelTitle": "Speech Model File (GGML)",
		"settings.tools.ffmpegTitle": "FFmpeg Executable",
		"settings.tools.ready": "Ready",
		"settings.tools.missing": "Missing",
		"settings.tools.browse": "Browse...",

		"settings.lang.heading": "Language & Model Settings",
		"settings.lang.title": "Default Transcription Language",
		"settings.lang.desc": "Setting to a specific language prevents multilingual hallucinations during silent intervals.",
		"settings.lang.optKo": "Korean (ko)",
		"settings.lang.optAuto": "Auto-detect",
		"settings.lang.optEn": "English (en)",
		"settings.vocab.title": "Custom Vocabulary Prompt",
		"settings.vocab.desc": "Comma-separated technical terms or proper nouns to improve recognition accuracy.",
		"settings.vocab.placeholder": "API, Obsidian, Whisper, Docker, TypeScript, Markdown",

		"settings.summaryTpl.title": "LLM Summary Template",
		"settings.summaryTpl.desc": "Choose the prompt template used for local AI meeting summaries. Built-in presets cover common meeting types; add your own custom template.",
		"settings.summaryTpl.add": "Add custom template",
		"settings.summaryTpl.addPromptName": "Enter a name for the new summary template:",
		"settings.summaryTpl.addPromptBody": "Enter the template body in Markdown (section structure and instructions for the LLM):",
		"settings.summaryTpl.added": "Custom summary template added.",
		"settings.summaryTpl.removed": "Custom summary template removed.",
		"settings.summaryTpl.delete": "Delete template",
		"settings.summaryTpl.customBadge": "Custom",

		"settings.wf.heading": "Meeting Notes & Recording Workflow",
		"settings.wf.startMode.title": "Recording Start Trigger",
		"settings.wf.startMode.desc": "Choose whether to automatically start recording when creating a new meeting note.",
		"settings.wf.startMode.auto": "Auto-start on new meeting note (Recommended)",
		"settings.wf.startMode.manual": "Manual start via hotkey or button",
		"settings.wf.notif.title": "Recording Start Popup Notification",
		"settings.wf.notif.desc": "Show a brief notification popup at top right when recording starts.",
		"settings.wf.folder.title": "Meeting Notes Storage Folder",
		"settings.wf.folder.desc": "The auto-record rule applies only to new Markdown documents created under this folder.",
		"settings.wf.folder.placeholder": "e.g., Meetings or Notes",
		"settings.wf.template.title": "Default Meeting Note Template",
		"settings.wf.template.desc": "Path to the template Markdown file applied to new meeting notes (e.g., Templates/Meeting.md). Supports {{date}}, {{time}}, {{title}} variables.",
		"settings.wf.template.placeholder": "e.g., Templates/Meeting Note.md",
		"settings.wf.tabClose.title": "Action on Tab Close While Recording",
		"settings.wf.tabClose.desc": "Safety policy to prevent audio loss if the note tab is closed during recording.",
		"settings.wf.tabClose.stop": "Safely stop and attach audio (Recommended)",
		"settings.wf.tabClose.ignore": "Continue recording in background",
		"settings.wf.autoTranscribe.title": "Auto-transcribe on Recording Stop",
		"settings.wf.autoTranscribe.desc": "Automatically enqueue audio for local transcription when recording is stopped.",
		"settings.wf.insertMode.title": "Transcript Insertion Method",
		"settings.wf.insertMode.desc": "Choose how completed transcriptions are inserted into your note.",
		"settings.wf.insertMode.auto": "Auto-insert below audio embed (Recommended)",
		"settings.wf.insertMode.review": "Review and approve in preview modal",
		"settings.wf.stabilization.title": "Audio File Write Stabilization Wait (Seconds)",
		"settings.wf.stabilization.desc": "Seconds to wait after recording stops to ensure the audio writer has completely finished (Default: 5s).",
	},
	ko: {
		"cmd.startRecording": "현재 활성 노트에서 음성 녹음 시작",
		"cmd.stopRecording": "음성 녹음 중지",
		"cmd.createMeetingAndRecord": "새 회의록 작성 및 음성 녹음 시작 (원클릭)",
		"cmd.toggleRecording": "음성 녹음 일시정지 / 계속하기 토글",
		"cmd.quickMarkImportant": "중요 안건 타임스탬프 퀵 마킹",
		"cmd.renameSpeakers": "화자 라벨 일괄 치환(실제 참여자 인명으로 변경)",
		"cmd.openSidebarPanel": "오른쪽 사이드바 회의록 제어 패널 열기",
		"cmd.selectAudioFile": "전사할 오디오 파일 선택",
		"cmd.previewSampleResult": "샘플 전사 결과 미리보기 시험",
		"cmd.transcribeAudioInsert": "오디오 전사 및 결과 삽입",
		"cmd.searchTranscripts": "전사문 검색",
		"cmd.recalculateRecordings": "이 노트 녹음 정보 재계산",
		"cmd.checkOrphanAudio": "고아 녹음 파일 점검",
		"cmd.summarizeTranscript": "현재 활성 노트 전사문 로컬 AI 요약 생성",

		"status.recording": "🔴 {time} {name}",
		"status.transcribing": "🎙️ 전사 중 [{percent}%]: {file}",
		"status.idle": "현재 진행 중인 전사 작업이 없습니다.",
		"status.queued": "대기열에 {count}개 파일이 대기 중입니다.",

		"notice.recordingStarted": "음성 녹음을 시작합니다.",
		"notice.recordingStopped": "음성 녹음이 안전하게 중지되고 노트에 연결되었습니다.",
		"notice.transcriptionComplete": "전사가 완료되어 노트에 자동 반영되었습니다.",
		"notice.recalculateComplete": "녹음 정보 재계산 완료: 총 {count}개 녹음 (소요: {time} · {size} MB)",
		"notice.recalculateEmpty": "이 노트에서 녹음 정보를 찾을 수 없습니다.",
		"notice.orphanEmpty": "어떤 노트에도 연결되지 않은 고아 녹음 파일이 없습니다.",
		"notice.orphanDetected": "비정상 종료된 녹음 세션 감지\n대상 노트: {note}",
		"notice.setupCopied": "외부 도구 자동 셋업 명령어가 클립보드에 복사되었습니다.\nPowerShell 터미널을 열고 붙여넣어 실행하세요.",
				// Orphan Audio Modal (ko)
				"orphanAudioModal.noOrphans": "어떤 노트에도 연결되지 않은 고아 녹음 파일이 없습니다. 모든 오디오가 정상 연결되어 있습니다.",
				"orphanAudioModal.attach": "노트에 연결되지 않은 녹음 파일을 연결합니다",
				"orphanAudioModal.connecting": "연결 중...",
				"orphanAudioModal.attached": "'{name}' 파일이 '{file}'에 연결되었습니다.",
				"orphanAudioModal.error": "연결 실패: {error}",
				// Speaker Rename Modal (ko)
				"speakerRenameModal.noSpeakers": "이 노트에서 치환할 [화자 n] 라벨을 찾지 못했습니다.",
				"speakerRenameModal.replaceSpeakers": "{count}개의 화자 라벨을 치환했습니다.",
				// Transcript Search Modal (ko)
				"transcriptSearchModal.searchPlaceholder": "검색어를 입력하세요...",
				"transcriptSearchModal.searchDescription": "저장된 전사 결과의 segment에서 검색어를 찾고 해당 timestamp 위치로 이동합니다.",
				// CPU Runtime Discovery Modal (ko)
				"cpuRuntimeDiscoveryModal.searching": "알려진 로컬 설치 폴더만 검색하고, 설치나 파일 변경은 하지 않습니다.",
				"cpuRuntimeDiscoveryModal.found": "런타임 후보 {count}개, 모델 후보 {count2}개를 확인해 기준 버전과 SHA-256이 일치하는 조합 {count3}개를 찾았습니다. 적용할 조합을 체크한 후 하단의 [선택한 조합 설정에 적용] 버튼을 눌러 일괄 등록하세요.",
				"cpuRuntimeDiscoveryModal.noTools": "전체 선택",
				// Additional orphan audio modal keys (ko)
				"orphanAudioModal.searching": "알려진 로컬 설치 폴더만 검색하고, 설치나 파일 변경은 하지 않습니다.",
				"orphanAudioModal.found": "발견된 고아 파일 {count}개",
				"orphanAudioModal.noTools": "고아 녹음 파일이 없습니다.",
				// Additional speaker rename modal keys (ko)
				"speakerRenameModal.searching": "검색 중...",
				"speakerRenameModal.found": "화자 라벨 {count}개를 찾았습니다.",
				"speakerRenameModal.noTools": "선택 해제",
				// Additional transcript search modal keys (ko)
				"transcriptSearchModal.searching": "검색 중...",
				"transcriptSearchModal.found": "찾은 segment {count}개",
				"transcriptSearchModal.noTools": "일치하는 전사 segment가 없습니다.",
				// CPU Runtime Discovery Modal additional keys (ko)
				"cpuRuntimeDiscoveryModal.rejection": "검증에서 제외: {rejection}",
				"cpuRuntimeDiscoveryModal.moreRejections": "그 외 {count}개 후보의 검증 실패는 생략했습니다.",

		"settings.heading.recording": "음성 녹음 및 세션 라이프사이클",
		"settings.heading.transcription": "음성 전사 파이프라인",
		"settings.heading.localTools": "이 기기의 CPU 전사 도구 경로 및 상태",
		"settings.heading.setupHelper": "원클릭 도구 자동 셋업 스크립트 (Setup Helper)",
		"settings.heading.gpuAcceleration": "하드웨어 및 GPU 가속 설정",
		"settings.gpuBackend.name": "GPU 가속 백엔드",
		"settings.gpuBackend.desc": "whisper.cpp 추론 가속 백엔드를 선택합니다 (자동 감지, CPU 전용, NVIDIA CUDA, Vulkan, OpenVINO).",
		"settings.gpuLayers.name": "GPU 오프로드 레이어 수 (-ngl)",
		"settings.gpuLayers.desc": "GPU VRAM에 오프로드할 신경망 레이어 수입니다 (0: CPU 전용, 99: 모델 전체 오프로드).",
		"settings.gpuDeviceId.name": "GPU 장치 번호 (-dev)",
		"settings.gpuDeviceId.desc": "여러 GPU가 장착된 경우 연산에 사용할 GPU 인덱스 번호입니다 (기본값: 0).",

		"settings.readiness.title": "도구 준비 상태",
		"settings.readiness.autoDetect": "도구 자동 검색",
		"settings.readiness.testRun": "시험 전사 실행",
		"settings.diag.heading": "자가 진단",
		"settings.diag.run": "자가 진단 실행",
		"settings.diag.copyReport": "진단 리포트 복사",
		"settings.diag.copied": "진단 리포트가 클립보드에 복사되었습니다.",
		"settings.diag.copyFailed": "진단 리포트 복사에 실패했습니다.",
		"settings.diag.overallPass": "모든 점검 통과",
		"settings.diag.overallFail": "문제 발견 — 리포트 참조",
		"settings.scope.local": "이 PC 전용",
		"settings.scope.vault": "Vault 동기화",

		"settings.hero.desc": "Obsidian 로컬 음성 녹음 및 whisper.cpp 회의록 전사",
		"settings.hero.guide": "가이드 보기",
		"settings.tab.transcription": "전사 & 도구 설정",
		"settings.tab.workflow": "녹음 & 워크플로",
		"settings.footer.ready": "오프라인 엔진 상태: 정상 준비됨 (FFmpeg · whisper-cli · Model)",
		"settings.footer.needsConfig": "오프라인 엔진 상태: 도구 경로 설정 필요",
		"settings.footer.wiki": "문서 (Wiki)",

		"settings.tools.heading": "기기 전사 도구 경로",
		"settings.tools.runtimeTitle": "Whisper 런타임 실행 파일",
		"settings.tools.modelTitle": "음성인식 모델 파일 (GGML)",
		"settings.tools.ffmpegTitle": "FFmpeg 실행 파일",
		"settings.tools.ready": "준비 완료",
		"settings.tools.missing": "미설치",
		"settings.tools.browse": "찾아보기...",

		"settings.lang.heading": "전사 언어 및 모델 설정",
		"settings.lang.title": "기본 전사 언어",
		"settings.lang.desc": "한국어 회의의 경우 '한국어'로 고정하면 잡음 구간에서의 외국어 환각을 차단합니다.",
		"settings.lang.optKo": "한국어 (권장)",
		"settings.lang.optAuto": "다국어 자동 감지",
		"settings.lang.optEn": "영어",
		"settings.vocab.title": "맞춤형 어휘 힌트",
		"settings.vocab.desc": "한영 혼용 IT 전문용어나 고유명사를 쉼표로 구분해 입력하면 오인식을 줄일 수 있습니다.",
		"settings.vocab.placeholder": "API, Obsidian, Whisper, Docker, TypeScript, Markdown",

		"settings.summaryTpl.title": "LLM 요약 템플릿",
		"settings.summaryTpl.desc": "로컬 AI 회의 요약에 사용될 프롬프트 템플릿을 선택하세요. 회의 유형별 내장 프리셋과 직접 작성하는 커스텀 템플릿을 지원합니다.",
		"settings.summaryTpl.add": "커스텀 템플릿 추가",
		"settings.summaryTpl.addPromptName": "새 요약 템플릿의 이름을 입력하세요:",
		"settings.summaryTpl.addPromptBody": "템플릿 본문(마크다운 섹션 구조와 LLM 지시문)을 입력하세요:",
		"settings.summaryTpl.added": "커스텀 요약 템플릿이 추가되었습니다.",
		"settings.summaryTpl.removed": "커스텀 요약 템플릿이 삭제되었습니다.",
		"settings.summaryTpl.delete": "템플릿 삭제",
		"settings.summaryTpl.customBadge": "커스텀",

		"settings.wf.heading": "회의록 및 녹음 워크플로",
		"settings.wf.startMode.title": "회의록 작성 시 녹음 시작 방식",
		"settings.wf.startMode.desc": "새 회의록 작성 시 자동으로 음성 녹음을 시작할지 선택합니다.",
		"settings.wf.startMode.auto": "새 회의록 작성 시 자동 시작 (권장)",
		"settings.wf.startMode.manual": "단축키 또는 버튼으로 수동 시작",
		"settings.wf.notif.title": "녹음 시작 안내 알림 표시",
		"settings.wf.notif.desc": "녹음이 시작될 때 우측 상단에 팝업 알림을 표시합니다.",
		"settings.wf.folder.title": "회의록 Markdown 노트 보관 폴더",
		"settings.wf.folder.desc": "이 폴더 하위에 새 Markdown 문서를 생성했을 때만 녹음 시작 규칙을 적용합니다.",
		"settings.wf.folder.placeholder": "예: Meetings 또는 회의록",
		"settings.wf.template.title": "새 회의록 기본 템플릿",
		"settings.wf.template.desc": "새 회의록 작성 시 본문에 적용할 템플릿 Markdown 파일의 경로입니다 (예: Templates/Meeting.md). {{date}}, {{time}}, {{title}} 변수를 지원합니다.",
		"settings.wf.template.placeholder": "예: Templates/회의록 템플릿.md",
		"settings.wf.tabClose.title": "녹음 중 문서 탭 닫힘 시 동작",
		"settings.wf.tabClose.desc": "녹음 중인 탭이 닫혔을 때 녹음 파일 유실을 방지하는 안전 정책입니다.",
		"settings.wf.tabClose.stop": "녹음 안전 중지 후 자동 연결 (권장)",
		"settings.wf.tabClose.ignore": "녹음 계속 진행 (백그라운드)",
		"settings.wf.autoTranscribe.title": "녹음 종료 후 자동 전사 시작",
		"settings.wf.autoTranscribe.desc": "녹음이 중지되면 백그라운드 큐로 넘겨 자동으로 텍스트 변환을 개시합니다.",
		"settings.wf.insertMode.title": "전사 결과 노트 반영 방식",
		"settings.wf.insertMode.desc": "전사 완료 시 노트 본문에 반영하는 절차를 지정합니다.",
		"settings.wf.insertMode.auto": "오디오 임베드 아래 자동 삽입 (권장)",
		"settings.wf.insertMode.review": "미리보기 모달로 검토 후 승인 삽입",
		"settings.wf.stabilization.title": "오디오 저장 완료 대기 시간 (초)",
		"settings.wf.stabilization.desc": "녹음기가 파일 쓰기를 완전히 마칠 때까지 대기하는 시간입니다 (기본값: 5초).",
	},
};

/**
 * 현재 환경의 로케일을 감지하거나 지정된 로케일을 반환한다.
 */
export function getCurrentLocale(): SupportedLocale {
	try {
		// 1. Obsidian 전역 moment 로케일 감지 (가장 정확한 앱 설정)
		if (typeof window !== "undefined") {
			const win = window as unknown as { moment?: { locale?: () => string }; i18next?: { language?: string } };
			const momentLocale = win.moment?.locale?.();
			if (momentLocale && momentLocale.toLowerCase().startsWith("ko")) {
				return "ko";
			}
			const i18nLang = win.i18next?.language;
			if (i18nLang && i18nLang.toLowerCase().startsWith("ko")) {
				return "ko";
			}
		}

		// 2. 시스템 및 브라우저 기본 로케일 확인
		if (typeof navigator !== "undefined" && navigator.language) {
			if (navigator.language.toLowerCase().startsWith("ko")) {
				return "ko";
			}
		}
	} catch {
		// 접근 불가 환경
	}
	return "en";
}

/**
 * 지정된 키에 대한 번역 문자열을 반환하며, 템플릿 변수 치환을 지원한다 (3-PIPE-04).
 */
export function t(
	key: keyof TranslationDict,
	params?: Record<string, string | number>,
	locale: SupportedLocale = getCurrentLocale(),
): string {
	const dict = translations[locale] ?? translations[DEFAULT_LOCALE];
	let text: string = dict[key] ?? translations[DEFAULT_LOCALE][key] ?? key;

	if (params) {
		for (const [k, v] of Object.entries(params)) {
			text = text.replace(new RegExp(`\\{${k}\\}`, "g"), String(v));
		}
	}

	return text;
}
