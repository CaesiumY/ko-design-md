# ko-design-md

한국 브랜드의 디자인 언어를 DESIGN.md 문서(`services/{slug}.md`)로 정리한 오픈 카탈로그.
TanStack Start 사이트(getdesign.kr)가 이를 서빙하고, `/design-md` 스킬이 새 항목 온보딩 파이프라인을 자동화한다.
패키지 매니저는 pnpm 이다. npm 으로 설치하면 `pnpm-lock.yaml` 을 무시한 다른 의존성 트리가 생긴다.

## 검증 커맨드 (CI 게이트와 동일)

```bash
pnpm gates              # CI build 잡이 pnpm build 전에 돌리는 검사 전부를 같은 순서로. 첫 실패에서 멈추고
                        # 그 단계가 막는 것을 찍는다. --keep-going 은 끝까지 돌리고 실패한 단계를 모아 찍는다.
                        # 맨 끝 단계는 CI 에 없는 규칙 PR 순서 경고다(아래 「기여 관례」).
                        # 날짜, 사본, 규칙 순서 검사의 기준은 origin/main 이라, 다른 브랜치 위에 쌓은 브랜치는
                        # pnpm gates --base origin/<그 브랜치>
pnpm gates:premerge     # 머지 직전에만(아래 「기여 관례」). CI 는 돌리지 않는 로컬 절차다
pnpm build              # VITE_SITE_URL 필요(셸이나 .env.production.local)
pnpm test:http          # pnpm build 뒤 빌드된 Nitro 서버 HTTP 회귀 검사
pnpm check:vercel-output  # Vercel 용으로 따로 빌드해(VITE_SITE_URL 필요) Vercel 이 읽는 파일에 캐시, 옛 로고 이동, 함수 지역
                        # 규칙이 있는지 본다. .vercel/output 만 다시 만들고 .output 은 그대로 둔다
pnpm test:e2e           # E2E 스모크(빌드된 서버 + Chromium), CI 는 별도 e2e 잡
pnpm measure:bundle     # pnpm build 뒤 페이지마다 처음 받는 JS 크기를 잰 커밋과 함께 표로 찍는다. 재기만 하고 게이트가 아니다
pnpm validate:spec      # 로컬 진단용 출력. 실제 게이트는 pnpm test 안의 google-designmd-corpus.test.ts
```

`pnpm gates` 의 단계는 하나씩도 돌릴 수 있다(`pnpm test`, `pnpm validate:catalog` 등). 단계 목록과 설명은
`src/lib/gates.ts` 에 있다. `pnpm test` 는 `.claude/worktrees`, `.claude/cache`, `e2e/`, `.vercel/` 을 제외한다.

단일 파일 검사: `pnpm validate:draft <file.md> [--slug X --expected-logo <url> --lang ko]`,
`pnpm validate:previews --slug <slug> --verbose`. 검증기 메시지는 막는 이유와 고치는 법을 말한다. 막히면
메시지를 따르고, 통과하려고 값을 지어내지 않는다(지어낸 값은 카탈로그에 출처 없는 주장으로 남는다).
프리뷰 대비 기준선 게이트 `pnpm gate:contrast` 는 위 묶음에 없다(`.claude/rules/preview.md`).

## 규칙이 사는 곳

카탈로그, 프리뷰, 스킬 규칙은 `.claude/rules/` 에 있다. Claude Code 는 그 `paths:` 에 맞는 파일을 다룰 때 읽고,
그 밖의 에이전트는 작업 파일에 맞는 파일을 직접 읽는다. 아래 「주로 읽히는 때」는 안내이고, 정확한 목록은 각
파일의 `paths:` 다.

| 파일 | 내용 | 주로 읽히는 때 |
| --- | --- | --- |
| `catalog.md` | 카탈로그 정책, Google DESIGN.md 표준, 등록처 표 | 항목(`services/`), 검사기, 토큰 추출기, 로고와 `NOTICE`, design-md 스킬의 프롬프트와 보드 준비 틀, 값의 등급과 색, 로고, 정책 판정을 다루는 스크립트, 스테이징 |
| `audit-notes.md` | 감사 메모 형식, 날짜와 `Skip-Last-Updated` | 항목, 날짜 검사, OKLCH 감사, 프리뷰 산문 감사 스킬 |
| `preview.md` | 프리뷰 HTML 가드, 프리뷰 기준, 산문 감사, 대비 게이트와 분류표 | `public/preview/`, 프리뷰 검사기, 대비 측정, 프리뷰 산문 감사 스킬, design-md 스킬의 프롬프트와 프리뷰 규칙을 부르는 보드 준비 틀, 스테이징 |
| `e2e.md` | E2E 스모크 | `e2e/`, `playwright.config.ts` |
| `skill-wiring.md` | 스킬과 계약 테스트의 배선, use-design-md 가 빌드 소스인 것 | `.claude/skills/`, `.claude/agents/`, 스킬 테스트 |
| `code-comments.md` | 코드 주석에 남기는 것과 지우는 것, `pnpm test` 의 주석 검사와 글이 가리키는 파일과 이름의 짝 검사(md 포함)가 막는 것 | 코드 파일 |

## 기여 관례

- 에이전트가 온보딩할 브랜드를 추천할 때는 후보마다 이용약관, 저작권, 상표 조건을 원문으로 확인해 추천과 함께 보인다. 볼 자리와
  판정하는 법은 `.claude/skills/design-md/references/usage-terms.md` 에 있다.
- 커밋은 DCO 서명(`git commit -s`)을 단다.
- PR 과 이슈 본문의 첫 1~3줄은 쉬운 말 요약이다. 무엇이 바뀌는지, 왜, 독자에게 무엇이 달라지는지를 함수명, 규칙 ID,
  단계 번호 없이 쓰고, 저장소 은어(`block`, 게이트, 사이드카, 상류 등)는 괄호로 한 줄 풀이한다. 맨 위에 이슈 연결 줄(`Closes #N`, `Refs #N`, `Part of #N`,
  `Blocked by:` 같은 줄)이 있으면 요약은 그 줄들 다음에 둔다. 이슈는 `gh issue create` 로 손수 쓰는 본문만 해당한다(웹 폼
  이슈는 제외, `docs/agents/issue-tracker.md`).
- 에이전트가 쓰는 PR 본문은 그 요약 아래에 Summary, Evidence, Merge Danger 세 절을 둔다([mattpocock/skills](https://github.com/mattpocock/skills) 의
  `/pr` 틀). Summary 는 바뀐 것을 가장 작은 그림(diff 스케치, 트리, 흐름)으로 보이고, Evidence 는 전과 후의 증거와 돌린 검사의
  결과를, Merge Danger 는 되돌릴 수 있는지(Door)와 영향 범위(Blast Radius)를 적는다. `.github/PULL_REQUEST_TEMPLATE.md` 의
  절과 체크 항목은 옮겨 적지 않고, 그 PR 에 해당하는 것의 결과를 Evidence 에 적는다. 예외는 둘이다. 이슈와 연결된 PR 은
  템플릿 「관련 이슈」 절 대신 이슈 연결 줄을 본문 맨 위에 두고, 카탈로그 항목을 더하거나 고치는 PR 은 세 절 뒤에 템플릿의
  「카탈로그 PR 체크」 절을 붙인다(`CONTRIBUTING.md`).
- 에이전트는 리뷰 뒤에 더한 커밋도 이유가 무엇이든(지적 반영, CI 와 봇 알림 대응, 충돌 해소 머지, 정리 등) push 하기 전에
  로컬 리뷰를 거친다. 방법은 `CODING_STANDARDS.md` 머리말, 무엇을 보고 언제 끝나며 본 커밋을 PR 에
  어떻게 적는지는 그 파일의 「수정 커밋」.
- 에이전트는 push 하기 전에, 로컬 리뷰 루프가 끝난 커밋에서 `pnpm gates` 를 한 번 돌린다. 루프가 끝나기 전에는 `pnpm gates` 전체
  대신 바꾼 파일에 맞는 단계나 테스트를 골라 돌린다(`pnpm validate:catalog` 등). `pnpm gates` 를 돌린 뒤 커밋을 더했으면(실패를
  고친 커밋 포함) 그 커밋까지 리뷰를 마치고 `pnpm gates` 를 다시 돌린다.
- 에이전트는 push 하기 전과 PR 본문을 올리거나 고치기 전에, PR 본문, 커밋 메시지, 저장소 문서에 적은 수, 범위, 검사
  동작을 `CODING_STANDARDS.md` 「출처 대조」와 「개수」로 스스로 대조한다. 로컬 리뷰를 돌릴 때는 PR 본문 초안도 함께 준다.
  PR 본문에 적은 수 가운데 저장소에서 잰 것(커밋 수 포함)은 잰 명령을 Evidence 에 남기고, 그중 이 PR 이 바꾸기 전의
  값은 base 커밋에서 잰다. CI 나 게이트가 무엇을 언제 막는지 적기 전에는 그 검사의 스크립트와, CI 에서 돌면 워크플로의 트리거와
  `if:` 를 읽는다. 리뷰 뒤 커밋을 push 할 때는 본문의 커밋 목록과 본문에 적은 수도 다시 맞춘다.
- Vercel 미리보기 빌드는 마지막 커밋의 메시지에 `Vercel-Preview: <이유>` 줄이 없으면 건너뛴다. 배포된 화면을 봐야 하면
  `CONTRIBUTING.md` 「사이트 코드/스킬 자체 기여」를 따른다.
- 여러 줄 문서와 커밋 메시지는 인용 구분자 heredoc(`cat > f <<'EOF'`)으로 넘긴다. `node -e "…"` 나 `printf` 에
  큰따옴표로 넘기면 셸이 백틱 안 내용을 명령 치환해 통째로 날린다. PowerShell here-string `@'…'@` 을 Bash 에 쓰면
  리터럴 `@` 가 박히는 것도 같은 계열이다.
- `docs/rule-copies.md` 의 표에 묶음으로 적힌 사본(같은 규칙을 적은 자리)은 일부만 바꾸면 `pnpm check:rule-copies` 가 막는다.
  바뀐 뜻이 걸리는 사본을 함께 고친다. 나머지를 모두 읽었고 고칠 것이 없으면 커밋 메시지에
  `Copies-Checked: <묶음 이름>` 트레일러를 단다. 표에 없는 사본도 있으니 찾는 일은 `CODING_STANDARDS.md` 「사본」대로 한다.
- 무관 파일 대량 재포맷은 별도 `style:` PR 로 분리한다. 포매터는 어느 PR 에서든 `pnpm format:check` 가 보는 파일에만
  돌리고, 마크다운은 고칠 줄만 바꾼다.
- 내용 PR 이 아직 main 에 없는 규칙에 기대면, 그 규칙만 별도 PR 로 먼저 머지한다. CI 리뷰 봇은 main 의
  규칙으로 판정해 push 마다 같은 [차단]을 내고, 본문의 `Blocked by:` 줄로는 멈추지 않는다.
  `pnpm gates` 의 맨 끝 단계는 커밋한 변경에 규칙 파일(`.claude/rules/`, `docs/adr/`, `CODING_STANDARDS.md`, `CLAUDE.md`)과
  내용 파일이 함께 있으면 두 목록을 찍어 경고한다. 기대는지는 보지 못하므로 막지 않는다. 경고가 없다고 섞이지 않은 것은
  아니다. 앞 단계가 실패해 멈췄거나 기준 커밋을 찾지 못하면 찍지 않고, 규칙의 사본이 많은 문서(루트의 `.md`, `docs/`, PR
  템플릿, `.claude/` 의 `.md`)는 내용으로 세지 않는다. 배포하는 스킬인 `.claude/skills/use-design-md/` 는 내용으로 센다.
  함께 바꾸는 것이 맞으면(새 도구와 그 설명 등) 커밋 메시지에 `Rules-With-Content: <이유>` 줄을 단다. 이 줄은 커밋 하나에만
  있어도 브랜치 전체의 경고를 끄고, CI 리뷰의 판정은 바꾸지 않는다.
- 머지 직전에 합본 검사 `pnpm gates:premerge` 를 돌린다. 최신 `origin/main` 을 커밋 없이 합친 상태에서
  `pnpm gates` 를 돌리고 작업 트리를 되돌리며, 검사한 기준이 그사이 원격에서 움직였으면 실패한다. `--retry` 를 주면
  그 까닭으로만 실패했을 때 새 기준으로 처음부터 다시 돌고, 정해진 횟수를 다 쓰면 실패한다. PR 에 적힌
  로컬 리뷰 기록이 PR 의 head 커밋과 다르거나 없으면 합치기 전에 멈춘다. 통과하면 머지할 때 바뀌는 파일 목록을
  찍는다. 브랜치의 머지 커밋이 합쳐 온 변경을 빠뜨린 것 같으면 `pnpm gates` 가 통과했든 실패했든 경고하고, 막지는 않는다. 다른 브랜치 위에 쌓은
  브랜치는 `pnpm gates:premerge --base origin/<그 브랜치>`. PR 단위 CI 는 각 브랜치를 자기 base 에서 돌리므로,
  둘 다 green 인데 합치면 깨지는 경우(예: 슬러그별 표가 새로 생긴 경우)를 못 잡는다. 나중에 머지하는 브랜치가
  수정을 싣는다.
- 에이전트는 봇이 PR 에 남기는 리뷰(`claude-review`, 멘션으로 부른 리뷰, Codex 등)를 통과했다고 알리거나 그것을 근거로
  머지하기 전에 아래 셋을 확인하고, 셋을 보고에 함께 적는다. 결과 댓글이나 본 커밋이 아래와 다르거나 알 수 없으면 통과라고
  하지 않고 그대로 알린다. 리뷰가 아직 도는 중이면 끝나기를 기다린다. 끝났는데 결과 댓글이 없거나 지금 head 를 본 리뷰가
  없으면 다시 받는다(검사를 다시 돌리거나 멘션으로 부른다).
  - 결과 댓글: 리뷰 봇이 그 리뷰가 시작된 뒤에 달거나 고친 댓글에 리뷰를 마친 판정이 있고, 그 판정에 차단 지적이 없다. 앞선
    리뷰의 차단 지적과, 차단인지 비차단인지 표시하지 않은 지적(댓글 본문이나 코드 줄, Codex 가 줄에 다는 것은
    `pulls/<n>/comments`)도 모두 풀려 있어야 한다. 푸는 방법은 고침, 한계로 적음, 이유를 적고 거절의 셋이고, 어느 지적에
    어느 방법을 쓸 수 있는지와 적는 자리는 `CODING_STANDARDS.md` 「수정 커밋」을 따른다. 뒤 리뷰가 다시 내지 않은 것만으로는
    풀린 것이 아니다. 시작할 때 단 댓글을 고쳐 결과를 알리는 봇도 있으니 `created_at` 만 보지 않고 `updated_at` 과 지금
    본문을 함께 본다(목록이 첫 쪽에서 잘리지 않게 받는 법은 `docs/agents/issue-tracker.md` 의 "PR 댓글을 API 로 훑기").
    검사의 성공이나 건너뜀은 근거가 아니다. 댓글 없이 성공으로 끝나는 길도 있다.
  - 본 커밋: PR 의 지금 head 와 같다. `claude-review` 는 그 댓글을 남긴 실행의 head SHA 로, 그 밖의 리뷰는 부탁한 댓글이나
    결과 댓글에 적힌 커밋으로 본다.
  - 읽은 범위: 댓글이 읽지 못했다고 적은 곳을 보고에 옮긴다. 범위가 적혀 있지 않으면 적혀 있지 않다고 알린다.
  - `claude-review` 가 돌지 않는 PR(초안, 포크, dependabot, 리뷰 워크플로를 고친 PR)은 "자동 리뷰 없음"으로 알리고,
    리뷰를 새로 부르지 않아도 된다. 다른 봇 리뷰를 통과했다고 알리려면 그 리뷰에 위 셋을 본다.
  - 근거: PR #1083 에서 결과 댓글 없이 끝난 실행을 통과로 알렸고, 그 뒤의 리뷰가 차단 결함을 냈다(#1144).

## Windows 로컬 주의

- `pnpm format:check` 나 `pnpm tokens:check` 가 로컬에서만 실패하면 CRLF 체크아웃 오탐일 수 있다. CI 결과가
  정본이므로 해당 파일을 재포맷해 커밋하지 않는다. 판별은 `git ls-files --eol` 의 `i/` 열이 아니라 `w/` 열로
  한다(`i/lf` 는 작업 트리를 보증하지 않는다). `w/crlf` 로 나온 파일은 지우고 `git checkout -- <파일>` 로
  되살리면 된다. 인덱스가 LF 라 내용 손실이 없다. `tokens:check` 는 사이드카(`services/*.tokens.json`)를 바이트로
  비교하므로 md 쪽 CRLF 는 영향이 없다. `w/crlf` 가 0개인데도 실패하면 진짜 위반이다. 포맷은 고치고, 토큰은
  `pnpm tokens:build <slug>…` 결과를 커밋한다.

## Agent skills

### Issue tracker

이슈는 GitHub Issues(`CaesiumY/ko-design-md`)에 있고 `gh` CLI 로 다룬다. 자세한 것은 `docs/agents/issue-tracker.md`.
티켓의 선행 관계는 본문이 아니라 GitHub 이슈 의존성에 걸려 있을 수 있고, 그것을 읽는 법은 그 파일의 「웨이파인딩 조작」에 있다.
티켓을 집을 때는 먼저 `pnpm issues:frontier` 로 다른 세션이 잡았을 수 있는 이슈를 보고, 고른 이슈에 담당자를 지정하는 것(`gh issue edit <n> --add-assignee @me`)을 세션의 첫 쓰기로 한다. 여러 세션이 같은 티켓을 동시에 집지 않게 하기 위해서다. `/implement` 로 시작할 때도 같다. 자세한 것은 그 파일의 「티켓 집기」.

### Triage labels

기본 5종(`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`)을 그대로 쓴다. 자세한 것은 `docs/agents/triage-labels.md`.

### Domain docs

single-context. 루트 `GLOSSARY.md`(용어집)와 `docs/adr/`(결정 기록)이고, 둘 다 `/domain-modeling` 이 갱신한다. 자세한 것은 `docs/agents/domain.md`.
