---
name: 지마켓
design_system_name: Gmarket Design System
slug: gmarket
category: commerce
last_updated: "2027-01-02"
created_at: "2026-05-23"
lang: ko
logo: https://getdesign.kr/logos/gmarket.webp
colors:
  # Brand — Gmarket Green (UI 토큰 기준값)
  green-500: oklch(0.711 0.242 142)   # Gmarket Green, foundation --green-500 (#00C400)
  # 주: 브랜드 페이지 인쇄/온라인 규정 표는 Gmarket Green을 #00C01E (≈ oklch(0.730 0.241 145),
  # PMS 802C/802U, CMYK 78/0/100/0)로 표기 — 두 1차 소스 간 값이 불일치한다.
  # 디자인 시스템 토큰의 #00C400을 UI 기준값으로 채택하고 #00C01E는 브랜드 인쇄 규정값으로 별도 기록.
  # Brand — 의도적으로 공존하는 세 블루 (병합 금지)
  cta: oklch(0.373 0.209 264)   # Gmarket Blue, --cta, e커머스 전환 동선 한정 (#0028AC)
  blue-500: oklch(0.608 0.211 257)   # Informative Blue, --blue-500, 별점·공식 태그 신뢰색 (#067DFD)
  blue-800: oklch(0.381 0.192 263)   # Blue-800, 공식 브랜드 라벨 색상 (#0231A6)
  # Green 10단계
  green-50: oklch(0.968 0.041 143)   # (#E5FCE3)
  green-100: oklch(0.895 0.137 143)   # (#A5F4A0)
  green-200: oklch(0.849 0.214 142)   # (#6CEF64)
  green-300: oklch(0.806 0.252 142)   # (#39E532)
  green-400: oklch(0.763 0.256 142)   # (#11D70D)
  # green-500 위에 정의 (#00C400)
  green-600: oklch(0.637 0.217 142)   # (#01A900)
  green-700: oklch(0.537 0.183 142)   # (#018600)
  green-800: oklch(0.421 0.143 142)   # (#015F00)
  green-900: oklch(0.289 0.098 142)   # (#013600)
  # Blue 10단계
  blue-50: oklch(0.973 0.014 248)   # (#EEF7FF)
  blue-100: oklch(0.916 0.045 250)   # (#CBE8FF)
  blue-200: oklch(0.863 0.074 241)   # (#A7D9FF)
  blue-300: oklch(0.767 0.127 245)   # (#68BBFF)
  blue-400: oklch(0.682 0.174 251)   # (#329CFF)
  # blue-500 위에 정의 (#067DFD)
  blue-600: oklch(0.534 0.214 260)   # (#0062E5)
  blue-700: oklch(0.457 0.208 262)   # (#0048C8)
  # blue-800 위에 정의 (#0231A6)
  blue-900: oklch(0.315 0.163 265)   # (#072182)
  # Red 10단계 — Warning
  red-50: oklch(0.974 0.012 17)   # (#FFF5F5)
  red-100: oklch(0.911 0.046 18)   # (#FFDADB)
  red-200: oklch(0.863 0.074 19)   # (#FFBFBF)
  red-300: oklch(0.753 0.149 21)   # (#FF8585)
  red-400: oklch(0.681 0.207 25)   # (#FF5454)
  red-500: oklch(0.615 0.229 27)   # Warning, --red-500 (#EF2B2A)
  red-600: oklch(0.563 0.224 29)   # (#DA120D)
  red-700: oklch(0.508 0.205 30)   # (#BF0A03)
  red-800: oklch(0.445 0.178 30)   # (#9F0A01)
  red-900: oklch(0.374 0.148 30)   # (#7D0800)
  # Orange 10단계 — Delay (배송 지연)
  orange-50: oklch(0.977 0.011 49)   # (#FFF6F2)
  orange-100: oklch(0.931 0.038 47)   # (#FFE1D3)
  orange-200: oklch(0.883 0.068 48)   # (#FFCCB2)
  orange-300: oklch(0.789 0.131 46)   # (#FF9E70)
  orange-400: oklch(0.720 0.183 43)   # (#FF7638)
  orange-500: oklch(0.668 0.210 39)   # Delay, --orange-500 (#F9560E)
  orange-600: oklch(0.593 0.199 37)   # (#DA4000)
  orange-700: oklch(0.512 0.173 37)   # (#B43200)
  orange-800: oklch(0.418 0.141 37)   # (#882400)
  orange-900: oklch(0.346 0.093 49)   # (#5E2700)
  # Grayscale 10단계 — 배경·텍스트·보더
  gray-50: oklch(0.985 0.000 0)   # (#FAFAFA)
  gray-100: oklch(0.970 0.000 0)   # (#F5F5F5)
  gray-200: oklch(0.944 0.000 0)   # (#EEEEEE)
  gray-300: oklch(0.899 0.000 0)   # (#E0E0E0)
  gray-400: oklch(0.792 0.000 0)   # (#BDBDBD)
  gray-500: oklch(0.699 0.000 0)   # (#9E9E9E)
  gray-600: oklch(0.562 0.000 0)   # (#757575)
  gray-700: oklch(0.493 0.000 0)   # (#616161)
  gray-800: oklch(0.379 0.000 0)   # (#424242)
  gray-900: oklch(0.244 0.000 0)   # (#222222)
  black: oklch(0.000 0.000 0)   # (#000000)
  white: oklch(1.000 0.000 0)   # Gmarket White (#FFFFFF)
  # Semantic — text (상류 Text Color 표의 역할 → 팔레트)
  text-cto: "{colors.black}"   # 상품명·가격 숫자 한정 ('원'은 별도)
  text-primary: "{colors.gray-900}"   # 제목·본문
  text-secondary: "{colors.gray-700}"   # 서브 본문
  text-tertiary: "{colors.gray-500}"   # 설명·비활성 (할인 전 가격·품절)
  text-caption: "{colors.gray-400}"   # 법적 규제 텍스트
  # Semantic — background (상류 Background Color 표의 역할 → 팔레트)
  bg-white: "{colors.white}"   # 전체 앱 기본 배경
  bg-off-white: "{colors.gray-100}"   # 페이지·모달 2차 배경
  bg-divider: "{colors.gray-200}"   # 디바이더 라인
  bg-card-ui: "{colors.gray-50}"   # 카드 UI 내 배경·푸터
  # Semantic — border (상류 Border Color 표의 역할 → 팔레트)
  border-active: "{colors.gray-900}"   # 폼 필드 포커스 보더 (상류 토큰 표기는 border-acitve)
  border-tertiary: "{colors.gray-300}"   # 콘텐츠 배경 보더
  border-secondary: "{colors.gray-400}"   # secondary 버튼 보더
  border-white: "{colors.white}"   # 썸네일 위 보더
  # Semantic — status (상류 State Colors, 각 10단계 중 500이 기준)
  positive: "{colors.green-500}"   # 쿠폰·사은품 혜택·활성화 텍스트
  informative: "{colors.blue-500}"   # 별점·공식 태그 신뢰
  warning: "{colors.red-500}"   # 취소·탈퇴 등 주의·에러
  delay: "{colors.orange-500}"   # 배송 지연
  # 카탈로그 보조 역할 — 상류 발행 이름이 아니다 (Claude Design 재현 번들이 붙인 이름, 참조 행 아님)
  text-link: oklch(0.534 0.214 260)   # 상류 발행 이름 아님 · blue-600 값, 링크·텍스트 버튼 색상 (#0062E5)
  text-on-color: oklch(1.000 0.000 0)   # 상류 발행 이름 아님 · white 값, 컬러 표면 위 텍스트 (#FFFFFF)
  # Semantic — 검정 알파 표면 (라이트 전용, 다크 값 미발행)
  number-indicator-bg: oklch(0.000 0.000 0 / 0.30)   # black 30%, 슬라이드 Number Indicator 알약 배경 [src:23] (#0000004d)
  overlay: oklch(0.000 0.000 0 / 0.50)   # black 50%, 다이얼로그 딤 오버레이 [src:12] (#00000080)
  # 각 상태색과 짝지는 표면 배경 틴트 (해당 컬러 10단계의 50) — 카탈로그 보조 이름, 상류 발행 이름 아님
  positive-bg: oklch(0.968 0.041 143)   # 상류 발행 이름 아님 · green-50 값, positive 표면 배경 (#E5FCE3)
  informative-bg: oklch(0.973 0.014 248)   # 상류 발행 이름 아님 · blue-50 값, informative 표면 배경 (#EEF7FF)
  warning-bg: oklch(0.974 0.012 17)   # 상류 발행 이름 아님 · red-50 값, warning 표면 배경 (#FFF5F5)
  delay-bg: oklch(0.977 0.011 49)   # 상류 발행 이름 아님 · orange-50 값, delay 표면 배경 (#FFF6F2)
  # Service Brand — Smile 시리즈 (G마켓과 동일 위계의 브랜드 색상)
  smile: oklch(0.315 0.103 279)   # 스마일배송·페이·카드 (#282864)
  smilepay-sub: oklch(0.379 0.154 276)   # 스마일페이 브랜드 배경 (#313191)
  smilestamp: oklch(0.490 0.228 283)   # 스마일스탬프 (#5939DA)
  smileclub-biz: oklch(0.314 0.136 266)   # 스마일클럽 비즈 (#102775)
  catch: oklch(0.298 0.179 281)   # 캐치 (#280082)
  smile-yellow: oklch(0.872 0.176 95)   # 스마일 브랜드 기본(노란) 색상 (#FFD200)
  smileclub-300: oklch(0.707 0.072 73)   # 스마일클럽 골드 밝은 (#BC9A6E)
  smileclub-400: oklch(0.633 0.078 74)   # 스마일클럽 골드 중간 (#A78353)
  smileclub-500: oklch(0.570 0.075 65)   # 스마일클럽 골드 어두운, 텍스트 색상 (#966E46)
  # Sub Color — 카테고리 섹션 강조 색상 (1차 브랜드 표현 아님), 각 10단계 중 500
  sub-yellow-500: oklch(0.784 0.160 83)   # (#EAAD06)
  sub-teal-500: oklch(0.741 0.109 209)   # (#43BED0)
  sub-indigo-500: oklch(0.614 0.198 279)   # (#706FF7)
  sub-purple-500: oklch(0.596 0.218 304)   # (#9D50E5)
  sub-pink-500: oklch(0.630 0.271 337)   # (#E413C3)
typography:
  # Type 컴포넌트 — token: size px / family / weight / 용도
  heading-1:   # Gmarket Sans · 페이지 단위 타이틀 (홈 상단 메시지)
    fontFamily: "Gmarket Sans"
    fontSize: 24px
    fontWeight: 500
  heading-2:   # Gmarket Sans · 페이지 단위 타이틀 (MyG 상단 메시지)
    fontFamily: "Gmarket Sans"
    fontSize: 22px
    fontWeight: 500
  heading-3:   # Gmarket Sans · 템플릿 단위 타이틀 (홈 템플릿 타이틀)
    fontFamily: "Gmarket Sans"
    fontSize: 20px
    fontWeight: 500
  heading-4:   # Gmarket Sans · 템플릿 단위 타이틀 (헤더 타이틀)
    fontFamily: "Gmarket Sans"
    fontSize: 18px
    fontWeight: 500
  body-1:   # Roboto(영문, 숫자) + Noto Sans KR(한글) · 주요 본문 (리스트·서브 타이틀)
    fontFamily: "Roboto, \"Noto Sans KR\""
    fontSize: 16px
    fontWeight: 400
  body-2:   # Roboto(영문, 숫자) + Noto Sans KR(한글) · 보조 본문 (상품명·리스트)
    fontFamily: "Roboto, \"Noto Sans KR\""
    fontSize: 14px
    fontWeight: 400
  detail:   # Roboto(영문, 숫자) + Noto Sans KR(한글) · 본문 보조·하위 위계 (인포박스 타이틀·본문)
    fontFamily: "Roboto, \"Noto Sans KR\""
    fontSize: 12px
    fontWeight: 400
spacing:
  # spacing-{name} : px
  spacing-xxxs: 2px
  spacing-xxs: 4px
  spacing-xs: 8px
  spacing-s: 12px
  spacing-m: 16px   # base
  spacing-l: 20px
  spacing-xl: 24px   # base
  spacing-xxl: 32px
  spacing-xxxl: 40px
rounded:
  # radius-{name} : px
  radius-none: 0px
  radius-xs: 2px
  radius-s: 4px
  radius-m: 8px   # 버튼
  radius-l: 12px   # 카드
  radius-xl: 16px   # 시트
  radius-full: 9999px   # pill / circle
elevation:
  # 재현 CSS 토큰 기준 — 4단계
  elev-card: 0 1px 4px oklch(0.000 0.000 0 / 0.06)   # 아이템 카드
  elev-popover: 0 4px 12px oklch(0.000 0.000 0 / 0.08)   # 팝오버
  elev-sheet: 0 -4px 16px oklch(0.000 0.000 0 / 0.08)   # 시트 (하단에서 상승)
  elev-docked-btn: 0 -2px 20px oklch(0.000 0.000 0 / 0.02)   # 풀위드 도크 버튼 배경
fonts:
  font-heading: "Gmarket Sans"   # 헤딩·가격·할인율 한정, Bold/Medium/Light 3굵기 제작
  font-body: "Noto Sans KR"   # 한국어 본문, 안드로이드 베이스라인
  font-latin: "Roboto"   # 안드로이드 라틴·숫자, 본문 글꼴 목록에서 Noto Sans KR 앞에 둔다
font-heading-src: https://cdn.jsdelivr.net/gh/fonts-archive/GmarketSans@6e540c26aa0aef8a3316eff984d614647cd7340f/subsets/GmarketSans-dynamic-subset.css
font-body-src: https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;700&display=swap
font-latin-src: https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;700&display=swap
---

# Gmarket Design System — design.md

지마켓은 이커머스 서비스이고 [src:5], 흰 캔버스에 그림자를 아끼고 채도 높은 그린을 포인트로 꽂는 밝고 정렬된 화면을 쓴다 [src:27][src:33].

## Brand & Style

> **프로비넌스 정정(2026-11-01).** 이 문서가 GDS 판을 v1.3.0 으로 적던 것을 v1.0.0 으로 고쳤다. 종전 v1.3.0 은 brand/colors 페이지 머리에 붙은 그 페이지의 판 표기("1.3.0 · 26 Aug, 2021")였다 [src:1]. 다크 모드 미발행 주장이 인용하는 Color 페이지와 Foundation 페이지는 사이드바에 "Version 1.0.0 · 업데이트 2021.08.26" 을 적어서, 시스템 판을 1.0.0 으로 읽었다 [src:27][src:32].

Gmarket Design System(GDS)은 지마켓(G마켓)의 디자인 시스템이며, 브랜드명(지마켓 / Gmarket)과 디자인 시스템명은 별개의 이름이다 [src:5][src:31]. 지마켓은 한국의 오픈마켓형 이커머스 서비스로, 고객과 상품·고객과 고객을 연결하는 쇼핑 경험의 "연결 주체(connection)"를 핵심 키워드로 삼는다 [src:5]. 브랜드 본질 가치는 'Connection(연결)'을 중심으로 Center(시장과 고객 일상의 중심), Forward(이커머스 흐름 선도), Variety(고객 각각의 삶에 맞는 다채로운 제안) 세 하위 가치로 구성된다 [src:5].

GDS는 모바일 앱(iOS·Android, 1차 표면)·모바일 웹·PC 웹 전반의 디자인 일관성 표준화를 목표로 하며, 모바일 우선(mobile-first)으로 설계됐다 [src:33][src:31]. 운영 원칙은 일관성(브랜드 정체성·사용성), 확장성(공동 라이브러리 자산), 효율성(재사용성·생산성) 세 가지다 [src:31]. 시각 톤은 밝고 깨끗하며 정렬된 인상이다 — 기본 캔버스가 흰색(`{colors.bg-white}`)이고 그림자를 매우 절제하며, 채도 높은 그린을 포인트로 쓰는 점이 이커머스 시스템치고 라우드한 편이다 [src:27][src:33]. 브랜드 서체 Gmarket Sans는 직관적인 쇼핑 경험을 단순하고 직선적인 형태로 표현하며, 네모 틀에 꽉 채운 기하학적 글자꼴로 정렬된 인상과 친근한 인상을 동시에 준다 [src:4].

주 사용자는 한국 이커머스 오픈마켓 이용자이며, 시안 작업의 기본 타입페이스가 안드로이드 기준(국문 Noto Sans KR, 영문·숫자 Roboto)으로 잡혀 있어 한국 모바일 시장의 안드로이드 우세를 반영한다 [src:30]. 스마일페이·스마일카드·스마일스탬프·스마일클럽·캐치 등 스마일 시리즈가 G마켓 브랜드와 동일 위계의 서브브랜드 색상 체계를 갖는 점, 검색 광고에 'AD' 대신 한글 '광고' 라벨을 쓰는 점이 한국 시장 맥락에 맞춘 설계 결정이다 [src:27][src:14].

**GDS는 라이트 모드 전용 시스템이다.** 공식 사이트(사이드바 표기 Version 1.0.0)와 토큰 CSS 어디에도 다크 팔레트가 발행되어 있지 않으며, 모든 표면 토큰은 흰색 캔버스(`{colors.bg-white}`)를 전제로 한다 [src:27][src:32]. 이 문서는 다크 토큰을 추정하지 않으며, 다크 테마가 필요하다면 다운스트림에서 별도 근거 위에 정의해야 한다.

## Colors

> **역할 대응 대조 결과(2026-11-01).** Color 페이지가 Figma 속성 표로 발행한 역할 13개(Text 5 · Background 4 · Border 4)와 State Colors 4개를 상류와 다시 맞췄다 — 17개 모두 아래 표의 팔레트 단계와 일치했고 어긋난 대응은 없다 [src:27]. 그래서 frontmatter 의 역할을 값 대신 그 단계를 가리키는 참조 행으로 바꿨고, 두 역할이 가리키는 White 를 팔레트 `white` 로 실었다(상류 Black & White 팔레트) [src:27]. 상류는 폼 필드 보더 토큰을 `border-acitve` 로 표기하는데, 이 문서는 오기로 보고 `border-active` 로 싣는다 [src:27]. `text-link` · `text-on-color` · 상태 배경 틴트 4종(`positive-bg` 등)은 상류 발행 이름이 아니라 Claude Design 재현 번들이 붙인 이름이라 참조 행으로 싣지 않고 값으로 둔다. 알파 표면 `number-indicator-bg`(black 30%) · `overlay`(black 50%)는 팔레트 단계가 아니라 불투명도를 거친 값이라 역할 표 밖에 둔다 [src:23][src:12].

GDS 컬러는 "Hex Code보다 컬러명 사용"을 권장하며, WCAG 2.0 기반으로 컬러별 10단계(50–900)를 지원하고 각 컬러의 주요 색상은 500이다 [src:27]. 아래 값은 공개된 hex 토큰을 ko-design-md 표준에 맞게 OKLCH로 변환한 것이며, **라이트 모드 전용으로 다크 변형은 존재하지 않는다** [src:27][src:32].

브랜드 핵심 색상은 의도적으로 구별되는 그린 1색·블루 3색 구조다 — 세 블루(`cta`, `blue-500`, `blue-800`)는 각각 전환 동선·신뢰 정보·브랜드 라벨이라는 다른 역할을 가지므로 하나로 병합하지 않는다 [src:1][src:27][src:33].

`{colors.green-500}`(Gmarket Green)이 색상 축이며, primary 버튼의 바탕 [src:10], 선택 상태(탭 Selection Indicator·라디오·체크박스·토글) [src:24][src:21], positive(쿠폰·할인 혜택)·바텀 내비 활성 아이콘·탭 숫자 [src:27][src:19][src:24]에 쓴다. 예외는 둘이다. 필터 칩은 화면의 카테고리 색이나 테마 색을 따르며 green-500은 기본 필터칩의 공식 그림에 쓰인 색이고 [src:11], 선택을 강조하려고 옵션 상자에 두르는 테두리는 `{colors.text-primary}`(gray-900)다 [src:21]. Basic Option Chip의 테두리는 green-500이다 [src:11]. `{colors.cta}`는 전환을 맡는다. 세 블루는 역할이 분리되어 있다 — `{colors.cta}`는 깊은 네이비-블루로 buy/pay 버튼·장바구니 뱃지 등 전환 동선 한정, `{colors.blue-500}`은 별점·공식 태그 등 신뢰(informative) 색상, `{colors.blue-800}`은 아이템 카드의 공식 브랜드 라벨 색상이다 [src:1][src:27][src:16]. 상태색은 Positive·Informative·Warning·Delay 4종을 각 컬러 10단계의 500으로 지정한다 [src:27]. 회색 램프는 채도 0의 순수 그레이이며, 텍스트는 `{colors.text-cto}`(상품명·가격 숫자)→`{colors.text-primary}`→`{colors.text-secondary}`→`{colors.text-tertiary}`→`{colors.text-caption}` 5단계로 위계를 잡는다 [src:27]. 브랜드 키워드 '연결'을 표현하는 `{colors.green-500}` → `oklch(0.729 0.139 174)` → `{colors.blue-500}` linear 그라디언트는 UI 크롬이 아닌 히어로·브랜드 표면(홈 배너 등)에만 쓴다 [src:1][src:33].

GDS는 팔레트 위에 쓰임새 이름의 역할 계층을 발행한다 — Color 페이지의 Text · Background · Border 표가 역할 토큰마다 가리키는 팔레트 단계를 적고, State Colors 가 상태 4종을 각 컬러의 500 으로 지정한다 [src:27]. 라이트 전용 시스템이라 다크 짝은 없다 [src:27].

| 역할 | 팔레트 | 쓰임 |
| --- | --- | --- |
| `text-cto` | `{colors.black}` | 상품명·가격(숫자 한정, '원' 별도) 텍스트 [src:27] |
| `text-primary` | `{colors.gray-900}` | 제목·본문 텍스트 [src:27] |
| `text-secondary` | `{colors.gray-700}` | 본문의 하위 위계인 서브 본문 텍스트 [src:27] |
| `text-tertiary` | `{colors.gray-500}` | 설명·비활성 텍스트(할인 전 가격·품절) [src:27] |
| `text-caption` | `{colors.gray-400}` | 법적 규제 텍스트(푸터 저작권·약관) [src:27] |
| `bg-white` | `{colors.white}` | 전체 앱의 기본 배경 [src:27] |
| `bg-off-white` | `{colors.gray-100}` | 앱의 두 번째 기본 배경 [src:27] |
| `bg-divider` | `{colors.gray-200}` | 디바이더 라인 [src:27] |
| `bg-card-ui` | `{colors.gray-50}` | 목록과 유사한 항목 구분 배경(푸터·카드 UI 내 배경) [src:27] |
| `border-active` | `{colors.gray-900}` | 활성화 시 테두리(폼 필드) — 상류 토큰 표기는 `border-acitve` [src:27] |
| `border-tertiary` | `{colors.gray-300}` | 콘텐츠 배경의 테두리 [src:27] |
| `border-secondary` | `{colors.gray-400}` | secondary 버튼의 테두리 [src:27] |
| `border-white` | `{colors.white}` | 배경에 썸네일이 있을 때의 테두리 [src:27] |
| `positive` | `{colors.green-500}` | 쿠폰·사은품 혜택 안내와 활성화 텍스트 [src:27] |
| `informative` | `{colors.blue-500}` | 별점·공식 태그 등 신뢰 [src:27] |
| `warning` | `{colors.red-500}` | 취소·탈퇴 등 주의와 에러 [src:27] |
| `delay` | `{colors.orange-500}` | 배송 지연 [src:27] |

## Typography

> **본문 글꼴 순서 안내 추가(2026-12-15).** 본문 3종의 `fontFamily` 를 `Roboto, "Noto Sans KR"` 목록으로 바꾸고, 불러오는 법에 그 순서를 적었다. 문서만 받아 만든 화면이 `"Noto Sans KR", Roboto` 순서로 적어 본문 속 영문과 숫자가 대부분 Noto Sans KR 로 그려졌기 때문이다. 세 서체의 불러오는 주소는 그대로다.

GDS는 OS별 시스템 폰트와 공통 웹 폰트로 구성된 3패밀리 구조다. 시안 작업의 기본 타입페이스는 안드로이드 기준(국문 Noto Sans KR, 영문·숫자 Roboto)이며, 웹 폰트 Gmarket Sans는 OS 공통으로 브랜드 가치 전달이 필요한 헤딩·가격·할인율·일부 컴포넌트에 **한정** 사용된다 — 본문에는 쓰지 않는다 [src:30][src:4].

불러오는 법: Gmarket Sans 는 `font-heading-src` 의 https://cdn.jsdelivr.net/gh/fonts-archive/GmarketSans@6e540c26aa0aef8a3316eff984d614647cd7340f/subsets/GmarketSans-dynamic-subset.css (fonts-archive 의 제3자 복사본, 커밋 고정), Noto Sans KR 는 `font-body-src` 의 https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;700&display=swap , Roboto 는 `font-latin-src` 의 https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;700&display=swap 에서 불러온다. 두 Google Fonts 주소는 버전 고정이 없다. 세 서체 모두 만든 곳이 SIL Open Font License 로 공개한다 [src:34][src:35][src:36]. 세 시트가 선언하는 글꼴 이름은 글꼴 목록의 이름과 같다. 본문 글꼴 목록은 `Roboto, "Noto Sans KR"` 순서로 적는다(국문 Noto Sans KR, 영문과 숫자 Roboto [src:30]). 브라우저는 글자마다 목록의 앞 글꼴부터 찾으므로 영문과 숫자는 Roboto 로, Roboto 에 없는 한글은 Noto Sans KR 로 그려진다. 순서를 뒤집으면 Noto Sans KR 도 영문과 숫자를 가지고 있어 영문과 숫자에 Roboto 가 쓰이지 않는다.

대표적으로 제목은 20px, 본문은 14px이다 [src:30]. 헤딩 4종은 `{fonts.font-heading}`(Gmarket Sans), 본문 3종(`body-1`·`body-2`·`detail`)은 `{fonts.font-latin}`(Roboto)을 앞에 둔 `{fonts.font-body}`(Noto Sans KR), 곧 위 순서의 본문 글꼴 목록을 쓰며, 본문은 Regular 또는 Bold를 취한다 [src:30]. 줄 높이는 canonical 번들이 정의한다 — 헤딩 `line-tight`(1.25), 본문 `line-normal`(1.45), 여유 `line-relaxed`(1.6)다 [src:30]. letter-spacing 토큰은 여전히 공개되지 않았다.

**헤딩 weight — canonical은 Medium(500).** 공식 타이포그래피 표(1차)는 Heading 1~4를 모두 Regular(400)로 기재하나, canonical 번들의 재현 CSS 토큰(`colors_and_type.css`)이 헤딩에 Medium(500)을 적용한다 [src:30][src:32]. 위 토큰 블록은 번들을 따라 `500`으로 기록하되, 원 공식 표기는 400임을 함께 남긴다.

타입 사용 규칙은 커머스 맥락에 강하게 묶여 있다 — 숫자 중 **가격과 할인율은 Gmarket Sans로 고정** 사용하고, 그 외 숫자는 OS별 시스템 폰트(시안 기준인 안드로이드에서는 Roboto)를 쓴다 [src:30]. Gmarket Sans Bold는 프로모션 메시지 강조용이며, Bold는 Medium 대비 직관성이 낮아 명확한 정보 전달 UI에서는 사용을 지양한다 [src:30]. 언더라인은 링크·텍스트 버튼에, 취소선(Strikethrough)은 할인 전 가격에 쓰되 도형 선이 아닌 텍스트 스타일 취소선을 사용하며, 이탤릭은 시스템 어디에도 없다 [src:30][src:33].

스케일을 이루는 프리미티브는 굵기 3단계, 행간 3종, 그리고 별도로 정의된 크기 램프다:

- `weight-regular`: 400
- `weight-medium`: 500
- `weight-bold`: 700
- `line-tight`: 1.25 — 헤딩
- `line-normal`: 1.45 — 본문
- `line-relaxed`: 1.6
- `size-xxs`: 11

## Spacing

GDS는 8-Point Grid를 사용한다 — 주요 디바이스 스크린 사이즈가 8로 나누어떨어지고 1.5배수 시 렌더링 이슈가 최소화되기 때문이다 [src:29]. 기본 단위는 4와 8의 배수 기반 8가지로 규정하며, 8보다 작은 2·4 배수도 사용 가능하다 [src:29].

`{spacing.spacing-m}`(16px)과 `{spacing.spacing-xl}`(24px)이 두 기준 단위다 [src:29][src:32]. 적용 규칙은 다음과 같다 — 페이지 양옆 마진은 16px 기본, 베이직 템플릿 하나는 상하 마진 24px 포함이 기본이며 템플릿 간 간격은 0px가 기본이다 [src:29]. 카드 템플릿은 템플릿 간 간격 12px를 쓰고, 템플릿 내 서로 다른 컴포넌트 간 간격과 Heading–Component Group 간 간격은 상하 16px가 기본이다 [src:29]. 버튼 2개 이상을 수직 정렬하면 패딩 8px, 수평 정렬하면 패딩 12px로 고정한다 [src:10]. 푸터 전체형(홈·마이페이지)은 G마켓 로고–바텀 내비 간 간격 64px, 푸터 축약형(상세·결제·장바구니)은 텍스트 끝–풀위드 버튼 간 16px가 기본이다 [src:29].

## Rounded

코너 반경은 중간 정도로 둥근(moderately rounded) 토큰 램프다 [src:32][src:33].

관찰된 사용처는 명확하다 — 버튼은 `{rounded.radius-m}`(8px), 아이템 카드는 `{rounded.radius-l}`(12px), 바텀시트는 `{rounded.radius-xl}`(16px)을 쓴다 [src:32][src:33]. 사각 썸네일 Radius는 8px 고정이되 일부 영역에서 밸런스에 따라 4px로 조정 가능하고, 원형 썸네일은 높이와 동일한 값(`{rounded.radius-full}`)을 쓴다 [src:26]. 아이콘 코너 기본값은 3px이다 [src:28]. 모서리·선 끝(endcap)·꺾임(join)을 둥글게 처리해 부드러운 인상을 의도한다 [src:28].

## Elevation & Depth

GDS의 깊이 언어는 매우 절제되어 있다 — 그림자는 모두 옅고, 글래스·블러·뉴모피즘 효과는 쓰지 않는다 [src:33]. 표면 분리는 강한 드롭섀도가 아니라 옅은 그림자와 1px 디바이더(`{colors.bg-divider}`)·배경 워시가 담당한다 [src:33][src:29].

`elev-card`는 아이템 카드 수준의 약한 부양에, `elev-popover`는 팝오버에, `elev-sheet`는 하단에서 올라오는 시트에 쓴다 [src:32]. `elev-docked-btn`은 풀위드 도크 버튼 뒤에 깔리는 배경 그림자이며, 공식 버튼 가이드도 이 배경 그림자를 "black 2%, 20px 기준"으로 명시한다 [src:32][src:10]. 디밍 오버레이는 black, opacity 50%(`{colors.overlay}`)가 표준이다 [src:12]. **모든 그림자 토큰은 라이트 모드 값이다** — 다크 모드 대응 elevation은 공개되지 않았다 [src:32][src:27].

## Shapes

형태 언어는 정돈된 기하 구조 위에 중간 반경을 얹는 방식이다 [src:4][src:32]. 브랜드 서체 Gmarket Sans가 네모 틀에 꽉 채운 기하학적 글자꼴인 점이 시스템 전반의 형태 인상을 정의한다 — 깔끔하고 정렬된 인상과, 손으로 쓰는 자연스러운 필순에서 오는 친근한 인상이 함께 있다 [src:4]. 곡선은 모서리 반경으로만 표현되며(버튼 8px·카드 12px·시트 16px), 유기적 곡면이나 비대칭 형태는 쓰지 않는다 [src:32][src:28].

아이콘은 48×48 캔버스에 상하좌우 4px 여백, Keyline Shapes 기준으로 제작한다 [src:28]. 48px 사이즈 선 아이콘은 stroke 굵기 3, stroke alignment Center, endcap·join Round, 코너 반경 기본 3px이며, 스타일은 Line(기본)·Fill(작은 크기·행동 피드백) 2종이다 [src:28]. 이미지는 자연광 기반의 상품 중심 사진으로 따뜻한 중립 화이트밸런스를 쓰며, 무드 필터·모노크롬·그레인은 쓰지 않는다 [src:33]. 애니메이션은 짧고 절제적이다 — 표준 전환은 ~150ms 페이드이고 바운스·스프링은 없다 [src:12][src:33].

## Components

> **주요 버튼과 선택 색 정정(2027-01-02).** gray-900 으로 적던 Primary 버튼, Primary 뱃지, 탭의 Selection Indicator, 라디오의 선택과, `{colors.cta}` 로 적던 아이콘 버튼의 활성을 `{colors.green-500}` 으로 고쳤다. 저마다의 공식 그림이 `#00C400`(≈ oklch(0.711 0.242 142))이다 [src:10][src:8][src:24][src:21]. 역시 gray-900 으로 적던 기본 필터칩의 선택은 화면의 카테고리 색으로 고쳤고, 공식 그림의 색은 green-500 이다 [src:11]. green-500 이나 Sub Color 로 표시한다고 적던 Curation Filter Chip 은 테마 컬러의 단계를 번갈아 채운다는 공식 글로 고쳤다 [src:11].

GDS는 재사용 가능한 구성요소를 스타일·쓰임새별로 명명·분류한다 [src:6]. 아래는 시스템의 시그니처 패턴이며, 커머스 특성상 전환 동선(주문·결제 버튼)·아이템 카드·가격 표기가 핵심 표면이다 [src:10][src:16].

### button-cta

전환 동선 전용 버튼이다 — e커머스 특성상 계층 구조가 가장 높은 주문·결제·수령 버튼에 **한정** 사용하며, 배경은 `{colors.cta}`(Gmarket Blue)다 [src:10][src:27]. 사용처는 상품 상세의 `구매하기`, 주문서의 `결제하기`로 고정되며(주문과 결제는 다른 의미이므로 `주문하기`로 대체 금지), 풀위드 형태는 좌우 마진 16px 고정이되 키패드 결합 시 마진 0px다 [src:10]. 사이즈는 Xlarge·Large·Medium·Small·Tiny이며, 최소 높이 28px 미만 Tiny는 터치 영역 이슈로 사용을 지양한다 [src:10].

```tsx
<Button type="cta" size="xlarge" fullWidth>
  구매하기
</Button>
```

### button-primary

페이지당 1회만 쓰는 키 액션 버튼이다 [src:10]. 배경은 `{colors.green-500}`(Gmarket Green)·텍스트는 `{colors.text-on-color}`(white)로, 전환 동선의 `{colors.cta}`(파랑)와 색으로 구분된다 [src:10][src:27]. CTA보다 낮은 위계의 주요 행동에 쓰며, 한 화면의 primary slot은 하나만 둔다 [src:10]. Button 타입(CTA·Primary·Secondary) 중 Primary에 해당한다 [src:10].

```tsx
<Button type="primary" size="large">장바구니 담기</Button>
```

### button-secondary

CTA·Primary보다 낮은 위계의 보조 행동용이다 [src:10]. 보더는 `{colors.border-secondary}`(gray-400)를 쓴다 [src:27].

```tsx
<Button type="secondary" size="medium">취소</Button>
```

### button-action

펼치기·전체보기·더보기 레이블과 결합하는 버튼이다 [src:10]. 좌측 Refresh 아이콘은 더보기, 우측 Chevron 아이콘은 내비게이션 이동을 의미한다 [src:10].

```tsx
<ActionButton icon="chevron-right">전체보기</ActionButton>
```

### button-disabled

버튼의 비활성 상태는 별도 시각 상태로 다룬다 — opacity 40%로 표현한다 [src:32][src:33]. 아이콘 버튼 상태는 Default(opacity 100%) → Pressed(opacity 50%) → Disabled(opacity 40%) 순으로 처리한다 [src:28].

```tsx
<Button type="cta" disabled>품절</Button>
```

### button-icon

아이콘 단독 버튼이다 — 48×48 터치 영역에 24px 아이콘을 담고, 기본 색은 `{colors.text-primary}`(gray-900)다 [src:10][src:28]. 상태는 Default(opacity 100%) → Pressed(opacity 50%) → Disabled(opacity 40%)로 처리하며, 토글형(관심 상품 등) 활성 시 `{colors.green-500}`으로 채운다 [src:28][src:10].

```tsx
<IconButton aria-label="장바구니" icon="cart" />
<IconButton aria-label="찜" icon="heart" pressed />
```

### button-text

배경 없이 텍스트만으로 동작을 노출하는 버튼이다 — 색은 `{colors.text-primary}`(gray-900), 링크 성격일 때는 `{colors.text-link}`(blue-600)와 언더라인을 쓴다 [src:10][src:27]. Small 변형은 12px다 [src:10].

```tsx
<TextButton underline>전체 약관 보기</TextButton>
```

### item-card-gallery

상품 정보를 집약하는 컴포넌트이며 이미지에 집중하는 variant다 [src:16]. 썸네일 사이즈는 Large 180×180 / Medium 128×128 / Small 104×104이고, 코너 반경은 `{rounded.radius-l}`(12px)다 [src:16][src:32]. 상품명은 최대 2줄 후 줄임표로 자르고, 가격 숫자는 `{fonts.font-heading}`(Gmarket Sans), 색은 `{colors.text-cto}`로 렌더한다 [src:16][src:30]. 공식 브랜드 정보는 `{colors.blue-800}` 색상으로 노출한다 [src:16].

```tsx
<ItemCard variant="gallery" thumbnailSize="medium">
  <ItemCard.Brand official>지마켓</ItemCard.Brand>
  <ItemCard.Name>스테인리스 텀블러 500ml 보온보냉</ItemCard.Name>
  <ItemCard.Price>12,900</ItemCard.Price>
</ItemCard>
```

### item-card-list

정보에 집중하는 아이템 카드 variant다 [src:16]. Gallery와 동일한 가격·브랜드 규칙을 공유하되 이미지보다 텍스트 정보 밀도를 높게 잡는다 [src:16].

```tsx
<ItemCard variant="list" thumbnailSize="small">
  {/* 정보 집중 레이아웃 */}
</ItemCard>
```

### item-card-price-sale

할인 전 가격을 표시하는 아이템 카드의 가격 상태다 — 할인 전 원가는 텍스트 스타일 취소선(Strikethrough)으로 처리하고, 색은 비활성 위계인 `{colors.text-tertiary}`(gray-500)를 쓴다 [src:16][src:30][src:27]. 도형 선이 아닌 텍스트 취소선을 사용한다 [src:30].

```tsx
<ItemCard.Price strikethrough>18,000</ItemCard.Price>
<ItemCard.Price>12,900</ItemCard.Price>
```

### item-card-soldout

일시품절 상태의 아이템 카드다 — 가격 위치를 'SOLD OUT'(대문자, `{fonts.font-heading}` Gmarket Sans Bold, `{colors.gray-500}`)으로 대체한다 [src:16].

```tsx
<ItemCard.Price soldOut>SOLD OUT</ItemCard.Price>
```

### thumbnail

상품 대표 이미지 컴포넌트다 — Square(1:1, `{rounded.radius-m}` 8px)와 Circle(딜 상품용, Radius=높이) 2종이다 [src:26]. 사이즈는 Xlarge(360px, 전체뷰 한정)부터 Xxxsmall(56px)까지이며, 탐색용은 Xsmall 이상·확인용은 Xxsmall 이하를 쓴다 [src:26]. 좌측 상단 Label·우측 상단 Badge 엘리먼트를 포함한다 [src:26].

```tsx
<Thumbnail shape="square" size="large" label="쿠폰" badge={2} />
```

### badge-basic

장바구니·알림 개수를 표시하는 카운터 뱃지다 [src:8]. 색상은 `{colors.cta}`(장바구니·알림 동선) 또는 `{colors.green-500}`(Primary)을 쓰며, 마이페이지 한정 스마일클럽 쿠폰 개수에는 `{colors.smile}` 컬러를 쓴다 [src:8]. 숫자 없이 점만 찍는 dot 뱃지 변형도 있다 [src:8]. 장바구니 담기 인터랙션은 Lottie로 화면 중앙에서 0.2초 후 헤더 뱃지 위치로 이동하며 숫자를 카운팅한다 [src:8].

```tsx
<Badge variant="basic" tone="cta">3</Badge>
```

### nudging-label

판매자·내부 혜택을 표시하는 넛징 라벨이며 Coupon·Card·Gift 3타입이다 [src:17]. Coupon Label은 판매자·내부 쿠폰 혜택, Card Label은 카드사 혜택, Gift Label은 판매자 사은품 혜택 시 노출한다 [src:17]. 검색 결과 페이지에서는 소비자 오인 가능성 때문에 'AD'가 아닌 한글 '광고' 라벨로 노출한다 [src:17][src:14].

```tsx
<Label variant="nudging" type="coupon">10% 쿠폰</Label>
```

### bottom-navigation

화면 최하단 고정 내비게이션이며 컨테이너 높이는 48px다 [src:19]. 앱은 아이콘 5개 고정, 모바일 웹은 4개(Smilehome 미노출)다 [src:19]. 활성 아이콘 색상은 `{colors.green-500}`, 비활성은 `{colors.gray-900}`다 [src:19]. 앱 진입 시 'HOME'이 활성이며, Home·Mypage·History는 활성 상태에서 한 번 더 탭하면 최상단 스크롤·새로고침한다 [src:19]. Smilehome 아이콘은 Lottie로 프로모션 기간 동안 앱 진입 시 최초 1회 재생한다(터치 영역 106×88px) [src:19].

```tsx
<BottomNavigation activeKey="home">{/* 앱 5개 / 모바일 웹 4개 */}</BottomNavigation>
```

### gnb-header

상단 GNB 헤더이며 컨테이너 높이 48px, 아이콘 24px 사이즈에 터치 영역 48px다 [src:19]. Basic은 스크롤/역스크롤 시 최상단 고정, Tab이 있는 화면은 역스크롤 시 헤더와 Tab을 함께 고정한다 [src:19].

```tsx
<GnbHeader sticky>{/* 아이콘 24px, 터치 48px */}</GnbHeader>
```

### dialog

긴급 정보 알림용 다이얼로그다 — 가로폭 280px 고정, 높이는 최대 360px 가변이며 Contents 영역은 상하 32px·좌우 16px다 [src:12]. 버튼은 최소 1개·최대 3개이고, 우선순위가 높은 버튼은 Text 컬러로 `{colors.blue-500}`을 쓴다 [src:12]. 이전으로 돌아갈 텍스트 버튼은 필수 포함하며, 닫기 아이콘 버튼은 중복 기능이라 쓰지 않는다 [src:12]. 오버레이는 `{colors.overlay}`(black 50%)다 [src:12].

```tsx
<Dialog title="주문을 취소할까요?">
  <Dialog.Action>이전</Dialog.Action>
  <Dialog.Action priority>확인</Dialog.Action>
</Dialog>
```

### bottom-sheet

페이지 이탈 없이 집중 정보를 표시하는 시트다 — Basic Modal Bottom Sheet(Fixed/Draggable)와 Nudging Modal Bottom Sheet가 있다 [src:22]. Header 높이는 48px 고정, Draggable은 Half가 기본이며 핸들로 Full까지 확장한다 [src:22]. 시트 레이어 위에는 버튼 요소만 위치할 수 있다 [src:22]. 코너 반경은 `{rounded.radius-xl}`(16px)이다 [src:32].

```tsx
<BottomSheet type="draggable" detent="half">{/* content */}</BottomSheet>
```

### chip

상품 리스트 필터링 전용 컴포넌트다 — Basic Filter Chips / Curation Filter Chips / Basic Option Chips 3종이다 [src:11]. 칩 하나당 최대 10자(22byte)이고, 폭을 초과하면 가로 스크롤한다 [src:11]. 선택 처리는 종류별로 다르다 — Basic Filter Chip은 해당 화면의 카테고리 색상으로 채우고 흰 글자를 얹으며, 공식 그림의 색은 `{colors.green-500}`이다 [src:11]. Curation Filter Chip은 테마로 지정한 컬러의 400·600·500·700 단계를 칩마다 번갈아 채우고, 선택하면 200을 더한 단계로 바꾼다 [src:11]. Basic Option Chip은 선택 시 `{colors.green-500}` 테두리를 두른다 [src:11].

```tsx
<Chip type="filter" active>무료배송</Chip>
```

### tab

페이지 내 동일 위계 콘텐츠를 그룹화한다 — Tabs(섹션 2~3개, 높이 48px)와 Tabs Group(섹션 4개 이상·레이블 유동, 높이 50px)이 있다 [src:24]. 선택 시 Selection Indicator(하단 라인, `{colors.green-500}`)가 새 탭으로 이동하며, 레이블과 숫자를 결합하면 숫자는 `{colors.green-500}`로 표시한다 [src:24].

```tsx
<Tab activeKey="all">{/* 2~3개 Tabs / 4개+ Tabs Group */}</Tab>
```

### text-field

입력 컴포넌트다 — Text Field(한 줄, Large 56px / Small 48px 높이)와 Text Area(여러 줄)가 있다 [src:25]. 레이블 우측에 '선택' 표시가 필수이며, 포커스 시 보더는 `{colors.border-active}`(gray-900)를 쓴다 [src:25][src:27]. 에러 메시지는 '-하세요'에 마침표를 붙인다 [src:25].

```tsx
<TextField label="배송 메모" optional placeholder="예: 부재 시 경비실" />
```

### accordion

펼침/접힘 패널 컨테이너다 — 헤더 높이는 Basic 48px / Large 56px이고, 하단 1px 디바이더(`{colors.bg-divider}`)로 행을 구분한다 [src:7]. 헤더는 타이틀과 우측 chevron으로 구성되며 펼침 시 chevron이 180° 회전한다 [src:7]. 헤더 우측 보조 알림 텍스트는 `{colors.positive}`(green-500)로 표시한다 [src:7].

```tsx
<Accordion size="basic" defaultOpen>
  <Accordion.Header alert="3건">배송 정보</Accordion.Header>
  <Accordion.Body>오늘(수) 도착 예정</Accordion.Body>
</Accordion>
```

### dropdown

선택값을 노출·변경하는 드롭다운이다 — 컨트롤 높이는 Large 56px / Small 48px이며 상단 floating label, 하단 선택값을 쌓는다 [src:13]. 펼침(expanded) 시 보더가 `{colors.border-active}`(gray-900)로 바뀌고 chevron이 회전한다 [src:13]. placeholder 상태 값은 `{colors.text-tertiary}`로 흐리게 둔다 [src:13].

```tsx
<Dropdown size="large" label="배송지">
  <Dropdown.Value>서울특별시 강남구</Dropdown.Value>
</Dropdown>
```

### selection-controls

선택 상태를 다루는 폼 컨트롤 3종이다 [src:21]. **Checkbox**는 22px 사각(반경 `{rounded.radius-s}` 4px), 체크 시 `{colors.green-500}`로 채운다 [src:21]. **Radio**는 20px 원형, 선택 시 `{colors.green-500}` 보더·점으로 표시한다 [src:21]. 선택을 강조하려고 옵션 상자에 테두리를 두를 때는 gray-900을 쓰고 green-500은 쓰지 않는다 [src:21]. Basic Option Chip의 테두리는 chip 절을 따른다 [src:11]. **Toggle**은 44×24 트랙, on 시 `{colors.green-500}`로 트랙을 채운다 [src:21]. 비활성은 opacity 40%다 [src:21].

```tsx
<Checkbox checked>전체 동의</Checkbox>
<Radio name="pay" checked>스마일페이</Radio>
<Toggle checked aria-label="알림 받기" />
```

### info-box

부가 정보·주의를 담는 인포박스다 — Default(`{colors.bg-divider}` 보더), Highlight(`{colors.informative-bg}` 배경·`{colors.blue-800}` 텍스트), Warning(`{colors.warning-bg}` 배경·`{colors.warning}` 아이콘) 3종이다 [src:15]. 좌측 아이콘 + 타이틀(bold) + 본문(detail 12px) 구조이며 코너 반경은 `{rounded.radius-m}`(8px)다 [src:15].

```tsx
<InfoBox variant="highlight" title="쿠폰 적용됨">
  최대 10%까지 중복 할인됩니다.
</InfoBox>
```

### popover

대상 옆에 떠서 보조 설명을 주는 팝오버다 — `{colors.text-primary}`(gray-900) 1px 보더와 동일 색 caret(꼬리)을 가지며 코너 반경은 `{rounded.radius-m}`(8px)다 [src:20]. 타이틀(bold) + 불릿 목록 + 우상단 닫기 버튼 구조이고 최대 폭 280px다 [src:20].

```tsx
<Popover title="스마일클럽 혜택">
  <Popover.Item>무료 배송 쿠폰</Popover.Item>
  <Popover.Item>적립 2배</Popover.Item>
</Popover>
```

### list-row

설정·메뉴 등 동일 위계 항목을 쌓는 리스트 행이다 — 행 최소 높이 48px, 하단 1px 디바이더(`{colors.bg-divider}`)로 구분한다 [src:18]. 좌측 아이콘(optional) + 타이틀 + 우측 보조 텍스트·chevron 구조이며, 보조 텍스트의 숫자는 `{colors.informative}`(blue-500)로 강조한다 [src:18].

```tsx
<List>
  <List.Row icon="bell" alert={<b>2</b>}>알림 설정</List.Row>
  <List.Row chevron>주문 내역</List.Row>
</List>
```

### banner

홈·카테고리 상단의 프로모션 배너다 — 기본 배경은 `{colors.positive-bg}`(green-50), 좌측 텍스트(타이틀 `{fonts.font-heading}` + 서브타이틀 detail) + 우측 56px 썸네일 구조다 [src:9]. 코너 반경은 `{rounded.radius-l}`(12px)다 [src:9].

```tsx
<Banner thumbnail="/promo.png">
  <Banner.Title>스마일클럽 7일 무료</Banner.Title>
  <Banner.Subtitle>지금 가입하고 혜택 받기</Banner.Subtitle>
</Banner>
```

### slide-indicator

슬라이드/캐러셀의 현재 위치 표시 2종이다 [src:23]. **Dots**는 6px 원형이며 활성 dot만 `{colors.green-500}`로 칠한다 [src:23]. **Number Indicator**는 `{colors.number-indicator-bg}`(black 30%) 배경의 pill에 `현재/전체`를 모노스페이스로 표기한다(예: `3/12`) [src:23]. 공식 그림의 알약은 모두 black 30% 채움에 black 5%의 1px 테두리로 그려져 있다 [src:23].

```tsx
<SlideDots total={5} active={2} />
<SlideCounter current={3} total={12} />
```

### section-heading

템플릿 섹션 상단의 헤딩 컴포넌트다 — 타이틀(`{fonts.font-heading}`, 20px 또는 18px)과 우측 보조 액션(`{component.button-action}` 전체보기 등)을 한 행에 배치한다 [src:14]. 타이틀은 명사형으로 짧게(1~2줄) 쓰고 서술형 문장은 쓰지 않는다 [src:14].

```tsx
<SectionHeading action={<ActionButton icon="chevron-right">전체보기</ActionButton>}>
  오늘의 추천
</SectionHeading>
```

## Do's and Don'ts

**Do** raw 색상 10단계를 표면에 직접 흩뿌리지 말고, `{colors.green-500}`, `{colors.text-cto}`, `{colors.bg-white}`, `{colors.warning}` 같은 시맨틱 토큰으로 의도를 먼저 표현한다 — GDS는 "Hex Code보다 컬러명 사용"을 명시한다 [src:27].

**Do** 전환 동선 버튼은 `{component.button-cta}`로 구현하고 레이블을 동선에 맞게 고정한다 — 상품 상세는 `구매하기`, 주문서는 `결제하기`이며, 주문과 결제는 다른 의미이므로 `주문하기`로 합치지 않는다 [src:10].

**Do** 가격과 할인율 숫자는 `{fonts.font-heading}`(Gmarket Sans)로 고정 렌더한다 — 그 외 숫자는 OS별 시스템 폰트(시안 기준인 안드로이드에서는 Roboto)를 쓴다 [src:30].

**Do** 할인 전 원가는 텍스트 스타일 취소선과 `{colors.text-tertiary}`로, 일시품절은 가격 위치를 'SOLD OUT'(대문자, Gmarket Sans Bold, `{colors.gray-500}`)으로 대체한다 [src:16][src:30].

**Do** 세 블루를 역할에 맞게 구분해서 쓴다 — 전환 동선은 `{colors.cta}`, 별점·신뢰 정보는 `{colors.blue-500}`, 아이템 카드의 공식 브랜드 라벨은 `{colors.blue-800}`이며, 세 토큰을 하나로 병합하지 않는다 [src:1][src:27][src:16].

**Do** primary 버튼은 `{colors.green-500}` 배경에 흰 글자로, 선택(selected) 상태는 `{colors.green-500}`으로 칠한다 — 탭 Selection Indicator·라디오·체크박스·토글이 그렇다 [src:10][src:24][src:21]. 필터 칩은 화면의 카테고리 색이나 테마 색으로 채우고 [src:11], 선택을 강조하는 옵션 상자의 테두리는 `{colors.text-primary}`(gray-900)로, Basic Option Chip의 테두리는 `{colors.green-500}`으로 두른다 [src:21][src:11]. `{colors.green-500}`과 `{colors.cta}`(전환)를 섞지 않는다 [src:10].

**Do** 검색 결과 페이지의 광고 표기는 'AD'가 아닌 한글 '광고' 라벨로 노출한다 — 소비자 오인 가능성이 높은 검색 맥락의 한국 시장 규칙이다 [src:14][src:17].

**Don't** 공개된 컴포넌트 목록에 없는 HeroCard, PromoBanner 같은 이름을 GDS 컴포넌트처럼 만들지 않는다 [src:6].

**Don't** 다크 모드 토큰을 추정해서 만들지 않는다 — GDS v1.0.0은 라이트 모드 전용이며 공개된 다크 팔레트가 없다 [src:27][src:32].

**Don't** 색상 값을 hex로 다시 적지 않는다 — 이 카탈로그의 정규 표현은 OKLCH이며, Gmarket Green은 UI 토큰 기준 `{colors.green-500}`(#00C400 환산)이지 인쇄 규정값 #00C01E가 아니다 [src:1][src:27].

**Don't** 명확한 정보 전달 UI를 Gmarket Sans Bold로 채우지 않는다 — Bold는 Medium 대비 직관성이 낮아 프로모션 강조 한정이며, 본문에는 Gmarket Sans 자체를 쓰지 않는다 [src:30].

**Don't** "혁신적", "차세대" 같은 마케팅 수사로 UI 카피를 채우지 않는다 — 헤딩·다이얼로그 Title은 명사형으로 간단·명료하게 쓰고, 에러 메시지는 '-하세요'에 마침표를 붙인다(서술형·'-하기' 형 금지) [src:7][src:12][src:25].

**Don't** 강한 드롭섀도·글래스·블러로 표면을 부양시키지 않는다 — 그림자 토큰은 모두 미세하고, 표면 분리는 옅은 그림자와 1px 디바이더가 담당한다 [src:33].

**Don't** 로고를 변형해 쓰지 않는다 — 비율 왜곡, 임의 크롭, 개별 로고끼리의 결합, 로고 구성요소의 조합이 모두 금지다. 로고 주변에는 타 요소의 시각적 침해로부터 보호받는 여백이 보장돼야 하고, 최소 크기는 인쇄용과 화면용이 따로 규정돼 있다 [src:2].

**Don't** 브랜드명을 임의로 표기하지 않는다 — 국문 표기 시 `G`는 영문으로 쓰는 것이 원칙이며(상황에 따라 전부 국문 표기도 가능), 영문 표기는 대소문자를 준수한다. 로고를 문자처럼 문장 안에 끼워 넣지 않는다 [src:3].

**Don't** 지마켓의 e커머스 도메인(상품 탐색·`{component.item-card-gallery}`·장바구니·`{component.button-cta}`의 구매/결제 전환 동선)을 성격이 다른 제품에 그대로 이식하지 않는다 — 차용할 것은 시각 언어(의도적 3-블루 역할 분리·Gmarket Sans의 헤딩·가격 한정 사용·라운드 단계 ladder·1px 디바이더 위주의 절제된 표면 분리)이지 지마켓의 커머스 도메인이 아니다 [src:10][src:16].

**Don't** 디자인시스템 이름 자체(`Gmarket Design System`·`GDS` 워드마크)를 생성하는 제품 UI의 헤더·타이틀·버튼·라벨에 넣지 않는다 — 차용할 것은 시각 언어이지 시스템 이름이 아니다. UI 텍스트·네이밍은 자기 제품 브랜드로 재정의하고, 출처 표기가 필요하면 footer attribution에만 둔다.

## Responsive Behavior

| Context | Key Changes |
| --- | --- |
| Baseline viewport | GDS는 모바일 우선 시스템이며 좁은 화면을 기준 컨텍스트로 본다 — 모바일 테스트 기준 폭은 360px, 최대 375px(iPhone 11 Pro)다 [src:33]. |
| Published breakpoint system | 공개 조사 범위에서 명시적 breakpoint 토큰 시스템은 surfaced되지 않았다 (no published breakpoint system surfaced) — PC 웹 레이아웃 분기는 제품 구현 쪽에서 별도 정의해야 한다 [src:33][src:31]. |
| Bottom navigation | `{component.bottom-navigation}`는 표면별로 아이콘 수가 다르다 — 앱은 5개 고정, 모바일 웹은 Smilehome을 빼고 4개다 [src:19]. |
| Touch target | 아이콘 터치 영역은 최소 48×48px(약 9mm), 권장 7–10mm다 — 버튼 Tiny는 최소 높이 28px 미만이면 터치 이슈로 사용을 지양한다 [src:28][src:10]. |
| Item card scaling | `{component.item-card-gallery}`의 썸네일은 Large 180×180 / Medium 128×128 / Small 104×104로 단계화되어, 화면 폭과 그리드 밀도에 따라 사이즈를 내린다 [src:16]. |
| Docked CTA | 풀위드 `{component.button-cta}`는 좌우 마진 16px 고정이되 키패드 결합 시 마진 0px로 붙고, 뒤에 `elev-docked-btn` 배경 그림자가 깔린다 [src:10][src:32]. |
| Sheet 기반 노출 | `{component.bottom-sheet}` Draggable은 Half가 기본이고 핸들로 Full까지 확장해, 좁은 화면의 단계적 정보 노출을 담당한다 [src:22]. |

## Known Gaps

- **다크 모드 미공개.** GDS v1.0.0은 라이트 모드 전용이며, 모든 표면·그림자 토큰의 다크 대응값이 공개되지 않았다 — 다크 테마가 필요하면 다운스트림에서 별도 정의해야 한다 [src:27][src:32].
- **헤딩 weight — canonical은 Medium(500).** 공식 타이포그래피 표는 Heading 1~4를 Regular(400)로 기재하나, canonical 번들이 Medium(500)으로 확정했고 이 문서 토큰 블록도 500을 따른다 — 원 표기 400을 함께 기록한다 [src:30][src:32].
- **판 표기 불일치.** 사이트 사이드바는 GDS 를 Version 1.0.0(업데이트 2021.08.26)으로 적지만 brand/colors 페이지 머리는 그 페이지 판을 1.3.0 으로 적는다 — 상류 안에서 두 표기가 갈리며, 이 문서는 사이드바를 시스템 판으로 읽는다 [src:1][src:27][src:32].
- **Gmarket Green hex 불일치.** 디자인 시스템 토큰(foundation)은 `#00C400`, 브랜드 인쇄/온라인 규정 표는 `#00C01E`로 표기한다 — 이 문서는 UI 토큰 기준값 `#00C400`을 채택했으나 두 1차 소스 간 불일치 자체는 미해소다 [src:1][src:27].
- **자간 토큰 부재.** 줄 높이는 canonical 번들이 정의했으나(tight 1.25 / normal 1.45 / relaxed 1.6), letter-spacing 토큰은 여전히 공개 자료에 surfaced되지 않았다 [src:30].
- **OKLCH 변환값.** 모든 색상은 공개 hex 토큰을 OKLCH로 변환한 것이며, 원본 시스템은 hex로 게시한다 — 미세한 변환 오차가 있을 수 있다 [src:27][src:32].

## References

1. https://gds.gmarket.co.kr/brand/colors
2. https://gds.gmarket.co.kr/brand/logos
3. https://gds.gmarket.co.kr/brand/notation
4. https://gds.gmarket.co.kr/brand/typeface
5. https://gds.gmarket.co.kr/brand/values
6. https://gds.gmarket.co.kr/components
7. https://gds.gmarket.co.kr/components/accordions
8. https://gds.gmarket.co.kr/components/badges
9. https://gds.gmarket.co.kr/components/banners
10. https://gds.gmarket.co.kr/components/buttons
11. https://gds.gmarket.co.kr/components/chips
12. https://gds.gmarket.co.kr/components/dialogs
13. https://gds.gmarket.co.kr/components/dropdowns
14. https://gds.gmarket.co.kr/components/heading
15. https://gds.gmarket.co.kr/components/info-boxes
16. https://gds.gmarket.co.kr/components/item-cards
17. https://gds.gmarket.co.kr/components/labels
18. https://gds.gmarket.co.kr/components/lists
19. https://gds.gmarket.co.kr/components/navigation
20. https://gds.gmarket.co.kr/components/popovers
21. https://gds.gmarket.co.kr/components/selection-controls
22. https://gds.gmarket.co.kr/components/sheets
23. https://gds.gmarket.co.kr/components/slides
24. https://gds.gmarket.co.kr/components/tabs
25. https://gds.gmarket.co.kr/components/text-fields
26. https://gds.gmarket.co.kr/components/thumbnails
27. https://gds.gmarket.co.kr/foundation/color
28. https://gds.gmarket.co.kr/foundation/iconography
29. https://gds.gmarket.co.kr/foundation/spacing
30. https://gds.gmarket.co.kr/foundation/typography
31. https://gds.gmarket.co.kr/overview/introduction
32. https://gds.gmarket.co.kr/foundation
33. https://gds.gmarket.co.kr/
34. https://corp.gmarket.com/fonts/ — 지마켓 기업 사이트의 Gmarket Sans 배포 페이지. Gmarket Sans 를 SIL Open Font License 에 따라 개인과 기업이 영리, 비영리 목적으로 자유롭게 쓸 수 있다고 적는다.
35. https://raw.githubusercontent.com/google/fonts/main/ofl/notosanskr/OFL.txt — Google Fonts 저장소의 Noto Sans KR 라이선스 파일(SIL Open Font License 1.1, © Adobe, 예약 글꼴 이름 'Source').
36. https://raw.githubusercontent.com/google/fonts/main/ofl/roboto/OFL.txt — Google Fonts 저장소의 Roboto 라이선스 파일(SIL Open Font License 1.1, © The Roboto Project Authors).
