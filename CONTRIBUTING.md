# 기여 가이드

`ko-design-md`에 관심을 가져주셔서 감사합니다. 이 문서는 카탈로그 OSS의 특수성에 맞춘 기여 절차를 정리합니다. 본 프로젝트의 [행동 강령](./CODE_OF_CONDUCT.md)을 먼저 읽어주세요.

---

## 기여 종류

기여는 크게 세 가지로 나뉩니다.

1. **새 카탈로그 항목 추가** — 한국 브랜드/서비스의 디자인 언어를 카탈로그 형식의 DESIGN.md로 카탈로그에 등록.
2. **기존 항목 수정/오타** — `services/*.md` 또는 `public/preview/**`의 정정·보강.
3. **사이트 코드/문서/스킬 자체 개선** — TanStack Start 기반 사이트, 본 문서·README, 또는 `.claude/skills/`의 스킬 자체.

---

## 1. 새 항목 추가 (권장: `/design-md` 스킬 사용)

본 카탈로그는 AI 코딩 에이전트에서 실행하는 `/design-md` 스킬이 새 항목 작성 전 과정(온보딩)을 자동화합니다. 직접 마크다운을 손으로 쓰는 것보다 일관성이 높고, 검토 점수 기반으로 품질을 보장합니다. 현재 저장소에는 Claude Code 호환 스킬 파일이 함께 제공됩니다.

### 1-1. 사전 준비

- 지원되는 AI 코딩 도구 준비 (예: [Claude Code](https://docs.claude.com/en/docs/claude-code)처럼 로컬 스킬/에이전트 워크플로를 실행할 수 있는 도구)
- 본 리포 fork → 로컬 clone
- 워크스페이스 루트에서 `pnpm install`
- 같은 위치에서 해당 도구 실행 (예: Claude Code의 경우 `claude` 입력)

### 1-2. 항목 후보 점검 (스킬 호출 전)

- `services/` 디렉터리에 이미 같은 brand가 있는지 확인. 있다면 [기존 항목 수정](#2-기존-항목-수정-스킬-미사용) 흐름으로.
- 브랜드의 디자인 시스템 자료가 공개되어 있는지 확인 — 공식 사이트, 디자인 가이드 PDF, 스타일 가이드 페이지, 깃허브 등. 출처가 부족하면 수집 가능한 URL을 미리 정리.
- 브랜드 자산 정책(상표/로고 사용 가이드)을 가볍게 확인. 우려가 있으면 이슈에서 먼저 토의 후 진행.

### 1-3. 스킬 실행

다음 중 한 문구로 시작합니다.

- `add 토스 to design.md catalog`
- `new design.md entry for 카카오뱅크`
- `onboard 당근 to ko-design-md`
- `토스를 ko-design-md에 추가`

더 정확한 결과를 원하면 아래 템플릿처럼 자료·확인 범위를 함께 전달하세요(선택 — 생략하면 스킬이 Stage 2에서 직접 물어봅니다).

```text
/design-md
{브랜드/서비스명}을 ko-design-md에 새 카탈로그 항목으로 추가해 주세요.

- 공식 사이트: {URL}
- 디자인 시스템/브랜드 가이드: {URL 또는 "공개 문서 없음"}
- 희망 slug/category: {slug 후보}, {카테고리 후보 (하단 3절 참고)}
- 특히 확인할 범위: 컬러, 타이포그래피, 컴포넌트, 인터랙션, 접근성 등
- 제외하거나 조심할 점: {선택}
- 검토 방식: research, draft, preview 단계마다 확인을 요청해 주세요.
```

스킬이 아래 단계를 차례로 실행합니다.

1. **Stage 1: Preflight** — 레포 위치/날짜/패키지명/카테고리 enum 검증, 화면 수집과 대비 측정에 쓸 브라우저가 뜨는지 확인(없으면 멈추고 설치를 부탁한다)
2. **Stage 2: Conversational intake** — 브랜드명·자료 URL·카테고리 3개 질문 (언어는 묻지 않는다 — 항목은 한국어 하나뿐이다, [ADR 0001](./docs/adr/0001-korean-design-md-only.md))
3. **Stage 3: Slug 도출** — slug 확정과 기존 항목과의 충돌 처리
4. **Stage 4: 캐시 준비** — 이용 조건 확인(약관, 저작권, 상표와 CI 규정을 원문으로 읽고, 금지나 조건부가 있으면 멈추고 묻고, 약관이 자동 수집을 금하면 묻지 않고 멈춘다. 끝나야 아래로 간다), 4a 로고 자산 배치, 4b 문서 사이트 크롤(URL 을 준 경우), 4c 디자인 보드 확인(보드 경로를 준 경우 — 승인해야 리서치로 넘어간다)
5. **Stage 5: Research** — `research-collector`가 보드, 보드 준비의 조사 묶음(값 정본을 글로 펼친 것), 문서 사이트 크롤, 공개 자료 차례로 읽어 `research.md` 작성. 이어지는 **5b: 색 변환표**에서 `pnpm build:oklch-table`이 값 정본(없으면 `research.md`)의 hex, `rgb()`, `rgba()`, `hsl()`, `hsla()`, `oklab()`, `oklch()`, `color(srgb …)` 색을 OKLCH 로 바꾼(`oklch()` 는 적힌 그대로) `oklch-table.md`를 만들고, Stage 6 의 author 와 reviewer, Stage 9 의 프리뷰 author 가 함께 읽는다. 값 정본에서 만든 표는 초안이 표에 없는 색을 쓰지 않게 하고, 사용자가 가져온 보드의 색과 6d 가 스타일시트 원본에서 찾은 색은 표에 함께 싣는다 (조사를 다시 맡기거나 6d 가 값을 찾으면 지우고 새로 만든다)
6. **Stage 6: Author ⇄ Reviewer 루프 (≤3회)** — `design-md-author`가 `draft.md`를 카탈로그 형식으로 작성하면, 먼저 **기계 게이트**(`pnpm validate:draft` — frontmatter·섹션 순서·OKLCH·인용 무결성)를 통과해야 `design-md-reviewer`가 점수화. 기계 실패는 리뷰 횟수를 소모하지 않고 author에게 즉시 되먹임. 리뷰 직전에는 `pnpm list:omitted-colours`가 `research.md`의 색 절과 부품 절에 hex로 적혔는데 초안에 없는 색을 `omitted-colours-{N}.json`으로 뽑고, reviewer가 항목마다 실을지 뺄지 적는다(막는 검사가 아니다). author가 일부러 뺀 색은 초안의 `## Known Gaps`에 `싣지 않은 색:` 꼴로 적고, 거기 적힌 색은 목록에 오르지 않는다. 리뷰가 통과(score ≥ 8/10 이고 `block` 지적이 없음)하거나 3회에 도달하면 종료. 이어지는 **6d: 원본 대조**에서 초안이 모른다고 적은 값을 화면 수집이 남긴 스타일시트에서 찾아보고(`pnpm board-prep:source-check`), 찾은 값이 있으면 author에게 한 번 되돌려 고친 뒤 한 번 더 리뷰한다
7. **Stage 7: 사용자 체크포인트** — 직접 검토·수정 후 승인. 6d 에서 끝까지 남은 줄도 함께 본다
8. **Stage 8: Write MD** — `services/{slug}.md` 저장 + `pnpm tokens:build` 로 `services/{slug}.tokens.json` 생성. 토큰 파일이 통과하면 공유 이미지(`pnpm build:og`)를 뒤에서 만들기 시작하고, 그동안 Stage 9 의 프리뷰 작성과 기계 게이트가 돈다
9. **Stage 9: Preview HTML 루프 (≤3회, non-blocking)** — 프리뷰 HTML 자동 생성 (라이트·다크가 한 파일). 여기도 리뷰 전 **기계 게이트**(`pnpm validate:previews` — 구조 block + 반응형 휴리스틱 warn + OKLCH 커버리지 메트릭)가 선행하고, 이어서 렌더해 대비, 페이지 넘침, 칸 넘침(폭 375/768/976/1440)을 재고 컴포넌트마다 실제로 그려진 값을 뽑고, 리뷰어가 읽을 화면 사진을 찍는다. 페이지 넘침이 있으면 리뷰 전에 author에게 되돌리고, 칸 넘침이 있거나 그려진 값이 DESIGN.md 와 다르면 점수와 상관없이 한 회차를 더 돈다.
10. **Stage 10: Write Preview** — `public/preview/{slug}/preview.html` 저장
11. **Stage 11: Confirm OG** — Stage 8 이 뒤에서 만든 `public/og/{slug}.png` 가 끝났는지 확인. 번호와 달리 앞 단계 사이에서 돈다. 도는 조건과 다시 확인하는 경우는 `SKILL.md` 의 Stage 11 첫 문단이 정본이다
12. **Stage 12: Verify** — 상세 페이지 확인, 디자인 보드가 있으면 완성된 프리뷰와 대조
13. **Stage 13: 종료** — 결과 보고·캐시 정리

각 단계 산출물은 `.claude/cache/design-md/{slug}/`에 저장되어 중간 재개가 가능합니다.

### 1-4. 산출물 검증

스킬이 완료된 후 다음을 직접 확인하세요.

- `services/{slug}.md` frontmatter 필수 필드:
  - `name` (브랜드 표기명)
  - `slug` (소문자 + 하이픈 + ASCII)
  - `category` ([content-types.ts](./src/lib/content-types.ts)의 `CATEGORIES` enum 중 하나)
  - `last_updated` (YYYY-MM-DD ISO 형식 — 사이트 빌드가 [site-frontmatter.ts](./src/lib/site-frontmatter.ts)에서 엄격히 검증)
  - `created_at` (YYYY-MM-DD — 카탈로그에 처음 추가된 날. 신규 항목은 `last_updated`와 같은 값. 메인 목록 정렬 키라 누락 시 `validate:catalog`가 block)
  - `lang` (본문 언어 — 항목은 한국어 DESIGN.md 하나만 실으므로 `ko`)
  - `logo` (절대 URL `https://getdesign.kr/logos/{slug}.{svg|webp|avif}`, 사이트 상대 경로 불가. 래스터 로고는 무손실 WebP 로만 받는다. 받은 PNG 는 픽셀, 크기, 투명도를 그대로 둔 무손실 WebP 로 바꿔 저장하며, `.png` 주소는 `validate:draft`(`logo-png`)가, `public/logos/` 의 `.png` 파일은 `validate:catalog`(`logo-png-file`)가 막는다([ADR 0020](./docs/adr/0020-catalog-logos-are-lossless-webp.md)). 누락 시 `validate:catalog`가 block(`missing-logo`). 예외는 권리자 요청으로 로고를 뺀 항목뿐이며 [TAKEDOWN](./docs/TAKEDOWN.md) 절차를 따른다)
- 본문과 frontmatter 의 `[src:N]` 인용이 `## References` 번호와 일치 (출처 목록은 References 한 곳 — frontmatter 에 따로 적지 않는다, [ADR 0004](./docs/adr/0004-public-sources-listed-once.md))
- `pnpm validate:catalog && pnpm validate:previews && pnpm tokens:check` 통과 (CI 게이트 중 항목 단위로 확인할 수 있는 셋 — 전체는 4절. 스킬 없이 손으로 작성한 항목도 이 커맨드로 자가 검증 가능)
- `pnpm dev` → `http://localhost:3000/services/{slug}` 상세 페이지 정상 표시
- `public/preview/{slug}/preview.html` 은 자급자족형(self-contained) HTML로 단독 열기 가능하며, 그 상태에서는 라이트 테마를 보여준다
- 프리뷰는 프리뷰 기준(구역의 차례, 공용 틀, 방문자가 직접 해 볼 수 있는 범위)을 따른다. 따를 구성은 [`.claude/rules/preview.md`](./.claude/rules/preview.md) 의 「프리뷰 기준」 절 한 곳에, 틀을 옮겨 쓸 본보기는 [`docs/preview-standard-example.html`](./docs/preview-standard-example.html) 에 있다. 기계로 판정할 수 있는 부분(틀의 링크와 마크업, 구역의 차례와 제목, 자기 스크립트, 공용 스크립트가 돌리지 않는 탭 목록과 실제 라디오가 없는 라디오 묶음, 탭이나 세그먼트를 뜻하는 이름의 라디오 묶음, <!-- copy:focus-floor -->숨긴 입력마다 `data-pv-mark` 나 프리뷰 자신의 초점 규칙이 있는지<!-- /copy:focus-floor -->)은 `pnpm validate:previews` 가 어느 항목이든 막는다. 구역을 뺀 것과 컴포넌트를 넣은 구역, DESIGN.md 가 규정한 손끝 반응만<!-- copy:focus-floor -->(초점과 강제 색상 모드의 접근성 바닥은 예외, `.claude/rules/preview.md`)<!-- /copy:focus-floor --> 넣었는지, 넘어가지 않아야 하는 폼에 `<form>` 을 썼는지는 검증기가 보지 않고 리뷰가 본다
- `public/og/{slug}.png` 생성 확인

### 1-5. PR 작성

- 모든 변경 파일을 한 커밋으로 묶기 (`git commit -s` — DCO 서명)
- PR 템플릿의 "카탈로그 PR 체크" 항목을 모두 체크
- CI 전 단계 통과 확인 (4절 체크리스트의 명령)

---

## 2. 기존 항목 수정 (스킬 미사용)

오타 수정, 링크 갱신, `last_updated` 보정, 출처 추가 같은 소규모 변경은 손으로 PR을 올려도 됩니다.

규칙:

- **큰 변경(섹션 신설, frontmatter 구조 변경, 새 항목 작성)은 스킬 권장**. 일관성 유지를 위해.
- 수정 시에도 `pnpm build`로 frontmatter 검증을 통과해야 합니다 (`src/lib/site-frontmatter.ts`가 빌드 중에 엄격히 검증 — 사이트가 읽는 키를 값 없이 쓰면 빌드가 실패합니다. 그 파일의 `FALLBACK_KEYS`에 올린 키만 예외로, 비어 있으면 없는 키처럼 다룹니다).
- 항목 파일명은 `_`로 시작할 수 없습니다 — 사이트는 그런 파일도 항목으로 싣기 때문에 `pnpm validate:catalog`가 막습니다(초기의 `_demo-*` 데모 픽스처는 제거됐습니다).

---

## 3. slug · 카테고리 · 언어 태그 규칙

| 필드 | 규칙 |
|------|------|
| `slug` | 소문자 + 하이픈 + ASCII. 한글/공백 불가. 브랜드 영문 표기 우선 (`toss`, `kakao-bank`, `daangn`) |
| `category` | [content-types.ts](./src/lib/content-types.ts)의 `CATEGORIES` enum (`finance`, `messenger`, `commerce`, `delivery`, `mobility`, `content`, `community`, `travel`, `gov`, `developer`, `education`, `career`, `etc`). 모르겠다면 `etc`로 두고 PR에서 토의 |
| `lang` | 본문 언어. 항목은 한국어 DESIGN.md 하나만 실으므로 항상 `ko` ([ADR 0001](./docs/adr/0001-korean-design-md-only.md)) |
| `last_updated` | YYYY-MM-DD ISO 형식 (`2026-05-10`). 최근 갱신 뱃지와 RSS 순서를 결정 |
| `created_at` | YYYY-MM-DD ISO 형식. 카탈로그 추가일이며 메인 목록 정렬 키 — 기존 항목을 수정할 때 **바꾸지 말 것** (바꾸면 목록에서 자리가 튄다) |

---

## 4. PR 체크리스트

PR 생성 시 자동으로 표시되는 체크리스트와 동일합니다.

**카탈로그 PR 체크 (해당 시)**

- [ ] `/design-md` 스킬로 생성
- [ ] frontmatter 필수 필드 검증 완료 (`name`, `slug`, `category`, `last_updated`, `created_at`, `lang`)
- [ ] `public/preview/{slug}/preview.html` 생성·확인 (라이트·다크 한 파일)
- [ ] `[src:N]` 인용이 `## References` 번호와 일치
- [ ] 브랜드 자산 라이선스/상표 우려 검토 (NOTICE 정책)

**일반 체크**

- [ ] `pnpm gates && pnpm build` 통과 (`pnpm gates` 는 CI build 잡이 빌드 전에 돌리는 검사 전부를 같은 순서로 돌리고, 맨 끝에 CI 에 없는 규칙 PR 순서 경고를 더한다. 다른 브랜치 위에 쌓은 PR 은 `pnpm gates --base origin/<그 브랜치>`)
- [ ] 머지 직전 `pnpm gates:premerge` 통과 (최신 `origin/main` 을 합쳐 본 상태에서 `pnpm gates` 를 돌리고 되돌린다. 다른 브랜치 위에 쌓은 PR 은 `pnpm gates:premerge --base origin/<그 브랜치>`). PR 단위 CI 는 각 브랜치를 자기 base 에서 돌리므로 둘 다 green 인데 합치면 깨지는 경우를 못 잡는다. PR 에 최신 커밋의 로컬 리뷰 기록이 없으면 멈추며(CODING_STANDARDS.md 「수정 커밋」), 머지하는 쪽이 돌린다
- [ ] (에이전트 작업) 저장소 규칙 준수와 이슈 요구 충족을 따로 보는 로컬 2축 리뷰(방법은 CODING_STANDARDS.md 머리말) 결과가 **마지막 커밋까지** 확실한 위반 없음(판단 지적을 다루는 법과 끝나는 조건은 CODING_STANDARDS.md 「수정 커밋」). 리뷰 뒤에 더한 커밋은 이유가 무엇이든(지적 반영, CI 와 봇 알림 대응, 충돌 해소 머지, 정리 등) 다시 리뷰한다 ([CODING_STANDARDS.md](./CODING_STANDARDS.md))
- [ ] (에이전트 작업) CI 결과를 예측으로 적지 않았다. PR 본문에 적는 이 PR 의 CI 결과는 끝난 run 의 것만 그 번호, 그 run 이 돈 커밋과 함께 적는다(워크플로와 액션의 정해진 동작은 적어도 된다. 잡이나 단계가 도는지 건너뛰는지, 할 일을 건너뛰고도 성공으로 끝나는지가 그렇다. 이 PR 에서 도는 검사가 통과할지 실패할지는 예측이다)
- [ ] DCO 서명 (`git commit -s`)
- [ ] CONTRIBUTING.md 가이드라인 준수

---

## 5. DCO 서명

본 프로젝트는 [Developer Certificate of Origin](https://developercertificate.org/)을 사용합니다. CLA는 도입하지 않습니다 (단일 메인테이너 + CC BY 4.0 콘텐츠 정책상 불필요).

```bash
git config --global user.name  "Your Name"
git config --global user.email "you@example.com"
git commit -s -m "feat(catalog): add 토스"
# 커밋 메시지에 자동으로 다음 줄이 추가됨
# Signed-off-by: Your Name <you@example.com>
```

**포크에서 올린 PR은 CI(`.github/workflows/dco.yml`)가 커밋마다 이 트레일러를 검사하며, 없으면 실패합니다.** DCO는 저작권자 본인이 아니라 외부 기여자의 원작·라이선스 적격을 증명받는 장치이므로, 이 저장소 안의 브랜치(메인테이너·Dependabot)와 base를 끌어온 머지 커밋에는 적용되지 않습니다.

서명을 빠뜨린 채 커밋했다면 브랜치 전체에 소급할 수 있습니다.

```bash
git rebase --signoff origin/main
git push --force-with-lease
```

## 5-1. 올리기 전 경로 검사

`pnpm install` 을 하면 git 이 저장소의 `.githooks` 폴더를 훅 폴더로 씁니다(`prepare` 스크립트가 `core.hooksPath` 를 정합니다). 그 안의 `pre-push` 훅은 올라갈 커밋을 하나씩 보고, 파일에 더한 줄에 작업한 PC 의 사용자 폴더 경로(드라이브 문자 뒤의 `Users\<이름>\`, 맥의 `/Users/<이름>/`, `AppData` 아래 경로)가 있으면 올리기를 멈춥니다. 공개 저장소라 한번 올라간 커밋은 가지를 지워도 받아 간 사본에 남기 때문입니다.

- 가지 끝이 아니라 커밋마다 봅니다. 중간 커밋에서 넣고 뒤 커밋에서 지운 줄도 걸립니다.
- 어느 원격 추적 가지(`origin/main` 등)에든 이미 있는 커밋은 공개된 것으로 보고 다시 보지 않습니다. 그래서 `origin` 이 아닌 원격의 추적 가지에만 있는 커밋을 `origin` 에 올릴 때도 그 커밋은 보지 않습니다. 그 원격이 개인 백업용이나 비공개 저장소여도 마찬가지이므로, 그런 원격에 먼저 올린 커밋은 `origin` 에 올리기 전에 직접 확인합니다.
- main 을 합친 뒤 올려도 main 쪽 커밋 때문에 막히지 않습니다. 합치기 커밋에서는 합치며 새로 쓴 줄(어느 부모에도 없던 줄)만 봅니다.
- 커밋 메시지와 바이너리 파일(이미지, 글꼴 등)의 내용은 보지 않습니다. 내용이 글이어도 `.gitattributes` 나 `.git/info/attributes` 에서 `binary`, `-diff` 로 정한 파일은 git 이 바이너리로 내므로 보지 않습니다. 다만 BOM 으로 시작하는 UTF-16 글 파일(윈도 PowerShell 5.1 의 `>`, `Out-File` 이 기본으로 만드는 꼴)은 git 이 바이너리로 내도 꺼내 봅니다. BOM 이 없는 UTF-16 이나 UTF-32 처럼 다른 인코딩으로 쓴 글 파일은 보지 않습니다.
- 예시 경로의 자리표시(`<name>`, `{user}`, `$USER`, `%USERNAME%`, 대문자 `USERNAME`, `YOUR_NAME` 등)는 걸지 않습니다. `user`, `me`, `name` 같은 맨 낱말은 실제 계정 이름일 수 있어(국내 PC 의 기본 계정 `user` 등) 겁니다. 예시에는 `<user>` 처럼 꺾쇠를 씁니다. 그래서 `yourname`, `your_user`, `yourusername` 처럼 자리표시와 같은 이름(대소문자 무관)이거나, 괄호나 `<`, `{`, `$`, `%`, `:`, `.`, `^`, `*`, `+`, `?` 로 시작하는 실제 계정 이름은 놓칩니다. 맥 꼴의 `/Users/Shared` 는 맥의 공용 폴더라 걸지 않습니다(드라이브 문자 꼴의 윈도 계정 `Shared` 는 잡습니다). 맥 꼴 `/Users/<숫자>` 는 API 경로의 ID 와 헷갈려 걸지 않으므로 숫자만으로 된 맥 계정 이름도 놓칩니다(드라이브 문자 꼴과 `/c/Users` 꼴은 숫자 이름도 잡습니다). 반대로 `/Users/<낱말>` 처럼 대문자 `Users` 로 시작하는 API 라우트는 맥 계정 이름(`admin` 등)과 가를 수 없어 경로로 보고 겁니다. 라우트가 걸리면 그 줄을 소문자 `users` 로 쓰거나, 경로가 아님을 확인한 뒤 `git push --no-verify` 로 올립니다. `/cygdrive/c/Users`, `/Volumes/<디스크>/Users` 처럼 앞에 폴더가 더 붙은 꼴과 `file://` 주소 밖에서 빗금만 인코딩한 꼴, `-isystem/Users/...` 처럼 글자가 여럿인 옵션에 붙여 쓴 경로도 놓칩니다(`-I`, `-L` 같은 한 글자 옵션에 붙인 경로는 잡습니다).
- 걸리면 커밋과 파일, 줄을 알려 줍니다. 그 줄을 고쳐 그 커밋을 다시 만드세요(마지막 커밋은 `git commit --amend`, 앞 커밋은 `git rebase -i`). 걸린 커밋이 합치기 커밋이면 `git rebase -i` 는 합치기를 빼고 이력을 한 줄로 펴므로 `git rebase -i --rebase-merges` 를 쓰고, 할 일 목록에서 그 합치기의 `merge` 줄 뒤에 `break` 를 넣어 멈춘 곳에서 고쳐 `git commit --amend` 한 뒤 `git rebase --continue` 합니다. 저장소의 첫 커밋이면 `git rebase -i --root` 를 씁니다.
- 판정은 `scripts/pre-push-path-guard.mjs` 에 있고, 걸려야 하는 줄과 걸리면 안 되는 줄의 표는 `scripts/pre-push-path-guard.test.ts` 에 있습니다. 경로가 아닌데 걸린 줄은 그 표에 더해 고칩니다.
- 훅은 Node 기본 기능만 써서 `node_modules` 가 없는 워크트리에서도 돕니다. git 을 부르는 프로그램이 `node` 를 찾지 못하면 그렇다고 알리고 올리기를 멈춥니다.
- `pnpm install` 을 한 번도 하지 않은 클론에서는 돌지 않습니다. 이 저장소의 `core.hooksPath` 를 이미 다른 폴더로 정해 두었으면 `prepare` 는 그 값을 덮지 않으므로, 이 검사를 쓰려면 직접 `git config core.hooksPath .githooks` 로 바꿉니다. 전역 설정의 훅 폴더는 이 저장소 안에서는 `.githooks` 가 대신합니다. 이 값이 정해지면 `.git/hooks` 안의 로컬 훅도 더는 돌지 않습니다. 그런 훅이 있으면 `pnpm install` 이 한 줄로 알립니다.
- 훅은 체크아웃한 커밋의 `.githooks` 폴더를 씁니다. 이 검사가 들어오기 전의 main 에서 갈라진 가지는 그 폴더가 없어 검사 없이 올라가므로, main 위로 rebase 하거나 main 을 합친 뒤 올립니다.
- 검사가 오류로 돌지 못하면 올리기를 멈춥니다. 원인을 확인한 뒤 꼭 올려야 하면 `git push --no-verify` 로 검사를 건너뜁니다.

---

## 6. 사이트 코드/스킬 자체 기여

- **사이트 코드**: TypeScript + TanStack Start. PR 전 `pnpm gates && pnpm build` 통과 필수(위 「일반 체크」와 같다).
- **미리보기 배포(main 이 아닌 브랜치의 배포된 화면을 보는 주소)를 만들려면**: PR 을 열었든 아니든 올리는 마지막 커밋의 메시지에 `Vercel-Preview: <이유>` 줄을 답니다. 줄 앞을 띄우지 않고, 이유를 비우지 않습니다. 빌드 비용을 줄이려고 이 줄이 없으면 미리보기 빌드를 건너뛰며, Dependabot PR 도 같습니다. 뒤에 올리는 커밋에는 이어지지 않으므로 다시 보려면 그 커밋에도 답니다. PR 에 커밋을 더하면 CI 와 리뷰가 다시 돌므로, 배포된 화면을 볼 것을 미리 알면 처음 올릴 때 답니다. 이미 올린 변경을 보려면 `git commit --allow-empty -s -m "chore: 미리보기 만들기" -m "Vercel-Preview: <이유>"` 로 빈 커밋을 올립니다. Dependabot PR 은 커밋을 올리면 봇이 그 PR 을 다시 맞추지 않게 되고, 포크에서 온 PR 은 이 줄을 달아도 미리보기를 만들지 않으므로(`docs/agents/issue-tracker.md` 「포크에서 온 PR 의 CI 와 미리보기 배포」), 둘 다 로컬 개발 서버(`pnpm dev`)로 봅니다. main 의 운영 배포는 이 줄과 상관없습니다.
- **Vercel 배포가 `Canceled` 로 보일 때**: main 이 아닌 브랜치라면 먼저 위의 표시가 있는지 봅니다. 표시가 있거나 main 이어도 문서, 테스트, 에이전트 지침처럼 사이트 산출물에 들어가지 않는 파일만 바뀌면 배포를 건너뜁니다. 그 브랜치에서 마지막으로 성공한 배포 뒤의 커밋을 모두 보고, 아직 배포가 없는 브랜치는 main 과 비교합니다. 둘 다 정상이며 Vercel 체크는 성공으로 남습니다. 표시가 없어 건너뛴 브랜치의 앞선 미리보기는 최신이 아닐 수 있습니다. 판정은 `scripts/vercel-ignore-build.mjs` 에 있고, 판정하다 난 오류는 빌드합니다. 표시가 있는 미리보기와 main 은 모르는 경로가 바뀌었을 때, 마지막으로 성공한 배포의 커밋이 rebase 로 사라졌을 때, 마지막 커밋이 빈 커밋(`git commit --allow-empty`)일 때도 빌드합니다. 환경 변수만 바꾼 뒤처럼 그래도 빌드가 필요하면 Vercel 대시보드에서 그 배포를 Redeploy 하며 **Use project's Ignore Build Step** 을 끄거나, 그 브랜치에 빈 커밋을 올립니다(main 이 아닌 브랜치면 그 커밋에 위의 표시를 답니다). 빌드가 새로 읽는 파일이 생기면 그 파일이 건너뛰는 목록에 걸리지 않는지 확인하세요.
- **증거로 남기는 브랜치의 이름**: 결정의 근거로 원격에 남기고 main 에 합치지 않을 브랜치는, 시제품이면 `proto/<이름>`, 비교나 채점의 결과이면 `eval/<이름>` 으로 올립니다. 이 이름의 브랜치에는 Vercel 배포가 만들어지지 않으므로(`vercel.json` 의 `git.deploymentEnabled`), 배포된 화면을 봐야 하는 브랜치에는 쓰지 않습니다. `<이름>` 에는 `/` 를 더 넣지 않습니다. 설정의 `*` 가 `/` 를 넘지 않기 때문입니다. Vercel 은 올린 커밋에 든 `vercel.json` 을 읽습니다. 이 설정이 없는 커밋에서 갈라진 브랜치는 main 을 합친 뒤 올립니다. rebase 는 다른 문서가 근거로 가리키는 커밋을 브랜치에서 없앨 수 있어 쓰지 않습니다.
- **스킬 (`.claude/skills/`)**: 영향이 크므로 변경 의도를 이슈에서 먼저 합의해주세요. 특히 `design-md/SKILL.md`의 온보딩 파이프라인이나 reference 문서 (단계 세부를 담은 `stage-*.md`, `stitch-format.md`, `rubric-design.md`, `rubric-preview.md`)를 바꾸는 PR은 사전 협의 필수. 스킬을 새로 추가하거나 공개/내부를 바꿀 때는 `src/lib/skill-asset-paths.ts`의 `PUBLIC_SKILLS`·`INTERNAL_SKILLS`에 선언하세요 — `pnpm test`(`src/lib/skill-distribution.test.ts`, CI 게이트)가 디렉터리·각 `SKILL.md`의 `metadata.internal`·`.claude-plugin/marketplace.json`을 서로 대조해, 선언 없이 들어온 스킬이나 마켓플레이스로 새는 내부 스킬을 막습니다.
- **이슈 템플릿 (`.github/ISSUE_TEMPLATE/*.yml`)**: 새 템플릿을 추가하거나 기존 템플릿의 `labels:`를 바꿀 때는 그 라벨이 레포에 실제로 존재하는지 먼저 확인하세요 (`gh label list`). 존재하지 않는 라벨은 이슈 생성 시 GitHub이 아무 에러 없이 조용히 빼버립니다 — 새 라벨이면 `gh label create`로 만들고 `.github/labels.json`에도 반영해야 `pnpm test`(`src/lib/issue-template-labels.test.ts`, CI 게이트)가 통과합니다.

---

## 7. 라이선스 동의

본 리포에 기여하면 다음 4-tier 라이선스에 동의하는 것으로 간주됩니다.

- **코드** (`src/`, `scripts/`, 설정 파일): [MIT](./LICENSE)
- **카탈로그 콘텐츠** (이 저장소가 저작한 산문·토큰 표현·프리뷰 레이아웃 — 범위와 예외는 LICENSE-CONTENT 참조): [CC BY 4.0](./LICENSE-CONTENT)
- **브랜드 자산** (`public/logos/*`, `public/preview/*/assets/*`): 각 권리자 정책 — [NOTICE](./NOTICE) 참조
- **프리뷰에 옮겨 넣은 공개 아이콘과 그림** (브랜드가 공개한 아이콘 포함): 세트마다의 라이선스. [NOTICE](./NOTICE) 의 "Stand-in art" 참조

---

## 8. 연락처

- **보안 이슈**: [Security Advisories](../../security/advisories/new)를 통해 비공개로 보고 ([SECURITY.md](./SECURITY.md))
- **저작권·상표 삭제 요청(Takedown)**: `⚖️ 삭제(Takedown) 요청` 이슈 또는 비공개 [Security Advisories](../../security/advisories/new) — [SECURITY.md Takedown 안내](./SECURITY.md#브랜드-자산콘텐츠-삭제-요청-takedown)
- **행동 강령 위반**: [CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md)
- **그 외**: [GitHub Issues](../../issues)
