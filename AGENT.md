# AGENT.md — On the Record 프로젝트 에이전트 작업 규칙

이 파일은 이 저장소에서 작업하는 AI 에이전트가 **항상 참조**하는 규칙 문서다.

## 1. 프로젝트 개요

- **On the Record** (`on-the-record`): Obsidian 데스크톱 커뮤니티 플러그인 (로컬 회의록).
- GitHub: `sparklings/ontherecord`, 작업 브랜치: `develop`.
- 검증 명령: `npm run check` (tsc --noEmit), `npm test` (node --test), `npm run lint` (eslint, 경고 18개는 베이스라인으로 허용, 에러 0), `npm run build` (esbuild).

## 2. 작업 워크플로 (엄수)

TODO.md의 미완료 항목을 처리할 때 항목 하나마다 다음 순서를 지킨다:

1. **GitHub issue를 먼저 등록**한다 (`gh issue create`).
2. `develop` 브랜치에서 구현한다.
3. 테스트를 작성·실행하고 전체 검증을 통과시킨다.
4. **CHANGELOG.md에 기록**한다 (최신 날짜 섹션).
5. **TODO.md에서 해당 항목을 `[x]`로 표시**한다.
6. conventional commit으로 커밋한다. 커밋 메시지에는 `close #NN`과 아래 trailer를 포함한다:
   ```
   Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>
   ```
7. `develop`에 push한 후 issue를 코멘트와 함께 close한다.
8. **모든 작업은 한국어로 진행한다.**

## 3. Retry 규칙 (사용자 지시)

- **같은 실패 작업을 5번 이상 retry하지 않는다.** 5번 시도 후에도 실패하면 다른 방법을 시도하거나 사용자에게 보고한다.
- 존재하지 않는 파일명/경로를 추측하여 반복 검색하지 않는다. 필요하면 디렉터리를 먼저 나열한다.

## 4. PowerShell / 환경 규칙

- PowerShell 5.1 문법만 사용: `&&` 금지, `;`와 `if ($?)` 사용. Windows 역슬래시 경로 사용.
- `gh`/`git push`가 필요한 모든 PowerShell 호출은 반드시 다음으로 시작한다 (잘못된 환경 변수가 keyring 로그인을 가림):
  ```powershell
  $env:GITHUB_TOKEN=""; $env:GH_TOKEN=""
  ```
- git push/gh의 stderr는 NativeCommandError 소음을 만들지만 명령은 성공할 수 있다 — 출력의 `develop -> develop`, `✓ Closed issue` 같은 성공 신호로 확인한다.
- PowerShell에 heredoc이 없다. 인라인 스크립트는 here-string 파이프(`@' ... '@ | python -`) 또는 짧은 `python -c "..."` 사용.
- 커밋 메시지의 줄바꿈은 PowerShell 큰따옴표 문자열에서 `` `n `` 사용.

## 5. 코드 규칙

- 순수 모듈(pure module)은 Obsidian API에 의존하지 않는다 (테스트가 node --test로 직접 실행).
- 네트워크 호출은 `src/localLlmClient.ts`에서만 허용 (가드레일 테스트가 강제).
- Obsidian APIquirk:
  - `toUtf8Bytes` export 없음. `createBinary`는 ArrayBuffer를 받음.
  - `WorkspaceLeaf`에 `.state` 프로퍼티 없음 → `getActiveViewOfType(MarkdownView)` 후 `view.file.path`로 확인.
  - 표준 노트 수정 경로는 `vault.process(file, fn)`.
- 코드 변경은 정밀·완결적으로. 무관한 기존 문제는 수정하지 않는다.
- 테스트는 이 변경이 도입/수정하는 동작에 대해서만 추가한다.

## 6. 진행 상황 추적

- 세션 SQL `todos` 테이블에 항목별 issue/impl todo와 의존성을 기록한다.
- 완료 순서 (3단계): 3-UX-15 ✅, 3-SEC-02 ✅, 3-UX-16 ✅, 3-POST-02 ✅, 3-REC-12 ✅, 3-REL-01 (진행 중, issue #22).
- 남은 항목: 3-QUAL-02, 3-QUAL-03, 3-UX-14, 3-PIPE-07, 3-PIPE-08, 3-PERF-01, 3-PERF-02, 3-BASE-10, 3-GPU-01 (GPU 하드웨어 필요 — 차단 가능).