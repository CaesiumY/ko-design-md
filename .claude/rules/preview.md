---
paths:
  - "public/preview/**"
  - "src/lib/preview-validator*"
  - "src/lib/preview-standard*"
  - "src/lib/preview-zones.ts"
  - "src/lib/preview-marks.ts"
  - "src/lib/preview-frame.test.ts"
  - "src/lib/preview-runtime.test.ts"
  - "src/lib/validate-preview-cli.test.ts"
  - "scripts/validate-preview.ts"
  - "src/lib/dark-sheet-backlog.ts"
  - "src/lib/preview-dark-copy*"
  - "src/lib/selector-text*"
  - "src/lib/preview-halves*"
  - "src/lib/preview-dom-diff*"
  - "scripts/preview-dom-diff.ts"
  - "src/lib/*contrast*"
  - "scripts/*contrast*"
  - "docs/preview-contrast-baseline.md"
  - "docs/preview-standard-example.html"
  - ".claude/agents/preview-html-*.md"
  - ".claude/skills/design-md/**"
  - ".claude/cache/design-md/**"
  - ".claude/skills/preview-prose-audit/**"
---

# 프리뷰 HTML, 프리뷰 기준, 산문 감사, 대비 게이트

## 프리뷰 HTML

- 검증 폭: **375 / 768 / 976(상세페이지 임베드 폭 — 역사적 사각지대) / 1440**.
  오버플로우는 중간 다열 폭에서 숨는다 — 375px만 보고 통과 판정 금지.
- 가드 요지: content 트랙은 `minmax(0, 1fr)`(bare `1fr` 금지), 다열 grid는 @media
  collapse 필수, 고정폭 자식을 감싼 flex/grid 아이템에 `min-width: 0`, 원자적 컨트롤
  그룹(segmented 등)은 `max-width: 100%` + `min-width: 0`.
- **`<style>` 안에 닫을 블록이 없는 닫는 중괄호(`}`)를 두지 않는다.** 브라우저는 최상위의 짝 없는 `}` 를
  건너뛰지 않고 다음 규칙의 머리말에 붙여 읽는다. 그 머리말은 선택자가 아니므로 뒤따르는 블록을 통째로
  버린다(`@media` 블록이면 그 안의 규칙 전부). 앞에 스코프가 붙은 꼴(`[data-theme="dark"] }`)도 같은 괄호다.
  화면은 그대로 그려지고 아무것도 알리지 않는다. seed-design 은 그렇게 좁은 폭 접기 블록이 처음 들어온
  커밋부터 죽어 있었다. 검증기가 막고, 메시지가 줄 번호와 몇 번째 `<style>` 인지, 어느 규칙 뒤인지, 무엇이
  버려지는지를 말한다. 무엇을 짝 없는 괄호로 읽는지와 읽지 못하고 지나가는 것의 정의는
  `src/lib/preview-validator.ts` 의 `strayClosingBraces` 주석이 정본이다. 괄호를 지운 뒤에는 그 뒤 블록을 다시
  읽는다. 한 번도 적용된 적이 없는 규칙이라 어느 폭에서도 본 적이 없다. 다크 시트에서 그 블록이 라이트
  규칙을 되풀이한 것이면 되살리지 않고 괄호와 함께 지운다(아래의 복사본 규칙).
- 컬러 표면 위 텍스트는 `var(--primary-foreground)` 계열 토큰 — 흰색 하드코딩 시
  다크 모드에서 대비 붕괴.
- 사이트 chrome은 라이트 고정; `[data-theme="dark"]`는 프리뷰 iframe 전용.
- **다크용 스타일(맨 끝의 `[data-theme="dark"]` 시트)에는 다크에서 달라지는 것만 적는다**(ADR 0015).
  기본은 토큰 재정의다. 달라지는 색은 `[data-theme="dark"]` 아래에서 커스텀 프로퍼티를 다시 정의해 바꾸고,
  토큰으로 옮길 수 없는 곳(로고를 `filter` 로 뒤집는 경우 등)만 그 속성을 바꾸는 규칙으로 남긴다. 라이트 규칙을
  다크 시트에 다시 적은 복사본은 두지 않는다. 검증기가 어느 프리뷰에서든 복사본을 막고(`pnpm validate:previews`,
  `pnpm test`), 예외로 둘 슬러그의 목록은 없다. 무엇이 복사본인지의 정의는
  `src/lib/preview-validator.ts` 의 `darkSheetReport` 주석이 정본이다. 이 검사들은 `preview.html` 한 장을
  읽는다. 두 파일(`light.html`, `dark.html`)로 나눈 프리뷰는 대조할 다크 시트가 없어 판정하지 않으므로
  카탈로그에 내지 않고, 내면 `pnpm test` 가 막는다.
  - **다크가 토큰 밖에서 라이트와 다르게 적는 것의 수는 슬러그별로 `src/lib/dark-sheet-backlog.ts` 의
    `DARK_OVERRIDE_RULES` 에 정확값으로 적는다.** 무엇을 세는지의 정의도 `darkSheetReport` 주석이 정본이다.
    요지는 커스텀 프로퍼티가 아닌 속성을 라이트가 주지 않는 값으로 적은 다크 규칙과, 다크에만 있는
    `@keyframes`, `@font-face` 블록이다.
    라이트를 그대로 되풀이한 규칙은 이 수에 들지 않고 위의 복사본 검사가 본다. 앞쪽 `<style>` 에 적힌 다크
    규칙과 스코프를 다르게 적은 규칙(`html[data-theme="dark"] .a` 등)도 같은 다크 규칙으로 읽는다.
    "토큰만 허용"으로 막지 않는 대신 그 수를 고정한 것이다. 늘어도 줄어도 `pnpm test` 가 막고, 실패 메시지가
    적을 줄을 말한다. 늘릴 때는 그 규칙이 왜 토큰으로 안 되는지를 PR 에 적는다. 새 항목은 줄 없이 시작한다.
    기록에 없는 슬러그는 0 으로 읽으므로 다크를 토큰 재정의만으로 쓴 프리뷰는 적을 것이 없고, 토큰 밖 다크
    규칙이 있는 새 프리뷰는 온보딩 PR 이 실패 메시지가 말하는 줄을 스스로 적고 같은 이유를 PR 에 적는다.
  - **다크 규칙은 평평하게, 스코프를 선택자 맨 앞의 루트 요소에 적는다.** 검증기는 다크 규칙을 같은 선택자의
    라이트 규칙과 짝지어 읽는다. 그렇게 읽을 수 없는 다크 규칙은 그 규칙 자체를 막는다.
    정의와, 그래도 읽지 못하고 지나가는 것의 목록은 `src/lib/preview-validator.ts` 의 `unreadDarkScopes` 주석이
    정본이다. 막히는 꼴은 스코프를 다른 자리에 적은 규칙(`:is([data-theme="dark"]) .a`,
    `body[data-theme="dark"] .a`, `.wrap [data-theme="dark"] .a`), 다른 규칙 안에 중첩해 적은 다크
    규칙(`.a { [data-theme="dark"] & { … } }`, 다크 시트의 규칙 안에 든 규칙), 머리말에 다크 테마를 적은
    at-rule 아래의 규칙(`@scope ([data-theme="dark"]) { .a { … } }`)이다. 같은 이유로 다크를 빼려고 이름을
    적은 라이트 규칙(`:root:not([data-theme="dark"]) .a`)과 `data-theme` 속성을 빌려 쓴 시연
    요소(`button[data-theme="dark"]`)도 막힌다. 라이트는 스코프 없이 적고, `data-theme` 은 페이지의 테마
    스위치로만 쓴다. 스코프 옆에 루트를 한 번 더 부른 표기(`[data-theme="dark"]:root .a`)는 `.a` 로 읽는다.
    스코프에 다른 조건을 붙인 표기(`[data-theme="dark"].panel .a`, `[data-theme="dark"]:is(html) .a`)는 막지
    않고 적힌 그대로(`:root.panel .a`, `:root:is(html) .a`) 읽으므로, 같은 조건을 적은 라이트 규칙 옆에서만
    복사본이 되고 그 밖에는 여느 다크 규칙처럼 위의 정의대로 `DARK_OVERRIDE_RULES` 의 수에 든다(토큰만 적은
    규칙은 세지 않는다). 짝은 라이트 쪽도 적힌 그대로 읽는다. 라이트 테마를 이름으로 적은 스코프 아래의 라이트
    규칙(`[data-theme="light"] .a`)은 막지 않지만 `.a` 의 다크 규칙과 짝이 되지 않고, 선택자 목록(`.a, .b`)은
    같은 목록을 같은 순서로 적은 다크 규칙하고만 짝이 된다. 그런 자리의 복사본은 복사본으로 이름 불리지 않고
    수에 든다.
  - **복사본을 걷을 때는 보이는 대로 지우지 않는다.** `[data-theme="dark"] .a` 는 선택자가 하나 더 붙어 라이트의
    더 구체적인 규칙을 이기므로, 값이 같은 다크 규칙이 다크 화면을 붙들고 있을 수 있다. 걷기 전 파일과 걷은 뒤
    파일을 `pnpm preview:dom-diff --a <걷기 전> --b <걷은 뒤>` 로 비교해 차이가 없어야 한다. 로컬에서는
    `pnpm exec playwright install chromium` 이 선행이고, 종료 코드는 차이 3, 도구 고장 1, 인자 오류 2 다.
    **이 도구는 프리뷰 기준 이행(#724) 동안만 쓰는 임시 도구다.** 무엇을 비교하는지, 종료 코드, "차이 없음"이
    보장하지 않는 것(`::placeholder` 등)의 정의는 `scripts/preview-dom-diff.ts` 머리 주석이 정본이다.
- **디자인 설명 캡션을 쓰지 않는다**(#499). 시연 자체의 글(히어로 브랜드명·슬로건·CTA, 구역 제목,
  컴포넌트·화면 재현 안 카피) 밖의 글은 닫힌 목록뿐이다 — `catalog-disclaimer` 띠 · `catalog-dummy`
  더미 데이터 표기 · `catalog-attribution` 줄 · 컴포넌트·상태 이름표(스펙·값 라벨 포함) · 조작 안내 ·
  이미지 자리 표시. md 가 말하지 못하는 것(빌린 토큰 · 값 없이 그린 자리 · 다크 해석)도 문장으로 밝히지
  않는다. **리뷰가 "가정임을 밝혀라"고 하면 노트가 아니라 그 요소의 `(가정)` 표지로 답한다**
  (요소가 화면 재현 `.screen` 안이면 화면 재현 밖 칸의 이름표·상태 이름표에 단다 — 더미 데이터 표기와 같은
  규칙). 기준은 `rubric-preview.md` 의 `## Explanatory prose` 이고, 의미 판정이라 검증기로는
  잡지 않는다.

## 프리뷰 기준

모든 프리뷰가 같은 구역을 같은 순서로, 같은 틀에 담아 보여 준다는 약속이다(ADR 0015, ADR 0017). 글자만 읽어
판정할 수 있는 부분은 프리뷰 검증기가 보고(`pnpm validate:previews`, `pnpm test`), 메시지가 어느 구역의 무엇이
틀렸는지와 고치는 법을 말한다. 아래는 요지이고, 무엇을 읽고 무엇을 읽지 못하고 지나가는지의 정의는
`src/lib/preview-standard.ts` 의 머리 주석과 각 검사의 주석이 정본이다.

- **순서.** 면책 띠, 히어로, 구역들, 그리고 있을 때만 맨 끝의 출처 표기 줄이다. 구역의 식별자와 제목, 순서, 어느
  것이 필수인지는 코드와 안내가 `src/lib/preview-zones.ts` 한 곳에서 읽는다. 안내는 그 목록을 옮겨 적지 않고 그
  파일을 가리킨다. 이 문서가 옮겨 적으면 `pnpm test` 가 막는다(무엇을 옮겨 적은 것으로 읽는지는
  `src/lib/preview-standard-docs.test.ts` 의 주석이 정본이다). 결정 기록(ADR 0015)과 용어집은 결정을 말로 적은
  글이라 구역을 이름으로 적고, 목록을 바꾸는 PR 이 함께 고친다. 화면 재현을 담는 구역은 모든 프리뷰에 있고 히어로 바로
  다음에 온다. 구역 제목은 그 파일에 적힌 제목과 글자 그대로 같다. 예전 제목이 컴포넌트에 대해 하던 말은 칸의
  이름표로 옮긴다.
- **구역에 넣기.** 컴포넌트는 생김새가 아니라 쓰임으로 구역에 넣는다. 어느 쓰임이 어느 구역인지의 정의는 ADR 0015
  의 「구역」이 정본이다. 쓰임이 고정 구역 어디에도 맞지 않는 그 브랜드만의 컴포넌트는 브랜드 고유 구역에 둔다.
- **없는 구역은 뺀다.** 항목의 DESIGN.md 가 그 구역에 드는 컴포넌트를 하나도 규정하지 않았으면 구역을 통째로
  뺀다. 빈 구역도, 다른 구역의 토큰을 빌려 지어낸 컴포넌트도 두지 않는다. 남은 구역의 순서와 제목은 그대로다.
  구역을 뺀 것이 맞는지, 컴포넌트가 맞는 구역에 들었는지, DESIGN.md 가 규정한 손끝 반응이 들어갔는지는 DESIGN.md
  를 읽어야 아는 것이라 검증기가 아니라 리뷰가 본다.
- **틀.** 틀의 마크업은 항목 파일에 손으로 쓰고, 틀의 스타일은 공용 파일 `public/preview/_runtime/frame.css` 하나에만
  있다. 프리뷰는 그 파일을 `<link>` 로 한 번 부른다.
  - 짜임은 이렇다. 면책 띠 다음에 `main.pv-page` 가 하나 있고, 그 안에 히어로(`header.pv-hero`, 프리뷰의 제목인
    `h1` 을 정확히 하나 담는다. 히어로 밖의 `h1` 은 검증기가 세지 않는다), 구역(`section.pv-zone`)들, 있을 때만
    맨 끝에 출처 표기 줄만 담는 `footer.pv-foot` 가 차례로 온다. 구역은 구역 제목(`h2.pv-zone-title`)과 칸을 담는 `div.pv-cells` 하나로 되어 있다. 칸(`div.pv-cell`)은 맨
    앞에 칸의 이름표(`p.pv-label`) 하나, 그리고 시연하는 것을 담는 자리(`div.pv-stage`) 하나를 갖는다. 화면 재현도
    칸에 담는다. 속성까지 적힌 꼴 그대로의 본보기는 `docs/preview-standard-example.html` 이다. 어느 브랜드의 것도
    아닌 문서이고 모든 구역을 제자리에 담는다. 새 프리뷰는 여기서 틀을 옮겨 쓰고, DESIGN.md 가 규정하지 않은
    구역은 뺀다. 이 파일이 검증기의 모든 규칙을 지적 없이 통과하는지와 구역 목록을 따르는지는
    `src/lib/preview-standard.test.ts` 가 본다.
  - 칸의 이름표와 시연하는 자리 사이에 두는 그 밖의 글(다크용 이름표, 더미 데이터 표기, 그 칸의 출처 표기 줄)의
    순서는 아직 정하지 않았고 검증기도 보지 않는다.
  - 틀 파일에는 색 값과 다크 규칙이 없다. 프리뷰 검증기의 색 검사는 문서 안에 적힌 CSS 만 읽어서, 링크로 부르는
    파일의 색을 보지 못한다. 틀이 쓰는 서체와 색은 항목이 `:root` 에 `--pv-` 로 시작하는 변수를 자기 토큰의 참조로
    넣어 넘긴다. 변수의 목록은 틀 파일의 머리 주석이 정본이다. 틀 파일에 색 값이나 다크 규칙을 넣으면
    `pnpm test` 가 막는다(`src/lib/preview-frame.test.ts`).
  - 항목의 `<style>` 은 틀의 이름(`.pv-…`, `#pv-…`, `[data-pv-…]`)을 선택자에 적지 않는다. 틀의 이름이 적히는
    속성을 검사하는 꼴(`[class~=pv-cell]`, `[id^="pv-"]`, `[aria-labelledby="pv-buttons"]`)도 같다. 규칙을 감싼
    `@scope` 의 머리말과, 다른 규칙 안에 중첩해 적은 규칙의 선택자에 적어도 같다. 검증기가 무엇을
    틀의 이름으로 읽고 무엇을 지나치는지의 정의는 `frameNamesIn` 주석이 정본이다. 틀의 요소에는 항목의
    class 나 `style` 속성을 붙이지 않고, 꾸밀 것은 그 안에 둔 항목의 요소에 적는다. `pv-` 로 시작하는 이름은 틀의
    것이므로 항목의 요소에 쓰지 않는다. 틀의 class 를 단 요소는 위 짜임이 정한 자리에만 선다. 시연하는 자리나
    이름표, 히어로 안에 구역이나 칸, 이름표를 또 두면 막힌다(자리의 목록은 `FRAME_HOMES` 가 정본이다). 다크
    변형(`<template>`) 안에 적은 것은 검증기가 보지 못한다.
  - `main.pv-page` 밖에는 면책 띠 하나와 아이콘 스프라이트만 둔다. 아이콘 스프라이트는 `<defs>` 와 `<symbol>` 만
    담은 `<svg>` 다. 그리는 것이 든 `<svg>` 와 두 번째 면책 띠는 막힌다. 다크 변형(`<template data-theme-variant>`)도
    막힌다. 공용 스크립트가 다크에서 그 안의 것을 그 자리에 그리기 때문이다. 브라우저가 그리지 않는 요소(다크 변형이
    아닌 `<template>`, `<script>`, `<style>`)는 이 검사가 세지 않는다.
  - 틀의 감싸개에는 요소 없이 글을 바로 적지 않는다. `<body>`, `main.pv-page`, `section.pv-zone`, `div.pv-cells`,
    `footer.pv-foot` 에 바로 적은 글은 어느 칸에도, 어느 이름표 아래에도 들지 않아 막힌다. 칸(`div.pv-cell`)에 바로
    적은 글은 위의 "아직 정하지 않았다"에 들어 검증기가 보지 않는다.
  - 더미 데이터 표기는 그것이 가리키는 것과 같은 칸에 둔다. 정부 식별자 규칙은 표기와 식별자가 같은 묶음에
    있는지를 보는데, 모든 칸이 함께 드는 틀의 감싸개(`pv-page`, `pv-zone`, `pv-cells`)는 묶음으로 치지 않는다.
- **직접 조작 범위.** 방문자가 직접 해 볼 수 있는 것은 손끝 반응(hover, 눌림, 초점)과, 켜고 끄기와 하나 고르기까지다.
  정의는 ADR 0015 의 「직접 조작」이 정본이다.
  - 손끝 반응은 DESIGN.md 가 규정한 것만 실제로 반응하는 스타일로 넣는다.
  - 구역의 칸에서 스위치, 체크박스, 라디오는 실제 입력 요소로, 아코디언은 브라우저의 기본 펼침 요소로 그린다.
  - 탭, 세그먼트, 하나만 고르는 칩처럼 하나를 고르는 묶음은 공용 스크립트(`public/preview/_runtime/iframe.js`)가
    맡는다. 묶음에 `data-pv-toggle="aria-selected"`(또는 `aria-pressed`, `aria-checked`)를, 선택지마다
    `data-pv-option` 을 적으면 누른 선택지만 그 속성이 `"true"` 가 되고 나머지는 `"false"` 가 된다. 선택된 모습은
    항목의 CSS 가 그 속성으로 그린다. 아무것도 보이거나 숨기지 않으므로 탭이 가리키는 패널은 두지 않는다.
    테마마다 따로 실린 묶음에서도 되고, 고른 것은 그 묶음에 남는다.
  - 프리뷰는 자기 스크립트를 갖지 않는다. `src` 없는 `<script>`, 태그에 적은 이벤트 핸들러(`onclick="…"` 처럼 이름이
    `on` 과 그 뒤의 영문자로만 된 속성), `javascript:` 주소가 모두 자기 스크립트다. 공용 스크립트가 아닌 `<script src>` 는
    예전부터 있던 검사가 막는다. 눌러도 아무 일도 없어야 하는 컨트롤은 `<button type="button">` 으로 쓴다. 넘어가지
    않아야 하는 폼을 어떻게 적을지는 아직 정하지 않았다(krds 를 옮길 때 정한다).
  - 직접 그린 셀렉트, 다이얼로그, 메뉴는 열리게 만들지 않고 열린 모습을 칸에 그려 둔다.
- **군더더기 없는 코드**(ADR 0017). 아무 요소도 가리키지 않는 스타일 규칙을 두지 않는다. 검증기는 선택자가 요구하는
  class 나 id 가 문서 어느 태그에도 없는 규칙을 그런 규칙으로 읽는다(정의는 `unusedRules` 주석). 요소에 직접 적은
  같은 `style` 은 class 하나로 묶는다. 같은 값이 `INLINE_STYLE_REPEAT_LIMIT` 개 이상의 요소에 적혀 있으면 검증기가
  경고하고, 이것은 어느 프리뷰에서도 막지 않는다.
- **아직 옮기지 않은 프리뷰.** 프리뷰 기준 이전에 쓴 프리뷰의 슬러그는 `src/lib/preview-standard-backlog.ts` 의
  `PREVIEW_STANDARD_BACKLOG` 에 있다. 목록에 있는 슬러그는 위 검사에 걸려도 경고만 받고, 목록에 없는 슬러그는
  막힌다. 목록에 있는데 이미 기준을 따르는 슬러그는 `pnpm test` 가 목록에서 빼라고 실패시킨다. 목록은 줄어들기만
  한다. 프리뷰를 옮기는 PR 이 그 슬러그의 줄을 빼고, 새 항목은 줄을 더하지 않고 처음부터 기준을 따른다. 기준이
  들어온 날의 목록에 없던 슬러그를 더하면 `pnpm test` 가 막는다. 한 번 빠진 슬러그의 줄을 되돌려 넣는 것은 테스트가
  가리지 못하므로 리뷰가 막는다. 온보딩 스킬이 임시 폴더에서 돌리는 검사는 스킬이 틀을 가르칠 때까지 경고만
  한다(#740).

## 프리뷰 산문 감사

**프리뷰 산문을 고치기 전에 `.claude/skills/preview-prose-audit/SKILL.md` 를 반드시 읽을 것.** 판정의 뼈대는
하나다 — **"md에 없음"은 결함의 근거가 아니다**(md는 손실 전사일 수 있다). md 또는 상류가 반증할 때만 결함이고,
상류를 확인 못 하면 판정하지 않고 유보한다.

## 프리뷰 대비 게이트 (`pnpm gate:contrast`)

CI 의 **별도 `contrast` 잡**에서 돈다. 프리뷰 대비를 라이트·다크 × 4폭으로 전수 재고
`docs/preview-contrast-baseline.md` 의 총계 표와 대조해, 개별 미달이 아니라 **그 수가 움직였는지**만
막는다(ADR 0007). 대비와 별개로, 텍스트 요소가 하한 `MIN_TEXT_ELEMENTS` 미만인 얇은 프리뷰도 막는다(ADR 0013). **수치는 CI 가 정본이다** — 폰트 폴백이 OS 마다 달라 줄바꿈과 판정이 바뀔 수 있다.
로컬에서 돌리려면 `pnpm exec playwright install chromium` 이 선행이고, 종료 코드는 어긋남 또는 얇은 프리뷰 3 · `--self-check` 의
측정기 고장 1 · 인자 오류 2 다(정의는 `scripts/audit-contrast.ts`).

**총계 표를 갱신하는 PR 은 발행색 분류표와 보류 사유 표도 함께 다시 낸다** — 그 CI run 번호로
`pnpm audit:contrast:rebaseline <run id>` 를 돌리면 산출물(`contrast-report`)을 받기 전에 묻고, 표와 분류 run
기록을 그 run 으로 다시 쓴 뒤 사람이 쓸 날짜 산문(총계 문장의 날짜와 run 포함)을 남은 일로 찍는다(어긋나면 `pnpm test` 가 막고, 실패 메시지가 이 명령을
가리킨다). 분류표에 행이 있는 항목의 팔레트(`colors:` 나 관찰색 목록)나 항목을 읽는 코드(`paletteOf`, OKLCH 변환)를 바꾸는 PR 도 그 PR 의 CI run 으로 같은 명령을
돌린다 — 분류 run 기록이 분류에 쓴 팔레트의 지문을 담고, 어긋나면 `pnpm test` 가 그 슬러그 이름으로 막는다(#669).
새 항목은 다음 재집계까지 면제되므로 온보딩의 등록처는 늘지 않는다. 비텍스트 `fail`·`borderline` 은 `gate:contrast` 가 warn 만 내므로 비텍스트 쪽은 두 표가
함께 낡을 수 있다.

스킬 루프 안의 `pnpm audit:contrast:staged`(Stage 9a3, ADR 0009)는 미달을 **warn** 으로만 합친다. 테마별 텍스트 요소 수도 CI 와 같은 방식으로 세어, `MIN_TEXT_ELEMENTS` 아래면 얇은 프리뷰 **warn** 을 하나 더한다. 리뷰어는 그 경고가 있으면 컴포넌트 범위 점수(Item 4)를 만점으로 주지 않고, 경고가 남아 있으면 루프가 점수와 상관없이 저자 회차를 더 돈다(3회차까지).
Chromium 이 없거나 측정이 깨지면 exit 0 과 `render.skipped` 를 남기는데, 이것은 "미달 없음"이 아니라
"재지 않음"이다. exit 2 는 호출이나 그 파일이 잘못된 경우뿐이다. 로컬 수치라 기준선과 대조하지 않는다.
