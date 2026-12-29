---
name: 토스
slug: toss
category: finance
last_updated: "2026-12-29"
created_at: "2026-05-11"
lang: ko
logo: https://getdesign.kr/logos/toss.webp
colors:
  ## TDS adaptive role
  greyBackground: "{colors.grey-100}"   # TDS Mobile Colors 문서가 lightThemeGrey100 으로 가리키는 회색 바탕 — 다크 값은 다크 grey 단계가 아니라 짝 없음
  ## Brand
  primary: "{colors.blue-500}"
  blue-500: oklch(0.620 0.191 258)   # #3182F6 — TDS 발행값 blue500, 카노니컬 Toss Blue, TDS Button 의 기본 채움색(fill 버튼은 주요 액션 강조용)
  blue-900: oklch(0.435 0.158 262)   # #194AA6 — TDS 발행값 blue900
  blue-600: oklch(0.575 0.198 259)   # #2272EB — TDS 발행값 blue600
  blue-800: oklch(0.486 0.179 261)   # #1957C2 — TDS 발행값 blue800
  blue-700: oklch(0.532 0.194 260)   # #1B64DA — TDS 발행값 blue700
  blue-400: oklch(0.666 0.174 257)   # #4593FC — TDS 발행값 blue400
  blue-300: oklch(0.725 0.145 255)   # #64A8FF — TDS 발행값 blue300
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
  grey-150: oklch(0.918 0.007 247)   # 이 문서가 정한 값 — TDS에는 150이 없다. 번들에서 온 값이고 grey-200보다 어둡다(명도 역전)
  grey-100: oklch(0.966 0.003 248)   # #F2F4F6 — TDS 발행값 grey100, secondary surface
  grey-50: oklch(0.985 0.002 248)   # #F9FAFB — TDS 발행값 grey50
  white: oklch(1.000 0.000 0)
  ## Toss yellow & orange
  yellow-500: oklch(0.850 0.154 82)   # #FFC342 — TDS 발행값 yellow500, illustration / emoji body
  yellow-400: oklch(0.879 0.146 88)   # #FFD158 — TDS 발행값 yellow400
  yellow-300: oklch(0.906 0.126 91)   # #FFDD78 — TDS 발행값 yellow300
  yellow-600: oklch(0.819 0.159 75)   # #FFB331 — TDS 발행값 yellow600
  yellow-700: oklch(0.781 0.158 67)   # #FAA131 — TDS 발행값 yellow700
  orange-500: oklch(0.769 0.173 64)   # #FE9800 — TDS 발행값 orange500, semantic warning
  orange-400: oklch(0.801 0.163 71)   # #FFA927 — TDS 발행값 orange400
  orange-300: oklch(0.840 0.143 77)   # #FFBD51 — TDS 발행값 orange300
  ## Semantic palette
  red-500: oklch(0.641 0.208 21)   # #F04452 — TDS 발행값 red500, error / danger
  red-600: oklch(0.595 0.219 23)   # #E42939 — TDS 발행값 red600
  red-400: oklch(0.692 0.178 19)   # #F66570 — TDS 발행값 red400
  red-300: oklch(0.755 0.140 17)   # #FB8890 — TDS 발행값 red300
  red-700: oklch(0.556 0.209 24)   # #D22030 — TDS 발행값 red700
  red-900: oklch(0.467 0.173 23)   # #A51926 — TDS 발행값 red900
  green-500: oklch(0.672 0.160 157)   # #03B26C — TDS 발행값 green500, success. 글자색에는 명암비가 낮아 green-700 을 쓴다(이 문서가 정한 규칙)
  green-700: oklch(0.584 0.138 157)   # #029359 — TDS 발행값 green700
  navy-900: oklch(0.155 0.060 261)   # text-shadow base, source of overlay rgba. 이 문서가 정한 값(`@toss/tds-colors` 에 navy 가 없다)
  ## Illustration warms
  brown-900: oklch(0.359 0.083 39)   # 이 문서가 정한 값(`@toss/tds-colors` 에 brown 이 없다)
  brown-700: oklch(0.444 0.062 30)   # 이 문서가 정한 값(`@toss/tds-colors` 에 brown 이 없다)
  brown-500: oklch(0.535 0.073 39)   # 이 문서가 정한 값(`@toss/tds-colors` 에 brown 이 없다)
  brown-400: oklch(0.659 0.097 41)   # 이 문서가 정한 값(`@toss/tds-colors` 에 brown 이 없다)
  ## Grey opacity (TDS)
  grey-opacity-50: oklch(0.205 0.064 253 / 0.02)   # #001733, 불투명도 0.02 — TDS 발행값 greyOpacity50
  grey-opacity-100: oklch(0.249 0.081 256 / 0.05)   # #022047, 불투명도 0.05 — TDS 발행값 greyOpacity100
  grey-opacity-200: oklch(0.220 0.064 251 / 0.10)   # #001B37, 불투명도 0.10 — TDS 발행값 greyOpacity200
  grey-opacity-300: oklch(0.228 0.066 251 / 0.18)   # #001D3A, 불투명도 0.18 — TDS 발행값 greyOpacity300
  grey-opacity-500: oklch(0.209 0.059 254 / 0.46)   # #031832, 불투명도 0.46 — TDS 발행값 greyOpacity500
  grey-opacity-700: oklch(0.183 0.051 256 / 0.70)   # #031228, 불투명도 0.70 — TDS 발행값 greyOpacity700
  grey-opacity-800: oklch(0.153 0.045 251 / 0.80)   # #000C1E, 불투명도 0.80 — TDS 발행값 greyOpacity800
  ## Semantic alpha tokens
  fg-tertiary: oklch(0.155 0.060 261 / 0.58)   # 흐린 본문 텍스트 — 번들 고유 이름(토스 배포물에 없음)
  fg-quaternary: oklch(0.155 0.060 261 / 0.28)   # 번들의 placeholder 색. 이 문서의 입력창은 grey-500 을 쓴다 — 번들 고유 이름(토스 배포물에 없음)
  line-subtle: oklch(0.000 0.000 0 / 0.08)   # 그레이 배경 위 카드 보더 — 번들 고유 이름(토스 배포물에 없음)
  bg-overlay: oklch(0.000 0.000 0 / 0.20)   # 시트와 대화상자 뒤의 막. 값은 TDS 의 `dimmedBackground` 와 같다 — 번들 고유 이름(토스 배포물에 없음)
  press-overlay: oklch(0.000 0.000 0 / 0.26)   # 채운 버튼의 눌림 덮개. 값은 TDS 의 Button 과 같다 — 번들 고유 이름(토스 배포물에 없음)
  ## Dark palette (TDS adaptive)
  dark-blue-900: oklch(0.913 0.046 241)   # #C8E7FF — TDS 발행값 blue900 (colors.dark.css)
  dark-blue-800: oklch(0.825 0.095 244)   # #8FCDFF — TDS 발행값 blue800 (colors.dark.css)
  dark-blue-700: oklch(0.740 0.139 250)   # #61B0FF — TDS 발행값 blue700 (colors.dark.css)
  dark-blue-600: oklch(0.685 0.170 254)   # #449BFF — TDS 발행값 blue600 (colors.dark.css)
  dark-blue-500: oklch(0.630 0.192 258)   # #3485FA — TDS 발행값 blue500 (colors.dark.css)
  dark-blue-400: oklch(0.560 0.176 259)   # #2970D9 — TDS 발행값 blue400 (colors.dark.css)
  dark-blue-300: oklch(0.484 0.152 260)   # #265AB3 — TDS 발행값 blue300 (colors.dark.css)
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
  dark-yellow-700: oklch(0.895 0.105 82)   # #FFD68A — TDS 발행값 yellow700 (colors.dark.css)
  dark-yellow-600: oklch(0.850 0.139 78)   # #FFC259 — TDS 발행값 yellow600 (colors.dark.css)
  dark-yellow-500: oklch(0.816 0.158 74)   # #FFB134 — TDS 발행값 yellow500 (colors.dark.css)
  dark-yellow-400: oklch(0.787 0.165 66)   # #FFA126 — TDS 발행값 yellow400 (colors.dark.css)
  dark-yellow-300: oklch(0.724 0.159 62)   # #EB8B1E — TDS 발행값 yellow300 (colors.dark.css)
  dark-orange-500: oklch(0.722 0.171 59)   # #F18600 — TDS 발행값 orange500 (colors.dark.css)
  dark-orange-400: oklch(0.644 0.152 59)   # #CF7200 — TDS 발행값 orange400 (colors.dark.css)
  dark-orange-300: oklch(0.558 0.129 62)   # #A85F00 — TDS 발행값 orange300 (colors.dark.css)
  dark-red-900: oklch(0.901 0.052 15)   # #FFD1D3 — TDS 발행값 red900 (colors.dark.css)
  dark-red-700: oklch(0.747 0.152 16)   # #FE818B — TDS 발행값 red700 (colors.dark.css)
  dark-red-600: oklch(0.692 0.187 19)   # #FA616D — TDS 발행값 red600 (colors.dark.css)
  dark-red-500: oklch(0.639 0.209 21)   # #F04251 — TDS 발행값 red500 (colors.dark.css)
  dark-red-400: oklch(0.554 0.190 22)   # #CA2F3D — TDS 발행값 red400 (colors.dark.css)
  dark-red-300: oklch(0.467 0.154 20)   # #9E2733 — TDS 발행값 red300 (colors.dark.css)
  dark-green-700: oklch(0.824 0.155 162)   # #4EE4A6 — TDS 발행값 green700 (colors.dark.css). TDS 의 다크 배지 글자는 이보다 어둡다
  dark-green-500: oklch(0.699 0.160 158)   # #16BB76 — TDS 발행값 green500 (colors.dark.css)
  dark-grey-opacity-50: oklch(0.875 0.061 285 / 0.05)   # #D1D1FD, 불투명도 0.05 — TDS 발행값 greyOpacity50 (colors.dark.css)
  dark-grey-opacity-100: oklch(0.897 0.052 285 / 0.11)   # #D9D9FF, 불투명도 0.11 — TDS 발행값 greyOpacity100 (colors.dark.css)
  dark-grey-opacity-200: oklch(0.911 0.045 285 / 0.19)   # #DEDEFF, 불투명도 0.19 — TDS 발행값 greyOpacity200 (colors.dark.css)
  dark-grey-opacity-300: oklch(0.916 0.042 286 / 0.27)   # #E0E0FF, 불투명도 0.27 — TDS 발행값 greyOpacity300 (colors.dark.css)
  dark-grey-opacity-500: oklch(0.965 0.017 286 / 0.47)   # #F2F2FF, 불투명도 0.47 — TDS 발행값 greyOpacity500 (colors.dark.css)
  dark-grey-opacity-700: oklch(0.995 0.003 286 / 0.75)   # #FDFDFF, 불투명도 0.75 — TDS 발행값 greyOpacity700 (colors.dark.css)
  dark-grey-opacity-800: oklch(0.994 0.001 286 / 0.89)   # #FDFDFE, 불투명도 0.89 — TDS 발행값 greyOpacity800 (colors.dark.css)
  dark-bg-overlay: oklch(0.000 0.000 0 / 0.56)   # 시트와 대화상자 뒤의 막, 다크. 값은 TDS 의 다크 `dimmedBackground` 와 같다 — 이 문서가 정한 이름(토스 배포물에 없음)
typography:
  display-1:   # 이 문서가 정한 이름. TDS 의 크기는 기본 설정에서 30px(t1)까지라 크기, 굵기, 줄 높이, 자간 모두 이 문서가 정한 값. Toss Product Sans 의 이용 허락이 없으면 목록의 첫 글꼴을 빼고 Pretendard 를 불러와 대신한다. Pretendard 없이 Tossface 만 불러온 화면은 숫자까지 Tossface 로 그린다
    fontFamily: "\"Toss Product Sans\", \"Pretendard Variable\", Pretendard, Tossface, \"SF Pro KR\", \"SF Pro Display\", \"SF Pro Icons\", -apple-system, BlinkMacSystemFont, \"Basier Square\", \"Apple SD Gothic Neo\", Roboto, \"Noto Sans KR\", \"Noto Sans\", \"Helvetica Neue\", Helvetica, Arial, sans-serif, \"Apple Color Emoji\", \"Segoe UI Emoji\", \"Segoe UI Symbol\", \"Noto Color Emoji\""
    fontSize: 56px
    fontWeight: 700
    lineHeight: 1.30
    letterSpacing: -0.005em
  display-2:   # 이 문서가 정한 이름. TDS 에서는 글자를 크게 보는 설정에서만 40px 이 나온다. 40px 을 이 역할에 쓰는 것과 굵기, 자간은 이 문서가 정한 값. Toss Product Sans 의 이용 허락이 없으면 목록의 첫 글꼴을 빼고 Pretendard 를 불러와 대신한다. Pretendard 없이 Tossface 만 불러온 화면은 숫자까지 Tossface 로 그린다
    fontFamily: "\"Toss Product Sans\", \"Pretendard Variable\", Pretendard, Tossface, \"SF Pro KR\", \"SF Pro Display\", \"SF Pro Icons\", -apple-system, BlinkMacSystemFont, \"Basier Square\", \"Apple SD Gothic Neo\", Roboto, \"Noto Sans KR\", \"Noto Sans\", \"Helvetica Neue\", Helvetica, Arial, sans-serif, \"Apple Color Emoji\", \"Segoe UI Emoji\", \"Segoe UI Symbol\", \"Noto Color Emoji\""
    fontSize: 40px
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: -0.020em
  h1:   # 이 문서가 정한 이름. TDS st2(28px, 줄 높이 37px). 제목으로 쓰는 것, 굵기, 자간은 이 문서가 정한 값. Toss Product Sans 의 이용 허락이 없으면 목록의 첫 글꼴을 빼고 Pretendard 를 불러와 대신한다. Pretendard 없이 Tossface 만 불러온 화면은 숫자까지 Tossface 로 그린다
    fontFamily: "\"Toss Product Sans\", \"Pretendard Variable\", Pretendard, Tossface, \"SF Pro KR\", \"SF Pro Display\", \"SF Pro Icons\", -apple-system, BlinkMacSystemFont, \"Basier Square\", \"Apple SD Gothic Neo\", Roboto, \"Noto Sans KR\", \"Noto Sans\", \"Helvetica Neue\", Helvetica, Arial, sans-serif, \"Apple Color Emoji\", \"Segoe UI Emoji\", \"Segoe UI Symbol\", \"Noto Color Emoji\""
    fontSize: 28px
    fontWeight: 700
    lineHeight: 1.321
    letterSpacing: -0.020em
  h2:   # 이 문서가 정한 이름. TDS st5(24px, 줄 높이 33px). 굵기와 자간은 이 문서가 정한 값. Toss Product Sans 의 이용 허락이 없으면 목록의 첫 글꼴을 빼고 Pretendard 를 불러와 대신한다. Pretendard 없이 Tossface 만 불러온 화면은 숫자까지 Tossface 로 그린다
    fontFamily: "\"Toss Product Sans\", \"Pretendard Variable\", Pretendard, Tossface, \"SF Pro KR\", \"SF Pro Display\", \"SF Pro Icons\", -apple-system, BlinkMacSystemFont, \"Basier Square\", \"Apple SD Gothic Neo\", Roboto, \"Noto Sans KR\", \"Noto Sans\", \"Helvetica Neue\", Helvetica, Arial, sans-serif, \"Apple Color Emoji\", \"Segoe UI Emoji\", \"Segoe UI Symbol\", \"Noto Color Emoji\""
    fontSize: 24px
    fontWeight: 700
    lineHeight: 1.375
    letterSpacing: -0.020em
  h3:   # 이 문서가 정한 이름. TDS t3(22px, 줄 높이 31px). 굵기와 자간은 이 문서가 정한 값. Toss Product Sans 의 이용 허락이 없으면 목록의 첫 글꼴을 빼고 Pretendard 를 불러와 대신한다. Pretendard 없이 Tossface 만 불러온 화면은 숫자까지 Tossface 로 그린다
    fontFamily: "\"Toss Product Sans\", \"Pretendard Variable\", Pretendard, Tossface, \"SF Pro KR\", \"SF Pro Display\", \"SF Pro Icons\", -apple-system, BlinkMacSystemFont, \"Basier Square\", \"Apple SD Gothic Neo\", Roboto, \"Noto Sans KR\", \"Noto Sans\", \"Helvetica Neue\", Helvetica, Arial, sans-serif, \"Apple Color Emoji\", \"Segoe UI Emoji\", \"Segoe UI Symbol\", \"Noto Color Emoji\""
    fontSize: 22px
    fontWeight: 700
    lineHeight: 1.409
    letterSpacing: -0.015em
  h4:   # 이 문서가 정한 이름. TDS t4(20px, 줄 높이 29px). 굵기와 자간은 이 문서가 정한 값. Toss Product Sans 의 이용 허락이 없으면 목록의 첫 글꼴을 빼고 Pretendard 를 불러와 대신한다. Pretendard 없이 Tossface 만 불러온 화면은 숫자까지 Tossface 로 그린다
    fontFamily: "\"Toss Product Sans\", \"Pretendard Variable\", Pretendard, Tossface, \"SF Pro KR\", \"SF Pro Display\", \"SF Pro Icons\", -apple-system, BlinkMacSystemFont, \"Basier Square\", \"Apple SD Gothic Neo\", Roboto, \"Noto Sans KR\", \"Noto Sans\", \"Helvetica Neue\", Helvetica, Arial, sans-serif, \"Apple Color Emoji\", \"Segoe UI Emoji\", \"Segoe UI Symbol\", \"Noto Color Emoji\""
    fontSize: 20px
    fontWeight: 700
    lineHeight: 1.45
    letterSpacing: -0.015em
  title-1:   # 이 문서가 정한 이름. TDS st9(18px, 줄 높이 27px). 타이틀로 쓰는 것, 굵기, 자간은 이 문서가 정한 값. Toss Product Sans 의 이용 허락이 없으면 목록의 첫 글꼴을 빼고 Pretendard 를 불러와 대신한다. Pretendard 없이 Tossface 만 불러온 화면은 숫자까지 Tossface 로 그린다
    fontFamily: "\"Toss Product Sans\", \"Pretendard Variable\", Pretendard, Tossface, \"SF Pro KR\", \"SF Pro Display\", \"SF Pro Icons\", -apple-system, BlinkMacSystemFont, \"Basier Square\", \"Apple SD Gothic Neo\", Roboto, \"Noto Sans KR\", \"Noto Sans\", \"Helvetica Neue\", Helvetica, Arial, sans-serif, \"Apple Color Emoji\", \"Segoe UI Emoji\", \"Segoe UI Symbol\", \"Noto Color Emoji\""
    fontSize: 18px
    fontWeight: 600
    lineHeight: 1.50
    letterSpacing: -0.010em
  title-2:   # 이 문서가 정한 이름. TDS t5(17px, 줄 높이 25.5px). 타이틀로 쓰는 것, 굵기, 자간은 이 문서가 정한 값. Toss Product Sans 의 이용 허락이 없으면 목록의 첫 글꼴을 빼고 Pretendard 를 불러와 대신한다. Pretendard 없이 Tossface 만 불러온 화면은 숫자까지 Tossface 로 그린다
    fontFamily: "\"Toss Product Sans\", \"Pretendard Variable\", Pretendard, Tossface, \"SF Pro KR\", \"SF Pro Display\", \"SF Pro Icons\", -apple-system, BlinkMacSystemFont, \"Basier Square\", \"Apple SD Gothic Neo\", Roboto, \"Noto Sans KR\", \"Noto Sans\", \"Helvetica Neue\", Helvetica, Arial, sans-serif, \"Apple Color Emoji\", \"Segoe UI Emoji\", \"Segoe UI Symbol\", \"Noto Color Emoji\""
    fontSize: 17px
    fontWeight: 600
    lineHeight: 1.50
    letterSpacing: -0.010em
  body-1:   # 이 문서가 정한 이름. TDS t5(17px, 줄 높이 25.5px). 자간은 이 문서가 정한 값. Toss Product Sans 의 이용 허락이 없으면 목록의 첫 글꼴을 빼고 Pretendard 를 불러와 대신한다. Pretendard 없이 Tossface 만 불러온 화면은 숫자까지 Tossface 로 그린다
    fontFamily: "\"Toss Product Sans\", \"Pretendard Variable\", Pretendard, Tossface, \"SF Pro KR\", \"SF Pro Display\", \"SF Pro Icons\", -apple-system, BlinkMacSystemFont, \"Basier Square\", \"Apple SD Gothic Neo\", Roboto, \"Noto Sans KR\", \"Noto Sans\", \"Helvetica Neue\", Helvetica, Arial, sans-serif, \"Apple Color Emoji\", \"Segoe UI Emoji\", \"Segoe UI Symbol\", \"Noto Color Emoji\""
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.50
    letterSpacing: -0.005em
  body-2:   # 이 문서가 정한 이름. TDS t6(15px, 줄 높이 22.5px). 자간은 이 문서가 정한 값. Toss Product Sans 의 이용 허락이 없으면 목록의 첫 글꼴을 빼고 Pretendard 를 불러와 대신한다. Pretendard 없이 Tossface 만 불러온 화면은 숫자까지 Tossface 로 그린다
    fontFamily: "\"Toss Product Sans\", \"Pretendard Variable\", Pretendard, Tossface, \"SF Pro KR\", \"SF Pro Display\", \"SF Pro Icons\", -apple-system, BlinkMacSystemFont, \"Basier Square\", \"Apple SD Gothic Neo\", Roboto, \"Noto Sans KR\", \"Noto Sans\", \"Helvetica Neue\", Helvetica, Arial, sans-serif, \"Apple Color Emoji\", \"Segoe UI Emoji\", \"Segoe UI Symbol\", \"Noto Color Emoji\""
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.50
    letterSpacing: -0.005em
  body-3:   # 이 문서가 정한 이름. TDS t7(13px, 줄 높이 19.5px). 본문으로 쓰는 것은 이 문서가 정한 값. Toss Product Sans 의 이용 허락이 없으면 목록의 첫 글꼴을 빼고 Pretendard 를 불러와 대신한다. Pretendard 없이 Tossface 만 불러온 화면은 숫자까지 Tossface 로 그린다
    fontFamily: "\"Toss Product Sans\", \"Pretendard Variable\", Pretendard, Tossface, \"SF Pro KR\", \"SF Pro Display\", \"SF Pro Icons\", -apple-system, BlinkMacSystemFont, \"Basier Square\", \"Apple SD Gothic Neo\", Roboto, \"Noto Sans KR\", \"Noto Sans\", \"Helvetica Neue\", Helvetica, Arial, sans-serif, \"Apple Color Emoji\", \"Segoe UI Emoji\", \"Segoe UI Symbol\", \"Noto Color Emoji\""
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.50
    letterSpacing: 0em
  label-l:   # 이 문서가 정한 이름. TDS Button xlarge, large 의 글자(t5). 자간은 이 문서가 정한 값. Toss Product Sans 의 이용 허락이 없으면 목록의 첫 글꼴을 빼고 Pretendard 를 불러와 대신한다. Pretendard 없이 Tossface 만 불러온 화면은 숫자까지 Tossface 로 그린다
    fontFamily: "\"Toss Product Sans\", \"Pretendard Variable\", Pretendard, Tossface, \"SF Pro KR\", \"SF Pro Display\", \"SF Pro Icons\", -apple-system, BlinkMacSystemFont, \"Basier Square\", \"Apple SD Gothic Neo\", Roboto, \"Noto Sans KR\", \"Noto Sans\", \"Helvetica Neue\", Helvetica, Arial, sans-serif, \"Apple Color Emoji\", \"Segoe UI Emoji\", \"Segoe UI Symbol\", \"Noto Color Emoji\""
    fontSize: 17px
    fontWeight: 600
    lineHeight: 1.252
    letterSpacing: -0.005em
  label-m:   # 이 문서가 정한 이름. TDS Button medium 의 글자(t6). 자간은 이 문서가 정한 값. Toss Product Sans 의 이용 허락이 없으면 목록의 첫 글꼴을 빼고 Pretendard 를 불러와 대신한다. Pretendard 없이 Tossface 만 불러온 화면은 숫자까지 Tossface 로 그린다
    fontFamily: "\"Toss Product Sans\", \"Pretendard Variable\", Pretendard, Tossface, \"SF Pro KR\", \"SF Pro Display\", \"SF Pro Icons\", -apple-system, BlinkMacSystemFont, \"Basier Square\", \"Apple SD Gothic Neo\", Roboto, \"Noto Sans KR\", \"Noto Sans\", \"Helvetica Neue\", Helvetica, Arial, sans-serif, \"Apple Color Emoji\", \"Segoe UI Emoji\", \"Segoe UI Symbol\", \"Noto Color Emoji\""
    fontSize: 15px
    fontWeight: 600
    lineHeight: 1.252
    letterSpacing: -0.005em
  label-s:   # 이 문서가 정한 이름. TDS Button small 의 글자(t7). Toss Product Sans 의 이용 허락이 없으면 목록의 첫 글꼴을 빼고 Pretendard 를 불러와 대신한다. Pretendard 없이 Tossface 만 불러온 화면은 숫자까지 Tossface 로 그린다
    fontFamily: "\"Toss Product Sans\", \"Pretendard Variable\", Pretendard, Tossface, \"SF Pro KR\", \"SF Pro Display\", \"SF Pro Icons\", -apple-system, BlinkMacSystemFont, \"Basier Square\", \"Apple SD Gothic Neo\", Roboto, \"Noto Sans KR\", \"Noto Sans\", \"Helvetica Neue\", Helvetica, Arial, sans-serif, \"Apple Color Emoji\", \"Segoe UI Emoji\", \"Segoe UI Symbol\", \"Noto Color Emoji\""
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.252
    letterSpacing: 0em
  caption:   # 이 문서가 정한 이름. TDS st12(12px, 줄 높이 18px). 캡션으로 쓰는 것과 굵기는 이 문서가 정한 값. Toss Product Sans 의 이용 허락이 없으면 목록의 첫 글꼴을 빼고 Pretendard 를 불러와 대신한다. Pretendard 없이 Tossface 만 불러온 화면은 숫자까지 Tossface 로 그린다
    fontFamily: "\"Toss Product Sans\", \"Pretendard Variable\", Pretendard, Tossface, \"SF Pro KR\", \"SF Pro Display\", \"SF Pro Icons\", -apple-system, BlinkMacSystemFont, \"Basier Square\", \"Apple SD Gothic Neo\", Roboto, \"Noto Sans KR\", \"Noto Sans\", \"Helvetica Neue\", Helvetica, Arial, sans-serif, \"Apple Color Emoji\", \"Segoe UI Emoji\", \"Segoe UI Symbol\", \"Noto Color Emoji\""
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.50
    letterSpacing: 0em
  caption-s:   # 이 문서가 정한 이름. TDS st13(11px, 줄 높이 16.5px). 캡션으로 쓰는 것과 굵기는 이 문서가 정한 값. Toss Product Sans 의 이용 허락이 없으면 목록의 첫 글꼴을 빼고 Pretendard 를 불러와 대신한다. Pretendard 없이 Tossface 만 불러온 화면은 숫자까지 Tossface 로 그린다
    fontFamily: "\"Toss Product Sans\", \"Pretendard Variable\", Pretendard, Tossface, \"SF Pro KR\", \"SF Pro Display\", \"SF Pro Icons\", -apple-system, BlinkMacSystemFont, \"Basier Square\", \"Apple SD Gothic Neo\", Roboto, \"Noto Sans KR\", \"Noto Sans\", \"Helvetica Neue\", Helvetica, Arial, sans-serif, \"Apple Color Emoji\", \"Segoe UI Emoji\", \"Segoe UI Symbol\", \"Noto Color Emoji\""
    fontSize: 11px
    fontWeight: 500
    lineHeight: 1.50
    letterSpacing: 0em
spacing:
  space-1: 4px   # 이 문서가 정한 값
  space-2: 8px   # 이 문서가 정한 값. 입력창의 label 과 상자 사이는 6px 이다
  space-3: 12px   # 이 문서가 정한 값
  space-4: 16px   # 이 문서가 정한 값
  space-5: 20px   # 이 문서가 정한 값
  space-6: 24px   # 이 문서가 정한 값
  space-7: 28px   # 이 문서가 정한 값
  space-8: 32px   # 이 문서가 정한 값
  space-10: 40px   # 이 문서가 정한 값
  space-12: 48px   # 이 문서가 정한 값
  space-16: 64px   # 이 문서가 정한 값
  space-20: 80px   # 이 문서가 정한 값
rounded:
  radius-xs: 4px   # 아주 작은 표식, 이 문서가 정한 값. 배지는 크기에 따라 9, 11, 12, 13px 이다(`### badge`)
  radius-s: 8px   # small button (32px), inline tags. 태그에 쓰는 것은 이 문서가 정한 값(TDS 에 Tag 가 없다)
  radius-m: 12px   # icon-button (48px), search-field
  radius-l: 14px   # large button (48px), text-field, large segmented-control
  radius-xl: 16px   # xlarge button (56px), bottom-cta, cards. 카드에 쓰는 것은 이 문서가 정한 값(TDS 에 Card 가 없다)
  radius-2xl: 20px   # menu, 두 줄 이상의 toast, keypad 의 눌린 키. 시트는 28px, 대화상자는 radius-3xl 이다
  radius-3xl: 24px   # dialog. 큰 카드와 섹션에 쓰는 것은 이 문서가 정한 값(TDS 에 Card, Section 이 없다)
  radius-4xl: 32px   # hero blocks, 이 문서가 정한 값(TDS 에 hero 블록이 없다)
  radius-full: 999px   # chips, pills
elevation:
  shadow-1: 0 16px 60px oklch(0.220 0.064 251 / 0.10)   # menu, TDS 의 라이트 값. 다크는 검정 0.25
  shadow-2: 0 16px 60px oklch(0.228 0.066 251 / 0.18)   # tooltip, TDS 의 라이트 값. 다크는 거의 검정인 남색 0.91
  shadow-3: 0 12px 32px oklch(0.155 0.060 261 / 0.10), 0 2px 6px oklch(0.155 0.060 261 / 0.06)   # 떠 있는 카드, 이 문서가 정한 값(TDS 에 Card 가 없다). dialog 에는 쓰지 않는다
  shadow-toast: 0 2px 30px oklch(0.220 0.064 251 / 0.10)   # 위쪽 toast, TDS 의 값. 아래쪽 toast 에는 그림자가 없다
opacity:
  disabled-opacity: 0.30   # 채운(fill) 버튼은 전체에, 옅은(weak) 버튼은 글자에만 적용
  tds-disabled-opacity: 0.30   # 이 문서가 정한 이름(TDS 에 이 이름의 토큰이 없다)
fonts:
  font-family-emoji: "Tossface"   # 이모지 글리프. 빈 상태, 성공 화면 같은 자리의 일러스트 자산. 이모지 전용이라는 쓰임은 이 문서가 정한 규칙. 글꼴 파일은 숫자와 일부 기호도 맡는다
font-family-emoji-src: https://cdn.jsdelivr.net/gh/toss/tossface@37720aa5cf2ec9a853a9787f29e39002c58cc2e7/dist/tossface.css
---

# 토스 (Toss) — design.md

토스는 송금과 자산 확인, 금융 상품을 한 앱에 담은 금융 앱이고 [src:15], 거의 무채색인 흰 캔버스 위에서 토스 블루로 채운 버튼은 주요 액션에 쓴다 [src:12][src:14].

> 비바리퍼블리카가 운영하는 금융 앱 [src:15]. 본 문서는 Toss Design System 핸드오프 번들(`TDS_Mobile_for_Apps_in_Toss_(2602-3-2).fig` export → `toss-design-system/{README, chats/chat1, project/{README, SKILL, colors_and_type.css, preview/ 41 cards, ui_kits/mobile/{Components.jsx, Screens.jsx, Send-Money Flow.html, ios-frame.jsx}, assets/toss-logo.png}}`)을 1차 출처로 합성한 결과이며, 공개된 toss.tech 보고서 [src:1]와 toss.im 미니앱 가이드, TDS Mobile docs를 보조 출처로 사용했다.
>
> 값과 규칙에 「이 문서가 정한 값」(이름이면 「이 문서가 정한 이름」, 규칙이면 「이 문서가 정한 규칙」)이라고 적은 것은 토스가 배포한 디자인 시스템의 코드, 곧 TDS Mobile 2.5.1 [src:17]과 `@toss/tds-colors` 0.1.0 [src:12]에서 찾지 못한 것이다. 대부분 핸드오프 번들에서 왔고, 토스의 값이라는 근거로 쓰지 않는다. 이 표시가 없다고 해서 모두 TDS 와 맞댄 값인 것은 아니다.

## Brand & Style

토스는 자신을 **"은행에 다니는 유능한 친구"** 로 포지셔닝한다 — 조용히 일을 처리하고, 사용자의 시간을 낭비시키지 않는다는 어조다. 슬로건과 카피 곳곳에 "투자, 모두가 할 수 있도록", "수수료 걱정 없이"와 같이 진입 장벽을 제거하는 메시지가 반복되며, "토스가 알아서"라는 위임형 표현이 사용자 부담을 줄이는 톤으로 일관된다 [src:11]. 이는 단순한 마케팅 카피가 아니라 인터페이스 전반의 의사결정 기준이다 — 정보 밀도보다 가독성과 행동 유도를 우선하고, "한번에 볼 수 있어요" 같은 통합 뷰 패턴이 반복되는 이유다 [src:11].

대상 사용자는 일반 소비자 전 연령대이지만, 디자인 시스템(TDS) 자체는 약 **2,000명 규모의 메이커**가 단일 시스템 위에서 일한다는 전제로 설계되었다 [src:2]. 일관성과 확장성은 디자인 가이드라인 차원이 아니라 인프라 차원에서 다뤄지며, 컴포넌트는 "**레고 블록**"으로 비유된다 [src:2]. 새 컴포넌트 결정은 디자이너 직관이 아니라 A/B 테스트 결과로 검증된다 — 예를 들어 Menu 컴포넌트는 10일간의 A/B 테스트에서 Android item-click rate가 10% 더 높게 나온 뒤에야 정식 채택되었다 [src:4]. Apps-in-Toss 미니앱 플랫폼은 제3자 미니앱을 토스 셸 안에서 돌리되 토스와의 경계를 흐리지 못하게 한다 — 탭바가 필요하면 토스가 제공하는 플로팅 탭바를 써야 하고, 토스 메인 화면의 기본 하단 탭과 형태가 겹치는 탭바는 사용자가 현재 위치를 헷갈린다는 이유로 허용하지 않으며, 브랜드 로고·이름·컬러를 노출해 "사용자가 토스와 앱인토스를 혼동하지 않도록" 하라고 요구한다 [src:6].

전체 무드는 **차갑고 절제된, 거의 무채색에 가까운 화이트 캔버스 + 선명한 토스 블루 강조색**으로 요약된다. 깊은 한기 어린 cool-blue 중성색(`grey-900`부터 `grey-100`까지)이 표면 전체를 차지하고, 채도가 높은 브랜드 블루(`blue-500`)가 TDS Button 의 기본 채움색이고, 그 색으로 채운 fill 버튼은 주요 액션을 강조하는 데 쓴다 [src:14]. Button 의 color 에는 primary 밖에 dark, danger, light 도 있다 [src:14]. 모서리는 **공격적으로 둥글지만 결코 귀엽지 않다** — 버튼은 크기에 따라 8~16px [src:17], 카드와 hero 블록은 16~32px(이 문서가 정한 값), chips 는 999px full pill 이 기본이며(네모난 모양은 `### chip`), squircle 은 아이콘과 그림을 담는 틀에 쓴다(`## Rounded`). 배경은 평면이 기본이고, 그라디언트는 하단 버튼 위쪽의 보호 띠, 로딩 중인 버튼의 번짐, 스켈레톤처럼 TDS 가 컴포넌트 안에서 쓰는 자리에 쓴다 [src:17](`## Shapes`). 텍스처·노이즈·전면 사진은 chrome에 사용되지 않는다.

Voice는 **해요체(대화형 존댓말) + 위임형 + 일상어**로 요약된다 [src:10]. 종결어미 `-요`로 통일되며 격식체(~니다/~합니다)도, 방송 헤드라인의 단정형 `-다`도 사용하지 않는다 — 한 문장은 목적을 말하고, 다음 한 문장은 *언제 쓰는지*를 말하는 패턴이 표준이다. 토스가 잘못해 발생한 에러 화면에서조차 격식체가 아닌 해요체를 유지하며, 반복되는 시스템 상황은 Figma preset과 개발자 에러 메시지 라이브러리로 템플릿화되어 좋은 카피가 기본 선택지가 되도록 운영된다 [src:10]. 본 카탈로그 메타 문서는 토스 자체 카피와 달리 `~다` 평서체로 기술하며, 토스의 해요체 정책은 product surface 카피에 한해 적용되는 규칙임을 분리해 둔다.

## Colors

> **팔레트 정정(2026-12-29).** 이름이 TDS 와 같은데 핸드오프 번들의 다른 색이던 열 가지(`blue-600`, `blue-700`, `yellow-400`, `yellow-600`, `yellow-700`, `orange-300`, `orange-400`, `orange-500`, `red-600`, `green-500`)를 `@toss/tds-colors` 0.1.0 의 값으로 바꾸고, 다크 짝과 TDS 컴포넌트가 쓰는 단계(`blue-300`, `blue-400`, `blue-800`, `blue-900`, `red-300`, `red-400`, `red-700`, `red-900`, `green-700`)와 반투명 회색 `grey-opacity-*` 를 더했다 [src:12]. 토큰 줄에 「TDS 발행값」이라고 적은 색이 그 패키지의 값이다. `grey-150`, `navy-900`, brown, 알파 토큰은 패키지에 같은 이름이 없는 번들의 색이다(`bg-overlay` 와 `press-overlay` 는 이름만 번들의 것이고 값은 TDS 의 것이다). 번들이 내던 역할 이름(`fill-brand` 등)은 토스가 발행한 이름이 아니어서 싣지 않는다. 발행된 역할은 아래 「TDS 발행 역할」 표에 있고, 참조 행으로 싣는 것은 문서가 팔레트 단계를 이름으로 가리키는 라이트 `greyBackground` 하나다 [src:13].

TDS 컬러 시스템은 **4계층 구조**로 운영된다 [src:3]:

1. **Target** — 토큰이 칠해지는 표면. `fill`, `text`, `border`.
2. **Role** — 의미 역할. `brand`, `neutral`, `primary`, `secondary`, `weak`, `alt`.
3. **Variant** — 강도 변형. `weak`, `alt`.
4. **Level** — 토큰의 추상화 단계. `base`(원시 팔레트) → `semantic`(역할 alias) → `component`(컴포넌트 전용 alias).

토스는 2025년 production 토큰을 HSL에서 OKLCH로 마이그레이션한다고 공식 발표했으며, 같은 numeric scale(50, 100, …, 900)이 모든 hue에서 동등한 perceived brightness를 갖도록 OKLCH 균질화를 도입한다 [src:3]. 핸드오프 번들 자체는 light 모드 카노니컬 hex 값으로 ship되며, 원본 hex는 `colors_and_type.css`에 정의되어 있다. 본 문서는 그중 TDS 발행 step과 이름이 같은 값을 발행값으로 바꾸고(위 감사 메모), 모든 값을 catalog 규약에 따라 OKLCH로 변환해 표기한다.

### Brand

blue 단계는 모두 TDS 발행값이다 [src:12]. 카노니컬 앵커는 `blue-500`이고 brand-weak 배경은 `blue-50`이다. 미니앱 UI/UX 가이드가 `brand.primaryColor` 입력 예시로 드는 hex도 `blue-500`과 같은 값이다 [src:6].

### Greyscale (cool-blue tinted neutrals)

`grey-50`~`grey-900` 10단계는 TDS 발행값이다 [src:12][src:13]. `grey-150`은 TDS에 없는 단계이고 이 문서가 정한 값이다. 번들의 값을 그대로 두어 발행값인 `grey-200`보다 약간 어둡다. 두 이웃 사이로 보간하면 번들에도 발행본에도 없는 값을 지어내게 되어 역전을 그대로 기록한다 — 프리뷰의 다크 `grey-150`만 보간한 것은 그 값이 애초에 md 토큰이 아닌 프리뷰 파생값이기 때문이다. `grey-900`은 순수 검정이 아니라 미세하게 차가운 navy 톤이며, `grey-100`은 거의 인지되지 않는 cool 그레이로 화면 보조 표면으로 사용된다.

`grey-opacity-*`는 TDS 가 `greyOpacity50`~`greyOpacity900`으로 발행하는 반투명 회색이다 [src:12]. 바탕이 비치는 옅은 채움, 테두리, 그림자에 쓴다 [src:17]. 발행된 단계 가운데 50, 100, 200, 300, 500, 700, 800 만 싣는다.

### Toss yellow & orange (illustration warms)

실린 yellow와 orange 단계는 모두 TDS 발행값이다 [src:12]. Toss yellow는 표면 색이 아니라 일러스트/이모지 자산의 face 색이며, orange는 시맨틱 warning에 한정된다.

### Semantic palette

red와 green 단계는 TDS 발행값이고 [src:12], `navy-900`은 번들 `colors_and_type.css`의 값이다. 시맨틱 error는 `red-500`, success는 `green-500`이다. `green-500`은 흰색과의 명암비가 2.77:1 이라 글자색으로 쓰기에는 낮다. 초록 글자에는 `green-700`을 쓴다(이 문서가 정한 규칙). 라이트에서는 TDS 의 green 배지 글자색과 같은 색이지만(다크에서 TDS 는 `dark-green-700` 보다 어두운 초록을 쓴다) [src:17], 이것도 흰색과 3.95:1 로 접근성 기준 4.5:1 에는 못 미친다. 결과 화면의 성공 표시는 `green-500`이 아니라 `blue-500`을 쓴다(`### result`).

### Illustration warms (brown facial features)

원본 hex는 `colors_and_type.css`에 정의되어 있으며, 본 문서는 OKLCH로 변환해 표기한다. brown 패밀리는 yellow-faced 일러스트 자산의 facial feature 색이며 UI 표면에는 사용되지 않는다.

### Semantic alpha tokens

원본 정의는 `colors_and_type.css`의 RGBA 토큰이며, 본 문서는 OKLCH alpha 표기로 변환한다. navy-900을 베이스로 한 투명도 계열은 본문 보조 텍스트에, 검정 8% 인 `line-subtle` 은 헤어라인에 사용된다. 시트와 대화상자 뒤의 막 `bg-overlay` 는 이름만 번들의 것이고, 값은 TDS 의 `dimmedBackground` 와 같은 검정 0.20(다크는 `dark-bg-overlay` 0.56)이다 [src:12].

### Dark palette (TDS adaptive)

`@toss/tds-colors`는 다크 팔레트를 **같은 이름**으로 발행한다 — `colors.dark.css`의 `grey900`은 흰색이고 `grey50`은 가장 어두운 회색이라, 이름이 역할(텍스트·표면)을 따르고 명도는 테마에 맞춰 뒤집힌다 [src:12]. 본 문서는 라이트 쪽에 실은 발행 단계를 모두 `dark-` 접두로 옮겼다. 반투명 회색은 다크에서 밝은 색의 불투명도로 바뀐다. 다크 grey는 라이트 grey(색상각 248~258)와 달리 색상각 285~286에 채도 0.02 이하인, 무채색에 가까운 중성색이다.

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

> **글자 정정(2026-12-29).** 줄 높이, 버튼 글자의 굵기, 서체 목록을 TDS Mobile 2.5.1 배포 코드 [src:17]에 맞췄다. `display-1` 을 뺀 제목, 타이틀, 캡션의 줄 높이는 같은 크기의 TDS 줄 높이로, 버튼 글자는 굵기 600 과 줄 높이 1.252 로 고쳤다. 자간을 `inherit` 로 두는 자리는 `IconButton` 하나로 좁혀 적었다. 역할 이름은 TDS 에 없어 이 문서가 정한 이름으로 두고 TDS 의 이름을 곁에 적었다. `display-1` 은 같은 크기가 TDS 에 없어 그대로 두었다. 이모지 서체 토스페이스(Tossface)를 이모지에만 쓴다는 것은 이 문서가 정한 규칙이고, 그 서체를 불러오는 주소와 이용 조건은 이번에 다시 맞대지 않았다. 토스페이스를 불러오는 주소는 2026-12-12 에 `font-family-emoji-src` 로 더했다. 권리자 저장소의 안내가 jsDelivr 로 불러오는 법을 직접 제시하고 [src:7], 저작권 안내와 라이선스 전문이 누구나 무료로 쓰고 원본을 재배포하는 것을 허락한다 [src:16]. 안내의 주소는 버전이 없어, 이 문서는 같은 파일을 커밋(태그 v1.6.1 의 커밋)으로 고정한 주소를 적는다. 토스 Product Sans 는 전용 서체라 지금처럼 이름만 둔다.

본문/UI 서체는 **Toss Product Sans (TPS)**다 [src:8]. 토스가 산돌(2020)과 공동 제작한 자체 서체이며, iOS의 SF, Windows의 맑은 고딕, Android 기본 서체로 플랫폼별 파편화되어 있던 토스 화면을 단일 서체로 통합하기 위해 만들어졌다 [src:8]. 한글 자형은 산돌의 고딕 Neo1을 기반으로 미세 조정되었고, 라틴·문장부호·기타 글리프는 한글 디자인에 맞춰 새로 그려졌다 [src:8]. 디자인 3대 기준은 (1) **밸런스** — 라틴/숫자가 통상 본문 서체보다 크게 그려져 한글과 시각적으로 화합한다, (2) **금융 맥락** — 특수문자(%, comma, 화살표)는 텍스트가 아니라 UI 요소로 재설계되었다, (3) **중립 형태** — "글자 대신 글이, 형태 대신 내용이 보일 수 있도록" 콘텐츠를 가리지 않는 형태를 지향한다 [src:8].

TPS를 다른 서비스에서 써도 된다는 공개 이용 조건은 찾지 못했다. TPS 개발기 [src:8]에도 이용 조건이나 재배포에 관한 서술은 없다. 토스 서버가 내려주는 TPS 글꼴 파일(서버 스타일시트가 선언하는 8개 굵기에서 조각 하나씩 확인, 2026-12-01)에는 "Copyright 2021 Viva Republica. All rights reserved."로 시작하는 저작권 표기가 있다. 카탈로그 프리뷰는 토스 서버의 TPS로 그리지만, 그 불러오기 주소는 이 문서에 싣지 않는다. 핸드오프 번들은 **Pretendard**를 가장 가까운 무료 한+영 neogrotesque 대체 서체로 들고, 메트릭, 한글 자형, tabular figure가 TPS와 거의 1:1로 일치한다고 설명한다. 다만 카탈로그가 2026-12-01에 Chrome에서 같은 문장을 두 글꼴로 그려 보니 글자 너비는 서로 달랐다. Pretendard 를 대체 서체로 쓰는 것은 이 문서가 정한 규칙이고, TDS 배포물에는 Pretendard 가 나오지 않는다 [src:17].

frontmatter `typography:`의 `fontFamily`는 TDS 가 화면 전체에 거는 서체 목록을 그 순서대로 적은 것이다 [src:17]. Toss Product Sans 바로 뒤의 `Pretendard Variable`과 `Pretendard`만 이 문서가 끼워 넣었다. TPS 의 이용 허락이 없는 곳에서는 목록의 첫 이름을 빼고 쓴다. 그때는 Pretendard 를 반드시 함께 불러온다. Tossface 뒤의 이름들은 기기에 있을 때만 쓰고 따로 불러오지 않는다(이 문서가 정한 규칙). Toss Product Sans 와 Pretendard 가 모두 없는데 Tossface 를 불러온 화면에서는 숫자까지 Tossface 로 그려진다(까닭은 `### Tossface (이모지 서체)`).

### Type ramp

TDS 는 글자 크기마다 이름이 하나씩 있고(`t1`~`t7`, `st1`~`st13`) 줄 높이는 크기를 따라 정해지며, 굵기는 쓰는 쪽이 따로 고른다 [src:17]. 아래의 역할 이름은 TDS 에 없는 것으로, 모두 이 문서가 정한 이름이다. 크기와 줄 높이는 TDS 의 값이고, 표에 따로 적은 것만 다르다.

| 역할 | TDS 의 이름 | 크기 / 줄 높이 |
|---|---|---|
| `display-1` | 없음 | 56px / 1.30(이 문서가 정한 값) |
| `display-2` | 없음(글자를 크게 보는 설정에서만 나오는 크기) | 40px / 50px. 40px 을 이 역할에 쓰는 것은 이 문서가 정한 값 |
| `h1` | `st2` | 28px / 37px |
| `h2` | `st5` | 24px / 33px |
| `h3` | `t3` | 22px / 31px |
| `h4` | `t4` | 20px / 29px |
| `title-1` | `st9` | 18px / 27px |
| `title-2`, `body-1` | `t5` | 17px / 25.5px |
| `body-2` | `t6` | 15px / 22.5px |
| `body-3` | `t7` | 13px / 19.5px |
| `label-l`, `label-m`, `label-s` | `t5`, `t6`, `t7` | 17px, 15px, 13px / 버튼의 줄 높이 1.252 |
| `caption` | `st12` | 12px / 18px |
| `caption-s` | `st13` | 11px / 16.5px |

TDS 에는 자간 값을 정한 선언이 없어(IconButton 이 물려받게 하는 `inherit` 뿐이다) [src:17] 0 이 아닌 자간은 모두 이 문서가 정한 값이다. 제목, 타이틀, 캡션의 굵기도 이 문서가 정한 값이다.

display 웨이트는 Bold 700에 tight 트래킹(`display-1` -0.5%, `display-2` -2%)으로 무게감을 잡고(이 문서가 정한 값), 본문은 15px Regular + 1.5 line-height — 한글 가독성을 위해 1.5가 표준이다. 버튼은 크기와 상관없이 Semibold 600 이고 글자 크기는 xlarge 와 large 17px, medium 15px, small 13px 이다 [src:17] — "토스 버튼은 장식이 아니라 문장처럼 읽힌다". 카드 타이틀은 `title-1`(18/600), 카드 본문은 `body-2`(15/400)다(TDS 에 Card 가 없어 이 문서가 정한 규칙).

### 숫자/기호 처리

TPS는 variable·fixed-width 두 폭을 모두 제공하며, 실시간 금융 데이터(주가·환율·잔액)는 tabular figure로, 강조 시 proportional figure를 사용한다 [src:8]:

`tabular-nums`는 실시간 금융 데이터에, `proportional-nums`는 강조 시 — 한국 핀테크 앱에서 보기 드문 본격적 숫자 타이포 분리다 [src:8]. 글자 수는 초기 2,350자에서 한글 완성형 전체 11,172자로 확장되어 인앱 타이핑·메시징을 지원한다 [src:8].

### Tossface (이모지 서체)

`{fonts.font-family-emoji}`는 Unicode v14.0 전체 셋을 커버하는 자체 이모지 폰트로, TTF/OTF/WOFF/WOFF2로 제공되며 "단순한 형태와 최소한의 묘사"를 지향한다 [src:7]. 이 범위와 형식은 토스페이스 저장소의 안내이고, TDS 배포물에는 글꼴 이름만 있다 [src:17]. 작은 사이즈에서도 의미가 분명히 읽히도록 설계되었다. 이 문서는 토스페이스를 이모지에만 쓰고, 이모지는 그림 자산으로 둔다. TDS 배포 코드에서 Tossface 는 화면 전체에 거는 글꼴 목록의 한 자리일 뿐 쓰임을 정한 곳이 없으므로 [src:17], 이것은 이 문서가 정한 규칙이다. 목록에 들어 있어서 글 속에 이모지가 섞이면 그 글자도 토스페이스로 그려진다.

`font-family-emoji-src`의 시트가 맡는 글자에는 이모지만 있는 것이 아니다. 숫자 0~9 와 `#`, `*`, `©`, `®`, `™`, 그리고 `▶`, `✔`, `↗` 같은 일부 화살표와 기호도 들어 있다 [src:7]. 목록에서 토스페이스보다 앞에 있는 서체에 글자가 있으면 그 서체로 그려지므로, 숫자가 토스페이스로 바뀌지 않게 하려면 Toss Product Sans 나 Pretendard 가 실제로 불려 있어야 한다. 앞의 서체에 없는 기호는 토스페이스로 그려진다. 이것은 글꼴 목록이 동작하는 방식이고, 이모지에만 쓴다는 규칙은 만드는 사람이 토스페이스를 고르는 자리에 대한 것이다.

불러오는 법: 토스페이스는 `font-family-emoji-src` 의 https://cdn.jsdelivr.net/gh/toss/tossface@37720aa5cf2ec9a853a9787f29e39002c58cc2e7/dist/tossface.css 에서 불러온다. 권리자 저장소가 안내하는 시트를 커밋으로 고정한 주소이고, 시트가 선언하는 글꼴 이름은 `Tossface` 다 [src:7]. 이용 조건은 토스팀의 저작권 안내가 정한다 [src:16]. 누구나 무료로 쓸 수 있지만, 토스페이스를 변형하거나 각색한 2차적 저작물을 만드는 것, 서체 자체를 유료로 파는 것, 토스페이스나 그 2차적 저작물로 상표권이나 디자인권 같은 지식재산권을 등록하는 것, 전시회나 공모전에 내는 것, 소스코드로 바꿔 복제하거나 게재하는 것, 미풍양속을 해치는 방식으로 쓰는 것과 이와 비슷한 행위는 금지한다. 쓸 때에는 토스페이스가 토스팀의 저작물이라는 출처 표시를 해 달라고 요청한다. 안내가 드는 표시 예는 "이 페이지에는 토스팀에서 제공한 토스페이스가 적용되어 있습니다."이다 [src:16].

숫자 표기는 `font-feature-settings`로 가른다 — 표·금액에는 고정폭, 산문에는 비례폭이다:

- `font-feature-numeric-tabular`: "tabular-nums"
- `font-feature-numeric-proportional`: "proportional-nums"

TDS 배포물에는 숫자 폭을 정한 선언이 없다 [src:17]. 표와 금액에는 고정폭, 산문에는 비례폭이라는 가름과 위의 두 이름은 이 문서가 정한 것이다.

## Spacing

> **입력창 간격 정정(2026-12-29).** TDS Mobile 2.5.1 배포 코드 [src:17]에 맞대어 보니 간격 토큰이 없어, 사다리와 화면 여백, 목록 행 사이 간격을 이 문서가 정한 값이라고 표시했다. 라벨과 입력창 사이의 간격은 8px 에서 TDS 의 6px 로 고쳤다.

베이스 단위는 4px이며, 토큰 사다리는 4~80px 12단계다. TDS 에는 간격 토큰이 없어 [src:17] 사다리 전체가 이 문서가 정한 값이다.

작은 영역(4~32)에서는 모든 4의 배수 단계를 갖고 있으며, 큰 영역(40 이상)은 섹션 구분을 위한 generous한 간격으로 운영된다. 시스템 룰 오브 섬: **24px** 화면 outer padding(이 문서가 정한 값), **16px** list-row 간 간격(이 문서가 정한 값. TDS 의 ListRow 는 행 사이를 띄우지 않고 행 안의 위아래 여백으로 높이를 만든다 [src:17]), **6px** 입력창과 그 라벨, 도움말 사이 [src:17].

## Rounded

> **라운드 정정(2026-12-29).** TDS Mobile 2.5.1 배포 코드 [src:17]에 맞대어 보니 라운드 토큰이 없어, TDS 에 견줄 컴포넌트가 없는 단계와 쓰임에 이 문서가 정한 값이라고 표시했다. 버튼은 medium 을 12px 에서 10px 로, small 을 10px 에서 8px 로, 입력창은 12px 에서 14px 로 고쳤다. 배지는 크기에 따라 9, 11, 12, 13px 로 고쳤고, squircle 을 아이콘과 그림의 틀에 쓴다고 적었다. 시트는 토큰에 없는 28px 로, 대화상자는 20px 에서 24px 로 고쳤다.

라운드 토큰은 4~32px 8단계 + `full`(999px) 한 단계다. TDS 에는 라운드 토큰이 없고 컴포넌트마다 값을 바로 적으므로 [src:17], 토큰의 이름과 단계를 나눈 것은 이 문서가 정한 것이다. TDS 에 견줄 컴포넌트가 없는 단계와 쓰임은 frontmatter 의 그 줄에 표시했다.

버튼 라운드는 사이즈에 따라 스케일된다 — xlarge 16 / large 14 / medium 10 / small 8, 화면 가로를 꽉 채우면 0 이다 [src:17]. 10px 은 medium 버튼과 몇몇 컨트롤에 쓰이지만 토큰으로 싣지 않고 그 자리에 적는다. squircle 은 아이콘과 그림을 담는 틀에 쓴다. `Asset` 의 squircle 틀은 24, 30, 36, 40, 52, 60px 여섯이고, ListRow 의 `AssetIcon` 과 `AssetImage` 는 이 모양이 기본이다 [src:17]. 화면, 카드, 버튼의 모서리에 쓰지 않는 것은 이 문서가 정한 규칙이다.

## Elevation & Depth

> **그림자와 모션 정정(2026-12-29).** 핸드오프 번들의 규칙을 TDS Mobile 2.5.1 배포 코드 [src:17]와 `@toss/tds-colors` [src:12]에 맞대어 고쳤다. 그림자는 떠 있는 화면에만 쓰인다는 규칙과 그림자 색이 모두 navy 라는 서술을 고치고, 밀리초 셋과 베지어 둘로 적었던 모션을 TDS 의 스프링과 베지어로 바꿨다. 버튼, 칩, 체크박스, 숫자 조절, 스위치, 입력창이 쓰는 움직임과 `bounce` 의 CSS 대체 값을 더하고, hover 에 TDS 가 정한 지속 시간이 없다는 서술을 지우고 체크박스의 hover 를 더했다. frontmatter 의 `shadow-1`, `shadow-2`, `shadow-toast` 를 TDS 의 메뉴, 툴팁, 위쪽 토스트의 값으로 바꾸고, 시트의 그림자를 지웠다.

토스는 평면이 기본이고, 그림자는 작은 컨트롤에도 쓴다. TDS 에서 NumericSpinner 의 가운데 숫자 칸, SegmentedControl 의 선택된 칸, Slider 의 손잡이, ProgressStepper 의 진행 구간에 그림자가 있다 [src:17]. 반대로 Modal 과 BottomSheet 본체에는 그림자 선언이 없고 뒤에 어두운 막을 깐다 [src:17]. 그 막은 검정이고 불투명도는 기본이 라이트 0.2, 다크 0.56 이다 [src:17]. `{elevation.shadow-3}` 은 떠 있는 카드에 쓰는 그림자로, 이 문서가 정한 값이다.

TDS 의 그림자 색은 한 가지가 아니다 [src:12][src:17]:

| 색 | 라이트 값 | 쓰는 곳의 예 |
|---|---|---|
| `{colors.grey-opacity-200}` | oklch(0.220 0.064 251 / 0.10) | Menu, Toast(위쪽), Slider 손잡이 |
| `{colors.grey-opacity-300}` | oklch(0.228 0.066 251 / 0.18) | Tooltip, Slider 손잡이 |
| 검정 9% | oklch(0.000 0.000 0 / 0.09) | NumericSpinner, SegmentedControl |
| 파랑 50%, 30% | oklch(0.620 0.191 258 / 0.50), oklch(0.620 0.191 258 / 0.30) | ProgressStepper 진행 구간의 번짐(점 모양, 아이콘 모양) |

다크에서 짙어지는 것은 메뉴와 툴팁의 그림자다. 메뉴는 검정 25%, 툴팁은 oklch(0.136 0.027 249 / 0.91) 이다. 위쪽 토스트, NumericSpinner, SegmentedControl 의 그림자는 라이트와 같고, ProgressStepper 의 번짐은 불투명도가 라이트와 같다. Slider 손잡이는 `{colors.dark-grey-opacity-200}`, `{colors.dark-grey-opacity-300}` 을 따라 옅은 흰빛이 된다 [src:17]. inner-shadow 시스템은 없다. 버튼의 pressed state 는 그림자가 아니라 버튼 위에 얹는 덮개이고, 색은 변형에 따라 다르다(`### button`).

### Motion

TDS 의 움직임은 대부분 정해진 밀리초가 아니라 스프링이고, 나머지는 베지어다 [src:17].

스프링 여덟 가지다. 질량은 모두 1이다 [src:17]. 지속 시간은 토스가 적어 둔 값이 아니라, 배포 코드의 스프링 계산을 이 문서가 돌려 얻은 값이다.

| 이름 | stiffness | damping | 계산한 지속 시간 |
|---|---|---|---|
| `basic` | 200 | 30 | 767ms |
| `small` | 480 | 50 | 600ms |
| `quick` | 800 | 55 | 350ms |
| `medium` | 270 | 25 | 567ms |
| `large` | 100 | 15 | 883ms |
| `slow` | 70 | 20 | 1433ms |
| `rapid` | 1000 | 55 | 200ms |
| `bounce` | 300 | 15 | 800ms |

베지어 다섯 가지다. 따로 적지 않으면 `out` 을 0.5초로 쓴다 [src:17].

```text
linear: cubic-bezier(0, 0, 1, 1)
ease:   cubic-bezier(0.6, 0, 0, 0.6)
out:    cubic-bezier(0.25, 0.1, 0.25, 1)      # 기본
expo:   cubic-bezier(0.16, 1, 0.3, 1)
back:   cubic-bezier(0.34, 1.56, 0.64, 1)     # 넘쳤다가 돌아온다
```

어디에 무엇을 쓰는지는 이렇다 [src:17]:

| 자리 | 움직임 |
|---|---|
| Button 눌림 | 크기는 누를 때 `rapid`, 돌아올 때 `quick`. 덮개는 `quick`. 색, 테두리, 그림자, 불투명도의 CSS 전환은 0.1초 ease-in-out |
| Chip 눌림 | 크기와 덮개 모두 누를 때 `rapid`, 돌아올 때 `quick` |
| Checkbox 눌림 | 크기와 색 모두 누를 때 `rapid`. 놓으면 색은 `quick`, 크기는 `bounce` 이고, 켤 때는 먼저 `quick` 으로 1.1배까지 커진다 |
| Numeric-Spinner ± 눌림 | 누를 때 `rapid`. 놓으면 `rapid` 로 1.1배까지 커졌다가 `bounce` 로 돌아온다 |
| ListRow 눌림 | 크기와 바탕 모두 누를 때 `quick`, 놓을 때 `rapid` |
| BoardRow 펼침 | 화살표와 높이는 `small`, 글은 펼칠 때 `basic`, 접을 때 `quick` |
| ListFooter 눌림 | 크기와 번짐 모두 `rapid` |
| Tab 밑줄 | `quick` |
| Switch | 트랙의 색과 크기는 누를 때 `rapid`, 돌아오거나 켜고 끌 때 `quick`. 손잡이의 이동은 `medium`, 크기는 `quick` |
| TextField | 포커스와 오류의 막은 0.2초 CSS `ease` |
| BottomSheet | 들어올 때 `quick`, 나갈 때 `rapid`. 뒤 막이 사라질 때 `quick` |
| Modal | 열릴 때 `quick`, 닫힐 때 `rapid` |
| Toast | 아래쪽은 `quick`, 위쪽은 `small` 로 밀려 나온다 |
| Menu | 연 자리에서 `quick` 으로 커지며 나온다 |
| Tooltip | 기본은 `medium` 으로 커지며 나온다 |
| ProgressBar | 0.5초 ease-in-out |
| Skeleton | 나타날 때 `out` 1초, 사라질 때 `expo` 0.4초 |

CSS 만 쓸 수 있어 스프링을 못 쓰는 곳에서는 아래로 대신한다. 스프링 곡선에 가깝게 맞춘 것으로, 이 문서가 정한 값이다.

```text
quick:  350ms cubic-bezier(0.2, 1, 0.35, 1)
rapid:  200ms cubic-bezier(0.4, 1, 0.5, 1)
small:  600ms cubic-bezier(0.28, 0.85, 0.11, 1)
medium: 567ms cubic-bezier(0.25, 0.7, 0.1, 1.2)   # 끝에서 조금 넘쳤다가 돌아온다
bounce: 800ms cubic-bezier(0.35, 2.1, 0, 0.7)     # 한 번 크게 넘쳤다가 돌아온다
```

TDS 의 Checkbox 는 hover 에서 `rapid` 로 누르는 동안의 색이 되고, 크기는 그대로다 [src:17]. 버튼을 비롯한 다른 자리의 hover 에는 이 문서가 200ms 에 `out` 을 쓴다(이 문서가 정한 값).

넘쳤다가 돌아오는 움직임은 TDS 도 `bounce` 와 `back` 으로 쓴다 [src:17]. parallax 를 쓰지 않는다는 것은 이 문서가 정한 규칙이다. 배포 코드에서 스크롤 위치를 읽는 자리에서는 그런 효과를 찾지 못했지만, 줄여진 코드라 TDS 에 없다고 확인하지는 못했다.

## Shapes

> **그라디언트와 보더 정정(2026-12-29).** TDS Mobile 2.5.1 배포 코드 [src:17]에 맞대어 고쳤다. 그라디언트를 정한 예외에만 쓴다는 규칙을 TDS 가 컴포넌트 안에서 쓰는 자리에 쓴다는 규칙과 그 예로 바꾸고, 2px 장식용 보더와 왼쪽 색 띠를 쓰지 않는 것은 이 문서가 정한 규칙이라고 적었다. TDS 에 왼쪽 색 띠가 없는지, 토스가 이 둘을 금하는지는 확인하지 못했다. 버튼의 라운드는 크기에 따라 8~16px 로, 화면 아래의 주요 액션은 알약에서 16px 로, 입력창의 포커스는 파란 테두리에서 옅은 막으로 고쳤다. 아이콘은 크기, 이름, 색을 주는 법, 불러오는 법을 배포 코드에 맞춰 다시 적었다. 채운 변형의 쓰임, 기본 크기, 일러스트를 글 안에 쓰지 않는 규칙은 배포 코드에서 찾지 못해 이 문서가 정한 규칙이라고 적었다. 구분선의 두께와 색을 더했다.

기하학은 **공격적 라운드 + 평면 표면 + 헤어라인 보더**로 요약된다. 차분한 화이트 캔버스 위에 16~32px 라운드 카드(이 문서가 정한 값)와 크기에 따라 8~16px 로 둥근 버튼을 얹고, chips 에는 기본으로 999px full pill을 적용한다(네모난 모양은 `### chip`). 화면 아래의 주요 액션도 알약이 아니라 16px 이다 [src:17]. 강조는 색(토스 블루)과 위계로 표현하며 장식은 절제된다.

상자의 기본 보더는 **1px `{colors.grey-200}` 헤어라인**이다. TDS 가 목록, 탭 같은 컴포넌트 안에 긋는 구분선은 이보다 옅은 0.5px 선이고, 색은 라이트 oklch(0.112 0.078 264 / 0.07), 다크 oklch(0.911 0.045 285 / 0.14) 다 [src:17]. 상자 모양 입력창은 포커스 때도 테두리를 바꾸지 않고 위에 옅은 막을 덮으며, 밑줄 모양 입력창은 밑줄의 색을 바꾼다 [src:17](`### text-field`). 2px 장식용 보더와 컬러 left-rail accent 카드를 쓰지 않는 것은 이 문서가 정한 규칙이다. TDS 배포 코드에서 색이 있는 2px 테두리는 TextField 의 밑줄뿐이고, 왼쪽에만 색 띠를 두른 카드는 찾지 못했다 [src:17]. 다만 줄여진 코드라 왼쪽 색 띠가 TDS 에 없다고 확인하지는 못했고, 토스가 이 둘을 금하는지도 확인하지 못했다.

배경은 평면이 기본이다. 그라디언트는 TDS 가 컴포넌트 안에서 쓰는 자리에 쓴다. 예를 들면 이렇다 [src:17]:

- 하단 버튼 위쪽의 보호 띠(`{component.bottom-cta}`)
- 로딩 중인 버튼 가운데의 번짐과 Chip, Rating, ListFooter 의 번짐
- ListRow 를 눈에 띄게 할 때의 번짐과 띠(`blink`, `shine`), ListRow.Loader 의 지나가는 띠와, 오른쪽 아래(110deg)로 갈수록 흐려지는 Skeleton
- SegmentedControl 의 좌우 가장자리와 고르지 않은 칸을 누르는 동안의 번짐, Menu 와 Wheel 의 위아래 흐림
- ProgressStepper 진행 구간의 채움, BarChart 의 칠한 막대, BottomInfo 아래의 사라지는 띠

yellow→orange 일러스트 그라디언트는 이 문서가 정한 값이다. TDS 의 BarChart 에는 노랑에서 노랑, 주황에서 주황으로 가는 막대가 따로 있다 [src:17]. 화면 전체의 바탕이나 장식 무늬로는 그라디언트를 쓰지 않는다(이 문서가 정한 규칙).

**Iconography (`Asset.Icon`)** — TDS 에서 아이콘은 `Asset.Icon` 으로 그린다. 크기는 담는 틀로 정하고, 폭 16, 20, 24, 30, 32, 36, 40, 60, 100px 틀이 있다 [src:17]. 24px 을 기본으로 삼는 것은 이 문서가 정한 규칙이다. `color` 를 주면 SVG 에 단색으로 적힌 채움과 선이 그 색이 되고(그라디언트처럼 `url()` 로 칠한 채움은 그대로다), 주지 않으면 SVG 에 든 색 그대로다. 아이콘은 하나씩 따로 불러오며 한 장으로 묶은 sprite 는 쓰지 않는다 [src:17].

아이콘 이름은 kebab-case 이고 끝말이 `-mono`, `-outlined`, `-color` 등이다 [src:17]. 번들은 아웃라인을 `*-mono`, 채운 그림을 `*-fill` 로 부르고 `icon-x-mono` 와 `icon-user-circle-blue-fill` 을 많이 쓴다고 적었지만, `-fill` 로 끝나는 이름은 배포 코드에 없다. 채운 그림을 `*-fill` 로 부르는 것은 이 문서가 정한 이름이다. 그림 파일이 배포물에 들어 있지 않아, `-mono` 가 아웃라인인지와 번들이 적은 선 굵기(24px 그리드에서 1.5~1.67px)는 확인하지 못했다. 채운 그림을 active tab-bar 아이콘에만 쓰는 것은 이 문서가 정한 규칙이다.

토스 앱 밖에서 화면을 만들며 TDS 아이콘을 쓸 수 없을 때는 **Lucide**(24px 그리드, 1.5px stroke, rounded line caps)로 대신하고, 실제 서비스에서는 TDS 아이콘으로 바꾼다. 번들이 쓰던 방법이고 이 문서가 정한 규칙이다.

**Tossface illustration asset set** — `{colors.yellow-500}` body + `{colors.brown-900}`·`{colors.brown-700}` facial features의 yellow-faced 평면 이모지 글리프 [src:7]. 빈 상태·성공 화면·bottom sheet 헤더에 시각 자산 컴포넌트로 사용되며, 만드는 사람이 문장부호처럼 글 속에 골라 넣지는 않는다(이 문서가 정한 규칙). 글에 이미 섞인 이모지가 서체 목록 때문에 토스페이스로 그려지는 것은 이 규칙의 대상이 아니다(`### Tossface (이모지 서체)`).

## Components

> **값 정정(2026-12-29).** 이 절의 컴포넌트를(list-header 와 error-message-library 는 빼고) TDS Mobile 2.5.1 배포 코드 [src:17]와 하나씩 맞대어 크기, 색, 라운드, 그림자, 상태, 코드 예시를 고쳤다. TDS 에 없는 이름과 쓰임, 모양은 이 문서가 정한 것이라고 그 자리에 적었다. 이름만 같고 쓰임이 달랐던 post, board-row, bottom-info 는 TDS 의 컴포넌트로 다시 쓰고, 번들이 그 이름으로 부르던 피드 카드와 순위 행은 이 문서가 정한 모양으로 나눠 적었다. `keypad`와 `bottom-cta`는 토스 송금 금액 입력 화면 [src:21], `result`의 성공 화면은 토스 송금 완료 화면 [src:20]과도 맞대었다. 아이콘 그림은 배포물에 들어 있지 않아, 토스트의 성공 아이콘과 `-mono` 아이콘의 모양, 선 굵기는 확인하지 못했다. `result`의 실패 화면은 맞댈 자료를 찾지 못했다. 라운드를 맞댄 결과는 `## Rounded`에 있다.

본 섹션은 핸드오프 번들 Figma 라이브러리의 **41개 컴포넌트 페이지**를 functional kind 별로 분해한다. 정확한 token 값(`{spacing.*}`, `{rounded.*}`, `{colors.*}`)이 모두 surface되어 있으므로 prose 본문에서 `{group.name}` 토큰 참조로 호출한다.

### button

TDS Button 은 `color`(primary, danger, light, dark), `variant`(fill, weak), `size`(small, medium, large, xlarge), `display`(inline, block, full) 넷으로 정해지고, 기본은 primary, fill, xlarge, inline 이다 [src:17]. 크기에 따라 높이, 라운드, 여백, 글자가 함께 변한다 [src:17]:

| size | 최소 높이 | radius | 최소 너비 | 좌우 padding | label |
|---|---|---|---|---|---|
| `xlarge` | 56 | `{rounded.radius-xl}` (16) | 96 | 28 | `{typography.label-l}` (17px Semibold) |
| `large` | 48 | `{rounded.radius-l}` (14) | 80 | 16 | `{typography.label-l}` (17px Semibold) |
| `medium` | 38 | 10 | 64 | 16 | `{typography.label-m}` (15px Semibold) |
| `small` | 32 | `{rounded.radius-s}` (8) | 52 | 10 | `{typography.label-s}` (13px Semibold) |

위아래 padding 은 2px 이고, 기본인 `xlarge` 의 `inline` 만 15px 이다. 한 줄 라벨에서는 최소 높이가 더 커서 차이가 보이지 않는다. `display="full"` 은 가로를 꽉 채우고 라운드가 0 이다 [src:17]. label 의 자간은 이 문서가 정한 값이다. TDS 의 Button 에는 자간 선언이 없다.

`variant` 는 채운 버튼(fill)과 옅은 버튼(weak)을 가른다. fill 은 주요 액션을, weak 는 덜 중요한 액션을 맡는다 [src:14]. 색은 이렇다 [src:17]:

| color | fill 바탕 / 글자 | weak 바탕 / 글자, 라이트 | weak 바탕 / 글자, 다크 |
|---|---|---|---|
| `primary` | `{colors.blue-500}` / `{colors.white}` | `{colors.blue-300}` 15% / `{colors.blue-600}` | `{colors.blue-600}` 22% / `{colors.blue-400}` |
| `danger` | `{colors.red-500}` / `{colors.white}` | `{colors.red-300}` 15% / `{colors.red-600}` | `{colors.red-600}` 22% / `{colors.red-400}` |
| `dark` | `{colors.grey-700}` / `{colors.white}` | `{colors.grey-opacity-100}` / `{colors.grey-700}` | `{colors.dark-grey-opacity-100}` / `{colors.dark-grey-700}` |
| `light` | `{colors.white}` / `{colors.blue-700}` | oklch(0.911 0.045 285 / 0.19) / `{colors.white}` | 라이트와 같다 |

fill 은 다크 테마에서도 라이트 팔레트의 색을 그대로 쓴다. weak 의 primary 와 danger 도 다크에서 `dark-` 팔레트가 아니라 라이트 팔레트의 다른 단계를 쓴다 [src:17]. `light` 는 색이 있는 바탕 위에 놓는 버튼이다(이 문서가 정한 규칙).

상태는 `variant` 에 따라 다르다 [src:17]:

- **눌림** — 버튼이 0.96배로 줄고(`display="full"` 이면 줄지 않는다) 글자까지 버튼 전체 위에 불투명도 26% 의 덮개가 얹힌다. 덮개의 색은 fill 이면 검정(`{colors.press-overlay}`)이고, weak 이면 같은 `color` 의 fill 바탕색이다. fill 의 바탕이 흰색처럼 아주 밝으면(OKLCH 명도 0.8 이상) 덮개를 반투명 검정으로 낮춰 13% 가 된다.
- **비활성** — fill 은 버튼 전체를 `{opacity.disabled-opacity}` (0.30)로 흐린다. weak 는 바탕을 그대로 두고 글자만 0.30 으로 흐린다. 어느 쪽도 회색으로 바꾸지 않는다.

```tsx
<Button color="primary" variant="fill" size="xlarge">송금하기</Button>
<Button color="dark" variant="weak" size="medium">취소</Button>
```

### button-primary

`<Button color="primary" variant="fill">`. `{colors.blue-500}` 배경 + `{colors.white}` 텍스트. fill 버튼으로 주요 액션을 강조하는 데 쓴다 [src:14].

### button-secondary

`<Button color="dark" variant="weak">`. `{colors.grey-opacity-100}` 배경 + `{colors.grey-700}` 텍스트. 같은 화면의 보조 액션을 표현할 때 사용된다. TDS 에는 secondary 라는 변형이 없고 보조 버튼에 weak 를 쓰라고 안내한다 [src:14]. secondary 라는 이름과, weak 가운데 dark 를 기본으로 고른 것은 이 문서가 정한 것이다. 브랜드 색으로 이어지는 보조 액션에는 `color="primary"` 의 weak 를 쓴다(이 문서가 정한 규칙).

### button-danger

`<Button color="danger" variant="fill">`. `{colors.red-500}` 배경 + `{colors.white}` 텍스트. 파괴적 액션에만 쓴다(이 문서가 정한 규칙. TDS 는 danger 의 쓰임을 정하지 않는다).

### button-ghost

투명 배경 + `{colors.blue-500}` 라벨, 보더 없음. 텍스트 링크에 가까운 약한 위계. TDS 의 Button 에는 바탕이 투명한 변형이 없어 이 문서가 정한 값이다. TDS 의 컴포넌트로 만들 때에는 `TextButton` 을 쓴다(`### result · text-button · icon-button · tab · navigation`).

### bottom-cta

화면 최하단 고정 56pt 버튼. 좌우와 아래 여백은 20px 이고 라운드는 `{rounded.radius-xl}` (16)이다 [src:17]. 여백 위쪽에 높이 36px 의 보호 그라디언트를 두어 스크롤되는 콘텐츠와 시각적으로 충돌하지 않도록 한다. 아래에서 25% 까지는 화면 바탕색(라이트 `{colors.white}`, 다크 oklch(0.207 0.010 286))이고 그 위로 투명해진다 [src:17]. 아래 여백은 safe area 를 따라 늘어난다(`env(safe-area-inset-bottom)` 과 20px 가운데 큰 값) [src:17]. 화면 키보드가 올라온 동안에는 좌우와 아래 여백, 라운드가 0이 되어 가로를 꽉 채운다 [src:17].

```tsx
<BottomCTA onClick={handleNext}>다음</BottomCTA>
```

### text-field

TDS 의 TextField 는 `variant` 가 box, line, big, hero 넷이다 [src:17]. 이 문서는 상자 모양인 box 를 기본으로 쓴다(이 문서가 정한 규칙).

box 의 상자는 padding 14px 16px, 글자 17px(줄 높이 25.5px), `{rounded.radius-l}` (14) radius, 1px 테두리라 높이가 55.5px 이 된다(더해서 얻은 값) [src:17]. 바탕은 `{colors.grey-opacity-50}`, 테두리는 `{colors.grey-opacity-100}`, 글자는 `{colors.grey-800}`, placeholder 는 `{colors.grey-500}` 이다 [src:17]. 이 넷 가운데 테두리는 다크에서도 라이트 값 그대로이고, 나머지는 다크에서 같은 이름의 `dark-` 토큰을 쓴다 [src:17].

라벨은 상자 위 6px, 도움말은 상자 아래 6px 에 놓이고, 둘 다 13px 에 좌우 24px 을 들여 쓴다 [src:17]. 상태는 테두리가 아니라 상자 위에 덮는 옅은 막과 라벨의 색으로 알린다 [src:17]:

| 상태 | 상자 | 라벨 | 도움말 |
|---|---|---|---|
| 기본 | 막 없음 | `{colors.grey-800}` | `{colors.grey-600}` |
| 포커스 | `{colors.blue-900}` 5% 막 | `{colors.blue-600}` | `{colors.grey-600}` |
| 오류 | `{colors.red-900}` 5% 막 | `{colors.red-600}` | `{colors.red-600}` |
| 비활성 | 바탕 `{colors.grey-200}`, 글자 `{colors.grey-400}` | `{colors.grey-800}` | `{colors.grey-600}` |

막은 0.2초에 걸쳐 나타난다. 막의 색과 포커스, 오류의 라벨과 도움말 색은 다크에서도 라이트 값 그대로다 [src:17]. line 과 big 은 상자 없이 2px 밑줄을 둔다. 밑줄은 평소 `{colors.grey-100}`(다크 `{colors.dark-grey-100}`), 포커스 때 `{colors.blue-400}`, 오류 때 `{colors.red-600}` 이고, 뒤의 둘은 다크에서도 라이트 값 그대로다 [src:17]. hero 는 상자도 밑줄도 없다 [src:17].

### chip

TDS 의 Chip 은 `size` 가 small 과 medium(기본), `shape` 가 pill(기본)과 square, `variant` 가 fill(기본)과 weak 다 [src:17].

| size | 최소 높이 | 최소 너비 | radius, pill / square | 좌우 padding, pill / square | 글자 |
|---|---|---|---|---|---|
| `medium` | 38 | 64 | `{rounded.radius-full}` / 10 | 13 / 12 | 15px Semibold |
| `small` | 32 | 52 | `{rounded.radius-full}` / 8 | 11 / 10 | 13px Semibold |

보이는 크기와 별개로 누르는 영역의 높이는 44px 이상이다 [src:17]. 테두리는 0.66px 이고, 색은 고르지 않은 칩은 하나, 고른 칩은 `variant` 에 따라 둘이다 [src:17]:

| 상태 | 바탕 | 테두리 | 글자 |
|---|---|---|---|
| 고르지 않음 | `{colors.grey-opacity-100}` | `{colors.grey-opacity-50}` | `{colors.grey-opacity-700}` |
| 고름, fill | `{colors.grey-opacity-800}` | `{colors.grey-opacity-500}` | 화면 바탕색(라이트 `{colors.white}`, 다크 oklch(0.207 0.010 286)) |
| 고름, weak | `{colors.blue-500}` 10%, 다크 `{colors.dark-blue-400}` 24% | `{colors.blue-500}` 32%, 다크 `{colors.dark-blue-500}` 52% | `{colors.blue-800}` |

다크 값을 따로 적지 않은 칸은 다크에서 같은 이름의 `dark-` 토큰을 쓴다. 누르는 동안 0.96배로 줄면서 글자까지 칩 전체에 옅은 막이 덮인다. 고르지 않은 칩은 검정 5%(다크 35%), 고른 fill 은 검정 20%, 고른 weak 는 `{colors.blue-600}` 10%(다크 검정 35%)다 [src:17]. 비활성은 칩 전체가 불투명도 0.5 다 [src:17]. brand 변형(`{colors.blue-50}` 배경 + `{colors.blue-500}` 텍스트)은 TDS 에 없고 이 문서가 정한 값이다.

### badge

TDS 의 Badge 는 `size`(xsmall, small, medium, large), `variant`(fill, weak), `color`(blue, teal, green, red, yellow, elephant) 셋을 모두 골라 쓴다 [src:17]. 높이는 정해져 있지 않고 글자 크기, 줄 높이 1.5, 위아래 여백으로 만들어진다. 표의 높이는 이 문서가 계산한 값이다.

| size | 글자 | 위아래 / 좌우 padding | radius | 계산한 높이 |
|---|---|---|---|---|
| `large` | 14px Bold | 4 / 8 | 13 | 29 |
| `medium` | 13px Bold | 3 / 7 | 12 | 25.5 |
| `small` | 12px Bold | 3 / 7 | 11 | 24 |
| `xsmall` | 10px Semibold | 3 / 7 | 9 | 21 |

옅은 배지(`weak`)는 배지 전용 색을 쓴다. blue, green, red 의 다크 글자색은 같은 이름의 `dark-` 단계가 아니다 [src:17].

| color | 글자, 라이트 / 다크 | 바탕, 라이트 / 다크(모두 불투명도 16%) |
|---|---|---|
| `blue` | `{colors.blue-700}` / `{colors.blue-400}` | `{colors.blue-500}` / `{colors.blue-400}` |
| `green` | `{colors.green-700}` / oklch(0.724 0.165 158) | oklch(0.627 0.149 157) / oklch(0.724 0.165 158) |
| `red` | `{colors.red-700}` / `{colors.red-400}` | oklch(0.643 0.215 29) / oklch(0.654 0.193 25) |
| `elephant` | `{colors.grey-700}` / `{colors.dark-grey-700}` | `{colors.grey-700}` / `{colors.dark-grey-700}` |

채운 배지(`fill`)는 흰 글자이고(yellow 만 `{colors.grey-800}`) 바탕은 두 테마 모두 blue 가 `{colors.blue-500}`, green 이 oklch(0.627 0.149 157), red 가 `{colors.red-500}`, yellow 가 `{colors.yellow-500}`, elephant 가 `{colors.grey-700}` 이다 [src:17]. teal 배지와 옅은 yellow 배지의 색은 싣지 않았다. 칩보다 작고 정보가 빽빽한 자리에 쓰는 것은 이 문서가 정한 규칙이다.

### list-row

왼쪽 그림, 가운데 글, 오른쪽 자리를 한 줄에 놓는 목록의 행이다. 안쪽 여백은 위아래 12px(`verticalPadding` 기본 medium. small 8, large 16, xlarge 24)과 좌우 24px(`horizontalPadding` 의 small 은 20)이고, 최소 높이는 44px 이다. 왼쪽 그림과 글 사이는 12px, 글과 오른쪽 자리 사이는 16px 이다 [src:17]. 행 사이의 선은 기본이 없음이고, `border="indented"` 를 주면 왼쪽 24px 을 비운 헤어라인이 행 위에 그어진다 [src:17]. 홈, 계좌 목록, 거래 내역의 표준 단위로 삼는 것은 이 문서가 정한 규칙이다.

왼쪽 그림은 `ListRow.AssetIcon`(그림 파일이면 `ListRow.AssetImage`)으로 넣는다. 기본은 30px squircle 이고, squircle 은 24, 30, 36px 셋, 원은 40px 이다 [src:17]. 글은 `ListRow.Texts` 의 유형으로 고른다. 유형에는 기본값이 없고, 이 문서는 두 줄에 `2RowTypeA` 를 쓴다. 이 유형은 제목이 17px Bold `{colors.grey-800}`, 설명이 15px Regular `{colors.grey-600}` 이다 [src:17]. 오른쪽 화살표는 24px, `{colors.grey-400}` 이다 [src:17].

누르는 동안 행의 내용이 `quick` 으로 0.96배로 줄고 `{colors.grey-opacity-100}` 바탕(라운드 12px)이 나타나며, 놓으면 `rapid` 로 돌아온다 [src:17].

TDS 에는 금액이나 시각을 위한 부품이 없다. 오른쪽에 금액과 시각을 두는 것, 금액을 15px Bold 로 쓰고(아래 코드 예의 `Right1RowTypeE` 는 TDS 의 유형이라 17px Bold 다) 입금은 `{colors.blue-500}`(예: `+50,000원`), 출금은 `{colors.grey-900}`(예: `−12,300원`)로 칠하는 것은 이 문서가 정한 규칙이다. 그림의 모서리를 squircle 대신 14px 로 둥글리는 것도 TDS 에는 없고, 자체 이미지를 네모난 상자에 담을 때 이 문서가 정한 값이다.

```tsx
<ListRow
  left={<ListRow.AssetIcon name="bank-toss" />}
  contents={<ListRow.Texts type="2RowTypeA" top="토스뱅크" bottom="잔액" />}
  right={<ListRow.Texts type="Right1RowTypeE" top="1,234,567원" />}
/>
```

### list-header

list-row 그룹의 헤더 — 섹션 타이틀과 우측 액션 슬롯(예: "전체보기")을 함께 노출한다.

### tab-bar

미니앱의 floating tab-bar 변형이다 [src:9]. TDS 에는 이 컴포넌트가 없어 [src:17] 모양은 모두 이 문서가 정한 값이다. 최대 폭 420px, `{rounded.radius-3xl}` (24) radius, 흰 배경과 1px `{colors.grey-200}` 보더, 2~5개 destination 을 두고, active 아이콘은 filled 변형과 `{colors.grey-900}`, inactive 는 outline 과 `{colors.fg-tertiary}` 다.

### top-app-bar

화면 위쪽의 바다. TDS 의 `TopNavigation` 은 안전 영역을 뺀 높이가 iOS 44px, Android 54px 이고, 제목은 17px Semibold 다 [src:17]. 제목은 iOS 에서 가운데, Android 에서 왼쪽, 뒤로 가기 단추에서 20px 띄운 자리에 놓인다. 첫 화면에 쓰는 `RootTopNavigation` 은 제목이 20px Bold 이고 왼쪽에 정렬된다 [src:17]. 오른쪽(`trailing`)에는 24px 아이콘 단추나 글자 단추를 둔다. 바는 늘 화면 위에 고정되고, `fixed` 는 바의 높이만큼 자리를 비워 두지 않게 하는 속성이다 [src:17].

### toast

짧은 결과를 알리고 저절로 사라지는 알약이다. 자리(`position`)에 따라 모양이 다르고, 기본은 아래쪽이다 [src:17].

| 자리 | 바탕, 라이트 / 다크 | 글자, 라이트 / 다크 | 여백, 아이콘 없이 / 있을 때 | 그림자 |
|---|---|---|---|---|
| `bottom` | `{colors.grey-500}` / `{colors.dark-grey-200}` | 흰색 | 14px 20px / 14px 20px 14px 16px | 없음 |
| `top` | 흰색 / `{colors.dark-grey-200}` | `{colors.grey-opacity-800}` / 흰색 | 12px 16px / 12px 16px 12px 12px | `{elevation.shadow-toast}` |

글자는 둘 다 15px Semibold 다. 라운드는 한 줄이면 100px, 두 줄 이상이면 `{rounded.radius-2xl}` (20)이다. 두 자리 모두 바탕 뒤에 화면을 30px 로 흐리는 층이 깔린다. 아이콘 틀은 24px 이고 글과의 사이는 아래쪽 12px, 위쪽 8px 이다 [src:17]. 아래쪽 토스트는 화면 아래에서 20px 띄우고, 하단 버튼 위에 띄울 때는 `higherThanCTA` 로 76px 을 더 올린다. 아래쪽 토스트에 버튼이 있으면 아이콘과 상관없이 여백이 14px 14px 14px 16px 이다. 3초 뒤에 사라지고, 버튼이 있으면 5초다 [src:17].

성공 아이콘은 이름(`icn-success-color`)으로 불러오는 그림이라 배포물에 모양과 색이 없어 확인하지 못했다. `{colors.green-500}` 원에 흰 체크를 그리는 것은 이 문서가 정한 모양이다.

```tsx
<Toast
  open={open}
  position="bottom"
  text="송금이 완료되었어요"
  leftAddon={<Toast.Icon name="icn-success-color" />}
  onClose={close}
/>
```

### dialog

화면 가운데에 뜨는 확인 창이다. 버튼 하나면 `AlertDialog`, 둘이면 `ConfirmDialog` 를 쓴다. 이름이 `Dialog` 인 컴포넌트는 없다 [src:17].

- **상자:** 폭은 화면에서 64px 을 뺀 만큼이고 최대 320px, 라운드는 `{rounded.radius-3xl}` (24)이다. 바탕은 흰색(다크 oklch(0.297 0.016 285))이고 그림자는 없다 [src:17].
- **글:** 위와 좌우 여백은 22px, 제목과 본문 사이는 8px 이다. 제목은 20px Bold `{colors.grey-800}`, 본문은 15px Medium, 줄 높이 1.5, `{colors.grey-600}` 이다 [src:17].
- **버튼 둘:** 높이 48px 의 옅은 dark 버튼과 채운 primary 버튼을 8px 사이로 나란히 놓는다. 바깥 여백은 위 20px, 나머지 16px 이고, 글이 길어 넘칠 때만 확인 버튼이 위로 오게 두 줄로 쌓인다 [src:17].
- **버튼 하나:** 오른쪽 아래에 17px Bold `{colors.blue-500}` 글자 버튼을 둔다. 이 파랑은 다크에서도 라이트 값 그대로다 [src:17].
- **뒤 막:** `{colors.bg-overlay}`(검정 0.2, 다크 `{colors.dark-bg-overlay}` 0.56) [src:17].

```tsx
<ConfirmDialog
  open={open}
  title="송금을 취소할까요?"
  description="취소하면 작성하던 내용이 사라져요."
  cancelButton={<ConfirmDialog.CancelButton onClick={close}>계속하기</ConfirmDialog.CancelButton>}
  confirmButton={<ConfirmDialog.ConfirmButton onClick={cancel}>취소</ConfirmDialog.ConfirmButton>}
  onClose={close}
/>
```

### bottom-sheet

화면 아래에서 올라오는 패널이다. 화면 끝에 붙이지 않고 좌우로 10px 씩 띄운 카드이며, 네 모서리가 모두 28px 이다 [src:17]. 바탕은 흰색(다크 oklch(0.247 0.013 285))이고 그림자는 없다. 위쪽 가운데에 48×4px `{colors.grey-200}` 손잡이가 있다 [src:17]. 뒤 막은 `{colors.bg-overlay}`(검정 0.2, 다크 `{colors.dark-bg-overlay}` 0.56)이고, 시트를 위로 50px 이상 끄는 동안 0.4, 다크 0.8 로 어두워진다 [src:17].

제목은 20px Bold `{colors.grey-900}`, 설명은 15px Regular `{colors.grey-600}` 이다. 좌우 여백은 24px 이고 설명의 오른쪽만 44px 이다 [src:17]. 고르는 목록(`BottomSheet.Select`)의 한 줄은 17px Medium `{colors.grey-700}`, 여백 16px 24px 이고 오른쪽 끝에 체크가 온다 [src:17].

모바일에서 dialog 보다 먼저 쓰는 것과 시트 위쪽에 yellow-faced 일러스트를 두는 것은 TDS 에 그런 서술이 없고 이 문서가 정한 규칙이다.

### keypad

금액과 PIN을 입력하는 숫자 키패드 [src:19]. 3열이고 1~9 아래에 0과 지우기 키가 온다. 키는 높이 64px, 숫자는 30px, 굵기 400, `{colors.grey-700}`이며, 키 사이에 구분선을 두지 않는다 [src:17]. 키를 담는 영역은 최대 폭이 340px이고, 그 바깥에 좌우 padding 10px을 둔다 [src:17]. 지우기는 20px 왼쪽 화살표 아이콘이다 [src:17]. 누르는 동안 키가 0.85배로 줄고 글자는 `{colors.grey-800}`, 배경은 radius 20px의 옅은 회색(라이트 `oklch(0.249 0.081 256 / 0.05)`, 다크 `oklch(0.875 0.061 285 / 0.05)`)이 된다 [src:17]. 비밀번호처럼 가려야 하는 값에 쓰는 `secure` 변형은 0.96배로 줄어든다 [src:17].

왼쪽 아래 칸은 기본이 빈칸이다 [src:17][src:18]. 토스 앱의 금액 입력 화면은 이 칸에 `00`을 두고, 키패드를 화면 맨 아래에, `{component.bottom-cta}`를 그 바로 위에 가로로 꽉 채워 붙인다 [src:21].

키패드 바탕은 뒤를 흐리지 않는다. TDS 의 `NumberKeypad` 에 그런 효과가 없다 [src:17].

### loading

로딩 표시는 자리에 따라 셋으로 나뉜다 [src:17].

- **Loader** — 화면이나 영역을 기다릴 때 쓰는 도는 원호다. 크기는 24, 36, 48px 이고 기본은 36px 이다. 1.8초에 한 바퀴를 돌면서 원호가 길어졌다 짧아진다. 기본 색은 `{colors.blue-500}` 과 거의 같은 파랑(`oklch(0.639 0.195 258)`)이고, 어두운 색과 흰색 변형이 있다. 0.7초를 기다린 뒤 0.3초에 걸쳐 나타나, 금방 끝나는 일에는 보이지 않는다.
- **버튼 로딩** — 라벨이 사라지고 그 자리에 점 셋이 뜬다. 점은 0.3초마다 투명도 0.2와 1, 크기 0.8과 1 사이를 오가고, 0.1초씩 늦게 시작한다. 버튼 가운데의 번짐은 자리를 옮기지 않고 투명도만 0.6초마다 0과 0.7(fill) 또는 0.24(weak) 사이를 오간다.
- **스켈레톤** — 내용이 들어올 자리를 회색 덩어리로 먼저 보인다. `Skeleton` 의 덩어리는 `{colors.grey-100}`(다크 `{colors.dark-grey-50}`)이고, 0.6초마다 투명도 0.2와 1, 크기 0.96과 1 사이를 오가며, 뒤의 덩어리는 0.1초씩 늦게 시작한다. 목록 한 줄의 자리 표시인 `ListRow.Loader` 는 `{colors.grey-100}` 위로 `{colors.grey-300}` 띠가 2초마다 지나간다.

### menu

누른 자리 옆에 바로 펼쳐지는 선택 목록이다. "버튼은 위에서 눌렀는데 응답이 하단 bottom sheet에서 오면 인지 부하가 커진다"는 문제 의식에서 나왔고, 10일 A/B 테스트에서 Android item-click rate 10% 개선이 검증된 뒤 정식 채택되었다 [src:4]. 이 배경은 토스 기술 블로그의 서술이고, 배포 코드와 TDS Mobile 문서에는 없다 [src:5][src:17].

상자는 최소 폭 180px, 라운드 `{rounded.radius-2xl}` (20), 위아래 여백 10px 이다. 바탕은 흰색 80%(다크 `{colors.dark-grey-100}` 80%)에 뒤를 30px 로 흐리고, 1px 테두리(흰색 75%, 다크 흰색 1%)와 `{elevation.shadow-1}` 을 둔다 [src:17]. 머리글은 13px Bold `{colors.grey-500}`, 항목은 17px Medium `{colors.grey-700}`, 여백 8px 20px 이다. 고를 수 있는 항목은 왼쪽에 24px 체크 자리를 두고 왼쪽 여백이 12px 로 줄며, 고르면 글자가 Bold `{colors.blue-500}` 이 된다. 누르는 동안 항목이 `rapid` 로 0.96배로 줄고 `{colors.grey-opacity-100}` 바탕(라운드 8px)이 나타난다 [src:17].

```tsx
<Menu.Trigger
  dropdown={
    <Menu.Dropdown header="정렬">
      <Menu.DropdownCheckItem checked>최신순</Menu.DropdownCheckItem>
      <Menu.DropdownCheckItem>가나다순</Menu.DropdownCheckItem>
    </Menu.Dropdown>
  }
>
  <Button color="dark" variant="weak" size="small">정렬</Button>
</Menu.Trigger>
```

### icon

`Asset.Icon` 이다. `Icon` 이라는 컴포넌트는 따로 없다 [src:17]. 이름(`name`)이나 주소로 그림을 고르고, 틀로 크기를, `color` 로 색을 준다 [src:17]. 크기와 색, 이름의 규칙은 `## Shapes`에 있다.

### asset (Tossface illustration)

TDS 의 `Asset` 은 아이콘(`Icon`), 그림(`Image`), 움직이는 그림(`Lottie`), 영상(`Video`), 글자(`Text`)를 정해진 틀에 담는 부품의 묶음이다. 틀의 모양은 원, squircle, 네모, 카드 등이다 [src:17]. `<Asset name="…">` 처럼 바로 쓰지 않고 `Asset.Icon`, `Asset.Image` 처럼 하위 부품으로 쓴다.

이 문서는 여기에 토스페이스의 평면 이모지 글리프 [src:7]를 일러스트로 담는다. TDS 에는 일러스트의 색과 쓰임을 정한 곳이 없어 [src:17] 아래는 모두 이 문서가 정한 규칙이다. 몸통은 `{colors.yellow-500}`, 표정은 `{colors.brown-900}`과 `{colors.brown-700}`이고, 빈 상태, 성공 화면, bottom-sheet 헤더에 쓴다. 만드는 사람이 글 속 이모지 대신 골라 넣지는 않는다. 글에 이미 섞인 이모지는 서체 목록을 따라 토스페이스로 그려진다(`### Tossface (이모지 서체)`).

### error-message-library

가이드라인이 아닌 **시스템 형태**의 에러 카피 인프라 [src:10]. 개발자용 라이브러리(코드 컴포넌트 검색 기반)와 디자이너용 프리셋 템플릿(Framering) 두 채널을 갖는다. 핵심 원칙은 **"Navigating error"** — 에러 메시지의 역할은 사용자를 다음 화면으로 옮겨주는 것이며 멈춰 세우는 것이 아니다 [src:10]. 토스가 잘못해 발생한 에러조차 해요체를 유지하며, 반복 시스템 상황은 템플릿화되어 좋은 카피가 기본 선택지가 된다 [src:10].

### checkbox · switch

checkbox 에는 네모 모양이 없고 원과 체크 선 두 모양이 있다 [src:17]. 크기는 기본 24px 이다.

- **원**(`Checkbox.Circle`) — 24px 안에 지름 22px 의 원을 둔다. 꺼진 동안은 2px `{colors.grey-300}` 고리와 화면 바탕색 안쪽, `{colors.grey-300}` 체크이고, 켜지면 `{colors.blue-500}` 으로 채운 원 + 흰 체크로 바뀐다.
- **선**(`Checkbox.Line`) — 고리와 바탕 없이 체크만 있다. 꺼진 동안 `{colors.grey-300}`, 켜지면 `{colors.blue-500}` 이다. `Checkbox.LineTransparent` 는 꺼진 동안 체크가 보이지 않는다.

누르는 동안 0.8배로 줄고, 꺼진 쪽은 고리와 체크가 `{colors.grey-400}`, 켜진 쪽은 파랑이 `{colors.blue-700}`(다크 `{colors.dark-blue-300}`), 원 안의 흰 체크가 두 테마 모두 라이트의 `{colors.grey-400}` 이 된다 [src:17]. 마우스를 올린 동안에도 크기는 그대로인 채 같은 색이 된다 [src:17]. 비활성은 그림이 불투명도 0.4 다 [src:17].

switch는 50×30px 트랙(radius 15) + 흰 knob 이다. knob 은 꺼진 동안 16px 이고 켜지면 24px 로 커지면서 16px 옮겨 가 오른쪽 끝에 3px 을 남긴다 [src:17]. 트랙은 off 가 `{colors.grey-200}`, on 이 `{colors.blue-500}` 이고, knob 에는 그림자가 없다 [src:17]. knob의 이동은 스프링 `medium`, 크기는 `quick`이고, 트랙의 색은 켜고 끌 때 스프링 `quick`, 누를 때 `rapid`로 바뀐다 [src:17]. 누르는 동안 0.96배로 줄고 트랙이 off 는 `{colors.grey-400}`, on 은 `{colors.blue-700}` 이 되며, 비활성은 전체가 불투명도 0.3 이다 [src:17].

### segmented-control

여러 옵션 중 하나를 고르는 분절형 컨트롤 [src:9]. 트랙은 `{colors.grey-opacity-100}` 배경이고, 라운드는 small 10, large `{rounded.radius-l}` (14)다 [src:17]. 선택된 분절은 라운드 8(small) 또는 10(large)의 흰 배경(다크 `{colors.dark-grey-300}`)에 그림자 `0 1px 2px 0 oklch(0.000 0.000 0 / 0.09)` 로 떠오른다 [src:17]. 라벨은 small 15px, large 17px 이고, 선택되면 `{colors.grey-800}` Semibold, 미선택은 `{colors.grey-600}` Medium, 비활성은 `{colors.grey-400}` 이다 [src:17]. chip이 다중 필터라면 segmented-control은 상호 배타적 단일 선택이다.

### search-field

검색어를 넣는 입력. TDS 에서는 TextField 의 변형이 아니라 따로 있는 컴포넌트(`SearchField`)다 [src:17]. 최소 높이 44px, padding 8px 10px, `{rounded.radius-m}` (12) radius, `{colors.grey-opacity-100}` 배경이고, 왼쪽에 24px `{colors.grey-600}` search 아이콘을 8px 띄워 둔다 [src:17]. 글자는 16px `{colors.grey-900}`, placeholder 는 `{colors.grey-500}` 이며, 글자가 있으면 오른쪽에 24px `{colors.grey-400}` 지우기 아이콘이 나온다 [src:17]. 화면에 놓을 때는 둘레에 위아래 14px, 좌우 16px 여백을 둔다 [src:17].

TDS 의 SearchField 는 focus 때 배경과 테두리를 바꾸지 않는다 [src:17]. focus 때 흰 배경 + 1.5px `{colors.blue-500}` 보더로 바꾸는 것은 이 문서가 정한 값이다.

### slider

트랙 + thumb 단일 값 선택 컨트롤. 트랙은 높이 5px, radius 2.5px 의 `{colors.grey-200}` baseline 위에 `{colors.blue-400}` active fill 을 채우고, 이 파랑은 다크에서도 라이트 값 그대로다 [src:17]. thumb는 24px 흰 원이고 그림자는 `0 0 0 1px {colors.grey-opacity-200}, 0 8px 8px 0 {colors.grey-opacity-200}, 0 2px 3px 0 {colors.grey-opacity-300}` 이다 [src:17]. 값 변화에는 전환을 두지 않는다. TDS 의 Slider 도 전환 선언 없이 값을 바로 옮긴다 [src:17].

### rating

별점 표시·입력 컴포넌트. 채워진 별은 `{colors.yellow-400}`, 빈 별은 `{colors.grey-opacity-200}` 이다 [src:17]. 반 칸(half)은 읽기 전용일 때만 있고, 입력은 한 칸 단위다 [src:17]. 숫자 평점은 읽기 전용에서 별 옆에 붙고, 별의 크기에 따라 글자가 달라진다 [src:17]:

| size | 별 | 숫자 | 별과의 간격 |
|---|---|---|---|
| `tiny` | 16px | 13px Medium | 2px |
| `small` | 20px | 17px Semibold | 4px |
| `medium` | 24px | 20px Semibold | 4px |
| `large` | 32px | 22px Bold | 4px |
| `big` | 40px | 24px Bold | 4px |

### progress-bar · progress-stepper

**progress-bar** 는 `{colors.grey-200}` 트랙 위에 `{colors.blue-400}` 을 채우는 선형 진행 표시다. 채움은 다크에서도 라이트 값 그대로다. 높이는 light 2px, normal 5px(기본), bold 8px 이고 라운드는 light 와 normal 이 2.5px, bold 가 4px 이다 [src:17]. 값이 바뀌면 0.5초 ease-in-out 으로 채운다 [src:17]. TDS 에는 글자를 두는 자리가 없다. 위쪽 오른쪽 끝에 `{typography.label-s}` 고정폭 숫자로 퍼센트를 적는 것은 이 문서가 정한 모양이다.

**progress-stepper** 는 여러 단계 가운데 지금 어디인지를 보인다. 라운드 40px 의 트랙(라이트 oklch(0.951 0.005 258), 다크 `{colors.dark-grey-opacity-50}` 과 값이 같은 옅은 흰색) 안을 첫 단계부터 지금 단계까지 옅은 파랑 그라디언트와 파란 번짐으로 채운다 [src:17]. 모양은 둘이고 `variant` 로 고르며, 정해진 기본값은 없다 [src:17]:

| variant | 트랙 높이 | 지금 단계 | 지난 단계 | 남은 단계 |
|---|---|---|---|---|
| `compact` | 8px | 8px `{colors.blue-500}` 점과 지름 16px 의 20% 후광(다크 30%) | 5px 점, 흰색 89%(다크 oklch(0.207 0.010 286)) | 지난 단계와 같다 |
| `icon` | 28px | 22px `{colors.blue-500}` 원에 흰 글리프, 둘레에 3px 폭의 30% 고리 | 남은 단계와 같다. `checkForFinish` 를 켜면 숫자 대신 `{colors.blue-500}` 체크 | 22px 화면 바탕색 원에 `{colors.grey-600}` 숫자 |

글리프는 16px 이고, 호출하는 쪽이 아이콘을 주면 지금 단계가 아닌 아이콘은 `{colors.grey-500}` 이다. 단계의 이름은 13px 로, 지금 단계가 Bold `{colors.grey-800}`, 나머지가 Semibold `{colors.grey-600}` 이다 [src:17].

### numeric-spinner · stepper

numeric-spinner는 `−  값  +` 가로 배치로 금액·수량 미세 조정에 쓰인다. 보더 없이 `{colors.grey-100}` 으로 채운 상자 안에, 흰 숫자 칸(다크 `{colors.dark-grey-300}`)이 그림자 `0px 1px 3px 0px oklch(0.000 0.000 0 / 0.09)` 로 떠 있다 [src:17]. 크기는 넷이다 [src:17]:

| size | 상자 radius | 숫자 칸 radius | 숫자 칸 padding | 숫자 | ± 아이콘 |
|---|---|---|---|---|---|
| `tiny` | 8 | 6 | 3px 5px | 13px | 12px |
| `small` | 10 | 8 | 5px 6px | 15px | 12px |
| `medium` | 14 | 10 | 8px | 17px | 16px |
| `large` | 16 | 14 | 12px 14px | 17px | 16px |

숫자는 `{colors.grey-800}` Semibold 이고, 값이 바뀌는 순간 `{colors.blue-500}` 을 거쳐 돌아온다 [src:17]. 숫자를 tabular figure 로 쓰는 것은 이 문서가 정한 값이다. ± 버튼은 `{colors.grey-700}`, 누르는 동안 `{colors.grey-900}` 에 숫자 칸 쪽 끝을 기준으로 0.9배, 최솟값이나 최댓값에 닿은 쪽은 `{colors.grey-300}` 이다 [src:17]. 전체 비활성은 불투명도 0.3 이다 [src:17].

stepper는 같은 역할의 세로 변형(`▲ 값 ▼`)으로 `{rounded.radius-m}` 보더 컨테이너 안에서 값 행을 1px 헤어라인으로 분리하고, 버튼의 색은 누르는 동안까지 numeric-spinner 를 따른다. TDS 에는 이런 세로 컨트롤이 없어 이 문서가 정한 컴포넌트다. TDS 의 `Stepper` 는 이름만 같고, 번호나 아이콘이 달린 단계를 세로로 잇는 진행 목록이다 [src:17].

### tooltip · bubble

**tooltip** 은 버튼이나 아이콘 옆에 뜨는 짧은 설명이다. 바탕은 흰색(다크 oklch(0.297 0.016 285)), 글자는 `{colors.grey-800}`, 줄 높이 1.5 이고 그림자는 `{elevation.shadow-2}` 다. 같은 색의 말꼬리가 붙는다 [src:17]. 말꼬리를 한쪽 끝에 붙이는 배치(`clipToEnd`)에서는 그림자가 옆으로 20px 치우치고 아래로는 16px 대신 6px 내려가며, 말꼬리가 붙은 모서리는 둥글리지 않는다 [src:17]. 크기는 셋이다 [src:17]:

| size | 글자 | padding | radius | 대상과의 간격 |
|---|---|---|---|---|
| `small` | 13px Semibold | 8px 12px | 12 | 18px |
| `medium`(기본) | 15px Bold | 13px 16px | 16 | 24px |
| `large` | 17px Bold | 13px 20px | 18 | 24px |

**bubble** 은 대화 말풍선이다. 네 모서리가 모두 16px 이고 여백은 12px 14px, 최대 폭은 253px, 글자는 16px 이다 [src:17]. 상대의 말은 `{colors.grey-200}` 바탕에 `{colors.grey-800}` 글자, 내 말은 `{colors.blue-500}` 바탕에 흰 글자이며, 내 말은 다크에서도 라이트 값 그대로다. 꼬리는 모서리를 줄여 만드는 것이 아니라, 아래쪽 끝에서 5px 튀어나오는 13×17px 조각을 붙인다. 상대는 왼쪽, 나는 오른쪽이다 [src:17].

### post · board-row · table-row · grid-list

**post** 는 줄글에 입히는 글자 스타일의 묶음이다. 제목은 네 단계(26, 22, 19, 17px, 모두 Bold, 줄 높이 1.35)이고 위쪽 여백이 앞의 둘은 16px, 뒤의 둘은 8px 이다. 문단과 순서 있는 목록, 없는 목록은 17px, 줄 높이 1.5 다. 글자색은 모두 `{colors.grey-700}`, 좌우 여백은 24px(순서 있는 목록은 왼쪽만 16px)이고, 아래 여백은 기본이 0 이라 `paddingBottom` 으로 준다. 왼쪽 24px 을 비운 구분선도 있다 [src:17].

**board-row** 는 제목을 누르면 아래로 펼쳐지는 행이다. 여백은 위아래와 오른쪽 16px, 왼쪽 24px 이고 제목은 17px Regular `{colors.grey-900}` 다. 제목 앞에 `Q` 같은 머리글자를 `{colors.blue-500}` 로 둘 수 있고, 오른쪽에는 24px `{colors.grey-400}` 화살표를 둔다. 펼치면 제목이 Medium `{colors.blue-500}` 이 되고 화살표가 `small` 스프링으로 뒤집히며 `{colors.grey-600}` 으로 바뀐다. 펼친 글은 15px, 줄 높이 1.5, `{colors.grey-700}` 이고 `{colors.blue-500}` 4% 바탕 위에 위아래 16px 여백을 두고 놓인다. 접힌 행의 아래에는 왼쪽 24px 을 비운 구분선이 있고, 마지막 행에는 없다 [src:17].

**table-row** 는 이름과 값을 좌우 두 열로 놓는 행이다. 글자는 둘 다 16px 이고 왼쪽이 `{colors.grey-700}`, 오른쪽이 `{colors.grey-900}` 다. 위아래 여백은 10px, 바깥 좌우 여백은 24px 이고 행 사이에 선을 긋지 않는다. `align` 으로 값을 오른쪽 끝에 붙이거나(`space-between`) 이름 옆에 붙인다(`left`, 위아래 여백 16px) [src:17]. 수치를 고정폭 숫자로 쓰고 등락을 시맨틱 색으로 칠하는 것은 이 문서가 정한 규칙이다.

**grid-list** 는 기본 세 열의 격자다(`column` 으로 1, 2열도 된다). 칸 사이는 8px, 칸은 최소 높이 72px, 라운드 9px 이고 바탕은 `{colors.grey-opacity-50}` 과 값이 같은 옅은 회색이다. 누르는 동안 `{colors.grey-100}` 으로 바뀐다. 칸 안에는 높이 28px 까지의 그림과 14px Medium `{colors.grey-900}` 글자를 6px 간격으로 가운데에 쌓는다 [src:17]. 그림 뒤에 `{colors.blue-50}` 칩을 까는 것은 TDS 에 없고 이 문서가 정한 모양이다.

번들이 같은 이름으로 부르던 두 모양은 TDS 에 없다 [src:17]. 아래의 부품과 값은 모두 이 문서가 정한 것이다.

- **피드 카드**(번들의 post): 28px 아바타와 작성자, 시간의 머리줄, `{typography.body-3}` 본문, 반응 줄(♥, 💬. 누른 반응은 `{colors.blue-500}`).
- **순위 행**(번들의 board-row): 순위 숫자(`{colors.blue-500}`, 1위는 `{colors.grey-900}`), 36px 원형 아바타, 오른쪽의 고정폭 숫자 점수.

### bar-chart

막대형 차트다. `fill` 로 막대를 모두 칠하거나(`all-bar`), 하나만 칠하거나(`single-bar`), 오른쪽부터 정한 개수만큼 색을 달리해 칠한다(`auto`). 칠하지 않은 막대는 `{colors.grey-100}` 이다. 칠한 막대는 단색이 아니라 왼쪽 아래에서 번지는 그라디언트로, blue 는 `{colors.blue-300}` 에서 66% 지점의 `{colors.blue-500}` 까지다. green, yellow, orange, red, grey 도 있다 [src:17]. 막대는 네 모서리를 모두 둥글리고, 라운드는 막대의 폭에 따라 3~8px 사이에서 정해진다 [src:17].

막대 위에는 값(12px Semibold. blue 는 `{colors.blue-700}`, 칠하지 않은 막대는 `{colors.grey-500}`), 아래에는 이름표(11px Medium `{colors.grey-600}`)를 둔다. 막대가 12개를 넘으면 값은 빼고 이름표는 처음과 끝에만 둔다 [src:17]. **축선과 구분선은 두지 않는다** — TDS 의 차트에도 없다 [src:17].

### bottom-info · list-footer

**bottom-info** 는 화면 맨 아래에 두는 고지 영역이다. 법적 고지나 책임 제한 문구를 담는다. 바탕은 화면보다 한 단계 어두운 회색(라이트 `{colors.grey-100}`, 다크 oklch(0.174 0.006 286))이고 위쪽 여백은 24px 이다. 글 아래로 높이 160px 의 띠가 그 회색에서 투명으로 사라지며, 띠를 없애면(`bottomGradient="none"`) 아래 여백이 24px 이 된다 [src:17]. 글자의 크기와 색은 TDS 가 정하지 않는다. 13px `{colors.grey-600}` 과 좌우 여백 24px 은 이 문서가 정한 값이다.

**list-footer** 는 목록 끝의 "더 보기" 행이다. 최소 높이 59px, 좌우 여백 24px 이고 글자는 가운데에 17px Medium `{colors.blue-500}` 로 놓인다. 위쪽에 구분선이 가로로 꽉 차게 그어진다(`border` 로 왼쪽 24px 을 비우거나 없앨 수 있다). 아이콘은 기본이 없고, 주면 글자 뒤에 같은 파랑으로 붙는다 [src:17]. 누르는 동안 내용이 `rapid` 로 0.96배로 줄고 가운데에서 `{colors.grey-100}`(다크는 `{colors.dark-grey-opacity-50}` 과 값이 같은 옅은 흰색) 번짐이 퍼진다 [src:17].

### result · text-button · icon-button · tab · navigation

result는 성공/실패 종료 화면 — 중앙 정렬된 원형 아이콘(성공은 success 색인 `{colors.green-500}`이 아니라 브랜드 색 `{colors.blue-500}` 원 + 흰 체크, 토스 송금 완료 화면 기준 [src:20]) + 타이틀 + 보조 카피 + yellow-faced 일러스트 anchor로 구성된다. 그 완료 화면에는 일러스트가 없다. TDS 의 `Result` 는 그림 자리(`figure`)를 비워 둘 뿐 원형 아이콘이나 일러스트를 정하지 않으므로 [src:17], 다른 결과 화면에도 원형 아이콘을 두는 것과 일러스트를 두는 것은 이 문서가 정한 규칙이다. text-button은 배경과 보더 없이 글자만 둔 액션이다. 글자는 13px, 15px, 17px(Medium), 20px(Semibold), 22px, 28px(Bold) 여섯 크기이고, 글자색의 기본은 `{colors.grey-600}` 이며, 비활성이면 전체를 불투명도 0.38 로 흐린다 [src:17]. `{component.button-ghost}` 와 가깝다고 묶은 것은 이 문서가 정한 것이다(TDS 의 Button 에는 견줄 ghost 가 없다). icon-button은 24px 아이콘 둘레에 12px 여백을 둔 48px 정사각 hit-area 이고 라운드는 `{rounded.radius-m}` (12)다 [src:17]. tab은 고른 항목 아래에 2px `{colors.grey-800}` 줄(라운드 1px)이 깔리는 인라인 탭이다. 고른 글자는 Bold `{colors.grey-800}`, 나머지는 Semibold `{colors.grey-600}` 이고, 크기는 large(기본)가 17px, small 이 15px 이다. small 도 칸의 폭을 글자에 맞추면(`fluid`) 17px 이다. 줄은 `quick` 으로 옮겨 가고, 탭 전체의 아래에는 헤어라인이 있다 [src:17]. floating `{component.tab-bar}`와는 다른 컴포넌트다. navigation(앱인토스)은 번들에 있는 앱인토스 전용 상단 바다. TDS 배포 코드의 상단 바는 `TopNavigation` 이고(`### top-app-bar`) 앱인토스 전용이라는 표시나 호스트를 적는 자리는 없다 [src:17]. 토스 안에서 실행 중임을 알리는 문구와 토스 심볼을 작게 두는 것은 이 문서가 정한 모양이다.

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

위 매트릭스는 번들 기준이라 공개 문서와 이름이 조금 다르다. 공개 TDS Mobile 문서는 표에 든 컴포넌트를 거의 모두 다루고, 표에 없는 `Modal`, `Highlight`, `Skeleton`, `Paragraph`, `Agreement` 도 다룬다. 표의 Chip, Tab-Bar, Navigation 은 문서에 없다 [src:5]. 오버레이는 컴포넌트뿐 아니라 `useDialog` · `useToast` · `useBottomSheet` 훅으로도 열린다 [src:5].

### Live JSX kit & Send-Money click-through

`ui_kits/mobile/Components.jsx`는 위 매트릭스 중 production 흐름에서 가장 자주 쓰이는 **7개**를 plain React 컴포넌트로 추출한다: `TopBar`(56pt 상단바), `BottomCTA`(56pt 하단 고정 액션 + 위쪽 보호 그라디언트), `TButton`(XL/L/M/S × primary/neutral/danger/ghost), `TextField`(48pt resting → focus 1.5px blue), `ListRow`(44pt 아바타 + amount 슬롯), `TabBar`(4-tab floating), `Toast`(grey-900 surface + green-500 check 아이콘). 모두 build 의존성 없이 `<script type="text/babel">`로 inline 컴파일되며, 토큰은 `colors_and_type.css`의 CSS custom property를 직접 참조한다. 괄호 안 값은 번들의 것이고, `TopBar`, `TButton`, `TextField`, `ListRow` 의 값과 `Toast` 의 바탕은 위 컴포넌트 절과 다르다. 값은 위 절을 따른다.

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
- 버튼의 기본 채움색은 파랑 `{colors.blue-500}` 이고, 그 색으로 채운 fill 버튼은 주요 액션을 강조하는 데 쓰며 [src:14], 보조 액션은 옅은 버튼(`variant="weak"`)으로 분리한다 [src:14].
- 화면 최하단 강제 액션은 `{component.bottom-cta}`로, 화면 내부 액션은 `{component.button-primary}`로 분리한다 — 두 컴포넌트의 역할이 다르다.
- 버튼 라운드는 사이즈와 페어로 운영한다 — xlarge→`{rounded.radius-xl}` (16), large→`{rounded.radius-l}` (14), medium→10, small→`{rounded.radius-s}` (8) [src:17].
- 실시간 금융 데이터(잔액·환율·차트)는 `tabular-nums`로, 강조 숫자는 `proportional-nums`로 분리한다 [src:8].
- 본문은 `{typography.body-2}` (15px / 1.5 line-height)로 기본화한다 — 한글 가독성을 위한 표준값이다.
- product 카피는 **해요체**로 작성한다 — 토스가 잘못해 발생한 에러에도 격식체가 아닌 해요체를 유지한다 [src:10].
- 에러 메시지는 "Navigating error" 원칙을 따른다 — 사용자를 멈춰 세우지 않고 다음 화면으로 안내한다 [src:10].
- 금액은 한국식 표기를 따른다 — `1,000원` 처럼 세 자리 구분 + `원` 직접 붙임(공백 없음); 퍼센트도 `12%`로 붙여쓴다.
- 미니앱 브랜드명은 한국어 표기를 우선한다 — `Toss`보다 `토스`를 권장한다 [src:6].
- 미니앱이 자체 brand 컬러를 등록할 때는 색 대비 자동 보정을 전제한다 — 기준에 못 미치는 색은 원래 색을 최대한 유지하는 선에서 바뀌므로, 등록한 hex가 그대로 렌더된다고 가정하지 않는다 [src:6].
- 아이콘의 색은 `Asset.Icon` 의 `color` 로 준다 [src:17]. SVG 안의 색을 고치거나 CSS 로 `fill` 을 덮지 않는다(이 문서가 정한 규칙).
- 버튼의 pressed state 와 disabled state 는 변형에 맞춘다 [src:17]. 채운 버튼은 검정 26% 덮개와 전체 0.30 불투명도, 옅은 버튼은 그 색의 26% 덮개와 글자만 0.30 불투명도다(`### button`). 회색으로 바꾸지 않는다.

**Don't**

- 챗봇 톤("~해보세요!", "~할까요?")이나 마케팅 과장("혁신적", "최고의", "차세대")을 product 카피에 사용하지 않는다 [src:10].
- 격식체(~십시오/~합니다)를 product 카피에 사용하지 않는다 — 토스가 잘못한 에러 화면에서도 해요체를 유지한다 [src:10].
- 단정형 `-다`나 방송 헤드라인 톤을 사용하지 않는다 — 해요체가 표준이다.
- 그라디언트를 화면 바탕이나 장식 무늬로 쓰지 않는다(이 문서가 정한 규칙). TDS 가 컴포넌트 안에서 쓰는 자리의 예는 `## Shapes`에 있다.
- 화면, 카드, 버튼의 모서리에 squircle 을 쓰지 않는다(이 문서가 정한 규칙) — squircle 은 아이콘과 그림을 담는 틀에 쓰고 [src:17], 그 밖의 모서리는 `{rounded.*}` 와 컴포넌트 절에 적은 값에서 고른다.
- 2px 장식용 보더, 컬러 left-rail accent 카드를 사용하지 않는다(이 문서가 정한 규칙) — 기본 보더는 1px `{colors.grey-200}` 헤어라인이다.
- 화면을 기다리는 자리에 점 셋을 쓰지 않는다. 점 셋은 버튼 안의 로딩에만 쓰고, 화면은 도는 원호(Loader), 들어올 내용의 자리는 스켈레톤으로 보인다 [src:17].
- parallax를 쓰지 않는다(이 문서가 정한 규칙). 지속 시간과 이징을 새로 짓지 말고 `### Motion`의 스프링과 베지어, 그 대체 값에서 고른다.
- inner shadow를 사용하지 않는다 — 버튼의 pressed state 는 버튼 위에 얹는 덮개이지 shadow가 아니다.
- 이모지를 product 카피에 inline으로 사용하지 않는다 — "emoji" 컨텐츠는 큐레이트된 `{component.asset}` 일러스트 세트로 다뤄지고, 텍스트 punctuation으로 쓰이지 않는다(이 문서가 정한 규칙). 사용자가 쓴 글에 섞인 이모지와 피드 카드 반응 줄의 표식(`♥`, `💬`)은 카피가 아니라 이 규칙의 대상이 아니다.
- 영문 UI 라벨에 ALL CAPS, 헤딩에 `!`, 한국어 문장 중간에 em-dash를 사용하지 않는다; "여기를 눌러주세요" 같은 디렉티브 라벨은 금지된다 — 버튼은 일어날 일을 직접 말한다(`송금하기`, `다음`, `시작하기`).
- 토스의 금융 제품 도메인(송금·결제·계좌·증권 흐름, 미니앱을 토스 앱 안에서 띄우는 구조, `Send-Money Flow` 같은 화면 시퀀스)을 성격이 다른 제품에 그대로 이식하지 않는다 — TDS에서 차용할 것은 시각 언어(블루 강조색 운용·공격적 라운드 ladder·해요체 카피 운용·tabular 숫자 분리)이지 토스의 금융 서비스 개념이 아니다; 미니앱조차 토스 하단 네비게이션 복제와 브랜드 혼동이 금지된다 [src:6].

## Responsive Behavior

TDS 의 공개 문서로는 TDS Mobile [src:5] 과 앱인토스 TDS 컴포넌트 목록 [src:9] 이 있다. 데스크톱 surface는 부수적이며 모바일 인터랙션 패턴을 그대로 옮기지 않는다. README에 명시된 정책 — "토스는 모바일에서 다중 컬럼 레이아웃을 거의 사용하지 않는다".

### Breakpoints

공식 breakpoint 토큰 표는 핸드오프 번들에서 별도로 surface되지 않았다 — 아래는 모바일 화면을 기준으로 둔 권장 분기점이며 토스 공식 토큰은 아니다.

| Name | Width | Key Changes |
|---|---|---|
| Mobile | ≤ 640px | 기본 환경 — `{component.bottom-cta}`로 화면 최하단 액션, `{component.bottom-sheet}`를 dialog 기본 대체로 사용(이 문서가 정한 규칙) |
| Tablet | 641–1023px | 단일 컬럼 유지 권장 — 토스는 모바일에서 multi-column을 거의 사용하지 않는 정책을 가짐 |
| Desktop | ≥ 1024px | 부수적 surface — 별도 위계 재설계 권장 |

### Touch Targets

인터랙티브 표면은 **최소 44×44px** hit area를 둔다(이 문서가 정한 규칙). `{component.button}` 의 medium(38)과 small(32), `{component.chip}`, switch, checkbox 처럼 보이는 상자가 그보다 작은 컨트롤은 누르는 영역을 상자 밖으로 넓힌다. TDS 의 Chip 도 보이는 높이와 별개로 누르는 영역의 높이를 44px 이상으로 둔다 [src:17]. `{component.list-row}`는 한 줄 전체가 hit area이고, `{component.bottom-cta}`는 56pt 높이로 한 손 엄지 도달성을 최적화한다.

### Collapsing Strategy

- **Dialog → BottomSheet**: 모바일에서는 `{component.dialog}` 대신 `{component.bottom-sheet}`를 1차로 사용한다(이 문서가 정한 규칙).
- **Menu over BottomSheet**: 선택지가 짧으면 `{component.menu}`를 trigger 근처에 펼친다 — 하단 sheet로 떨어뜨리지 않는다 (시각 거리 최적화 정책) [src:4].
- **BottomCTA**: 화면 최하단에 safe-area inset을 고려한 고정 액션 영역으로 운용한다.
- **Single column**: 모바일·태블릿 모두 단일 컬럼 유지를 권장한다.

### Image Behavior

토스 시스템은 `{component.asset}`을 통해 일러스트·아이콘을 일관된 컨테이너 안에서 노출한다. chrome에는 full-bleed 사진이 사용되지 않으며, 일러스트 자산은 `{colors.yellow-500}` body의 평면 톤을 유지한다.

## Known Gaps

- **시맨틱 토큰의 이름과 대응** — 토스의 컬러 시스템 글은 시맨틱 토큰을 Target·Role·Variant 규약으로 짓는다고만 밝히고(`fill-brand`는 이름 예시다) 토큰 목록이나 팔레트 대응은 싣지 않았다 [src:3]. 같은 글의 빌드 오류 로그 스크린샷에 `text-on-fill`·`text-on-fill-brand`가 정의되지 않은 `color.base.static-white`를 참조하는 모습이 비치지만 [src:3], 역할 계층을 정의한 발행물이 아니고 가리키는 대상도 발행 팔레트에 없다. `@toss/tds-colors`가 팔레트 밖에서 이름으로 싣는 색은 adaptive 배경·선 역할과 `tds` 컴포넌트 토큰(`tToastBackground` 등, 테마별 hex·rgba·그라디언트 값)이다 [src:12]. 텍스트·채움·보더 역할은 이름 일부가 글 스크린샷에 비치지만 목록과 팔레트 대응은 공개되지 않았다. 컴포넌트 토큰은 역할 계층이 아니라 싣지 않는다. 그래서 본 문서는 그런 역할을 참조 행으로 싣지 않고, 컴포넌트 설명에서 팔레트 토큰을 직접 가리킨다. 핸드오프 번들의 `colors_and_type.css`가 내던 `--tds-fg-*`·`--tds-bg-*`·`--tds-line-*`·`--tds-press-overlay` 변수 이름(번들을 들여올 때 본문에 기록된 목록이다)은 토스 배포물에 없는 번들 고유 이름이라 싣지 않는다. 프리뷰는 이와 별개로 `--tds-fill-*`·`--tds-fg-*`·`--tds-border-*`·`--tds-overlay-*` 역할 변수를 내부 CSS 변수로 쓰는데, 이 이름들도 토스 배포물에 없어 싣지 않는다.
- **다크 모드 역할 대응** — 다크 팔레트는 `@toss/tds-colors`의 `colors.dark.css`가 발행하며 [src:12], 본 문서는 라이트 쪽에 실은 발행 단계를 모두 `dark-` 토큰으로 옮겼다. `grey-150`(이 문서가 정한 값)과 번들 고유 이름의 알파 토큰(`fg-tertiary` 등. 다크 값을 TDS 에서 확인한 `bg-overlay` 와 `press-overlay` 는 빼고)은 발행된 다크 짝이 없어, 프리뷰가 그중 쓰는 값은 여전히 라이트 값에서 파생한 것이다. 발행 역할 가운데 다크 `greyBackground`의 값 oklch(0.174 0.006 286)은 다크 grey 단계가 아니어서 `dark-` 참조 행을 두지 않는다 [src:12].
- **다크 모드 텍스트 대비** — `colors.dark.css`의 `blue500`·`red500`을 다크 표면 위 본문 크기 텍스트로 쓰면 WCAG 4.5:1에 못 미친다. 프리뷰에서 잰 값으로 `dark-blue-500` 텍스트는 `dark-blue-50` 위 3.84:1, `dark-grey-100` 위 3.87:1이고, `dark-red-500` 텍스트는 `dark-grey-100` 위 3.69:1이다. 토스가 다크 텍스트에 어느 step을 쓰는지는 시맨틱 다크 alias가 공개되지 않아 확인하지 못했으므로, 본 문서와 프리뷰는 발행값을 그대로 둔다.
- **버튼과 입력 컨트롤의 텍스트 대비** — TDS 의 값을 그대로 쓰면 WCAG 4.5:1 에 못 미치는 글자가 있다. 프리뷰의 카드 바탕(라이트 `white`, 다크 `dark-grey-100`)에서 잰 값으로, 채운 primary 와 danger 버튼은 두 테마 모두 3.72:1 과 3.71:1 이다. 라이트에서는 옅은 primary 와 danger 버튼 3.98:1, segmented-control 의 미선택 라벨 4.19:1, 입력창과 검색창의 placeholder 2.91:1 과 2.76:1 이고, 입력창의 포커스 라벨과 오류 글자는 4.50:1 로 재어진 경계값이다(발행 hex 로 계산하면 4.49:1). 다크에서는 옅은 primary 버튼 3.62:1, 옅은 danger 버튼 3.93:1, segmented-control 의 미선택 라벨 3.88:1, 입력창의 포커스 라벨과 오류 글자 3.07:1, 입력창과 검색창의 placeholder 3.02:1 과 2.57:1 이다. 토스가 배포한 값이라 고치지 않고 낮다는 것만 적는다.
- **목록과 콘텐츠, 떠 있는 화면의 텍스트 대비** — 여기도 TDS 의 값을 그대로 쓰면 WCAG 4.5:1 에 못 미치는 글자가 있다. 프리뷰에서 잰 값이다. 라이트에서는 옅은 배지의 초록 3.28:1, 빨강 4.27:1, 파랑 4.49:1(경계값), 흰 바탕의 `blue-500` 글자(펼친 board-row 의 제목, list-footer, 메뉴의 고른 항목, 버튼 하나짜리 대화상자의 버튼) 3.72:1, bar-chart 의 칠하지 않은 막대의 값과 메뉴 머리글 3.04:1, bottom-info 4.19:1, 아래쪽 토스트의 흰 글자 3.04:1 이다. 다크에서는 옅은 배지의 파랑 3.56:1, 빨강 3.87:1, 메뉴 머리글 3.65:1, 메뉴의 고른 항목 4.11:1, 대화상자의 버튼 3.72:1 이고, 옅은 배지의 초록 4.57:1 과 bar-chart 의 칠하지 않은 막대의 값 4.44:1 은 경계값이다. 내 말풍선의 흰 글자는 두 테마 모두 3.72:1 이다. 토스가 배포한 값이라 고치지 않고 낮다는 것만 적는다.
- **전체 컬러 step ladder** — `@toss/tds-colors`는 blue, grey, green, red, orange, yellow, purple, teal 을 각각 50~900 단계로 발행한다 [src:12]. 본 문서는 번들이 쓰던 단계와 TDS 컴포넌트에 필요한 단계만 싣고, 나머지(예: `blue100`, `green50`, purple과 teal 전부)는 옮기지 않았다.
- **철회된 부재 주장 2건 (2026-09-24)** — 「토큰 패키지도 값 표도 공개되지 않았다」(`## Colors` 이전 감사 메모)와 「나머지 hue별 step은 surface되지 않았다」(위 step ladder 항목의 이전 문구)는 번들 기준으로만 참이었다. 토스는 `@toss/tds-colors`로 라이트·다크 팔레트 값과 각 hue의 50~900 step을 발행한다 [src:12]. 위 시맨틱 토큰 항목의 공백은 철회 대상이 아니다 — 그 패키지는 팔레트(hex), adaptive 배경·선·불투명도 값(hex·rgba), `tds` 컴포넌트 토큰(hex·rgba·그라디언트)을 모두 테마별 값으로 싣고, 시맨틱 토큰이 테마별로 어느 base step을 참조하는지는 싣지 않는다.
- **Toss Product Sans 이용 조건** — TPS를 다른 서비스에서 써도 된다는 공개 이용 조건은 찾지 못했고(2026-12-01 조회), 글꼴 파일에는 Viva Republica의 "All rights reserved" 저작권 표기가 있다(`## Typography`). 본 카탈로그를 적용하는 host 앱은 이용 허락을 따로 확인하지 않았다면 Pretendard를 불러와 substitute한다. 이때 글리프 디테일(특수문자 디자인, fixed-width 숫자)과 글자 너비에서 차이가 발생할 수 있다.
- **Token Studio 빌드 산출물 포맷** — 토큰은 Token Studio → GitHub PR → 플랫폼별 코드 자동 생성을 거치며 출력은 RGB/RGBA 포맷이다 [src:3]. 본 카탈로그는 OKLCH로 변환해 표기하나, 자동 생성 산출물의 정확한 포맷·툴체인 디테일은 공개되지 않았다.
- **공식 breakpoint 토큰** — 앱인토스 TDS 컴포넌트 목록 [src:9] 에는 breakpoint 토큰이 없다. 본 문서의 Responsive Behavior 분기점은 권장값이며 토스 공식 토큰이 아니다.

## References

1. https://toss.tech — Toss Tech 블로그 인덱스.
2. https://toss.tech/article/toss-design-system — TDS 디자인 시스템 개요. LEGO-block 비유, 2,000명 메이커 전제, 3-pillar 개선 모델.
3. https://toss.tech/article/tds-color-system-update — TDS 컬러 시스템 OKLCH 마이그레이션, 4계층 토큰 구조(Target/Role/Variant/Level), base/semantic/component 명명.
4. https://toss.tech/article/tds-component-making — 컴포넌트 설계 방법론. Menu 컴포넌트 10일 A/B 테스트, "Will people use this well? Will metrics improve?" 검증 원칙.
5. https://tossmini-docs.toss.im/tds-mobile/ — TDS Mobile 문서. foundation 과 컴포넌트 문서 전반, `useDialog`/`useToast`/`useBottomSheet` 훅.
6. https://developers-apps-in-toss.toss.im/design/consumer-ux-guide — 앱인토스 UI/UX 가이드(구 미니앱 브랜딩 가이드 — 옛 `/design/miniapp-branding-guide.html`은 `/design`으로 리다이렉트된다). `brand.primaryColor: #3182F6` 입력 예시, 브랜드 컬러 대비 자동 보정 정책, 한국어 표기 권장, 탭바 형태 규칙. 같은 경로에 `.md`를 붙이면 마크다운 사본이 나온다.
7. https://github.com/toss/tossface — Tossface 이모지 폰트 공식 레포. Unicode 14.0 전체 셋, TTF/OTF/WOFF/WOFF2. 웹용 스타일시트(`dist/tossface.css`)의 `unicode-range` 에 글자 범위가 있다.
8. https://toss.im/tossfeed/article/beginning-of-tps — Toss Product Sans 개발기. 산돌 공동 제작, 7 weight, 한글 11,172자 완성형, tabular/proportional 숫자 분리, 디자인 3대 기준.
9. https://developers-apps-in-toss.toss.im/design/components.html — 앱인토스 TDS 컴포넌트 목록 (Badge, Border, BottomCTA, Button, Asset, ListRow, ListHeader, Navigation, Paragraph, Tab, Top).
10. https://toss.tech/article/introducing-toss-error-message-system — Toss 에러 메시지 시스템. Navigating error 원칙, 해요체 채택 의사결정, 개발자 라이브러리 + 디자이너 Framering.
11. https://toss.im — 토스 공식 홈페이지. 슬로건·카피·비주얼 톤 보조 출처.
12. https://www.npmjs.com/package/@toss/tds-colors — TDS 색 토큰 npm 패키지. `colors.light.css`·`colors.dark.css`가 `--adaptive*` 커스텀 프로퍼티로 팔레트 hex를 싣는다(blue·grey·green·red·orange·yellow·purple·teal 각 50~900). 같은 파일이 adaptive 배경·선 역할(`background`·`greyBackground`·`layeredBackground`·`floatBackground`·`dimmedBackground`·`hairlineBorder` 등)과 불투명도 계열(`greyOpacity*`·`opacity*`)도 테마별 리터럴로 싣는다 — 불투명 색은 hex, 불투명도가 있는 색은 rgba 다. JS 모듈은 같은 값에 더해 `tds` 컴포넌트 토큰(`tToastBackground` 등, 테마별 hex·rgba·그라디언트 값)을 싣는다. 시맨틱 토큰이 테마별로 어느 팔레트 단계를 가리키는지는 싣지 않는다.
13. https://tossmini-docs.toss.im/tds-mobile/foundation/colors/ — TDS Mobile Colors 문서. `@toss/tds-colors` 사용법과 기본·배경 색상 팔레트를 이름과 hex로 보여 준다. 배경 색상 견본은 `greyBackground`의 라이트 값을 hex가 아니라 `lightThemeGrey100`으로 적는다.
14. https://tossmini-docs.toss.im/tds-mobile/components/button/ — TDS Mobile Button 문서. variant 별 쓰임(fill 과 weak)을 설명한다.
15. https://play.google.com/store/apps/details?id=viva.republica.toss — 토스 앱의 구글 플레이 스토어 등록 페이지. 앱 설명에 서비스 정의가 있다.
16. https://toss.im/tossface/copyright — 토스페이스 저작권 안내와 라이선스 전문. 누구나 무료로 쓸 수 있다는 조건, 금지 행위, 출처 표시 요청과 그 예, 원본의 재배포 조건을 싣는다.
17. https://www.npmjs.com/package/@toss/tds-mobile/v/2.5.1 — TDS Mobile 컴포넌트 npm 패키지(2.5.1). 컴포넌트의 크기, 색, 눌림, 글자의 크기와 줄 높이와 굵기, 글꼴 목록, 스프링, 베지어, 그림자, 로딩 표시가 배포 코드에 있다.
18. https://tossmini-docs.toss.im/tds-mobile/components/Keypad/number-keypad/ — TDS Mobile Number Keypad 문서. 키 배치와 속성을 설명하고 실제 컴포넌트를 렌더해 보여 준다.
19. https://tossmini-docs.toss.im/tds-react-native/components/keypad/ — TDS React Native NumberKeypad 문서. 금액 입력과 PIN 입력이라는 쓰임과 예제 코드를 싣는다.
20. https://developers-apps-in-toss.toss.im/guide/transfer — 앱인토스 송금 가이드. 토스 송금의 확인 화면과 완료 화면 그림을 싣는다.
21. https://mobbin.com/explore/screens/c2f8f217-d509-4b2c-9298-75215838634c — Mobbin이 모은 토스 iOS 앱의 송금 금액 입력 화면. 토스가 발행한 자료가 아니고 캡처 날짜가 적혀 있지 않다.
