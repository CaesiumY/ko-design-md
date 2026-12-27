# design.md 스켈레톤

`services/{slug}.md` 를 새로 만들 때 통째로 복사해 채우는 뼈대다. 규칙의 근거와
예외는 [`stitch-format.md`](./stitch-format.md) 가 갖는다 — 이 문서는 **무엇을 어느
순서로 쓰는지**만 보여 준다. 둘이 어긋나면 `stitch-format.md` 가 정본이다.

채우고 나면 `pnpm validate:draft <file> --slug <slug>` 로 확인한다.

## Google DESIGN.md 정규명 대응

카탈로그 섹션 순서는 Google 이 발행한 DESIGN.md 명세
(`github.com/google-labs-code/design.md`, 버전 `alpha`) 의 정규 순서와 어긋나지
않는다. 명세의 섹션은 **전부 optional** 이고, 순서 검사도 명세가 아는 섹션만
추려서 보므로 카탈로그 고유 섹션이 사이에 끼어도 문제가 없다. 다만 린터의 새 버전이 그
제목을 알게 되면(`Motion` 이 그랬다) 자리도 검사한다.

| 카탈로그 섹션 | 명세 정규명 | 관계 |
| --- | --- | --- |
| `Brand & Style` | `Overview` | 명세가 인정하는 **별칭** — 그대로 쓰면 된다 |
| `Colors` | `Colors` | 동일 |
| `Typography` | `Typography` | 동일 |
| `Spacing` · `Rounded` | `Layout` | **의도적 분리.** 명세는 한 섹션이지만 카탈로그는 둘로 나눈다. 토큰은 frontmatter `spacing:`·`rounded:` 키가 가르므로 헤딩을 합쳐도 추출은 안 깨지지만, `REQUIRED_SECTIONS` 가 두 헤딩을 모두 요구해 `missing-section` 으로 막힌다 |
| `Elevation & Depth` | `Elevation & Depth` | 동일 |
| `Shapes` | `Shapes` | 동일 |
| `Motion` (선택) | `Motion & Micro-interaction` | `@google/design.md` 0.5.0 부터 인정하는 **별칭**. 쓰면 `Shapes` 와 `Components` 사이에 둔다 |
| `Components` | `Components` | 동일 |
| `Do's and Don'ts` | `Do's and Don'ts` | 동일 |
| `Responsive Behavior` · `Known Gaps` · `References` | — | 카탈로그 고유. 명세는 모르는 헤딩이지만 **결함으로 잡지 않는다** |

**토큰은 frontmatter 에 쓴다** — 그 자체가 명세 형태다. 그림자도 frontmatter
`elevation:` 에 쓴다. **본문에는 ```yaml 펜스를 두지 않는다** — 섹션을 가리지 않고
`validate:draft` 가 block 한다(`token-fence` · `body-yaml-fence`). 이 파일이 변환 없이
그대로 `/services/{slug}/DESIGN.md` 로 발행되고, 공식 린터는 본문 yaml 펜스를 최상위
스키마 키로 읽기 때문이다. 모션 이징과 duration 은 본문 ```` ```text ```` 펜스에 적는다.
독자에게는 닿고 린터는 읽지 않는다. 명세에는 frontmatter `motion:` 맵이 있지만 이 카탈로그는
쓰지 않는다(까닭은 `stitch-format.md` 의 "Token expression"). 컴포넌트는 두 곳에
쓴다 — 대표 부분의 값 가운데 명세의 여덟 속성에 드는 것은 frontmatter `components:` 에, 전체 스펙은 본문 펜스에(규칙은
`stitch-format.md` 의 "Component tokens in the frontmatter `components:` map").

## 스켈레톤

`{{...}}` 는 채울 자리, `<!-- -->` 주석은 채우고 나서 지운다.

````markdown
---
name: {{브랜드명 — 한국어 정식 표기. 사이트 H1·OG·RSS 제목이 된다}}
design_system_name: {{디자인 시스템의 고유 이름. 브랜드명과 다를 때만 쓴다(GDS, Vapor UI). 없으면 이 줄을 지운다}}
slug: {{a-z0-9- 만. 파일명과 반드시 같아야 한다}}
category: {{finance|messenger|commerce|delivery|mobility|content|community|travel|gov|developer|education|career|etc 중 하나}}
last_updated: "{{YYYY-MM-DD — 기억이 아니라 조회한 날짜}}"
created_at: "{{YYYY-MM-DD — 카탈로그 정렬 키. last_updated 보다 이를 수 없다}}"
lang: ko
logo: https://getdesign.kr/logos/{{slug}}.{{svg|webp|avif}}
colors:
  ## {{그룹 라벨 — 이 주석 행이 그룹을 연다. 사이드카 `group` 이 되어 Tokens 탭의 구분 라벨로 렌더된다}}
  {{token-name}}: oklch({{L C H}})   # {{용도. 브랜드 발행 #HEX}} ← 트레일링 주석이 사이드카 `note`
  {{token-name-2}}: oklch({{L C H}})
  ## {{다크 램프가 있으면 이름을 갈라 쓴다 — 한 이름 두 값은 대조를 꺼 버린다. 다크 쪽에만 dark- 접두, 라이트 쪽은 이름 그대로(테마 접미 …-dark·…-light 금지)}}
  dark-{{token-name}}: oklch({{L C H}})
  {{alias-name}}: "{colors.{{token-name}}}"   # 참조는 반드시 인용 — 안 하면 YAML 이 flow mapping 으로 읽어 값이 null 이 된다. 키가 본문 역할 표의 이름이면 여기가 아니라 아래 역할 참조 행 블록에 쓴다
  ## {{역할 참조 행 — 브랜드가 팔레트 위에 역할 계층을 발행했으면 반드시 싣는다(본문 역할 표와 두 벌). "발행"의 범위·참조 행을 싣는 조건·CI 등록 의무는 stitch-format.md 「Role → palette reference rows」. 발행한 역할 계층이 없거나, 모든 역할이 그 절이 말하는 이유로 참조 행에서 빠질 때만 이 줄과 아래 두 줄을 지운다}}
  {{table-role}}: "{colors.{{token-name}}}"
  dark-{{table-role}}: "{colors.dark-{{token-name}}}"   # 다크 짝 이름은 dark- 접두로만 짓는다(…-dark 접미 금지). 상류가 다크 짝을 발행하지 않으면 이 줄만 지운다. 가리키는 곳은 상류가 다크에서 칠하는 대로다. 팔레트가 한 벌인 체계는 라이트와 다른 단계여도 dark- 없는 키를, 테마 불변 팔레트(static-*)는 라이트와 같은 키를, 역할을 가리키는 역할은 그 역할의 dark- 짝을 가리킨다(정본 참조)
typography:
  {{style-name}}:
    fontSize: {{56}}px
    fontWeight: {{700}}
    lineHeight: {{1.30}}
    letterSpacing: {{0}}em
spacing:
  {{space-1}}: {{4px}}
rounded:
  {{radius-s}}: {{8px}}
elevation:
  {{shadow-name}}: 0 {{1}}px {{2}}px oklch({{L C H}} / {{0.06}})   # {{용도}} ← 한 줄에 하나, 인용하지 않는다. 다중 레이어는 콤마로 잇는다
components:
  {{component-name}}:
    backgroundColor: "{colors.{{token}}}"
    textColor: "{colors.{{token}}}"
    rounded: "{rounded.{{token}}}"
    height: {{48}}px
  {{component-name}}-hover:
    backgroundColor: "{colors.{{token}}}"
---

# {{브랜드명}} — design.md

<!-- 다듬을 것: 초안에서 이 주석을 지운다(남기면 validate:draft 가 막는다).
     아래 한 줄이 한 줄 소개다. 규칙은 stitch-format.md 의 "Standard section order" 첫 문단과 그 아래 목록이 정본이다.
     사이트는 HTML 주석을 건너뛰지 않아, 남기면 주석 첫 줄이 한 줄 소개가 된다. -->

{{브랜드명}}은/는 {{무엇을 하는 서비스}}이고 [src:N], {{화면의 시각적 특징}} [src:N].

## Brand & Style

{{디자인 철학·타깃·정서적 톤. 기업 미션이 아니라 시각/UX 의도를 쓴다.
  무드를 한 문단으로 요약하고, 그 판단의 근거를 [src:N] 으로 붙인다.}}

## Colors

{{팔레트의 의도·역할·프로비넌스를 산문으로. **값은 frontmatter 가 갖는다** —
  여기에 다시 나열하면 드리프트하는 두 번째 사본이 된다. 표는 토큰 맵이 담을 수
  없는 것(용도 매트릭스, 라이트/다크 짝)을 실을 때만 쓴다. 각 주장에 [src:N].
  예외 하나 — 브랜드가 팔레트 위에 역할 계층을 발행했으면 역할 표는 의무다. 역할 이름은
  첫 열에 백틱으로 두고 가리키는 팔레트 토큰을 적는다. frontmatter 역할 참조 행과 두 벌이다
  (stitch-format.md 「Role → palette reference rows」).}}

## Typography

{{서체 선택의 근거와 역할 배분. 값은 frontmatter `typography:` 에.
  본문, 제목, 코드, 지정 자리의 서체는 브랜드가 쓰는 것을 적는다. Pretendard 는 자료에 한글 서체의
  근거가 없을 때의 기본이다(카탈로그가 고른 대체 글꼴). 브랜드가 쓰는 서체 스택은 Pretendard 를
  포함해 frontmatter `fonts:` 맵에 적는다.
  불러오는 주소는 공개 라이선스를 확인한 브랜드 서체만 그 서체가 든 `fonts:` 스택 이름 뒤에 `-src` 를
  붙인 **최상위** 키(`font-display-src:`, `font-sans-src:`, `font-mono-src:` 등)에 적고(가능하면
  버전이나 커밋 고정), 브랜드 전용 서체와 대체 글꼴의 주소는 적지 않는다. 브랜드가 쓰는 Pretendard 도
  주소를 적고, 두 빌드 가운데 스택에 처음 나오는 Pretendard 이름에 맞는 주소를 고른다. 스택 맨 앞이
  다른 서체라 그 키가 이미 차 있으면 Pretendard 주소는 키 대신 이 절에서 불러오는 곳을 말하는 문장에
  적는다. 무료로 배포되는 서체(만든 곳이 거저 나눠 주지만 공개 라이선스는 아닌 서체)는 만든 곳의
  라이선스 본문이 임베딩이나 서버 탑재를 허용한다고 읽히고(눈누 같은 글꼴 목록 사이트의 요약표만으로는
  부족하고 본문과 함께 본다), 버전을 고정한 공개 복사본 주소가 열리고, 이 절에 이용 조건과 그 주소가
  제3자 복사본이라는 사실을 적을 때만 주소를 싣는다(11번가 고딕이 이 기준을 통과했다). 여기어때
  잘난체는 기준을 통과하지 못했지만 알고 고른 예외로 주소를 둔다(stitch-format.md "Webfont source
  URLs"). 그 항목에는 화면을 만드는 쪽이 이 서체를 불러오고, 제3자 복사본이며 웹 사용이 확인되지 않았다는 것을
  화면을 맡긴 사람에게 알리라고 적는다. 빼는 것은 그 사람이 고른다(ADR 0016). 굵기마다 파일이 따로인 서체는 키에 보통 굵기 파일을 적고, 나머지 굵기의 파일은 전체 주소와
  굵기를 아래 불러오는 법 문장에 적는다. 주소를 적은 서체는 이 절에 어디서 불러오는지 한 문장을 적는다. 공개 서체인데 주소가
  없으면 그 서체가 없는 기기는 다음 순위 글꼴로 보인다.}}

## Spacing

{{그리드의 기준 단위와 그 근거. 값은 frontmatter `spacing:` 에.}}

## Rounded

{{곡률 체계가 무엇을 구분하는지. 값은 frontmatter `rounded:` 에.}}

## Elevation & Depth

{{그림자 체계와 깊이 언어. 값은 frontmatter `elevation:` 에. 브랜드가 발행하지
  않으면 섹션을 지우지 말고 "공개된 elevation 체계가 없다" 를 근거와 함께 한 줄로
  적는다(그때는 `elevation:` 맵을 지운다). 모션 토큰을 곁들이려면 ```text 펜스로.}}

## Shapes

{{곡률·기하 언어. 각진 편인지 둥근 편인지, 아이콘 그리드가 있는지.}}

## Components

<!-- 기능이 다른 변형과 의미 있는 상태는 각각 ### 로 분해한다.
     ### 는 그릴 수 있는 컴포넌트에만 쓴다. 공통 규칙, 측정 표, 패키지 토큰 표, 커버리지
     목록은 첫 ### 앞의 본문이나 맞는 다른 절에 둔다(stitch-format.md "Component variant decomposition").
     프로즈에서 토큰을 가리킬 때는 {group.name} 형식을 쓰고, 가리키는 키는 frontmatter 에
     선언돼 있어야 한다(`unresolved-token-ref`). -->

### {{component-name}}

{{치수·상태·토큰 참조. 각 주장에 [src:N].}}

## Do's and Don'ts

**Do** {{…}} [src:N]

**Don't** {{…}} [src:N]

<!-- 최소 하나는 도메인 경계 Don't 여야 한다 — 소비자는 시각 언어를 빌리는
     것이지 이 브랜드의 제품 개념·플로우·카피를 가져가는 게 아니다.
     design_system_name 이 있으면 벤더 중립 Don't 도 추가한다(시스템 이름·
     패키지명·클래스 접두를 소비자 UI 에 노출하지 않는다).
     이 둘은 카탈로그 정책이라 [src:N] 이 필요 없다. -->

## Responsive Behavior

{{브레이크포인트 표 + Key Changes, 터치 타깃, 컴포넌트별 축소 전략.}}

## Known Gaps

- {{리서치에서 끝내 확인하지 못한 것. 정직한 2~5개.}}
- {{키가 아직 정해지지 않은 패키지 컴포넌트 토큰이 있으면 빠짐없이 하나씩, 이 꼴 그대로: `` `button.primary.radius` — 키 미정(패키지 컴포넌트 토큰) ``. 값은 본문 패키지 토큰 표에 있다고 덧붙여도 된다. 2~5개에 세지 않고, 하나만 있어도 이 절을 둔다.}}
- {{조사 정리본의 색 절과 컴포넌트 절에 있지만 일부러 싣지 않은 색이 있으면(색 변환표가 쓰지 말라는 색은 빼고) 이유마다 하나씩, 이 꼴로: ``싣지 않은 색: `oklch(…)`, `oklch(…)` — 이유``. 2~5개에 세지 않는다.}}

## References

1. {{https://… 공개 URL — 소스의 성격만 짧게. 출처 목록은 여기 한 곳이다}}
````

## 채우면서 자주 틀리는 것

이번 표준 준수 작업에서 나온 경고 31건 중 **28건이 아래 두 가지**였다.

- **테마별 팔레트에 같은 이름을 두 번 쓰기.** `dark-` 로 가른다. 위 frontmatter
  `colors:` 스켈레톤 참고.
- **출처를 추가하고 인용하지 않기.** References 에 URL 을 넣었으면 **같은 커밋에서**
  본문 어딘가에 `[src:N]` 으로 쓴다. 나중에 지우려면 `[src:N]` 이 정수 인덱스라
  뒤 번호가 전부 밀린다 — 실측으로 한 항목에서 인용 214회 재번호가 필요했다.

여기에 하나 더:

- **`typography:` 를 인라인으로 쓰기.** 이름 줄은 **비우고** 속성을 네 칸 들여쓴다.
  `{{style-name}}: { size: …, weight: … }` 꼴은 추출기가 못 읽어 **타입 토큰이 0개**가
  되는데, `tokens:check` 는 방금 자기가 만든 빈 사이드카와 일치하므로 통과한다.
  속성명도 스펙 이름(`fontSize`·`fontWeight`·`lineHeight`·`letterSpacing`)이지
  사이드카 이름(`size`·`weight`)이 아니다.
- **`letterSpacing`/`tracking` 에 단위 빼먹기.** `0` 은 CSS 로는 유효하지만 명세의
  Dimension 은 px/em/rem 만 받는다. `0em` 으로 쓴다.

`components:` 에서 자주 틀리는 것(#389, #765):

- **변형을 중첩하기.** `button-primary:` 아래 `hover:` 를 두면 표준 도구가 자식을 통째로
  버린다. `button-primary-hover` 처럼 평평한 이름으로, 본문 `###` 과 같은 이름을 쓴다. 브랜드 토큰 패키지가
  경로로 발행한 컴포넌트 토큰을 옮긴 행만은 그 경로를 케밥 표기로 이은 키를 쓰고, 끝의 색 단계(`background`, `text`)는
  맵 속성(`backgroundColor`, `textColor`)으로, 그 `Hover` 꼴은 `-hover` 접미로 옮기며, 한 경로의 색 단계는 평소 꼴끼리 한 행, `Hover` 꼴끼리 한 `-hover` 행에 합친다
  (`button.solidPrimary.background` 와 `.text` 는 `button-solid-primary` 한 행, `.backgroundHover` 와 `.textHover` 는
  `button-solid-primary-hover` 한 행, #624 결정 6. 그 밖에 뺀 경로 단계는 본문에 적는다. 어느 단계를 빼도 되는지는 아직 정하지 않았으니 하나하나 적는다).
  그 행의 색 값은 본문 패키지 토큰 표 첫 열의 경로(키가 합친 여러 행)로, 패키지가 발행하지 않은 다른 값(번들 스펙의
  `rounded`, `height`, `padding`)은 그 컴포넌트의 `###` 펜스로 짝을 짓는다. 그 `###` 은 그 값 때문에 따로 맵 행을
  둘 필요가 없다(#624 결정 5). 패키지가 맵이 받는 색 아닌 컴포넌트 토큰(경로 끝이 radius, height, padding, size, width, 타이포)이나
  끝 단계가 `background`, `text` 로 시작하고 `Hover` 아닌 접미가 붙은 토큰(`backgroundPressed`, `backgroundSelected`, `textSubtle`. `checkbox.checked.background` 처럼 경로 중간의 상태는 해당 없음)이나 끝 색 단계가 `background`, `text`, `border`, `icon`, `accent`, `color` 어느 것으로도 시작하지 않는 토큰(`bg`, `fg`, `fill`, `surface`)을 발행하거나, 규칙대로 지은 최종 키(본문이 밝힌 단계 빼기까지 적용한 키)가 다른 키(다른 패키지 경로나 번들 컴포넌트의 `###` 이름이나 맵 행 키)와 겹치면 키가 아직 정해지지 않았으니
  키를 짓지 않는다. 맵에 싣지 않고 본문 패키지 토큰 표에만 두며 `## Known Gaps` 에 `` `{package path}` — 키 미정(패키지 컴포넌트 토큰) `` 꼴의 불릿으로 적는다. 초안 확인
  단계(Stage 7)가 그 목록을 메인테이너에게 보여 주고, 그 토큰의 키 짓기 규칙이 `stitch-format.md` 에 더해지기 전까지는
  맵에 싣지 않는다(#624 결정 7. 작성 에이전트는 사용자에게 직접 물을 수 없다).
  여덟 속성 밖의 패키지 컴포넌트 토큰(teamsparta `card.shadow` 같은 그림자)은 그런 표시 없이
  본문 패키지 토큰 표에만 둔다. 끝 색 단계가 `border`, `icon`, `accent`, `color` 로 시작하는 색 토큰(`border`, `borderDisabled`, `icon`,
  `accent`, `color`. 예: `spinner.indicator.color`)도 표시도 맵 행도 없이 본문 패키지 토큰 표에만 둔다(#624 결정 8). 다른 컴포넌트 행은 색이 발행 토큰을 가리켜도 `###` 이름을
  따른다(`stitch-format.md`).
- **값에 산문 섞기.** `28 또는 32`·`top-left (10, 10)` 은 토큰이 아니라 노트다. 본문에 쓴다.
- **치수에 단위 빼먹기.** 컴포넌트의 `height`·`padding` 등도 Dimension 이다. 토큰이 있으면
  참조, 없으면 `48px` 처럼 `px`·`em`·`rem` 을 붙인다(`%`·`vw` 는 명세의 Dimension 이 아니라 본문에만). 값은 하나다 — `padding: 12px 16px` 같은 여러 값
  단축형은 명세의 Dimension 이 아니라 본문에만 쓴다.
- **참조를 따옴표 없이 쓰기.** `backgroundColor: {colors.x}` 는 YAML 이 맵으로 읽어 표준 도구에
  색이 아닌 값으로 남는다.
- **보조 부분의 값을 자리에 싣기.** 맵의 한 자리에는 대표 부분의 값 하나만 싣는다. 글자 자리(`textColor`, `typography`)는
  주된 글자, 바탕 자리(`backgroundColor`)는 컴포넌트의 면을 이루는 색(본문에 자신의 바탕이 없으면 면의 대부분을 이루는 반복 칸의 바탕), 상자 자리(`rounded`, `padding`, `size`, `height`,
  `width`)는 컴포넌트 자신의 바깥 상자다. 배지, 머리 칸, 안쪽 입력 홀더 같은 보조 부분의 값은 본문에만 두고, 대표 부분의
  값이 본문에 없으면 그 자리를 비운다(`stitch-format.md` 의 "Each slot carries the value of one part").

값은 둘 중 하나여야 한다 — **따옴표 친 참조**, 또는 **`px`/`em`/`rem` 치수 하나**. 보조 부분의 값을 실은 것은 검토자가 보고,
그 앞의 넷은 모두 초안 검사기가 막는다 — 중첩은 `noncanonical-component-shape`, 나머지 셋은 두 형태 밖의 값이라 `component-value-form`(#525 —
공식 린터는 이 값들을 아무 말 없이 받는다). 여덟 밖 속성·속성 없는 머리 행·없는 키를 가리키는 참조도 막힌다
(`stitch-format.md` 의 같은 소절).

토큰이 frontmatter 로 옮겨오면서 생긴 함정이 둘 더 있다. 둘 다 **조용히** 틀린다.

- **색 값을 인용하기.** `primary: "oklch(...)"` 로 쓰면 `audit:oklch` 와 드리프트
  검사가 그 토큰을 못 본다. 둘 다 원문을 정규식으로 훑기 때문에, 아무것도 안 보면서
  성공을 보고한다 — 출력이 통과와 구분되지 않는다. 색 값은 벌거벗겨 쓴다.
- **반대로, 인용해야 하는 두 가지를 안 쓰기.** 참조(`"{colors.x}"`)를 벌거벗기면
  YAML 이 flow mapping 으로 읽어 값이 null 이 되고, 따옴표로 시작하는 폰트 스택을
  벌거벗기면 **frontmatter 전체 파스가 실패**해 그 항목의 토큰이 0개가 된다.
  실측으로 각각 린터 error 126건(vapor-ui 76 · toss 41 · baemin 9)과 항목 7개에서 났다.

## 명세가 표현하지 못하는 값

아래는 **카탈로그가 맞고 명세가 못 담는** 경우다. 고치지 말고 그대로 두면 된다
(`validate:spec` 이 error 로 보고하지만 코퍼스 테스트가 알려진 한계로 고정해 둔다).

- `border-radius: 50%` 같은 **`%` 단위** — 표준 CSS 인데 명세 Dimension 은 px/em/rem 만 받는다.

**다중 스톱 그라디언트는 `colors:` 가 아니라 카탈로그 전용 `gradients:` 맵에 쓴다** — 명세의
Color 는 단색만이라 `colors:` 에 두면 토큰마다 에러가 나고, 사이트 스와치도 빈 칸이 된다.

새로 이런 값을 넣게 되면 `src/lib/spec-limitations.ts` 의
`KNOWN_SPEC_LIMITATIONS` 를 함께 갱신한다(`validate:draft` 가 `spec-unrecorded-limitation`
warn 으로 알려 준다). 그 표는 양방향 래칫이라 수를 안 맞추면
테스트가 실패한다.
