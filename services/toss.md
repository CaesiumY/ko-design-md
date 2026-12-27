---
name: 토스
slug: toss
category: finance
last_updated: "2026-12-27"
created_at: "2026-05-11"
lang: ko
logo: https://getdesign.kr/logos/toss.webp
colors:
  ## TDS adaptive role
  greyBackground: "{colors.grey-100}"   # TDS Mobile Colors 문서가 lightThemeGrey100 으로 가리키는 회색 바탕 — 다크 값은 다크 grey 단계가 아니라 짝 없음
  ## Brand
  primary: "{colors.blue-500}"
  blue-500: oklch(0.620 0.191 258)   # #3182F6 — TDS 발행값 blue500, 카노니컬 Toss Blue, TDS Button 의 기본 채움색(fill 버튼은 주요 액션 강조용)
  blue-600: oklch(0.522 0.176 257)   # pressed-blue 단계 — 번들 고유값, TDS blue600과 다른 색: 명도가 blue700과 blue800 사이이고 가장 가까운 blue700과도 ΔE 0.023
  blue-700: oklch(0.476 0.174 259)   # pressed gradient stop — 번들 고유값, TDS blue700과 다른 색: 가장 가까운 발행 step은 blue800(ΔE 0.012)
  blue-50: oklch(0.959 0.020 250)   # #E8F3FF — TDS 발행값 blue50, brand-weak background
  ## Greyscale
  grey-900: oklch(0.237 0.020 258)   # #191F28 — TDS 발행값 grey900, primary text, never pure black
  grey-800: oklch(0.357 0.028 257)   # #333D4B — TDS 발행값 grey800
  grey-700: oklch(0.460 0.028 256)   # #4E5968 — TDS 발행값 grey700, secondary text
  grey-600: oklch(0.562 0.025 254)   # #6B7684 — TDS 발행값 grey600
  grey-500: oklch(0.666 0.021 253)   # #8B95A1 — TDS 발행값 grey500
  grey-400: oklch(0.779 0.016 251)   # #B0B8C1 — TDS 발행값 grey400, disabled text, strong line
  grey-300: oklch(0.874 0.009 248)   # #D1D6DB — TDS 발행값 grey300
  grey-200: oklch(0.930 0.005 248)   # #E5E8EB — TDS 발행값 grey200, default divider/border
  grey-150: oklch(0.918 0.007 247)   # 번들 고유 step — TDS에는 150이 없다. grey-200을 발행값으로 옮긴 뒤로 grey-200보다 어둡다(명도 역전)
  grey-100: oklch(0.966 0.003 248)   # #F2F4F6 — TDS 발행값 grey100, secondary surface
  grey-50: oklch(0.985 0.002 248)   # #F9FAFB — TDS 발행값 grey50
  white: oklch(1.000 0.000 0)
  ## Toss yellow & orange
  yellow-500: oklch(0.850 0.154 82)   # #FFC342 — TDS 발행값 yellow500, illustration / emoji body
  yellow-400: oklch(0.893 0.123 85)   # 번들 고유값, TDS yellow400과 다른 색: 번들 yellow-300과 거의 같고 가장 가까운 발행 step은 yellow300(ΔE 0.019)
  yellow-300: oklch(0.906 0.126 91)   # #FFDD78 — TDS 발행값 yellow300
  yellow-600: oklch(0.840 0.171 87)   # 번들 고유값, TDS yellow600과 다른 색: 가장 가까운 발행 step은 yellow500(ΔE 0.024)
  yellow-700: oklch(0.872 0.169 87)   # 번들 고유값, TDS yellow700과 다른 색: yellow-600보다 밝아 발행 순서와 반대이고 가장 가까운 발행 step은 yellow400(ΔE 0.025)
  orange-500: oklch(0.748 0.183 56)   # semantic warning — 번들 고유값, TDS orange500과 다른 색: 가장 가까운 발행 step은 orange600(ΔE 0.011)
  orange-400: oklch(0.828 0.108 52)   # 번들 고유값, TDS orange400과 다른 색: 같은 명도대 발행 step보다 채도가 낮고 가장 가까운 orange300과도 ΔE 0.065
  orange-300: oklch(0.870 0.078 51)   # 번들 고유값, TDS orange300과 다른 색: 가장 가까운 발행 step은 orange200(ΔE 0.054)
  ## Semantic palette
  red-500: oklch(0.641 0.208 21)   # #F04452 — TDS 발행값 red500, error / danger
  red-600: oklch(0.626 0.216 22)   # 번들 고유값, TDS red600과 다른 색: 번들 red-500과 거의 같은 색이라 가장 가까운 발행 step은 red500(ΔE 0.017)
  green-500: oklch(0.493 0.143 154)   # success — 번들 고유값, TDS green500과 다른 색: 명도 0.49로 발행 green500(0.67)보다 훨씬 어둡고 가장 가까운 발행 step은 green900(ΔE 0.028)
  navy-900: oklch(0.155 0.060 261)   # text-shadow base, source of overlay rgba
  ## Illustration warms
  brown-900: oklch(0.359 0.083 39)
  brown-700: oklch(0.444 0.062 30)
  brown-500: oklch(0.535 0.073 39)
  brown-400: oklch(0.659 0.097 41)
  ## Semantic alpha tokens
  fg-tertiary: oklch(0.155 0.060 261 / 0.58)   # 흐린 본문 텍스트 — 번들 고유 이름(토스 배포물에 없음)
  fg-quaternary: oklch(0.155 0.060 261 / 0.28)   # placeholder — 번들 고유 이름(토스 배포물에 없음)
  line-subtle: oklch(0.000 0.000 0 / 0.08)   # 그레이 배경 위 카드 보더 — 번들 고유 이름(토스 배포물에 없음)
  bg-overlay: oklch(0.000 0.000 0 / 0.56)   # bottom-sheet scrim — 번들 고유 이름(토스 배포물에 없음)
  press-overlay: oklch(0.000 0.000 0 / 0.26)   # 보편 pressed-state tint — 번들 고유 이름(토스 배포물에 없음)
  ## Dark palette (TDS adaptive)
  dark-blue-500: oklch(0.630 0.192 258)   # #3485FA — TDS 발행값 blue500 (colors.dark.css)
  dark-blue-50: oklch(0.300 0.062 267)   # #202C4D — TDS 발행값 blue50 (colors.dark.css)
  dark-grey-900: oklch(1.000 0.000 0)   # #FFFFFF — TDS 발행값 grey900 (colors.dark.css), 다크 primary text
  dark-grey-800: oklch(0.919 0.001 286)   # #E4E4E5 — TDS 발행값 grey800 (colors.dark.css)
  dark-grey-700: oklch(0.818 0.004 286)   # #C3C3C6 — TDS 발행값 grey700 (colors.dark.css), 다크 secondary text
  dark-grey-600: oklch(0.701 0.009 286)   # #9E9EA4 — TDS 발행값 grey600 (colors.dark.css)
  dark-grey-500: oklch(0.596 0.014 286)   # #7E7E87 — TDS 발행값 grey500 (colors.dark.css)
  dark-grey-400: oklch(0.500 0.017 286)   # #62626D — TDS 발행값 grey400 (colors.dark.css)
  dark-grey-300: oklch(0.425 0.020 286)   # #4D4D59 — TDS 발행값 grey300 (colors.dark.css)
  dark-grey-200: oklch(0.361 0.019 285)   # #3C3C47 — TDS 발행값 grey200 (colors.dark.css)
  dark-grey-100: oklch(0.297 0.016 285)   # #2C2C35 — TDS 발행값 grey100 (colors.dark.css)
  dark-grey-50: oklch(0.247 0.013 285)   # #202027 — TDS 발행값 grey50 (colors.dark.css)
  dark-yellow-500: oklch(0.816 0.158 74)   # #FFB134 — TDS 발행값 yellow500 (colors.dark.css)
  dark-yellow-300: oklch(0.724 0.159 62)   # #EB8B1E — TDS 발행값 yellow300 (colors.dark.css)
  dark-red-500: oklch(0.639 0.209 21)   # #F04251 — TDS 발행값 red500 (colors.dark.css)
typography:
  display-1:
    fontFamily: "\"Pretendard Variable\", Pretendard, -apple-system, BlinkMacSystemFont, \"SF Pro Text\", \"SF Pro\", \"Apple SD Gothic Neo\", \"Noto Sans KR\", Roboto, \"Helvetica Neue\", Arial, sans-serif"
    fontSize: 56px
    fontWeight: 700
    lineHeight: 1.30
    letterSpacing: -0.005em
  display-2:
    fontFamily: "\"Pretendard Variable\", Pretendard, -apple-system, BlinkMacSystemFont, \"SF Pro Text\", \"SF Pro\", \"Apple SD Gothic Neo\", \"Noto Sans KR\", Roboto, \"Helvetica Neue\", Arial, sans-serif"
    fontSize: 40px
    fontWeight: 700
    lineHeight: 1.20
    letterSpacing: -0.020em
  h1:
    fontFamily: "\"Pretendard Variable\", Pretendard, -apple-system, BlinkMacSystemFont, \"SF Pro Text\", \"SF Pro\", \"Apple SD Gothic Neo\", \"Noto Sans KR\", Roboto, \"Helvetica Neue\", Arial, sans-serif"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 1.30
    letterSpacing: -0.020em
  h2:
    fontFamily: "\"Pretendard Variable\", Pretendard, -apple-system, BlinkMacSystemFont, \"SF Pro Text\", \"SF Pro\", \"Apple SD Gothic Neo\", \"Noto Sans KR\", Roboto, \"Helvetica Neue\", Arial, sans-serif"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 1.30
    letterSpacing: -0.020em
  h3:
    fontFamily: "\"Pretendard Variable\", Pretendard, -apple-system, BlinkMacSystemFont, \"SF Pro Text\", \"SF Pro\", \"Apple SD Gothic Neo\", \"Noto Sans KR\", Roboto, \"Helvetica Neue\", Arial, sans-serif"
    fontSize: 22px
    fontWeight: 700
    lineHeight: 1.30
    letterSpacing: -0.015em
  h4:
    fontFamily: "\"Pretendard Variable\", Pretendard, -apple-system, BlinkMacSystemFont, \"SF Pro Text\", \"SF Pro\", \"Apple SD Gothic Neo\", \"Noto Sans KR\", Roboto, \"Helvetica Neue\", Arial, sans-serif"
    fontSize: 20px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: -0.015em
  title-1:
    fontFamily: "\"Pretendard Variable\", Pretendard, -apple-system, BlinkMacSystemFont, \"SF Pro Text\", \"SF Pro\", \"Apple SD Gothic Neo\", \"Noto Sans KR\", Roboto, \"Helvetica Neue\", Arial, sans-serif"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 1.45
    letterSpacing: -0.010em
  title-2:
    fontFamily: "\"Pretendard Variable\", Pretendard, -apple-system, BlinkMacSystemFont, \"SF Pro Text\", \"SF Pro\", \"Apple SD Gothic Neo\", \"Noto Sans KR\", Roboto, \"Helvetica Neue\", Arial, sans-serif"
    fontSize: 17px
    fontWeight: 600
    lineHeight: 1.45
    letterSpacing: -0.010em
  body-1:
    fontFamily: "\"Pretendard Variable\", Pretendard, -apple-system, BlinkMacSystemFont, \"SF Pro Text\", \"SF Pro\", \"Apple SD Gothic Neo\", \"Noto Sans KR\", Roboto, \"Helvetica Neue\", Arial, sans-serif"
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.50
    letterSpacing: -0.005em
  body-2:
    fontFamily: "\"Pretendard Variable\", Pretendard, -apple-system, BlinkMacSystemFont, \"SF Pro Text\", \"SF Pro\", \"Apple SD Gothic Neo\", \"Noto Sans KR\", Roboto, \"Helvetica Neue\", Arial, sans-serif"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.50
    letterSpacing: -0.005em
  body-3:
    fontFamily: "\"Pretendard Variable\", Pretendard, -apple-system, BlinkMacSystemFont, \"SF Pro Text\", \"SF Pro\", \"Apple SD Gothic Neo\", \"Noto Sans KR\", Roboto, \"Helvetica Neue\", Arial, sans-serif"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.50
    letterSpacing: 0em
  label-l:
    fontFamily: "\"Pretendard Variable\", Pretendard, -apple-system, BlinkMacSystemFont, \"SF Pro Text\", \"SF Pro\", \"Apple SD Gothic Neo\", \"Noto Sans KR\", Roboto, \"Helvetica Neue\", Arial, sans-serif"
    fontSize: 17px
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: -0.005em
  label-m:
    fontFamily: "\"Pretendard Variable\", Pretendard, -apple-system, BlinkMacSystemFont, \"SF Pro Text\", \"SF Pro\", \"Apple SD Gothic Neo\", \"Noto Sans KR\", Roboto, \"Helvetica Neue\", Arial, sans-serif"
    fontSize: 15px
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: -0.005em
  label-s:
    fontFamily: "\"Pretendard Variable\", Pretendard, -apple-system, BlinkMacSystemFont, \"SF Pro Text\", \"SF Pro\", \"Apple SD Gothic Neo\", \"Noto Sans KR\", Roboto, \"Helvetica Neue\", Arial, sans-serif"
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: 0em
  caption:
    fontFamily: "\"Pretendard Variable\", Pretendard, -apple-system, BlinkMacSystemFont, \"SF Pro Text\", \"SF Pro\", \"Apple SD Gothic Neo\", \"Noto Sans KR\", Roboto, \"Helvetica Neue\", Arial, sans-serif"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.40
    letterSpacing: 0em
  caption-s:
    fontFamily: "\"Pretendard Variable\", Pretendard, -apple-system, BlinkMacSystemFont, \"SF Pro Text\", \"SF Pro\", \"Apple SD Gothic Neo\", \"Noto Sans KR\", Roboto, \"Helvetica Neue\", Arial, sans-serif"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 1.40
    letterSpacing: 0em
spacing:
  space-1: 4px
  space-2: 8px
  space-3: 12px
  space-4: 16px
  space-5: 20px
  space-6: 24px
  space-7: 28px
  space-8: 32px
  space-10: 40px
  space-12: 48px
  space-16: 64px
  space-20: 80px
rounded:
  radius-xs: 4px   # small badges
  radius-s: 8px   # inline tags
  radius-m: 12px   # text inputs
  radius-l: 14px   # L button (48px)
  radius-xl: 16px   # XL button (56px), cards
  radius-2xl: 20px   # sheets, dialogs
  radius-3xl: 24px   # big cards / sections
  radius-4xl: 32px   # hero blocks
  radius-full: 999px   # chips, pills, capsules
elevation:
  shadow-1: 0 1px 2px oklch(0.155 0.060 261 / 0.04), 0 1px 1px oklch(0.155 0.060 261 / 0.04)   # menu
  shadow-2: 0 4px 12px oklch(0.155 0.060 261 / 0.06), 0 1px 2px oklch(0.155 0.060 261 / 0.04)   # tooltip
  shadow-3: 0 12px 32px oklch(0.155 0.060 261 / 0.10), 0 2px 6px oklch(0.155 0.060 261 / 0.06)   # dialog
  shadow-toast: 0 8px 24px oklch(0.155 0.060 261 / 0.16)   # toast
opacity:
  disabled-opacity: 0.30   # 컴포넌트 전체 노드에 적용
  tds-disabled-opacity: 0.30
fonts:
  font-family-emoji: "Tossface"   # 타입 스케일 밖: 이모지 글리프. 빈 상태, 성공 화면 같은 자리의 일러스트 자산
font-family-emoji-src: https://cdn.jsdelivr.net/gh/toss/tossface@37720aa5cf2ec9a853a9787f29e39002c58cc2e7/dist/tossface.css
---

# 토스 (Toss) — design.md

토스는 송금과 자산 확인, 금융 상품을 한 앱에 담은 금융 앱이고 [src:15], 거의 무채색인 흰 캔버스 위에서 토스 블루로 채운 버튼은 주요 액션에 쓴다 [src:12][src:14].

> 비바리퍼블리카가 운영하는 금융 앱 [src:15]. 본 문서는 Toss Design System 핸드오프 번들(`TDS_Mobile_for_Apps_in_Toss_(2602-3-2).fig` export → `toss-design-system/{README, chats/chat1, project/{README, SKILL, colors_and_type.css, preview/ 41 cards, ui_kits/mobile/{Components.jsx, Screens.jsx, Send-Money Flow.html, ios-frame.jsx}, assets/toss-logo.png}}`)을 1차 출처로 합성한 결과이며, 공개된 toss.tech 보고서 [src:1]와 toss.im 미니앱 가이드, TDS Mobile docs를 보조 출처로 사용했다.

## Brand & Style

토스는 자신을 **"은행에 다니는 유능한 친구"** 로 포지셔닝한다 — 조용히 일을 처리하고, 사용자의 시간을 낭비시키지 않는다는 어조다. 슬로건과 카피 곳곳에 "투자, 모두가 할 수 있도록", "수수료 걱정 없이"와 같이 진입 장벽을 제거하는 메시지가 반복되며, "토스가 알아서"라는 위임형 표현이 사용자 부담을 줄이는 톤으로 일관된다 [src:11]. 이는 단순한 마케팅 카피가 아니라 인터페이스 전반의 의사결정 기준이다 — 정보 밀도보다 가독성과 행동 유도를 우선하고, "한번에 볼 수 있어요" 같은 통합 뷰 패턴이 반복되는 이유다 [src:11].

대상 사용자는 일반 소비자 전 연령대이지만, 디자인 시스템(TDS) 자체는 약 **2,000명 규모의 메이커**가 단일 시스템 위에서 일한다는 전제로 설계되었다 [src:2]. 일관성과 확장성은 디자인 가이드라인 차원이 아니라 인프라 차원에서 다뤄지며, 컴포넌트는 "**레고 블록**"으로 비유된다 [src:2]. 새 컴포넌트 결정은 디자이너 직관이 아니라 A/B 테스트 결과로 검증된다 — 예를 들어 Menu 컴포넌트는 10일간의 A/B 테스트에서 Android item-click rate가 10% 더 높게 나온 뒤에야 정식 채택되었다 [src:4]. Apps-in-Toss 미니앱 플랫폼은 제3자 미니앱을 토스 셸 안에서 돌리되 토스와의 경계를 흐리지 못하게 한다 — 탭바가 필요하면 토스가 제공하는 플로팅 탭바를 써야 하고, 토스 메인 화면의 기본 하단 탭과 형태가 겹치는 탭바는 사용자가 현재 위치를 헷갈린다는 이유로 허용하지 않으며, 브랜드 로고·이름·컬러를 노출해 "사용자가 토스와 앱인토스를 혼동하지 않도록" 하라고 요구한다 [src:6].

전체 무드는 **차갑고 절제된, 거의 무채색에 가까운 화이트 캔버스 + 선명한 토스 블루 강조색**으로 요약된다. 깊은 한기 어린 cool-blue 중성색(`grey-900`부터 `grey-100`까지)이 표면 전체를 차지하고, 채도가 높은 브랜드 블루(`blue-500`)가 TDS Button 의 기본 채움색이고, 그 색으로 채운 fill 버튼은 주요 액션을 강조하는 데 쓴다 [src:14]. Button 의 color 에는 primary 밖에 dark, danger, light 도 있다 [src:14]. 모서리는 **공격적으로 둥글지만 결코 귀엽지 않다** — 버튼·카드·hero 블록에 16~32px 라운드, chips·primary CTA에 999px full pill을 쓰며, iOS류 squircle/blob 라운드는 `Templates/Squircle` 전용 페이지를 제외하면 명시적으로 회피된다. 배경은 평면이 기본이며, 그라디언트는 (1) bottom CTA 위쪽 `white → transparent` 보호 그라디언트, (2) 로딩 버튼 내부의 미세한 pressed-blue radial glow, (3) yellow→orange 일러스트 그라디언트 — 세 가지 문서화된 예외만 허용된다. 텍스처·노이즈·전면 사진은 chrome에 사용되지 않는다.

Voice는 **해요체(대화형 존댓말) + 위임형 + 일상어**로 요약된다 [src:10]. 종결어미 `-요`로 통일되며 격식체(~니다/~합니다)도, 방송 헤드라인의 단정형 `-다`도 사용하지 않는다 — 한 문장은 목적을 말하고, 다음 한 문장은 *언제 쓰는지*를 말하는 패턴이 표준이다. 토스가 잘못해 발생한 에러 화면에서조차 격식체가 아닌 해요체를 유지하며, 반복되는 시스템 상황은 Figma preset과 개발자 에러 메시지 라이브러리로 템플릿화되어 좋은 카피가 기본 선택지가 되도록 운영된다 [src:10]. 본 카탈로그 메타 문서는 토스 자체 카피와 달리 `~다` 평서체로 기술하며, 토스의 해요체 정책은 product surface 카피에 한해 적용되는 규칙임을 분리해 둔다.

## Colors

> **역할 계층 정정(2026-11-01).** 이 항목은 frontmatter에 `fill-brand` → `blue-500` 같은 역할 참조 행 41개(`fill-*`·`text-*`·`border-*`·`overlay-*`·`tds-fg-*`·`tds-bg-*`·`tds-line-*`·`tds-press-overlay`)를 싣고 있었는데, 상류와 다시 대조해 보니 토스가 발행한 역할 이름이 아니어서 모두 뺐다. 이 이름과 대응은 토스 배포물이 아닌 핸드오프 번들의 `colors_and_type.css`에서 왔다. 토스의 컬러 시스템 글은 `fill-brand`를 토큰 이름 짓는 법의 예로만 들 뿐 그 토큰이 어느 팔레트 단계를 가리키는지는 적지 않고 [src:3], 색 토큰 패키지 `@toss/tds-colors` 0.1.0과 TDS Mobile Colors 문서에는 41개 이름이 하나도 없다 [src:12][src:13]. 토스가 실제로 발행한 역할 이름은 그 패키지의 adaptive 배경·선 이름(`background`·`greyBackground`·`hairlineBorder` 등)이다 [src:12]. 그중 팔레트 단계를 이름으로 가리키는 것은 TDS Mobile Colors 문서가 `lightThemeGrey100`으로 적은 라이트 `greyBackground` 하나라서 [src:13] 그것만 참조 행으로 싣고, 나머지는 아래 「TDS 발행 역할」 표에만 둔다. 본문의 컴포넌트 설명은 빠진 역할 이름 대신 팔레트 토큰을 직접 가리킨다 — 가리키는 색은 그대로이고, checkbox 테두리 하나만 `border-strong`(`grey-400`)에서 `grey-300`으로 바뀌었다. 그 문장의 괄호가 원래 `grey-300`이라 적었고 프리뷰의 checkbox도 `grey-300`을 쓴다. 팔레트 값은 2026-09-24 정정 그대로다 — 발행본과 이름이 대응하는 15개는 토큰 줄에 「TDS 발행값」으로, 번들이 같은 이름을 다른 색에 붙인 10개는 「번들 고유값」으로 적혀 있다 [src:12].

TDS 컬러 시스템은 **4계층 구조**로 운영된다 [src:3]:

1. **Target** — 토큰이 칠해지는 표면. `fill`, `text`, `border`.
2. **Role** — 의미 역할. `brand`, `neutral`, `primary`, `secondary`, `weak`, `alt`.
3. **Variant** — 강도 변형. `weak`, `alt`.
4. **Level** — 토큰의 추상화 단계. `base`(원시 팔레트) → `semantic`(역할 alias) → `component`(컴포넌트 전용 alias).

토스는 2025년 production 토큰을 HSL에서 OKLCH로 마이그레이션한다고 공식 발표했으며, 같은 numeric scale(50, 100, …, 900)이 모든 hue에서 동등한 perceived brightness를 갖도록 OKLCH 균질화를 도입한다 [src:3]. 핸드오프 번들 자체는 light 모드 카노니컬 hex 값으로 ship되며, 원본 hex는 `colors_and_type.css`에 정의되어 있다. 본 문서는 그중 TDS 발행 step과 이름이 대응하는 값을 발행값으로 바꾸고(위 감사 메모), 모든 값을 catalog 규약에 따라 OKLCH로 변환해 표기한다.

### Brand

카노니컬 앵커 `blue-500`과 brand-weak 배경 `blue-50`은 TDS가 발행하는 `blue500`·`blue50` 값을 따른다 [src:12][src:13]. pressed 단계 `blue-600`·`blue-700`은 번들 `colors_and_type.css`의 값이고, TDS의 같은 이름 step보다 한 단계쯤 어두워 같은 색이 아니다. 미니앱 UI/UX 가이드가 `brand.primaryColor` 입력 예시로 드는 hex도 같은 값이다 [src:6].

### Greyscale (cool-blue tinted neutrals)

`grey-50`~`grey-900` 10단계는 TDS 발행값이다 [src:12][src:13]. `grey-150`은 TDS에 없는 번들 고유 step이라 번들값을 두었고, 그 결과 발행값으로 옮긴 `grey-200`보다 약간 어둡다. 두 이웃 사이로 보간하면 번들에도 발행본에도 없는 값을 지어내게 되어 역전을 그대로 기록한다 — 프리뷰의 다크 `grey-150`만 보간한 것은 그 값이 애초에 md 토큰이 아닌 프리뷰 파생값이기 때문이다. `grey-900`은 순수 검정이 아니라 미세하게 차가운 navy 톤이며, `grey-100`은 거의 인지되지 않는 cool 그레이로 화면 보조 표면으로 사용된다.

### Toss yellow & orange (illustration warms)

`yellow-300`·`yellow-500`은 TDS 발행값이고 [src:12][src:13], 나머지 yellow·orange step은 번들 `colors_and_type.css`의 값이다 — TDS의 같은 이름 step과 다른 색이라 토큰 줄마다 가장 가까운 발행 step을 적어 두었다. Toss yellow는 표면 색이 아니라 일러스트/이모지 자산의 face 색이며, orange는 시맨틱 warning에 한정된다.

### Semantic palette

`red-500`은 TDS 발행값이다 [src:12][src:13]. `red-600`·`green-500`·`navy-900`은 번들 `colors_and_type.css`의 값이다. `red-600`은 번들에서 `red-500`과 거의 같은 색이고, 시맨틱 success인 `green-500`은 발행 `green500`보다 훨씬 어두워 같은 색이 아니다. 결과 화면의 성공 표시는 이 색이 아니라 `blue-500`을 쓴다(`### result`).

### Illustration warms (brown facial features)

원본 hex는 `colors_and_type.css`에 정의되어 있으며, 본 문서는 OKLCH로 변환해 표기한다. brown 패밀리는 yellow-faced 일러스트 자산의 facial feature 색이며 UI 표면에는 사용되지 않는다.

### Semantic alpha tokens

원본 정의는 `colors_and_type.css`의 RGBA 토큰이며, 본 문서는 OKLCH alpha 표기로 변환한다. navy-900을 베이스로 한 투명도 계열은 본문 보조 텍스트·헤어라인·스크림에 사용된다.

### Dark palette (TDS adaptive)

`@toss/tds-colors`는 다크 팔레트를 **같은 이름**으로 발행한다 — `colors.dark.css`의 `grey900`은 흰색이고 `grey50`은 가장 어두운 회색이라, 이름이 역할(텍스트·표면)을 따르고 명도는 테마에 맞춰 뒤집힌다 [src:12]. 본 문서는 라이트에서 이름이 대응한다고 판정한 15개만 `dark-` 접두로 옮겼다. 다크 grey는 라이트 grey(색상각 248~258)와 달리 색상각 285~286에 채도 0.02 이하인, 무채색에 가까운 중성색이다.

### TDS 발행 역할 (adaptive 배경·선)

토스는 product-facing 색을 시맨틱·컴포넌트 토큰으로 호출하고 base 팔레트는 새 role을 만들 때만 직접 참조한다 [src:3]. 다만 시맨틱 토큰의 목록과 팔레트 대응은 공개되지 않았고, 공개된 역할 이름은 `@toss/tds-colors`가 라이트·다크 짝으로 싣는 adaptive 배경·선 이름이다 [src:12]. 패키지는 이 값들을 hex 나 rgba 리터럴로 정의하므로, 팔레트 단계를 이름으로 가리킨다고 볼 수 있는 것은 TDS Mobile Colors 문서가 `lightThemeGrey100`으로 적은 라이트 `greyBackground` 하나다 [src:13]. 나머지 칸은 값이 팔레트 단계와 같아도 상류가 그 단계를 가리키지 않으므로 값만 적는다.

| 역할 | 라이트 | 다크 | 비고 |
| --- | --- | --- | --- |
| `background` | oklch(1.000 0.000 0) | oklch(0.207 0.010 286) | 기본 화면 바탕. 라이트 값은 `white`와 같지만 참조가 아니다 [src:12][src:13] |
| `greyBackground` | `{colors.grey-100}` | oklch(0.174 0.006 286) | 회색 바탕. 문서가 라이트 값을 `lightThemeGrey100`으로 가리킨다 [src:13]. 패키지 코드는 같은 값을 `lightThemeBackgroundLevelB01`의 별칭으로 두어 다른 이름을 거치므로 [src:12] 참조 행의 근거는 문서다. 다크 값은 다크 grey 단계가 아니다 [src:12] |
| `layeredBackground` | oklch(1.000 0.000 0) | oklch(0.247 0.013 285) | 겹친 표면. 다크 값은 `dark-grey-50`과 같지만 참조가 아니다 [src:12] |
| `floatBackground` | oklch(1.000 0.000 0) | oklch(0.297 0.016 285) | 떠 있는 표면. 문서는 `floatedBackground`로 적는다. 다크 값은 `dark-grey-100`과 같지만 참조가 아니다 [src:12][src:13] |
| `dimmedBackground` | 검정 20% | 검정 56% | 스크림. 불투명도 값이다 [src:12] |
| `hairlineBorder` | oklch(0.930 0.005 248) | oklch(0.361 0.019 285) | 헤어라인. 값은 `grey-200`·`dark-grey-200`과 같지만 참조가 아니다 [src:12] |

패키지는 같은 값을 다른 이름으로도 싣는다 — `backgroundLevelB01`은 `greyBackground`, `backgroundLevel01`은 `layeredBackground`, `backgroundLevel02`는 `floatBackground`, `backgroundDimmed`는 `dimmedBackground`와 값이 같고, PC 화면 바탕 `pcScreenBg`가 따로 있다(라이트 oklch(0.976 0.003 265), 다크 oklch(0.247 0.013 285)) [src:12]. `adaptive` 설명에 함께 실린 `disabledBlue500`(라이트는 `blue100`과 같은 값, 다크는 라이트 `blue500` 값의 20% 불투명도)은 패키지 타입 정의가 deprecated 로 표시해 표에 싣지 않는다 [src:12]. TDS Mobile Colors 문서는 `layeredBackground`·`floatedBackground`의 다크 견본을 각각 `background`·`greyBackground` 값으로 보여 주어 패키지와 다르다 — 표의 다크 값은 패키지를 따른다 [src:12][src:13].

색 대비 자동 보정 — 미니앱이 자체 brand 컬러를 등록할 때, 등록된 색이 색 대비 기준을 충족하지 못하면 원래 색을 최대한 유지하는 선에서 자동 보정된다 [src:6]. 토큰 빌드는 Token Studio(Figma 플러그인) → GitHub PR → 플랫폼별 코드 자동 생성 파이프라인을 거친다 [src:3].

## Typography

> **글꼴 주소 추가(2026-12-12).** 이모지 서체 토스페이스(Tossface)에 불러오는 주소를 `font-family-emoji-src` 로 적었다. 권리자 저장소의 안내가 jsDelivr 로 불러오는 법을 직접 제시하고 [src:7], 저작권 안내와 라이선스 전문이 누구나 무료로 쓰고 원본을 재배포하는 것을 허락한다 [src:16]. 안내의 주소는 버전이 없어, 이 문서는 같은 파일을 커밋(태그 v1.6.1 의 커밋)으로 고정한 주소를 적는다. 토스 Product Sans 는 전용 서체라 지금처럼 이름만 둔다.

본문/UI 서체는 **Toss Product Sans (TPS)**다 [src:8]. 토스가 산돌(2020)과 공동 제작한 자체 서체이며, iOS의 SF, Windows의 맑은 고딕, Android 기본 서체로 플랫폼별 파편화되어 있던 토스 화면을 단일 서체로 통합하기 위해 만들어졌다 [src:8]. 한글 자형은 산돌의 고딕 Neo1을 기반으로 미세 조정되었고, 라틴·문장부호·기타 글리프는 한글 디자인에 맞춰 새로 그려졌다 [src:8]. 디자인 3대 기준은 (1) **밸런스** — 라틴/숫자가 통상 본문 서체보다 크게 그려져 한글과 시각적으로 화합한다, (2) **금융 맥락** — 특수문자(%, comma, 화살표)는 텍스트가 아니라 UI 요소로 재설계되었다, (3) **중립 형태** — "글자 대신 글이, 형태 대신 내용이 보일 수 있도록" 콘텐츠를 가리지 않는 형태를 지향한다 [src:8].

TPS를 다른 서비스에서 써도 된다는 공개 이용 조건은 찾지 못했다. TPS 개발기 [src:8]에도 이용 조건이나 재배포에 관한 서술은 없다. 토스 서버가 내려주는 TPS 글꼴 파일(서버 스타일시트가 선언하는 8개 굵기에서 조각 하나씩 확인, 2026-12-01)에는 "Copyright 2021 Viva Republica. All rights reserved."로 시작하는 저작권 표기가 있다. 카탈로그 프리뷰는 토스 서버의 TPS로 그리지만, 그 불러오기 주소는 이 문서에 싣지 않는다. 핸드오프 번들은 **Pretendard**를 가장 가까운 무료 한+영 neogrotesque 대체 서체로 들고, 메트릭, 한글 자형, tabular figure가 TPS와 거의 1:1로 일치한다고 설명한다. 다만 카탈로그가 2026-12-01에 Chrome에서 같은 문장을 두 글꼴로 그려 보니 글자 너비는 서로 달랐다. 번들의 폰트 스택은 frontmatter `typography:`의 `fontFamily`에 실려 있다.

### Type ramp (모든 값 `colors_and_type.css`에서 직접 추출)

display 웨이트는 Bold 700에 tight -1.5%~-2% 트래킹으로 무게감을 잡고, 본문은 15px Regular + 1.5 line-height — 한글 가독성을 위해 1.5가 표준이다. 버튼은 XL/L에서 Bold 700 17px, M/S에서 Semibold 15~13px을 쓴다 — "토스 버튼은 장식이 아니라 문장처럼 읽힌다". 카드 타이틀은 `title-1`(18/600), 카드 본문은 `body-2`(15/400)다.

### 숫자/기호 처리

TPS는 variable·fixed-width 두 폭을 모두 제공하며, 실시간 금융 데이터(주가·환율·잔액)는 tabular figure로, 강조 시 proportional figure를 사용한다 [src:8]:

`tabular-nums`는 실시간 금융 데이터에, `proportional-nums`는 강조 시 — 한국 핀테크 앱에서 보기 드문 본격적 숫자 타이포 분리다 [src:8]. 글자 수는 초기 2,350자에서 한글 완성형 전체 11,172자로 확장되어 인앱 타이핑·메시징을 지원한다 [src:8].

### Tossface (이모지 서체)

`{fonts.font-family-emoji}`는 Unicode v14.0 전체 셋을 커버하는 자체 이모지 폰트로, TTF/OTF/WOFF/WOFF2로 제공되며 "단순한 형태와 최소한의 묘사"를 지향한다 [src:7]. 작은 사이즈에서도 의미가 분명히 읽히도록 설계되었다.

불러오는 법: 토스페이스는 `font-family-emoji-src` 의 https://cdn.jsdelivr.net/gh/toss/tossface@37720aa5cf2ec9a853a9787f29e39002c58cc2e7/dist/tossface.css 에서 불러온다. 권리자 저장소가 안내하는 시트를 커밋으로 고정한 주소이고, 시트가 선언하는 글꼴 이름은 `Tossface` 다 [src:7]. 이용 조건은 토스팀의 저작권 안내가 정한다 [src:16]. 누구나 무료로 쓸 수 있지만, 토스페이스를 변형하거나 각색한 2차적 저작물을 만드는 것, 서체 자체를 유료로 파는 것, 토스페이스나 그 2차적 저작물로 상표권이나 디자인권 같은 지식재산권을 등록하는 것, 전시회나 공모전에 내는 것, 소스코드로 바꿔 복제하거나 게재하는 것, 미풍양속을 해치는 방식으로 쓰는 것과 이와 비슷한 행위는 금지한다. 쓸 때에는 토스페이스가 토스팀의 저작물이라는 출처 표시를 해 달라고 요청한다. 안내가 드는 표시 예는 "이 페이지에는 토스팀에서 제공한 토스페이스가 적용되어 있습니다."이다 [src:16].

숫자 표기는 `font-feature-settings`로 가른다 — 표·금액에는 고정폭, 산문에는 비례폭이다:

- `font-feature-numeric-tabular`: "tabular-nums"
- `font-feature-numeric-proportional`: "proportional-nums"

## Spacing

베이스 단위는 4px이며, 토큰 사다리는 4~80px 12단계로 정의된다:

작은 영역(4~32)에서는 모든 4의 배수 단계를 갖고 있으며, 큰 영역(40 이상)은 섹션 구분을 위한 generous한 간격으로 운영된다. 시스템 룰 오브 섬: **24px** 화면 outer padding, **16px** list-row 간 간격, **8px** 밀접 결합 요소(label + input) 사이.

## Rounded

라운드 토큰은 4~32px 8단계 + `full`(999px) 한 단계로 정의된다:

버튼 라운드는 사이즈에 따라 스케일된다 — XL 16 / L 14 / M 12 / S 10, `buttons.html` preview로 확인된다. iOS류 squircle/blob 라운드는 `Templates/Squircle` 전용 페이지를 제외하면 사용되지 않는다.

## Elevation & Depth

토스는 평면이 기본이며 그림자는 floating/modal 표면에서만 등장한다. shadow offset과 blur 값은 `colors_and_type.css`에서 직접 인용되며, 색은 모두 navy-900 베이스의 낮은 알파(0.04~0.16)로 통일된다.

bottom-sheet shadow는 README에 명시된 컨벤션이지만 토큰은 아니다 — `0 -2px 12px oklch(0.155 0.060 261 / 0.06)`. inner-shadow 시스템은 없으며, pressed state는 `{colors.press-overlay}`(검정 26% overlay)를 resting fill 위에 얹는 방식으로 구현된다 — 그림자가 아니라 overlay다.

### Motion

```text
ease:     cubic-bezier(0.22, 0.61, 0.36, 1)   # 기본 ease-out-expo
ease-out: cubic-bezier(0.16, 1,    0.3,  1)   # 더 snappy, sheet 진입
dur-fast: 120                                  # button press
dur-base: 200                                  # toggle, hover
dur-slow: 320                                  # sheet, dialog
```

"바운스 오버슈트 없음, 320ms 초과 fade 없음, parallax 없음, skeleton shimmer 없음 — 토스는 3-dot loader를 대신 쓴다". 모든 모션은 위 5개 토큰 안에서 운용된다.

## Shapes

기하학은 **공격적 라운드 + 평면 표면 + 헤어라인 보더**로 요약된다. 차분한 화이트 캔버스 위에 16~32px 라운드 카드/버튼을 얹고, chips와 primary CTA에는 999px full pill을 적용한다. 강조는 색(토스 블루)과 위계로 표현하며 장식은 절제된다.

기본 보더는 **1px `{colors.grey-200}` 헤어라인**이며, focused input은 1.5px `{colors.blue-500}` 보더로 한 단계 강해진다. 2px 장식용 보더는 사용되지 않고, 컬러 left-rail accent 카드도 사용되지 않는다. 배경은 평면이 기본이며 그라디언트는 세 가지 문서화된 예외(bottom CTA 위쪽 보호 그라디언트, 로딩 버튼 내부 radial glow, yellow→orange 일러스트 그라디언트)에만 허용된다.

**Iconography (TDS Icon system)** — 아웃라인(`*-mono`) + 필드(`*-fill`) 두 종 변형, kebab-case 명명(`icon-x-mono`, `icon-setting-mono`, `icon-user-circle-blue-fill`), 사이즈 16/20/24/32. 24px가 워크호스이며, stroke는 24px 그리드 기준 1.5~1.67px, corner는 부드럽게 라운드된다. 필드 변형은 active tab-bar 아이콘에만 사용되고, 모든 아이콘은 `currentColor`를 상속한다 — 외부 컬러 직접 주입은 금지다. 번들이 명시한 production runtime은 단일 SVG sprite로 서빙되며, Figma에서 가장 많이 인스턴스화된 아이콘은 `icon-x-mono`(96회), `icon-setting-mono`(48회), `icon-user-circle-blue-fill`(96회)이다. Apps-in-Toss 미니앱이 외부에서 prototype을 작성할 때는 TDS 아이콘 SVG를 직접 들고 올 수 없으므로 새 번들 ui_kits는 **Lucide**(24px 그리드, 1.5px stroke, rounded line caps)를 동일 격자의 임시 대체로 사용한다 — production 마이그레이션 시 실제 TDS sprite로 교체한다는 substitution 약속이 README에 명시되어 있다.

**Tossface illustration asset set** — `{colors.yellow-500}` body + `{colors.brown-900}`·`{colors.brown-700}` facial features의 yellow-faced 평면 이모지 글리프 [src:7]. 빈 상태·성공 화면·bottom sheet 헤더에 시각 자산 컴포넌트로 사용되며, 텍스트 inline punctuation으로는 사용되지 않는다.

## Components

> **값 정정(2026-12-27).** `keypad`와 `bottom-cta`를 TDS Mobile 2.5.1 배포 코드 [src:17]와 토스 송금 금액 입력 화면 [src:21]에, `result`의 성공 화면을 토스 송금 완료 화면 [src:20]에 맞대었다. `keypad`는 배포 코드의 값으로 채우고, `result`의 성공 색은 송금 완료 화면을 따라 `{colors.blue-500}`으로 고쳤다. `bottom-cta`에는 배포 코드와 다른 값이 남아 있고 그 자리에 다르다고 적었다. `keypad`의 backdrop-filter는 배포 코드의 `NumberKeypad`에 없고, `result`의 일러스트는 송금 완료 화면에 없다. `result`의 실패 화면과 나머지 컴포넌트는 이번에 맞대지 않았다.

본 섹션은 핸드오프 번들 Figma 라이브러리의 **41개 컴포넌트 페이지**를 functional kind 별로 분해한다. 정확한 token 값(`{spacing.*}`, `{rounded.*}`, `{colors.*}`)이 모두 surface되어 있으므로 prose 본문에서 `{group.name}` 토큰 참조로 호출한다.

### button

토스 Button은 **XL/L/M/S** 4단으로 운영되며, height·radius·label font가 각 사이즈에서 함께 변한다:

| 사이즈 | height | radius | label |
|---|---|---|---|
| XL | 56 | `{rounded.radius-xl}` (16) | `{typography.label-l}` (17px Bold) |
| L  | 48 | `{rounded.radius-l}` (14)  | `{typography.label-l}` (17px Bold) |
| M  | 40 | `{rounded.radius-m}` (12)  | `{typography.label-m}` (15px Semibold) |
| S  | 32 | 10                         | `{typography.label-s}` (13px Semibold) |

pressed state는 `{colors.press-overlay}` (검정 26%)를 fill 위에 얹는 방식이고, disabled state는 컴포넌트 전체 노드에 `{opacity.disabled-opacity}` (0.30)를 적용한다 — 부분 회색 처리하지 않는다.

```tsx
<Button variant="primary" size="xl">송금하기</Button>
<Button variant="ghost" size="m">취소</Button>
```

### button-primary

`{colors.blue-500}` 배경 + `{colors.white}` 텍스트. fill 버튼으로 주요 액션을 강조하는 데 쓴다 [src:14].

### button-secondary

`{colors.grey-100}` 배경 + `{colors.grey-900}` 텍스트. 같은 화면의 보조 액션을 표현할 때 사용된다.

### button-danger

`{colors.red-500}` 배경 + `{colors.white}` 텍스트. 파괴적 액션 전용.

### button-ghost

투명 배경 + `{colors.blue-500}` 라벨, 보더 없음. 텍스트 링크에 가까운 약한 위계.

### bottom-cta

화면 최하단 고정 56pt 버튼. 좌우 16px padding, 24~32px의 `white → transparent` 보호 그라디언트가 위쪽에 적용되어 스크롤되는 콘텐츠와 시각적으로 충돌하지 않도록 한다. `env(safe-area-inset-*)`로 safe area를 자동 인식한다. 이 여백과 그라디언트 높이는 TDS 배포 코드와 다르다. 배포 코드는 좌우와 아래 여백이 20px, 그라디언트 높이가 36px이다 [src:17]. 화면 키보드가 올라온 동안에는 좌우와 아래 여백, 라운드가 0이 되어 가로를 꽉 채운다 [src:17].

```tsx
<BottomCTA onClick={handleNext}>다음</BottomCTA>
```

### text-field

48px height, `{rounded.radius-m}` (12) radius, `{colors.grey-100}` resting 배경, 1px `{colors.grey-200}` 보더. focus 상태에서 흰 배경 + 1.5px `{colors.blue-500}` 보더로 전환된다. error 상태는 1.5px `{colors.red-500}` 보더와 그 아래 `{colors.red-500}` 컬러의 헬퍼 텍스트로 표현된다.

### chip

34px 높이의 full pill (`{rounded.radius-full}`). resting은 1px `{colors.grey-200}` 보더 + 흰 배경, active 변형은 `{colors.grey-900}` 배경 + 흰 텍스트로 flip되며, brand 변형은 `{colors.blue-50}` 배경 + `{colors.blue-500}` 텍스트다.

### badge

22px 높이, 6px radius — chip보다 작고 더 정보 밀도 높은 표면에 사용된다. 시맨틱 색에 매핑된 washed 배경과 페어링된다 (예: red badge는 옅은 분홍 배경 + `{colors.red-500}` 텍스트; green badge는 옅은 민트 배경 + `{colors.green-500}` 텍스트). 핸드오프 번들의 `colors_and_type.css`는 시맨틱 base step(`red-500/600`, `green-500`)만 정의하고 badge 전용 washed 배경 step은 노출하지 않으므로, washed 톤은 base hue에서 lightness를 끌어올린 추정값으로 운용한다 — red badge ≈ `oklch(0.940 0.040 18)` (정식 토큰 없음, 추정).

### list-row

토스 홈·계좌 목록·거래 내역의 표준 단위. 좌우 padding 14×24, 14px gap으로 44px 아바타(radius 14) + 타이틀/서브 스택 + 우측 정렬 amount/timestamp/arrow 슬롯을 갖는다. amount는 Bold 700 15px이며, 양수는 `{colors.blue-500}` (예: `+50,000원`), 음수는 `{colors.grey-900}` (예: `−12,300원`)로 표시된다.

```tsx
<ListRow
  left={<Asset name="bank-account" />}
  title="토스뱅크"
  subtitle="잔액"
  right={<Amount value={1234567} positive />}
/>
```

### list-header

list-row 그룹의 헤더 — 섹션 타이틀과 우측 액션 슬롯(예: "전체보기")을 함께 노출한다.

### tab-bar

미니앱의 floating tab-bar 변형 — 420px max-width, `{rounded.radius-3xl}` (24) radius, 흰 배경 + 1px `{colors.grey-200}` 보더, 2~5개 destination [src:9]. active 아이콘은 filled 변형 + `{colors.grey-900}`, inactive는 outline + `{colors.fg-tertiary}`다.

### top-app-bar

56pt 높이, 좌측 정렬 타이틀, 우측 옵션 아이콘 버튼 슬롯.

### toast

`{colors.grey-900}` 표면 + 흰 라벨, `{rounded.radius-l}` (14) radius, `{elevation.shadow-toast}`. 성공 아이콘은 20px `{colors.green-500}` 원 + 흰 체크다.

```tsx
<Toast>송금이 완료되었어요</Toast>
```

### dialog

흰 표면, `{rounded.radius-2xl}` (20) radius, 24px inner padding, `{elevation.shadow-3}`. 타이틀은 18/700, 본문은 15/400 `{colors.grey-700}`, primary blue + secondary grey-100 CTA 두 개가 각 48px 높이로 stack된다.

```tsx
<Dialog
  title="송금을 취소할까요?"
  body="취소하면 작성하던 내용이 사라져요."
  primary="취소"
  secondary="계속하기"
/>
```

### bottom-sheet

토스 모바일에서 dialog의 1차 대체 — `shadow-bottom-sheet` (`0 -2px 12px oklch(0.155 0.060 261 / 0.06)`) shadow, `{colors.bg-overlay}` scrim, 20~24px top corner radius. yellow-faced 일러스트 글리프가 sheet 상단에 anchored되는 패턴이 빈번하다.

### keypad

금액과 PIN을 입력하는 숫자 키패드 [src:19]. 3열이고 1~9 아래에 0과 지우기 키가 온다. 키는 높이 64px, 숫자는 30px, 굵기 400, `{colors.grey-700}`이며, 키 사이에 구분선을 두지 않는다 [src:17]. 키를 담는 영역은 최대 폭이 340px이고, 그 바깥에 좌우 padding 10px을 둔다 [src:17]. 지우기는 20px 왼쪽 화살표 아이콘이다 [src:17]. 누르는 동안 키가 0.85배로 줄고 글자는 `{colors.grey-800}`, 배경은 radius 20px의 옅은 회색(라이트 `oklch(0.249 0.081 256 / 0.05)`, 다크 `oklch(0.875 0.061 285 / 0.05)`)이 된다 [src:17]. 비밀번호처럼 가려야 하는 값에 쓰는 `secure` 변형은 0.96배로 줄어든다 [src:17].

왼쪽 아래 칸은 기본이 빈칸이다 [src:17][src:18]. 토스 앱의 금액 입력 화면은 이 칸에 `00`을 두고, 키패드를 화면 맨 아래에, `{component.bottom-cta}`를 그 바로 위에 가로로 꽉 채워 붙인다 [src:21].

backdrop-filter blur는 iOS 네이티브 시트가 카메라/키패드 위에 떴을 때만 적용된다. TDS 배포 코드의 `NumberKeypad`에는 이 효과가 없다 [src:17].

### loading

라벨이 0으로 페이드되고 같은 색의 3개 dot이 펄스하면서, 미세한 radial highlight가 버튼을 가로지른다. skeleton shimmer는 의도적으로 사용되지 않는다.

### menu

trigger 위치에 즉시 펼쳐지는 셀렉터 컴포넌트 [src:4]. "버튼은 위에서 눌렀는데 응답이 하단 bottom sheet에서 오면 인지 부하가 커진다"는 문제 의식을 바탕으로 시각적 거리(physical distance)를 최적화한 컴포넌트다. 10일 A/B 테스트에서 Android item-click rate 10% 개선이 검증된 뒤 정식 채택되었다 [src:4].

```tsx
<Menu trigger={<Button variant="ghost">정렬</Button>}>
  <Menu.Item>최신순</Menu.Item>
  <Menu.Item>가나다순</Menu.Item>
</Menu>
```

### icon

TDS Icon system — outline (`*-mono`) + filled (`*-fill`) 두 종 변형, 16/20/24/32 사이즈, `currentColor` 상속. filled 변형은 active tab-bar 아이콘에만 사용된다.

### asset (Tossface illustration)

`{colors.yellow-500}` body + `{colors.brown-900}`·`{colors.brown-700}` facial features의 평면 일러스트 자산 [src:7]. 빈 상태·성공 화면·bottom-sheet 헤더에 시각 자산 컴포넌트로 사용되며, 텍스트 inline에 emoji 대용으로 절대 사용되지 않는다.

### error-message-library

가이드라인이 아닌 **시스템 형태**의 에러 카피 인프라 [src:10]. 개발자용 라이브러리(코드 컴포넌트 검색 기반)와 디자이너용 프리셋 템플릿(Framering) 두 채널을 갖는다. 핵심 원칙은 **"Navigating error"** — 에러 메시지의 역할은 사용자를 다음 화면으로 옮겨주는 것이며 멈춰 세우는 것이 아니다 [src:10]. 토스가 잘못해 발생한 에러조차 해요체를 유지하며, 반복 시스템 상황은 템플릿화되어 좋은 카피가 기본 선택지가 된다 [src:10].

### checkbox · switch

checkbox는 22px 정사각 + 6px radius, resting은 1.5px `{colors.grey-300}` 보더 + 흰 배경, checked는 `{colors.blue-500}` 배경 + 흰 체크 글리프로 flip된다. switch는 44×26px 트랙 + 20px 흰 knob, off는 `{colors.grey-300}` 트랙, on은 `{colors.blue-500}` 트랙으로 전환되며 knob은 `dur-base` (200ms) `ease`로 18px translate된다.

### segmented-control

여러 옵션 중 하나를 고르는 분절형 컨트롤 [src:9]. 트랙은 `{colors.grey-100}` 배경 + `{rounded.radius-m}`~`radius-l` 라운드, 선택된 분절은 흰 배경 + `{elevation.shadow-1}`로 떠오르고, 미선택 라벨은 `{colors.grey-700}`다. chip이 다중 필터라면 segmented-control은 상호 배타적 단일 선택이다.

### search-field

`{component.text-field}`의 변형 — 좌측에 search 아이콘을 둔 48px 높이 입력, `{rounded.radius-m}` (12) radius, `{colors.grey-100}` resting 배경. focus 시 흰 배경 + 1.5px `{colors.blue-500}`로 전환되는 규칙은 text-field와 동일하다.

### slider

트랙 + thumb 단일 값 선택 컨트롤. 트랙은 `{colors.grey-200}` baseline 위에 `{colors.blue-500}` active fill, thumb는 흰 원 + 미세한 그림자다. 값 변화는 `dur-base` 안에서만 운용되고 바운스 오버슈트는 없다.

### rating

별점 표시·입력 컴포넌트. 채워진 별은 `{colors.yellow-500}`(일러스트 warm), 빈 별은 `{colors.grey-200}`이며, 반 칸(half) 상태를 지원한다. 숫자 평점은 `{typography.label-m}` Bold로 별 옆에 붙는다.

### progress-bar · progress-stepper

progress-bar는 `{colors.grey-200}` 트랙 + `{colors.blue-500}` fill의 선형 진행 표시이며, 우측에 `{typography.label-s}` tabular 퍼센트를 둔다. progress-stepper는 26px 원형 node를 segment로 연결한 다단계 표시로, 완료 node는 `{colors.blue-500}` + 흰 체크, 현재 node는 `{colors.blue-500}` + `{colors.blue-50}` 4px 글로우 링, 미도달 node는 `{colors.grey-200}` + `{colors.fg-tertiary}`다.

### numeric-spinner · stepper

numeric-spinner는 `−  값  +` 가로 캡슐(`{rounded.radius-full}` 보더 + 흰 배경)로 금액·수량 미세 조정에 쓰이며, 값은 tabular figure, ± 버튼은 `{colors.blue-500}`다. stepper는 같은 역할의 세로 변형(`▲ 값 ▼`)으로 `{rounded.radius-m}` 보더 컨테이너 안에서 값 행을 1px 헤어라인으로 분리한다. 비활성 버튼은 `{colors.fg-quaternary}`로 흐려진다.

### tooltip · bubble

tooltip은 `{colors.grey-900}` 표면 + 흰 라벨 + caret을 가진 짧은 보조 설명으로 `{elevation.shadow-2}`를 쓴다. bubble은 채팅 말풍선으로, 상대 발화는 `{colors.grey-200}` 배경 + 좌하단 4px 꼬리(`radius 14/14/14/4`), 본인 발화는 `{colors.blue-500}` 배경 + 흰 텍스트 + 우하단 4px 꼬리(`radius 14/14/4/14`)다.

### post · board-row · table-row · grid-list

피드·랭킹·표·격자 등 콘텐츠 표시 단위. post는 28px 아바타 + 작성자/시간 헤더 + `{typography.body-3}` 본문 + 반응 strip(♥·💬, active는 `{colors.blue-500}`)으로 구성된다. board-row는 순위 숫자(`{colors.blue-500}`, 1위는 `{colors.grey-900}`) + 36px 원형 아바타 + 우측 tabular 점수의 리더보드 행이다. table-row는 라벨/값/증감 3열을 1px `{colors.grey-200}` 헤어라인으로 구분하며 수치는 tabular, 등락은 시맨틱 색을 쓴다. grid-list는 2열 격자에 흰 카드(`{rounded.radius-m}` + `{colors.blue-50}` 아이콘 칩)를 배치한다.

### bar-chart

막대형 데이터 시각화. 막대는 `{colors.grey-200}` 기본 + 강조 막대만 `{colors.blue-500}`이며, 상단만 6px 라운드된다. **axis line·divider를 두지 않는다** — 막대가 차분한 표면 위에 그대로 떠 있는 것이 토스 차트의 규칙이다.

### bottom-info · list-footer

bottom-info는 `{component.bottom-cta}` 위에 얹히는 보조 안내 — `{colors.blue-50}` 배경 + `{colors.blue-500}`의 full pill 칩으로 "수수료 없이 보내요" 같은 한 줄 컨텍스트를 전한다. list-footer는 목록 하단의 "더보기" 액션 행으로 44px 높이 + 1px `{colors.grey-200}` 보더 + 우측 chevron(grey-400)을 둔다.

### result · text-button · icon-button · tab · navigation

result는 성공/실패 종료 화면 — 중앙 정렬된 원형 아이콘(성공은 success 색인 `{colors.green-500}`이 아니라 브랜드 색 `{colors.blue-500}` 원 + 흰 체크, 토스 송금 완료 화면 기준 [src:20]) + 타이틀 + 보조 카피 + yellow-faced 일러스트 anchor로 구성된다. 그 완료 화면에는 일러스트가 없다. text-button은 `{component.button-ghost}`에 가까운 보더 없는 텍스트 액션이며, icon-button은 40px 정사각 hit-area 안에 24px 아이콘만 둔 컨트롤이다. tab은 하단 2.5px `{colors.blue-500}` 언더라인으로 활성 상태를 표시하는 인라인 탭(floating `{component.tab-bar}`와 구분된다). navigation(앱인토스)은 화면 상단에 고정되는 앱인토스 전용 내비게이션 바다 [src:6]. 미니앱이 토스 셸 안에서 실행 중임을 알리는 상단 inset 바로, 호스트 표기에 토스 심볼을 작게 동반한다.

### Full component coverage (41 Figma pages)

새 번들 `project/preview/` 디렉터리는 Figma 46개 페이지 중 컴포넌트 페이지 41개를 1:1로 카드화한다. 위 prose 정의 12개는 가장 자주 인용되는 핵심 set이고, 아래 매트릭스는 전체 surface를 한 줄씩 노출한다 — 각 row의 `preview/*.html`은 production 토큰을 inline한 self-contained 데모이며, `Components.jsx` 컬럼은 새 번들의 `ui_kits/mobile/Components.jsx`에 live React 컴포넌트로 추출된 것을 표시한다.

| Figma page | preview card | Components.jsx |
|---|---|---|
| Asset | `asset.html` | — |
| Badge | `badge.html` | — |
| Bar-Chart | `bar-chart.html` | — |
| Board-Row | `board-row.html` | — |
| Border | `border.html` | — |
| Bottom-CTA | `bottom-cta.html` | ✅ `BottomCTA` |
| Bottom-Info | `bottom-info.html` | — |
| Bottom-Sheet | `bottom-sheet.html` | — |
| Bubble | `bubble.html` | — |
| Button | `buttons.html` | ✅ `TButton` |
| Checkbox | `checkbox.html` | — |
| Chip | `chip.html` | — |
| Dialog | `dialog.html` | — |
| Grid-List | `grid-list.html` | — |
| Icon-Button | `icon-button.html` | — |
| Keypad | `keypad.html` | (inline in AmountScreen) |
| List-Footer | `list-header-footer.html` | — |
| List-Header-V3 | `list-header-footer.html` | — |
| List-Row | `list-rows.html` | ✅ `ListRow` |
| Loader | `loader.html` | — |
| Menu | `menu.html` | — |
| Navigation---AppsinToss | `navigation-apps-in-toss.html` | — |
| Numeric-Spinner | `numeric-spinner.html` | — |
| Post | `post.html` | — |
| Progress-Bar | `progress-bar.html` | — |
| Progress-Stepper | `progress-stepper.html` | — |
| Rating | `rating.html` | — |
| Result | `result.html` | (inline in DoneScreen) |
| Search-Field | `search-field.html` | — |
| Segmented-Control | `segmented-control.html` | — |
| Slider | `slider.html` | — |
| Stepper | `stepper-spinner.html` | — |
| Switch | `switch.html` | — |
| Tab | `tab.html` | — |
| Tab-Bar | `tab-bar.html` | ✅ `TabBar` |
| Table-Row | `table-row.html` | — |
| Text-Button | `text-button.html` | — |
| Text-Field | `inputs.html` | ✅ `TextField` |
| Toast | `toasts-dialogs.html` | ✅ `Toast` |
| Tooltip | `tooltip.html` | — |
| Top | `top.html` | ✅ `TopBar` |

위 매트릭스는 번들 기준이라 공개 문서와 범위가 다르다. **공개 TDS Mobile 문서가 다루는 컴포넌트는 그중 일부** — `TextField` · `Modal` · `Toast` · `Dialog` · `Bottom Sheet`이며, 오버레이는 컴포넌트뿐 아니라 `useDialog` · `useToast` · `useBottomSheet` 훅으로도 열려 있다 [src:5]. 다운스트림이 공개 표면만으로 구현한다면 이 목록이 검증 가능한 범위다.

### Live JSX kit & Send-Money click-through

`ui_kits/mobile/Components.jsx`는 위 매트릭스 중 production 흐름에서 가장 자주 쓰이는 **7개**를 plain React 컴포넌트로 추출한다: `TopBar`(56pt 상단바), `BottomCTA`(56pt 하단 고정 액션 + 위쪽 보호 그라디언트), `TButton`(XL/L/M/S × primary/neutral/danger/ghost), `TextField`(48pt resting → focus 1.5px blue), `ListRow`(44pt 아바타 + amount 슬롯), `TabBar`(4-tab floating), `Toast`(grey-900 surface + green-500 check 아이콘). 모두 build 의존성 없이 `<script type="text/babel">`로 inline 컴파일되며, 토큰은 `colors_and_type.css`의 CSS custom property를 직접 참조한다.

`ui_kits/mobile/Send-Money Flow.html`은 위 7개 컴포넌트와 `ios-frame.jsx`(390×780pt iOS bezel)를 조합해 **5-screen 송금 click-through**를 제공한다. 순서와 각 화면의 1차 액션:

| 단계 | 화면 (`Screens.jsx`) | 1차 액션 (`BottomCTA` 라벨) |
|---|---|---|
| 01 · 홈 | `HomeScreen` | "송금하기" → `select` |
| 02 · 받는 사람 | `SelectScreen` | (목록에서 행 선택 → `amount`) |
| 03 · 금액 입력 | `AmountScreen` | "{금액}원 보내기" (amount 없으면 "보내기" + disabled) → `confirm` |
| 04 · 확인 | `ConfirmScreen` | "{금액}원 보내기" → `done` |
| 05 · 완료 | `DoneScreen` | "확인" → `home`(stack reset) |

흐름 전체가 단일 React `useState` 스택으로 관리되어 back-navigation이 평탄하게 동작하며, `AmountScreen`은 입력값 0일 때 CTA를 disabled로 잠가 토스의 **"버튼은 일어날 일을 직접 말한다"** 원칙( Don'ts 절)을 잡음 없이 구현한다.

## Do's and Don'ts

**Do**

- product-facing 색은 시맨틱·컴포넌트 토큰으로 호출하고, base 팔레트는 새 role을 만들 때만 직접 참조한다 [src:3].
- (카탈로그 권고) 토스의 시맨틱 토큰 목록과 팔레트 대응은 공개되지 않았으므로, 이 문서를 적용할 때는 컴포넌트 설명이 가리키는 팔레트 단계(`{colors.blue-500}`, `{colors.grey-900}` 등)를 자기 프로젝트의 역할 토큰에 한 번 묶어 두고 그 이름으로 호출한다.
- 버튼의 기본 채움색은 파랑 `{colors.blue-500}` 이고, 그 색으로 채운 fill 버튼은 주요 액션을 강조하는 데 쓰며 [src:14], 보조 액션은 `{colors.grey-100}` 채움 또는 ghost 변형으로 분리한다.
- 화면 최하단 강제 액션은 `{component.bottom-cta}`로, 화면 내부 액션은 `{component.button-primary}`로 분리한다 — 두 컴포넌트의 역할이 다르다.
- 버튼 라운드는 사이즈와 페어로 운영한다 — XL→`{rounded.radius-xl}` (16), L→`{rounded.radius-l}` (14), M→`{rounded.radius-m}` (12), S→10.
- 실시간 금융 데이터(잔액·환율·차트)는 `tabular-nums`로, 강조 숫자는 `proportional-nums`로 분리한다 [src:8].
- 본문은 `{typography.body-2}` (15px / 1.5 line-height)로 기본화한다 — 한글 가독성을 위한 표준값이다.
- product 카피는 **해요체**로 작성한다 — 토스가 잘못해 발생한 에러에도 격식체가 아닌 해요체를 유지한다 [src:10].
- 에러 메시지는 "Navigating error" 원칙을 따른다 — 사용자를 멈춰 세우지 않고 다음 화면으로 안내한다 [src:10].
- 금액은 한국식 표기를 따른다 — `1,000원` 처럼 세 자리 구분 + `원` 직접 붙임(공백 없음); 퍼센트도 `12%`로 붙여쓴다.
- 미니앱 브랜드명은 한국어 표기를 우선한다 — `Toss`보다 `토스`를 권장한다 [src:6].
- 미니앱이 자체 brand 컬러를 등록할 때는 색 대비 자동 보정을 전제한다 — 기준에 못 미치는 색은 원래 색을 최대한 유지하는 선에서 바뀌므로, 등록한 hex가 그대로 렌더된다고 가정하지 않는다 [src:6].
- 아이콘은 `currentColor`를 상속하게 둔다 — 외부 컬러 직접 주입은 금지다.
- pressed state는 `{colors.press-overlay}` (검정 26%) overlay로, disabled state는 컴포넌트 전체 노드에 `{opacity.disabled-opacity}` (0.30)를 적용한다 — 부분 회색 처리하지 않는다.

**Don't**

- 챗봇 톤("~해보세요!", "~할까요?")이나 마케팅 과장("혁신적", "최고의", "차세대")을 product 카피에 사용하지 않는다 [src:10].
- 격식체(~십시오/~합니다)를 product 카피에 사용하지 않는다 — 토스가 잘못한 에러 화면에서도 해요체를 유지한다 [src:10].
- 단정형 `-다`나 방송 헤드라인 톤을 사용하지 않는다 — 해요체가 표준이다.
- 그라디언트를 chrome에 사용하지 않는다 — 세 가지 문서화된 예외(bottom CTA 보호 그라디언트, 로딩 버튼 radial glow, yellow→orange 일러스트)만 허용된다.
- iOS류 squircle/blob 라운드를 사용하지 않는다 — `Templates/Squircle` 전용 페이지를 제외하고는 표준 9단 `{rounded.*}` ladder만 사용한다.
- 2px 장식용 보더, 컬러 left-rail accent 카드를 사용하지 않는다 — 기본 보더는 1px `{colors.grey-200}` 헤어라인이다.
- skeleton shimmer를 사용하지 않는다 — 로딩 상태는 3-dot loader와 미세 radial highlight로 처리한다.
- 320ms 초과 fade·바운스 오버슈트·parallax를 사용하지 않는다 — 모션은 `dur-fast`/`dur-base`/`dur-slow` (120/200/320ms) 안에서만 운용한다.
- inner shadow를 사용하지 않는다 — pressed state는 `{colors.press-overlay}` overlay이지 shadow가 아니다.
- 이모지를 product 카피에 inline으로 사용하지 않는다 — "emoji" 컨텐츠는 큐레이트된 `{component.asset}` 일러스트 세트로 다뤄지고, 텍스트 punctuation으로 쓰이지 않는다.
- 영문 UI 라벨에 ALL CAPS, 헤딩에 `!`, 한국어 문장 중간에 em-dash를 사용하지 않는다; "여기를 눌러주세요" 같은 디렉티브 라벨은 금지된다 — 버튼은 일어날 일을 직접 말한다(`송금하기`, `다음`, `시작하기`).
- 토스의 금융 제품 도메인(송금·결제·계좌·증권 흐름, 미니앱을 토스 앱 안에서 띄우는 구조, `Send-Money Flow` 같은 화면 시퀀스)을 성격이 다른 제품에 그대로 이식하지 않는다 — TDS에서 차용할 것은 시각 언어(블루 강조색 운용·공격적 라운드 ladder·해요체 카피 운용·tabular 숫자 분리)이지 토스의 금융 서비스 개념이 아니다; 미니앱조차 토스 하단 네비게이션 복제와 브랜드 혼동이 금지된다 [src:6].

## Responsive Behavior

TDS 의 공개 문서로는 TDS Mobile [src:5] 과 앱인토스 TDS 컴포넌트 목록 [src:9] 이 있다. 데스크톱 surface는 부수적이며 모바일 인터랙션 패턴을 그대로 옮기지 않는다. README에 명시된 정책 — "토스는 모바일에서 다중 컬럼 레이아웃을 거의 사용하지 않는다".

### Breakpoints

공식 breakpoint 토큰 표는 핸드오프 번들에서 별도로 surface되지 않았다 — 아래는 모바일 화면을 기준으로 둔 권장 분기점이며 토스 공식 토큰은 아니다.

| Name | Width | Key Changes |
|---|---|---|
| Mobile | ≤ 640px | 기본 환경 — `{component.bottom-cta}`로 화면 최하단 액션, `{component.bottom-sheet}`를 dialog 기본 대체로 사용 [src:9] |
| Tablet | 641–1023px | 단일 컬럼 유지 권장 — 토스는 모바일에서 multi-column을 거의 사용하지 않는 정책을 가짐 |
| Desktop | ≥ 1024px | 부수적 surface — 별도 위계 재설계 권장 |

### Touch Targets

모든 인터랙티브 표면은 **최소 44×44px** hit area를 보장한다. `{component.list-row}`는 한 줄 전체가 hit area이며, `{component.button}` 사이즈는 S(32)도 손가락 터치를 전제로 충분한 padding을 갖는다. `{component.bottom-cta}`는 56pt 높이로 한 손 엄지 도달성을 최적화한다.

### Collapsing Strategy

- **Dialog → BottomSheet**: 모바일에서는 `{component.dialog}` 대신 `{component.bottom-sheet}`를 1차로 사용한다 [src:9].
- **Menu over BottomSheet**: 선택지가 짧으면 `{component.menu}`를 trigger 근처에 펼친다 — 하단 sheet로 떨어뜨리지 않는다 (시각 거리 최적화 정책) [src:4].
- **BottomCTA**: 화면 최하단에 safe-area inset을 고려한 고정 액션 영역으로 운용한다.
- **Single column**: 모바일·태블릿 모두 단일 컬럼 유지를 권장한다.

### Image Behavior

토스 시스템은 `{component.asset}`을 통해 일러스트·아이콘을 일관된 컨테이너 안에서 노출한다. chrome에는 full-bleed 사진이 사용되지 않으며, 일러스트 자산은 `{colors.yellow-500}` body의 평면 톤을 유지한다.

## Known Gaps

- **시맨틱 토큰의 이름과 대응** — 토스의 컬러 시스템 글은 시맨틱 토큰을 Target·Role·Variant 규약으로 짓는다고만 밝히고(`fill-brand`는 이름 예시다) 토큰 목록이나 팔레트 대응은 싣지 않았다 [src:3]. 같은 글의 빌드 오류 로그 스크린샷에 `text-on-fill`·`text-on-fill-brand`가 정의되지 않은 `color.base.static-white`를 참조하는 모습이 비치지만 [src:3], 역할 계층을 정의한 발행물이 아니고 가리키는 대상도 발행 팔레트에 없다. `@toss/tds-colors`가 팔레트 밖에서 이름으로 싣는 색은 adaptive 배경·선 역할과 `tds` 컴포넌트 토큰(`tToastBackground` 등, 테마별 hex·rgba·그라디언트 값)이다 [src:12]. 텍스트·채움·보더 역할은 이름 일부가 글 스크린샷에 비치지만 목록과 팔레트 대응은 공개되지 않았다. 컴포넌트 토큰은 역할 계층이 아니라 싣지 않는다. 그래서 본 문서는 그런 역할을 참조 행으로 싣지 않고, 컴포넌트 설명에서 팔레트 토큰을 직접 가리킨다. 핸드오프 번들의 `colors_and_type.css`가 내던 `--tds-fg-*`·`--tds-bg-*`·`--tds-line-*`·`--tds-press-overlay` 변수 이름(번들을 들여올 때 본문에 기록된 목록이다)은 토스 배포물에 없는 번들 고유 이름이라 싣지 않는다. 프리뷰는 이와 별개로 `--tds-fill-*`·`--tds-fg-*`·`--tds-border-*`·`--tds-overlay-*` 역할 변수를 내부 CSS 변수로 쓰는데, 이 이름들도 토스 배포물에 없어 싣지 않는다.
- **다크 모드 역할 대응** — 다크 팔레트는 `@toss/tds-colors`의 `colors.dark.css`가 발행하며 [src:12], 본 문서는 이름이 대응하는 15개를 `dark-` 토큰으로 옮겼다. 번들 고유 step 11개(`blue-600`·`blue-700`, `grey-150`, `yellow-400`·`yellow-600`·`yellow-700`, `orange-300`·`orange-400`·`orange-500`, `red-600`, `green-500`)와 알파 토큰(`fg-tertiary` 등)은 발행된 다크 짝이 없어, 프리뷰가 그중 쓰는 값은 여전히 라이트 값에서 파생한 것이다. 발행 역할 가운데 다크 `greyBackground`의 값 oklch(0.174 0.006 286)은 다크 grey 단계가 아니어서 `dark-` 참조 행을 두지 않는다 [src:12].
- **다크 모드 텍스트 대비** — `colors.dark.css`의 `blue500`·`red500`을 다크 표면 위 본문 크기 텍스트로 쓰면 WCAG 4.5:1에 못 미친다. 프리뷰에서 잰 값으로 `dark-blue-500` 텍스트는 `dark-blue-50` 위 3.84:1, `dark-grey-100` 위 3.87:1이고, `dark-red-500` 텍스트는 `dark-grey-100` 위 3.69:1이다. 토스가 다크 텍스트에 어느 step을 쓰는지는 시맨틱 다크 alias가 공개되지 않아 확인하지 못했으므로, 본 문서와 프리뷰는 발행값을 그대로 둔다.
- **전체 컬러 step ladder** — `colors_and_type.css`에 노출된 step은 brand(blue 50/500/600/700), grey(50~900 + 150), yellow(300~700), orange(300~500), red(500/600), green(500), navy-900, brown(400~900)이다. 그 외 hue별 step(예: blue-100~400, green-50~400, red-50~400 등)과 teal·purple 팔레트는 `@toss/tds-colors`가 발행하지만 [src:12] 본 문서는 번들이 쓰는 step만 싣고 옮기지 않았다.
- **철회된 부재 주장 2건 (2026-09-24)** — 「토큰 패키지도 값 표도 공개되지 않았다」(`## Colors` 이전 감사 메모)와 「나머지 hue별 step은 surface되지 않았다」(위 step ladder 항목의 이전 문구)는 번들 기준으로만 참이었다. 토스는 `@toss/tds-colors`로 라이트·다크 팔레트 값과 각 hue의 50~900 step을 발행한다 [src:12]. 위 시맨틱 토큰 항목의 공백은 철회 대상이 아니다 — 그 패키지는 팔레트(hex), adaptive 배경·선·불투명도 값(hex·rgba), `tds` 컴포넌트 토큰(hex·rgba·그라디언트)을 모두 테마별 값으로 싣고, 시맨틱 토큰이 테마별로 어느 base step을 참조하는지는 싣지 않는다.
- **Toss Product Sans 이용 조건** — TPS를 다른 서비스에서 써도 된다는 공개 이용 조건은 찾지 못했고(2026-12-01 조회), 글꼴 파일에는 Viva Republica의 "All rights reserved" 저작권 표기가 있다(`## Typography`). 본 카탈로그를 적용하는 host 앱은 이용 허락을 따로 확인하지 않았다면 Pretendard로 substitute한다. 이때 글리프 디테일(특수문자 디자인, fixed-width 숫자)과 글자 너비에서 차이가 발생할 수 있다.
- **Token Studio 빌드 산출물 포맷** — 토큰은 Token Studio → GitHub PR → 플랫폼별 코드 자동 생성을 거치며 출력은 RGB/RGBA 포맷이다 [src:3]. 본 카탈로그는 OKLCH로 변환해 표기하나, 자동 생성 산출물의 정확한 포맷·툴체인 디테일은 공개되지 않았다.
- **공식 breakpoint 토큰** — 앱인토스 TDS 컴포넌트 목록 [src:9] 에는 breakpoint 토큰이 없다. 본 문서의 Responsive Behavior 분기점은 권장값이며 토스 공식 토큰이 아니다.

## References

1. https://toss.tech — Toss Tech 블로그 인덱스.
2. https://toss.tech/article/toss-design-system — TDS 디자인 시스템 개요. LEGO-block 비유, 2,000명 메이커 전제, 3-pillar 개선 모델.
3. https://toss.tech/article/tds-color-system-update — TDS 컬러 시스템 OKLCH 마이그레이션, 4계층 토큰 구조(Target/Role/Variant/Level), base/semantic/component 명명.
4. https://toss.tech/article/tds-component-making — 컴포넌트 설계 방법론. Menu 컴포넌트 10일 A/B 테스트, "Will people use this well? Will metrics improve?" 검증 원칙.
5. https://tossmini-docs.toss.im/tds-mobile/ — TDS Mobile foundation, TextField/Modal/Toast/Dialog 및 `useDialog`/`useToast`/`useBottomSheet` 훅.
6. https://developers-apps-in-toss.toss.im/design/consumer-ux-guide — 앱인토스 UI/UX 가이드(구 미니앱 브랜딩 가이드 — 옛 `/design/miniapp-branding-guide.html`은 `/design`으로 리다이렉트된다). `brand.primaryColor: #3182F6` 입력 예시, 브랜드 컬러 대비 자동 보정 정책, 한국어 표기 권장, 탭바 형태 규칙. 같은 경로에 `.md`를 붙이면 마크다운 사본이 나온다.
7. https://github.com/toss/tossface — Tossface 이모지 폰트 공식 레포. Unicode 14.0 전체 셋, TTF/OTF/WOFF/WOFF2.
8. https://toss.im/tossfeed/article/beginning-of-tps — Toss Product Sans 개발기. 산돌 공동 제작, 7 weight, 한글 11,172자 완성형, tabular/proportional 숫자 분리, 디자인 3대 기준.
9. https://developers-apps-in-toss.toss.im/design/components.html — 앱인토스 TDS 컴포넌트 목록 (Badge, Border, BottomCTA, Button, Asset, ListRow, ListHeader, Navigation, Paragraph, Tab, Top).
10. https://toss.tech/article/introducing-toss-error-message-system — Toss 에러 메시지 시스템. Navigating error 원칙, 해요체 채택 의사결정, 개발자 라이브러리 + 디자이너 Framering.
11. https://toss.im — 토스 공식 홈페이지. 슬로건·카피·비주얼 톤 보조 출처.
12. https://www.npmjs.com/package/@toss/tds-colors — TDS 색 토큰 npm 패키지. `colors.light.css`·`colors.dark.css`가 `--adaptive*` 커스텀 프로퍼티로 팔레트 hex를 싣는다(blue·grey·green·red·orange·yellow·purple·teal 각 50~900). 같은 파일이 adaptive 배경·선 역할(`background`·`greyBackground`·`layeredBackground`·`floatBackground`·`dimmedBackground`·`hairlineBorder` 등)과 불투명도 계열(`greyOpacity*`·`opacity*`)도 테마별 리터럴로 싣는다 — 불투명 색은 hex, 불투명도가 있는 색은 rgba 다. JS 모듈은 같은 값에 더해 `tds` 컴포넌트 토큰(`tToastBackground` 등, 테마별 hex·rgba·그라디언트 값)을 싣는다. 시맨틱 토큰이 테마별로 어느 팔레트 단계를 가리키는지는 싣지 않는다.
13. https://tossmini-docs.toss.im/tds-mobile/foundation/colors/ — TDS Mobile Colors 문서. `@toss/tds-colors` 사용법과 기본·배경 색상 팔레트를 이름과 hex로 보여 준다. 배경 색상 견본은 `greyBackground`의 라이트 값을 hex가 아니라 `lightThemeGrey100`으로 적는다.
14. https://tossmini-docs.toss.im/tds-mobile/components/button/ — TDS Mobile Button 문서. variant 별 쓰임(fill 과 weak)을 설명한다.
15. https://play.google.com/store/apps/details?id=viva.republica.toss — 토스 앱의 구글 플레이 스토어 등록 페이지. 앱 설명에 서비스 정의가 있다.
16. https://toss.im/tossface/copyright — 토스페이스 저작권 안내와 라이선스 전문. 누구나 무료로 쓸 수 있다는 조건, 금지 행위, 출처 표시 요청과 그 예, 원본의 재배포 조건을 싣는다.
17. https://www.npmjs.com/package/@toss/tds-mobile/v/2.5.1 — TDS Mobile 컴포넌트 npm 패키지(2.5.1). `NumberKeypad`와 `BottomCTA`의 크기, 색, 눌림이 배포 코드에 있다.
18. https://tossmini-docs.toss.im/tds-mobile/components/Keypad/number-keypad/ — TDS Mobile Number Keypad 문서. 키 배치와 속성을 설명하고 실제 컴포넌트를 렌더해 보여 준다.
19. https://tossmini-docs.toss.im/tds-react-native/components/keypad/ — TDS React Native NumberKeypad 문서. 금액 입력과 PIN 입력이라는 쓰임과 예제 코드를 싣는다.
20. https://developers-apps-in-toss.toss.im/guide/transfer — 앱인토스 송금 가이드. 토스 송금의 확인 화면과 완료 화면 그림을 싣는다.
21. https://mobbin.com/explore/screens/c2f8f217-d509-4b2c-9298-75215838634c — Mobbin이 모은 토스 iOS 앱의 송금 금액 입력 화면. 토스가 발행한 자료가 아니고 캡처 날짜가 적혀 있지 않다.
