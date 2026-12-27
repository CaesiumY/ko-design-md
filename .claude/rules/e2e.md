---
paths:
  - "e2e/**"
  - "playwright.config.ts"
  - "scripts/e2e-server.ts"
  - "scripts/built-server.ts"
  - ".claude/skills/design-md/scripts/board-prep/page.ts"
  - ".claude/skills/design-md/scripts/board-prep/page-sheets.ts"
  - ".claude/skills/design-md/scripts/board-prep/render-page.ts"
  - ".claude/skills/design-md/scripts/board-prep/pictures.ts"
---

# E2E 스모크 (`pnpm test:e2e`)

홈 검색·카테고리, 상세 탭과 `?tab=`, 프리뷰 테마 토글, 상세 페이지와 홈 목록의 조회수, 홈 목록의 정렬, 프리뷰 틀(칸 여백 변수로 편 화면 재현, 숨긴 입력의 초점
표시, 강제 색상 모드의 초점, 강제 색상 모드의 모양과 켜짐(기준 항목 `toss`)), 휴대폰 폭과 640px 경계의 페이지 좌우 여백과 가로 넘침, 휴대폰 목록의 이름 잘림, 방문 통계로 가는 주소, 화면 수집이 빈 화면으로 보는 페이지, 화면 수집이 남기는 스타일시트 원본, 보드 로컬 렌더의 올린 그림을
Playwright 로 실제 브라우저에서 돈다.
Chromium 이 필요해 CI 에서는 **별도 `e2e` 잡**이다. 로컬은 `pnpm exec playwright install chromium` 이 선행이다.
- **dev 서버가 아니라 빌드된 서버(포트 4174)를 상대한다** — dev 는 일부 라우트가 다르게 답한다
  (`catalog.md` 의 `.md` 404 항). `scripts/e2e-server.ts` 가 `.output/` 이 빌드 입력보다 낡았으면 `pnpm build` 부터 한다.
  포트에 떠 있는 서버는 재사용하지 않는다 — 재사용하면 낡음 검사를 건너뛴다. 4174 가 차 있으면 그 서버를
  끈다(4173 은 `test:http`, `measure:bundle` 과 미리보기 몫이다).
- **기대값은 `services/*.md` 에서 계산한다**(`e2e/support/catalog.ts`) — 항목 수·순서를 테스트에 적지 않아
  새 항목이 E2E 를 깨지 않는다(아래 이름 잘림 예외를 뺀다). 고정 기준점은 `toss` 하나다(아래 프리뷰 틀 예외를
  뺀다). 사이트의 필터 코드를 가져다 기대값을 만들지 말 것 — 함께 틀려 늘 통과한다. 항목 읽기(`buildDoc`)와
  카테고리 라벨은 사이트 것을 쓰므로 그 둘의 회귀는 단위 테스트 몫이다.
- 조회수를 보는 테스트는 `e2e/support/view-count-site.ts` 의 `test` 를 쓴다. 테스트마다 가짜 Upstash
  (`e2e/support/fake-upstash.ts`)와 그것에 연결된 사이트 서버를 따로 띄운다. 공용 서버(4174)를 함께 쓰면 동시에
  도는 테스트가 같은 항목을 열어 숫자가 섞이기 때문이다. 공용 서버는 조회수가 꺼진 채 돌아서, 저장소에 연결하지 않은
  사이트의 화면은 거기서 본다. 진짜 Upstash 의 주소나 키를 테스트에 넣지 말 것.
- 홈 목록의 순서를 보는 테스트는 `e2e/tests/home/flows/list-sort-flows.ts` 의 `byAdded` 와 `byViews` 로 기대 순서를
  만든다. 항목 문서의 추가일과 테스트가 가짜 저장소에 넣은 숫자에서 계산하며, 사이트의 정렬 코드를 부르지 않는다.
- 휴대폰 폭(375px) 목록 줄에서 이름이 다 들어가지 않아 말줄임으로 잘리는 항목은 E2E 가 막는다(`e2e/tests/layout/`). 이름 옆에
  Updated 배지가 붙으면 배지와 함께 들어가야 한다. 새 항목, 이름을 바꾼 항목, `last_updated` 를 바꿔 배지가 붙는
  항목이 모두 걸릴 수 있다. 막히면 목록 줄부터 고친다. 이름은 브랜드가 스스로 쓰는 짧은 이름이 있을 때만 그것으로
  바꾼다.
- 프리뷰 틀 스펙(`e2e/tests/preview/specs/preview-frame.spec.ts`)은 예외로 특정 항목의 값을 적는다.
  슬러그와 선택자(class, 입력의 종류와 role 등), 보이는 글(예: 계좌번호), CSS 변수 이름(예: `--sp-focus-ring`),
  계산된 스타일 값(예: box-shadow 문자열)이 그렇다. 특정 프리뷰에서
  잃었던 폭이나 초점(강제 색상 모드에서만 사라지던 것 포함)을 고정하고, 틀의 초점 윤곽선과 DESIGN.md 가 규정한
  초점이 어떻게 만나는지를 실제 프리뷰로 보이는 검사라 항목 목록에서 계산할 수 없다. 적는 슬러그는 그 회귀가 있었던 프리뷰와, 그 만남을 보이는 프리뷰뿐이다
  (`toss` 는 위의 기준점이다). 프리뷰를 열 때 `bySlug`(`e2e/support/catalog.ts`)로 항목을 먼저 읽어, 항목이 빠지면
  슬러그 이름으로 실패한다.
- 온보딩 스펙(`e2e/tests/board-prep/`)은 사이트를 열지 않는다. 빈 화면 스펙과 스타일시트 스펙은 테스트가 적은 페이지를 화면 수집 코드로 재고,
  올린 그림 스펙은 테스트가 적은 보드를 로컬 렌더 코드로 그린다. 진짜 브라우저가 필요해 여기 있다.
- `e2e/` 는 vitest 에서 제외돼 있다 — `*.spec.ts` 가 vitest 기본 수집 패턴에 걸리기 때문이다.
- 구조는 e2e-flow 스킬 관례다(저장소 밖 도구 — 없어도 구조만 따르면 된다). `e2e/tests/{도메인}/specs`·
  `flows`·`e2e/helpers`. 스킬 템플릿 9종 중 안 쓰는 것도 스킬이 그 9개 이름으로 셋업 완료를 판정하므로
  남겨 둔다.
- `@playwright/test` 와 `playwright` 는 같은 버전이어야 한다(다르면 Chromium 이 두 벌 깔린다).
