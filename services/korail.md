---
name: 코레일
slug: korail
category: mobility
last_updated: "2027-01-02"
created_at: "2026-12-24"
lang: ko
logo: https://getdesign.kr/logos/korail.webp
colors:
  ## CI 전용 색상 (CI 안내서 발행)
  primary: "{colors.ci-korail-blue}"
  ci-korail-blue: oklch(0.473 0.149 254)   # 대표색. CI 이름 Korail Blue, 발행값 #005BAC. 수집한 화면에서는 관측되지 않음
  ci-korail-light-blue: oklch(0.712 0.137 226)   # CI 이름 Korail Light Blue, 발행값 #00B2E3
  ci-korail-gray: oklch(0.570 0.005 286)   # CI 이름 Korail Gray, 발행값 #77777A
  ## 구역 색 (배포 CSS 관측)
  korail-ticket-primary: oklch(0.605 0.117 229)   # 승차권예매 구역의 활성 탭, 제목 띠. 관측값 #078EB9
  korail-tour-primary: oklch(0.648 0.112 188)   # 기차여행 구역의 활성 탭, 제목 띠, 조회 버튼. 관측값 #03A49B
  ## 파랑 눈금 (배포 CSS 관측)
  korail-blue-300: oklch(0.339 0.097 253)   # 선언만 확인. 관측값 #063868
  korail-blue-400: oklch(0.451 0.120 252)   # 선언만 확인. 관측값 #155795
  korail-blue: oklch(0.453 0.149 255)   # 조회 버튼, 채움 버튼, 선택된 칩과 쪽 번호. 배포값 #0054A6, CI 의 Korail Blue 와 다른 값
  korail-blue-600: oklch(0.533 0.151 253)   # 채움 버튼 hover. 관측값 #1A6DC1
  korail-blue-700: oklch(0.686 0.103 249)   # 선언만 확인. 관측값 #669FD7
  korail-blue-800: oklch(0.776 0.059 249)   # 선언만 확인. 관측값 #99BADB
  korail-blue-850: oklch(0.906 0.031 259)   # 하단 고정 예약 띠. 관측값 #D4E1F5
  korail-blue-900: oklch(0.955 0.022 248)   # 텍스트 입력창 바탕, 흰 버튼과 셀렉트의 hover 바탕. 관측값 #E5F2FF
  korail-blue-1000: oklch(0.971 0.005 275)   # 표 머리, 조회 패널, 승차권 카드의 열차 정보 줄. 관측값 #F4F5F9
  korail-blue-1050: oklch(0.983 0.009 248)   # 선언만 확인. 관측값 #F5FAFF
  korail-blue-1100: oklch(0.976 0.002 248)   # 선언만 확인. 관측값 #F6F7F8
  korail-blue-1200: oklch(0.988 0.003 265)   # 선언만 확인. 관측값 #FAFBFD
  ## 회색 눈금 (배포 CSS 관측)
  korail-gray-100: oklch(0.232 0.004 286)   # 경로 버튼, 승차권예매의 쪽 번호 글자. 관측값 #1D1D1F
  korail-gray-200: oklch(0.252 0.000 0)   # 비활성 라디오 라벨의 글자와 같은 값. 관측값 #222222
  korail-gray-300: oklch(0.321 0.000 0)   # 선언만 확인. 관측값 #333333
  korail-gray-400: oklch(0.387 0.000 0)   # 선언만 확인. 관측값 #444444
  korail-gray-500: oklch(0.450 0.000 0)   # 메인 공지의 머리선과 날짜. 관측값 #555555
  korail-gray-600: oklch(0.510 0.000 0)   # 목록과 표 윗선, hover 테두리, 회색 채움 버튼. 관측값 #666666
  korail-gray-700: oklch(0.566 0.000 0)   # 날짜, 보조 설명. 관측값 #767676
  korail-gray-800: oklch(0.627 0.000 0)   # 선언만 확인. 관측값 #888888
  korail-gray-900: oklch(0.683 0.000 0)   # 비활성 좌석 글자. 관측값 #999999
  korail-gray-1000: oklch(0.738 0.000 0)   # 비활성 버튼 글자. 관측값 #AAAAAA
  korail-gray-1100: oklch(0.792 0.000 0)   # 입력창, 셀렉트, 흰 알약의 테두리. 관측값 #BBBBBB
  korail-gray-1200: oklch(0.845 0.000 0)   # 할인상품 카드와 안내 탭 테두리. 관측값 #CCCCCC
  korail-gray-1300: oklch(0.898 0.000 0)   # 목록과 표의 줄, 비활성 버튼 테두리. 관측값 #DDDDDD
  korail-gray-1400: oklch(0.949 0.000 0)   # 비활성 바탕. 관측값 #EEEEEE
  korail-gray-1450: oklch(0.961 0.000 0)   # 안내 상자 바탕. 관측값 #F2F2F2
  korail-gray-1480: oklch(0.970 0.000 0)   # 자주찾는 질문의 답변 바탕. 관측값 #F5F5F5
  ## 강조색 (배포 CSS 관측)
  korail-orange-500: oklch(0.681 0.181 49)   # 공지 배지, 총 개수 배지, 특가 승차권 머리띠. 관측값 #EE6E0B
  korail-yellow-500: oklch(0.668 0.148 66)   # 상품 종류 글자, 마이페이지 카드 표식. 관측값 #D07F00
  korail-yellow-900: oklch(0.983 0.028 96)   # 열차 조회 목록의 인접역 줄 바탕. 관측값 #FFFAE5
  korail-red-500: oklch(0.597 0.243 29)   # 가격 글자, N카드 승차권 머리띠. 관측값 #EE060B
  korail-red-900: oklch(0.965 0.019 50)   # 매진 임박 요금 칸 바탕. 관측값 #FFF0E8
  korail-green-500: oklch(0.614 0.157 153)   # 제목 옆 표지, 관광열차 이름. 관측값 #0C9E53
  korail-green-700: oklch(0.772 0.155 134)   # 선언만 확인. 관측값 #8ACA5E
  ## 막 (배포 CSS 관측)
  background-shadow-normal: oklch(0.000 0.000 0 / 50%)   # 모달 뒤 막
  ## 바탕과 글자 (이름은 카탈로그가 값대로 부른 것)
  white: oklch(1.000 0.000 0)   # 화면 바탕, 채움 위 글자. 관측값 #FFFFFF
  black: oklch(0.000 0.000 0)   # 기본 글자. 관측값 #000000
fonts:
  font-sans: '"Noto Sans KR", arial, sans-serif'   # 예매, 기차여행, 영문 메인의 본문과 제목
font-sans-src: https://cdn.jsdelivr.net/npm/@fontsource/noto-sans-kr@5.2.9/index.css
typography:
  ## 두 구역 공통 (1440 폭)
  page-title:
    fontFamily: '"Noto Sans KR", arial, sans-serif'
    fontSize: 32px
    fontWeight: 700
    lineHeight: 1.375
    letterSpacing: -0.05em
  subtitle:   # 700 은 열차 조회의 제목. 공지사항의 제목은 600 으로 관측
    fontFamily: '"Noto Sans KR", arial, sans-serif'
    fontSize: 20px
    fontWeight: 700
    lineHeight: 1.375
    letterSpacing: -0.05em
  body:   # 지정한 Noto Sans KR 의 글꼴 파일이 불려 온 기록은 없음
    fontFamily: '"Noto Sans KR", arial, sans-serif'
    fontSize: 18px
    fontWeight: 400
    lineHeight: 1.375
    letterSpacing: -0.05em
  paragraph:
    fontFamily: '"Noto Sans KR", arial, sans-serif'
    fontSize: 18px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: -0.05em
  footer-link:
    fontFamily: '"Noto Sans KR", arial, sans-serif'
    fontSize: 14px
    fontWeight: 500
    lineHeight: 1.5714
    letterSpacing: -0.05em
  copyright:
    fontFamily: '"Noto Sans KR", arial, sans-serif'
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.8462
    letterSpacing: -0.05em
  ## 버튼, 입력, 배지 (1440 폭)
  button-lookup:
    fontFamily: '"Noto Sans KR", arial, sans-serif'
    fontSize: 21.9996px
    fontWeight: 600
    letterSpacing: -0.05em
  button-large:
    fontFamily: '"Noto Sans KR", arial, sans-serif'
    fontSize: 19.9998px
    fontWeight: 600
    letterSpacing: -0.05em
  button:
    fontFamily: '"Noto Sans KR", arial, sans-serif'
    fontSize: 18px
    fontWeight: 600
    lineHeight: 1.375
    letterSpacing: -0.05em
  station-input:
    fontFamily: '"Noto Sans KR", arial, sans-serif'
    fontSize: 21.9996px
    fontWeight: 700
    letterSpacing: -0.05em
  badge:
    fontFamily: '"Noto Sans KR", arial, sans-serif'
    fontSize: 15.9984px
    fontWeight: 600
    letterSpacing: -0.05em
  ## 승차권예매 구역 (1440 폭)
  ticket-section-title:
    fontFamily: '"Noto Sans KR", arial, sans-serif'
    fontSize: 27.999px
    fontWeight: 700
    lineHeight: 1.375
    letterSpacing: -0.05em
  ticket-card-title:
    fontFamily: '"Noto Sans KR", arial, sans-serif'
    fontSize: 23.9994px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: -0.05em
  ticket-menu:
    fontFamily: '"Noto Sans KR", arial, sans-serif'
    fontSize: 22px
    fontWeight: 600
    lineHeight: 1.375
    letterSpacing: -0.05em
  ## 기차여행 구역 (1440 폭)
  tour-section-title:
    fontFamily: '"Noto Sans KR", arial, sans-serif'
    fontSize: 36px
    fontWeight: 800
    lineHeight: 1
    letterSpacing: -0.05em
  tour-subtitle:
    fontFamily: '"Noto Sans KR", arial, sans-serif'
    fontSize: 23.9994px
    fontWeight: 700
    lineHeight: 1.375
    letterSpacing: -0.05em
  tour-menu:
    fontFamily: '"Noto Sans KR", arial, sans-serif'
    fontSize: 20px
    fontWeight: 600
    lineHeight: 1.375
    letterSpacing: -0.05em
  tour-price:
    fontFamily: '"Noto Sans KR", arial, sans-serif'
    fontSize: 19.9998px
    fontWeight: 700
    lineHeight: 1.5
    letterSpacing: -0.05em
  tour-product-type:
    fontFamily: '"Noto Sans KR", arial, sans-serif'
    fontSize: 15.9984px
    fontWeight: 700
    lineHeight: 1.5
    letterSpacing: -0.05em
spacing:
  ## 눈금 (이름의 숫자가 곧 px)
  spacing-0: 0px
  spacing-2: 2px
  spacing-4: 4px
  spacing-6: 6px
  spacing-8: 8px
  spacing-10: 10px
  spacing-12: 12px
  spacing-14: 14px
  spacing-16: 16px
  spacing-18: 18px
  spacing-20: 20px
  spacing-24: 24px
  spacing-28: 28px
  spacing-32: 32px
  spacing-36: 36px
  spacing-40: 40px
  spacing-42: 42px
  spacing-44: 44px
  spacing-48: 48px
  spacing-56: 56px
  spacing-64: 64px
  spacing-72: 72px
  spacing-80: 80px
  spacing-88: 88px
  spacing-96: 96px
  spacing-128: 128px
  ## 용도 간격
  spacing-side-content-desktop: 32px
  spacing-side-content-mobile: 16px
  spacing-side-content-desktop-small: 26px
  spacing-side-content-mobile-small: 18px
  spacing-up-down-content-desktop: 36px
  spacing-up-down-content-mobile: 20px
  spacing-up-down-content-desktop-small: 26px
  spacing-up-down-content-mobile-small: 18px
  spacing-side-popup-desktop: 32px
  spacing-side-popup-mobile: 24px
rounded:
  border-radius-xs: 6px   # 배지, 표지
  border-radius-sm: 8px   # 안내 상자, 드롭다운 목록, 열차 조회 목록
  border-radius-md: 16px   # 승차권 카드, 썸네일, 여행상품 카드
  border-radius-lg: 24px   # 할인상품 카드(1440), 조회 패널
  border-radius-circle: 50%   # 원형 버튼
  border-radius-full: 2048px   # 알약 버튼, 셀렉트, 입력칸
elevation:
  box-shadow-sm: 0 8px 12px -2px oklch(0.000 0.000 0 / 15%)   # 예매 메인의 할인상품 화살표, 기차여행 비주얼 탭
  box-shadow-sm-md: 0 4px 16px -4px oklch(0.000 0.000 0 / 50%)   # 레이어 팝업
  box-shadow-md: 0 0 0 oklch(0.000 0.000 0 / 24%), 0 0 0 oklch(0.000 0.000 0 / 20%), 0 4px 4px oklch(0.000 0.000 0 / 16%)   # 마이페이지 카드, 기차여행 예매 카드, 예매 슬라이드 목록
  box-shadow-lg: 0 16px 24px -8px oklch(0.000 0.000 0 / 50%)   # 전체 메뉴 모달
  box-shadow-bottom-bar-blue: 0 -4px 12px 0px oklch(0.320 0.054 234 / 15%)   # 루트 선언만 확인
  text-shadow-md: 0 3px 6px oklch(0.000 0.000 0 / 50%)   # 글자 그림자. 제목 띠와 768px 이하 경로 줄의 흰 글자
components:
  button-lookup:
    backgroundColor: "{colors.korail-blue}"
    textColor: "{colors.white}"
    typography: "{typography.button-lookup}"
    rounded: "{rounded.border-radius-full}"
  button-lookup-hover:
    backgroundColor: "{colors.korail-blue-600}"
  button-lookup-ticket-main:
    backgroundColor: "{colors.white}"
    textColor: "{colors.korail-ticket-primary}"
    rounded: "{rounded.border-radius-full}"
    width: 170px
  button-lookup-tour:
    backgroundColor: "{colors.korail-tour-primary}"
    textColor: "{colors.white}"
    rounded: "{rounded.border-radius-full}"
  button-lookup-english:
    backgroundColor: "{colors.white}"
    textColor: "{colors.korail-blue}"
    rounded: "{rounded.border-radius-full}"
    width: 150px
    height: 43px
  button-intro-search:
    backgroundColor: "{colors.korail-blue}"
    textColor: "{colors.white}"
    rounded: 100px
    width: 190px
    height: 80px
  button-fill:
    backgroundColor: "{colors.korail-blue}"
    textColor: "{colors.white}"
    typography: "{typography.button-large}"
    rounded: "{rounded.border-radius-full}"
  button-fill-hover:
    backgroundColor: "{colors.korail-blue-600}"
  button-outline:
    backgroundColor: "{colors.white}"
    textColor: "{colors.korail-blue}"
    typography: "{typography.button}"
    rounded: "{rounded.border-radius-full}"
    height: 41px
  button-outline-hover:
    backgroundColor: "{colors.korail-blue-900}"
  button-white:
    backgroundColor: "{colors.white}"
    textColor: "{colors.black}"
    typography: "{typography.button}"
    rounded: "{rounded.border-radius-full}"
    height: 41px
  button-white-hover:
    backgroundColor: "{colors.korail-blue-900}"
  button-gray-fill:
    backgroundColor: "{colors.korail-gray-600}"
    textColor: "{colors.white}"
  button-disabled:
    backgroundColor: "{colors.korail-gray-1400}"
    textColor: "{colors.korail-gray-1000}"
  button-arrow:
    rounded: "{rounded.border-radius-circle}"
    size: 36px
  button-arrow-hover:
    backgroundColor: "{colors.korail-blue-900}"
  button-text:
    textColor: "{colors.korail-blue}"
  reserve-bar:
    backgroundColor: "{colors.korail-blue-850}"
  station-input:
    backgroundColor: "{colors.white}"
    typography: "{typography.station-input}"
    rounded: "{rounded.border-radius-full}"
    width: 350px
    height: 52px
  station-input-hover:
    backgroundColor: "{colors.korail-blue-900}"
  station-swap:
    backgroundColor: "{colors.white}"
    size: 2.2222em
  text-input:
    backgroundColor: "{colors.korail-blue-900}"
  text-input-disabled:
    backgroundColor: "{colors.korail-gray-1400}"
  search-input:
    height: 50px
  underline-field:
    rounded: 0px
    height: 38px
  select:
    rounded: "{rounded.border-radius-full}"
    width: 145px
    height: 37px
  select-hover:
    backgroundColor: "{colors.korail-blue-900}"
  option-list:
    rounded: "{rounded.border-radius-sm}"
  option-list-item-hover:
    backgroundColor: "{colors.korail-blue}"
    textColor: "{colors.white}"
  checkbox:
    size: 24px
  service-tab:
    backgroundColor: "{colors.white}"
    height: 40px
  service-tab-active-ticket:
    backgroundColor: "{colors.korail-ticket-primary}"
    textColor: "{colors.white}"
  service-tab-active-tour:
    backgroundColor: "{colors.korail-tour-primary}"
    textColor: "{colors.white}"
  menu-band:
    textColor: "{colors.white}"
    typography: "{typography.ticket-menu}"
    height: 100px
  title-band-ticket:
    backgroundColor: "{colors.korail-ticket-primary}"
    textColor: "{colors.white}"
    typography: "{typography.page-title}"
    height: 108px
  title-band-tour:
    backgroundColor: "{colors.korail-tour-primary}"
    textColor: "{colors.white}"
    typography: "{typography.page-title}"
    height: 108px
  breadcrumb:
    backgroundColor: "{colors.white}"
    textColor: "{colors.korail-gray-100}"
    height: 50px
  menu-modal-title:
    backgroundColor: "{colors.korail-ticket-primary}"
    textColor: "{colors.white}"
  footer:
    typography: "{typography.footer-link}"
  train-type-tab:
    textColor: "{colors.korail-gray-700}"
    rounded: "{rounded.border-radius-full}"
    height: 32px
  train-type-tab-active:
    textColor: "{colors.black}"
  station-chip:
    rounded: "{rounded.border-radius-full}"
  station-chip-selected:
    backgroundColor: "{colors.korail-blue}"
    textColor: "{colors.white}"
  payment-option:
    rounded: "{rounded.border-radius-full}"
  payment-option-active:
    textColor: "{colors.korail-blue}"
  tour-visual-tab:
    textColor: "{colors.white}"
    rounded: "{rounded.border-radius-full}"
  tour-visual-tab-selected:
    backgroundColor: "{colors.korail-tour-primary}"
    textColor: "{colors.white}"
  tour-visual-tab-hover:
    backgroundColor: "{colors.white}"
    textColor: "{colors.black}"
  tour-chip:
    textColor: "{colors.white}"
    rounded: "{rounded.border-radius-full}"
    height: 29px
  tour-chip-selected:
    backgroundColor: "{colors.korail-tour-primary}"
    textColor: "{colors.white}"
  guide-tab:
    typography: "{typography.button}"
    rounded: 0px
  guide-tab-current:
    textColor: "{colors.korail-blue}"
  notice-badge:
    backgroundColor: "{colors.korail-orange-500}"
    textColor: "{colors.white}"
    typography: "{typography.badge}"
    rounded: "{rounded.border-radius-xs}"
  flag-badge:
    backgroundColor: "{colors.korail-blue}"
    textColor: "{colors.white}"
    typography: "{typography.badge}"
    rounded: "{rounded.border-radius-sm}"
  reserve-badge:
    backgroundColor: "{colors.korail-blue}"
    textColor: "{colors.white}"
    rounded: "{rounded.border-radius-xs}"
  count-badge:
    backgroundColor: "{colors.korail-orange-500}"
    textColor: "{colors.white}"
    rounded: "{rounded.border-radius-xs}"
  region-badge:
    backgroundColor: "{colors.korail-blue}"
    textColor: "{colors.white}"
    size: 3.8888em
  lookup-band:
    textColor: "{colors.white}"
  lookup-panel:
    backgroundColor: "{colors.korail-blue-1000}"
  discount-card:
    backgroundColor: "{colors.white}"
    textColor: "{colors.korail-ticket-primary}"
    typography: "{typography.ticket-card-title}"
    rounded: "{rounded.border-radius-lg}"
    height: 198px
  tour-product-card:
    rounded: "{rounded.border-radius-md}"
  ticket-card:
    rounded: "{rounded.border-radius-md}"
  ticket-card-head:
    backgroundColor: "{colors.korail-blue}"
    textColor: "{colors.white}"
  ticket-card-head-ncard:
    backgroundColor: "{colors.korail-red-500}"
  ticket-card-head-special:
    backgroundColor: "{colors.korail-orange-500}"
  train-list:
    rounded: "{rounded.border-radius-sm}"
  fare-cell-hover:
    backgroundColor: "{colors.korail-blue-900}"
    rounded: 8px   # 배포 CSS 가 반경 토큰을 거치지 않고 맨 값으로 적는다
  fare-cell-low:
    backgroundColor: "{colors.korail-red-900}"
  fare-cell-soldout:
    backgroundColor: "{colors.korail-gray-1400}"
    textColor: "{colors.korail-gray-600}"
  info-box:
    backgroundColor: "{colors.korail-gray-1450}"
    rounded: "{rounded.border-radius-sm}"
    padding: 1.3333em
  faq-row:
    height: 74px
  faq-answer:
    backgroundColor: "{colors.korail-gray-1480}"
    typography: "{typography.paragraph}"
    padding: 1em
  table-head:
    backgroundColor: "{colors.korail-blue-1000}"
  timetable-head:
    backgroundColor: "{colors.korail-tour-primary}"
    textColor: "{colors.white}"
  timetable-row-head:
    backgroundColor: "{colors.korail-gray-1450}"
  layer-popup:
    rounded: 0px
    width: 626px
  time-option:
    backgroundColor: "{colors.white}"
    rounded: "{rounded.border-radius-full}"
  time-option-current:
    backgroundColor: "{colors.korail-blue}"
    textColor: "{colors.white}"
  time-option-disabled:
    backgroundColor: "{colors.korail-gray-1400}"
    textColor: "{colors.korail-gray-1000}"
  date-tab:
    textColor: "{colors.korail-blue}"
    rounded: "{rounded.border-radius-sm}"
  pagination:
    textColor: "{colors.korail-gray-700}"
    rounded: 0px
    size: 52px
  pagination-current:
    backgroundColor: "{colors.korail-blue}"
    textColor: "{colors.white}"
  slide-pause:
    size: 28px
  slide-dot:
    backgroundColor: "{colors.white}"
    rounded: 3px
    size: 11px
  slide-dot-current:
    backgroundColor: "{colors.white}"
    rounded: 6px   # 배포 CSS 가 반경 토큰을 거치지 않고 맨 값으로 적는다
    size: 24px
  intro-quick-menu:
    width: 400px
    height: 700px
  process-step:
    backgroundColor: "{colors.korail-blue}"
    textColor: "{colors.white}"
    rounded: 10px
    height: 40px
---

# 코레일 — design.md

코레일은 승차권예매와 기차여행 상품을 제공하는 철도 서비스이고 [src:1][src:8], 화면은 구역마다 다른 색의 제목 띠와 끝까지 둥근 알약 버튼을 쓴다 [src:2][src:8][src:10].

## Brand & Style

코레일은 한국철도공사를 부르는 이름이고, 별도 회사가 아니다. 2007년에 대외 이름을 코레일로 통일했고 2019년에 약칭을 한국철도로 정했다 [src:23]. 지금 화면에도 이름이 섞여 있다. 맨 위 사이트 탭은 한국철도, 할인상품 제목은 코레일, 로고는 KORAIL 이다 [src:1].

이 문서의 본문은 www.korail.com 의 승차권예매와 기차여행이다. 두 구역은 같은 뼈대와 같은 스타일시트를 나눠 쓰고, 맨 위 탭과 제목 띠, 조회 버튼의 색으로 지금 어느 구역인지 알린다 [src:1][src:2][src:8][src:10]. 기관 사이트(info.korail.com)와 영문 메인에서 예매 화면과 다른 점은 주로 `## Components` 끝의 표에 모았다.

첫 화면은 전폭 사진 위에 반투명 검정 메뉴 띠를 겹치고, 그 위에 조회 도구를 올린다. 예매는 반투명 청록빛 파랑 띠이고 기차여행은 흰 둥근 카드다 [src:1][src:9]. 안쪽 화면은 반대로 흰 바탕이 넓고, 색은 제목 띠와 메뉴 띠, 현재 탭에 몰린다 [src:3]. 장식보다 표를 찾는 일이 앞서는 차분하고 실무적인 인상이다. 역과 날짜를 고르는 사람이 주된 독자이고, 버튼은 알약 모양으로, 읽을 것은 가는 줄로 나눈 목록과 표로 구분된다 [src:1][src:2].

화면의 이름표는 "출발역", "인원" 같은 짧은 명사다 [src:1]. 공지 제목은 명사로 닫고 [src:5], 자주찾는 질문은 해요체 의문형으로 묻고 합쇼체로 답하는 경우가 많다 [src:6].

## Colors

대표색은 CI 안내서가 발행한 Korail Blue, 곧 `{colors.ci-korail-blue}` 다 [src:15]. 다만 이 값은 수집한 화면의 색 기록에 나오지 않는다(≈ 보드 판독, 공개 출처 없음). 화면의 조회 버튼과 채움 버튼에 칠해진 파랑은 배포 CSS 가 `--korail-blue` 라고 부르는 `{colors.korail-blue}` 이고, 두 값은 서로 다르다 [src:1]. 브랜드를 가리킬 때는 앞의 것을, 화면의 버튼을 옮길 때는 뒤의 것을 쓴다.

`korail-` 로 시작하는 이름은 배포 CSS 의 `:root` 가 정한 것이고, 공개 문서로 발행된 것은 찾지 못했다. 배포 CSS 는 색마다 값을 직접 적어, 팔레트 위에 얹힌 역할 계층은 없다 [src:1]. `ci-` 접두와 `{colors.white}`, `{colors.black}` 이라는 이름은 카탈로그가 붙였다. CI 의 보조 색상 Korail Gold 와 Korail Silver 는 별색 번호만 발행되고 웹 값이 없어 토큰으로 만들지 않았다 [src:15].

### 구역 색

두 색은 구역의 표지이지 코레일 전체의 대표색이 아니다. CSS 이름에 primary 가 들어 있어도 그렇다 [src:8].

| 구역 | 토큰 | CSS 이름 | 관측한 자리 | 출처 |
| --- | --- | --- | --- | --- |
| 승차권예매 | `{colors.korail-ticket-primary}` | `--korail-ticket-primary` | 활성 사이트 탭, 제목 띠, 주 메뉴 hover, 전체 메뉴 제목 띠, 메인 조회 띠(불투명도 85%), 할인상품 카드 이름 | [src:1] |
| 기차여행 | `{colors.korail-tour-primary}` | `--korail-tour-primary` | 활성 사이트 탭, 제목 띠, 선택된 칩, 조회 버튼, 상품 가격 | [src:8][src:10] |

예외가 둘 있다. 영문 메인의 활성 탭은 예매 색을 쓰고 [src:11], 열차 시간표의 열 머리는 구역과 상관없이 기차여행 색을 쓴다 [src:1].

### 눈금과 강조색

파랑과 회색은 대체로 번호가 커질수록 밝아진다. 다만 `{colors.korail-blue-300}` 과 `{colors.korail-blue-400}` 의 번호는 기본 `{colors.korail-blue}` 와의 밝기 순서를 뜻하지 않는다 [src:1]. 주황은 공지와 개수 배지, 빨강은 승차권 쪽의 가격 글자와 N카드 머리띠, 그 옅은 단계 `{colors.korail-red-900}` 은 매진 임박 요금 칸의 바탕, 노랑은 상품 종류, 초록은 제목 옆 표지에 쓰인다 [src:1][src:5][src:10]. 기차여행의 상품 가격은 빨강이 아니라 `{colors.korail-tour-primary}` 다 [src:8].

### 이름 없이 관측된 색

배포 화면에서 쓰이지만 CSS 이름이 없는 색이다. 역할 이름을 지어 붙이지 않고 자리와 값만 적는다.

| 자리 | 값 | 출처 |
| --- | --- | --- |
| 푸터 바탕 | `oklch(0.352 0.019 251)` | [src:2] |
| 푸터 구분선 | `oklch(0.481 0.017 264)` | [src:2] |
| 푸터 사업자 정보 글자 | `oklch(0.817 0.006 265)` | [src:2] |
| 푸터 개인정보처리방침 링크 | `oklch(0.773 0.101 255)` | [src:2] |
| 경로 줄 아래 선 | `oklch(0.802 0.011 275)` | [src:2] |
| 종합이용 가이드 구역 바탕 | `oklch(0.941 0.010 229)` | [src:1] |
| 고객센터 머리 그림 상자 | `oklch(0.924 0.023 246)` | [src:7] |
| 역명코드 표의 번호 칸 | `oklch(0.968 0.005 275)` | [src:7] |
| 기차여행 테마열차 띠 | `oklch(0.522 0.091 187)` | [src:8] |
| 기차여행 첫 슬라이드 구역 | `oklch(0.947 0.029 194)` | [src:8] |
| 기차여행 주 메뉴의 현재 항목 밑줄 | `oklch(0.785 0.166 66)` | [src:1] |
| 기차여행 바로가기 아이콘의 외곽선 | ≈ `oklch(0.452 0.004 17)` (캡처에서 추정) | [src:9] |
| 기차여행 바로가기 아이콘의 포인트 | ≈ `oklch(0.728 0.122 203)` (캡처에서 추정) | [src:9] |

### 서로 다른 파랑과 회색

같은 이름이 자리마다 다른 값을 갖는다. 어느 하나로 맞추지 않고 모두 남긴다.

| 자리 | 값 | 등급 | 출처 |
| --- | --- | --- | --- |
| CI 안내서의 Korail Blue | `oklch(0.473 0.149 254)` | 발행 | [src:15] |
| www 의 `--korail-blue` | `oklch(0.453 0.149 255)` | 관측 | [src:1] |
| 기관 사이트의 `--korail-blue` | `oklch(0.504 0.145 251)` | 관측 | [src:13] |
| 기관 사이트 웹 아이콘의 최빈색 | `oklch(0.473 0.147 253)` | 관측 | [src:24] |
| www 가로 로고 | `oklch(0.504 0.145 251)` | 관측 | [src:25] |
| CI 안내서의 Korail Gray | `oklch(0.570 0.005 286)` | 발행 | [src:15] |
| 기관 사이트의 `--korail-gray` | `oklch(0.454 0.007 275)` | 관측 | [src:13] |

## Typography

예매, 기차여행, 영문 메인은 본문과 제목 모두 `{fonts.font-sans}` 하나로 지정한다 [src:1][src:8][src:11]. 가격도 같은 스택이고, 제목용이나 숫자용 글꼴은 따로 관측되지 않았다 [src:1][src:8]. 지정은 이렇게 되어 있지만 실제로 글꼴 파일이 불려 온 기록은 없다. 공통 스타일시트의 `@font-face` 가 Noto Sans 파일을 다른 이름(`"sans-serif"`)으로 선언해 지정한 이름과 맞지 않는다 [src:1].

Noto Sans KR 은 SIL Open Font License 1.1 로 배포된다 [src:17]. 보통 굵기(400)는 frontmatter `font-sans-src` 의 주소에서 불러오고 [src:18], 나머지 굵기는 500 https://cdn.jsdelivr.net/npm/@fontsource/noto-sans-kr@5.2.9/500.css [src:19], 600 https://cdn.jsdelivr.net/npm/@fontsource/noto-sans-kr@5.2.9/600.css [src:20], 700 https://cdn.jsdelivr.net/npm/@fontsource/noto-sans-kr@5.2.9/700.css [src:21], 800 https://cdn.jsdelivr.net/npm/@fontsource/noto-sans-kr@5.2.9/800.css [src:22] 에서 불러온다. 이 주소들은 Fontsource 묶음을 jsDelivr 가 서빙하는 제3자 사본이고 코레일의 서버가 아니다.

CI 안내서에는 화면 글꼴과 별개로 두 서체가 나온다. 코레일체는 무료로 내려받아 쓸 수 있지만 판매와 유상 양도, 무단 배포가 금지된 서체이고 [src:16], 코레일2007은 본부와 부속기관 이름을 로고와 조합할 때 쓰는 서체다 [src:14]. 둘 다 수집한 화면의 글꼴로 관측되지 않았으므로 스택에 넣지 않고 불러오는 주소도 적지 않는다.

단계 이름은 카탈로그가 붙인 것이고 값은 1440 폭에서 재거나 공통 스타일시트에서 읽은 것이다. 375 폭에서는 루트 글자가 18px 에서 14px 로 줄어, 대부분의 단계가 같은 비율로 작아진다 [src:1]. 푸터 링크는 그 비율과 다르게 작아지고, 저작권 줄은 13px 그대로다 [src:1][src:2]. 제목 띠의 제목은 1024px 이하에서 24px 가 되고 768px 이하에서는 띠와 함께 숨는다 [src:1].

| 단계 | 1440 | 375 | 출처 |
| --- | --- | --- | --- |
| `{typography.page-title}` | 32px / 700 | 숨김 | [src:1][src:2][src:3] |
| `{typography.ticket-section-title}` | 27.999px / 700 | 21.777px / 700 | [src:1] |
| `{typography.ticket-card-title}` | 23.9994px / 700 | 18.6662px / 700 | [src:1] |
| `{typography.tour-section-title}` | 36px / 800 | 28px / 800 | [src:8] |
| `{typography.tour-subtitle}` | 23.9994px / 700 | 18.6662px / 700 | [src:8] |
| `{typography.station-input}` | 21.9996px / 700 | 17.1108px / 700 | [src:2] |
| `{typography.subtitle}` | 20px / 600 또는 700 | 15.5554px / 600 또는 700 | [src:5][src:2] |
| `{typography.tour-price}` | 19.9998px / 700 | 15.5554px / 700 | [src:8][src:10] |
| `{typography.tour-product-type}` | 15.9984px / 700 | 12.4432px / 700 | [src:10] |
| `{typography.body}` | 18px / 400 | 14px / 400 | [src:1] |
| `{typography.button}` | 18px / 600 | 14px / 600 | [src:6][src:4] |
| `{typography.paragraph}` | 18px / 400 | 14px / 400 | [src:7][src:6] |
| `{typography.footer-link}` | 14px / 500 | 13px / 500 | [src:2][src:1] |
| `{typography.copyright}` | 13px / 400 | 13px / 400 | [src:1] |

주 메뉴는 `{typography.ticket-menu}` 와 `{typography.tour-menu}` 로 구역마다 크기가 다르고, 1024px 이하에서는 주 메뉴를 숨긴다 [src:1][src:8]. 여행상품 이름은 `{typography.paragraph}` 와 같은 값이다 [src:10]. 기본 자간은 -0.05em 이고, 줄 높이는 기본 1.375, 문단 1.5 다 [src:1].

## Spacing

기준은 2px 배수의 px 눈금이고, 이름의 숫자가 곧 값이다. `{spacing.spacing-0}` 부터 `{spacing.spacing-128}` 까지 26단계가 배포 CSS 의 `--spacing-N` 으로 선언돼 있다. 크기용 `--sizing-N` 도 같은 규칙이며 2, 6, 42 단계만 없다 [src:1].

본문과 팝업의 여백은 이름 끝에 폭을 붙인 용도 간격이 맡는다. 본문 좌우는 `{spacing.spacing-side-content-desktop}` 에서 `{spacing.spacing-side-content-mobile}` 로, 위아래는 `{spacing.spacing-up-down-content-desktop}` 에서 `{spacing.spacing-up-down-content-mobile}` 로 준다 [src:1]. CSS 이름의 `__` 와 `--` 는 여기서 `-` 하나로 옮겼다.

버튼 안쪽 여백은 대부분 em 이라 글자와 함께 줄어든다 [src:1]. 1440 의 윤곽 알약과 흰 알약은 위아래 7px, 좌우 20px 이고 높이는 41px 다 [src:4].

## Rounded

모서리는 쓰임으로 갈린다. 버튼, 셀렉트, 역 입력창, 칩은 `{rounded.border-radius-full}`, 배지는 `{rounded.border-radius-xs}`, 상자와 목록은 `{rounded.border-radius-sm}`, 승차권과 여행상품 카드는 `{rounded.border-radius-md}`, 할인상품 카드와 조회 패널은 `{rounded.border-radius-lg}` 다 [src:1][src:2][src:10]. 원형 버튼은 `{rounded.border-radius-circle}` 를 쓴다 [src:1].

이름은 배포 CSS 의 `--border-radius__xs` 꼴을 `-` 로 옮긴 것이다 [src:1]. 제목 띠와 1440 폭의 안내 탭 칸, 375 폭의 전폭 선택상자는 반경이 없다 [src:3].

## Elevation & Depth

깊이는 그림자보다 색 띠와 선이 만든다. 예매 화면에서 그림자가 잡힌 곳은 메인의 슬라이드 목록과 화살표이고 [src:1], 다른 여섯 예매 화면에서는 잡히지 않았다 [src:2][src:3][src:4][src:5][src:6][src:7]. 떠 있는 것에는 정도에 맞는 단계를 쓴다. 예매 메인의 할인상품 화살표는 `{elevation.box-shadow-sm}`, 기차여행 예매 카드는 `{elevation.box-shadow-md}`, 레이어 팝업은 `{elevation.box-shadow-sm-md}`, 전체 메뉴 모달은 `{elevation.box-shadow-lg}` 다 [src:1].

모달 뒤에는 `{colors.background-shadow-normal}` 막을 깐다. 제목 띠와 768px 이하 경로 줄의 흰 글자에는 `{elevation.text-shadow-md}` 글자 그림자가 붙는다 [src:1]. 인트로의 검색 카드는 이름 없는 그림자 `0px 2px 32px 0px oklch(0.414 0.025 282 / 17%)` 를 쓴다 [src:12].

움직임은 배포 CSS 에서 관측한 값이다 [src:1].

```text
접근성 초점 outline      0.2s
썸네일 오버레이 opacity   0.25s
이벤트 그림 확대          0.5s, scale(1.1)
인트로 빠른 메뉴          1.6s
```

## Shapes

조작하는 것은 대부분 끝까지 둥근 알약이나 원이고, 화면을 가로지르는 띠는 각지다. 버튼, 셀렉트, 역 입력창, 칩이 알약이라 흰 바탕에서도 조작할 곳이 바로 드러난다 [src:1][src:2]. 제목 띠와 메뉴 띠, 안내 탭 줄은 모서리 없는 직사각형이다 [src:3].

정보는 상자보다 선으로 나눈다. 게시판과 본문 표는 굵은 회색 윗선 2px 과 행 사이의 가는 선 1px 로 짜인다 [src:1]. 로고는 글자 없는 파란 원 심볼이고 원 바깥은 투명하다 [src:24]. CI 는 로고의 변형을 금하므로 받은 파일 그대로 쓴다 [src:14].

## Components

> **선택 칩, 팝업, 쪽 번호, 슬라이드 점 대조(2027-01-02).** 배포 CSS 와 다시 맞대어 선택된 칩의 흰 글자, 팝업과 쪽 번호 칸의 반경 0px, 현재 점의 흰 바탕을 확인했고, 승차권예매의 쪽 번호 글자색이 기본 규칙과 다른 것을 찾아 적었다 [src:1][src:8].

이름은 카탈로그와 보드가 붙인 것이고, 배포 CSS 의 클래스는 규격 안에 함께 적는다. em 과 rem 은 원래 표기다. 눌림과 초점은 절에 적은 것만 확인했다.

### button-lookup

조회 화면의 진한 파랑 알약이다. 흰 바탕 위에 홀로 서는 이 문서의 대표 버튼이다 [src:1][src:2]. 글자 크기와 굵기 600 은 공통 스타일시트가 정한 값이고 [src:1], 375 폭에서는 17.1108px 에 600 으로 관측됐다 [src:2].

```text
class        button.btn_lookup
background   {colors.korail-blue}
color        {colors.white}
type         {typography.button-lookup} (1.2222rem)
radius       {rounded.border-radius-full}
border       없음
min-width    280px
padding      0.409em 1.2727em
```

```tsx
// background: {colors.korail-blue}, radius: {rounded.border-radius-full}
<button type="button" className="lookup-button">찾아보기</button>
```

### button-lookup-hover

바탕만 `{colors.korail-blue-600}` 으로 밝아진다 [src:1].

### button-lookup-ticket-main

예매 메인의 사진과 반투명 띠 위에 놓이는 흰 알약이다 [src:1].

```text
class        .ticket_box .btn_lookup
background   {colors.white}
color        {colors.korail-ticket-primary}
radius       {rounded.border-radius-full}
border       2px solid {colors.white}
width        170px (1024px 이하 200px)
type         1rem / 700
padding      0.6em 0
hover        background {colors.korail-blue-900}
```

### button-lookup-tour

기차여행 메인의 흰 예매 카드 안에 놓이는 청록 알약이다 [src:1][src:9].

```text
class        .sch_box .btn_lookup
background   {colors.korail-tour-primary}
color        {colors.white}
radius       {rounded.border-radius-full}
border       0
type         1.1111rem / 600
padding      0.3333em 1.1111em
```

### button-lookup-english

영문 메인의 흰 알약이다 [src:11].

```text
background   {colors.white}
color        {colors.korail-blue}
radius       {rounded.border-radius-full}
border       없음
size         150x43px (375 폭 343x34px)
type         20px / 700
padding      8px 24px
```

### button-intro-search

인트로 검색 카드의 버튼이다. 바탕은 `{colors.korail-blue}`, 반경은 100px, 크기는 190x80px 이고 375 폭에서 277x45px 다. 글자는 `{colors.white}` 에 20px/600 이고 375 폭에서는 16px/700 이다 [src:12].

### button-fill

공용 채움 버튼이다 [src:1].

```text
class        .btn_bn-bl
background   {colors.korail-blue}
color        {colors.white}
type         {typography.button-large} (1.1111rem)
radius       {rounded.border-radius-full}
padding      0.4em 1.2em
```

### button-fill-hover

바탕이 `{colors.korail-blue-600}` 으로 바뀐다 [src:1].

### button-outline

파란 윤곽 알약이다 [src:1]. 높이는 안내 화면의 알약에서 잰 값이고 375 폭에서 32px 다 [src:4].

```text
class        .btn_bn-blue
background   {colors.white}
color        {colors.korail-blue}
border       1px solid {colors.korail-blue}
type         {typography.button}
radius       {rounded.border-radius-full}
height       41px
padding      0.3888em 1.1111em
```

### button-outline-hover

바탕이 `{colors.korail-blue-900}` 으로 바뀐다 [src:1].

### button-white

흰 바탕에 회색 테두리를 두른 알약이다 [src:1]. 안내 화면마다 테두리만 달라서 역 안내는 `{colors.korail-gray-1100}`, 자주찾는 질문은 `{colors.black}` 이다 [src:4][src:6].

```text
class        .btn_bn-white
background   {colors.white}
color        {colors.black}
border       1px solid {colors.korail-gray-1100}
type         {typography.button}
radius       {rounded.border-radius-full}
height       41px
```

작은 판 `.btn_bn-gray` 는 0.8888rem 글자에 여백 0.375em 0.875em, 같은 회색 테두리를 쓴다 [src:1].

### button-white-hover

테두리는 `{colors.korail-gray-600}`, 바탕은 `{colors.korail-blue-900}` 이 된다 [src:1].

### button-gray-fill

바탕 `{colors.korail-gray-600}` 에 `{colors.white}` 글자다. 작은 크기는 0.8888rem, 큰 크기는 1.1111rem 이다 [src:1].

### button-disabled

바탕 `{colors.korail-gray-1400}`, 글자 `{colors.korail-gray-1000}`, 테두리 1px `{colors.korail-gray-1300}` 이고 hover 에도 그대로다 [src:1].

### button-arrow

슬라이드를 넘기는 원형 버튼이다. 지름 36px, 반경 `{rounded.border-radius-circle}`, 테두리 1px `{colors.korail-gray-600}` 이다. 1240px 이하에서 28px, 768px 이하에서 24px 로 준다. 예매 메인의 할인상품 카드 옆 화살표는 테두리가 `{colors.korail-gray-1300}` 이고 `{elevation.box-shadow-sm}` 이 붙는다 [src:1].

### button-arrow-hover

테두리는 `{colors.black}`, 바탕은 `{colors.korail-blue-900}` 이 된다 [src:1].

### button-text

`{colors.korail-blue}` 글자뿐인 버튼이고 hover 에 밑줄이 생긴다 [src:1].

### reserve-bar

화면 아래에 고정되는 예약 띠다. 바탕은 `{colors.korail-blue-850}`, 안쪽 최대 폭은 1400px 이고 최소 너비 100px 의 흰 알약이 놓인다 [src:1].

### station-input

출발역과 도착역을 고르는 큰 알약 입력창이다 [src:1][src:2]. 375 폭에서는 127x41px 다 [src:2].

```text
background   {colors.white}
border       1px solid {colors.korail-gray-1100}
type         {typography.station-input}
radius       {rounded.border-radius-full}
size         350x52px
align        center
```

### station-input-hover

테두리는 `{colors.korail-gray-600}`, 바탕은 `{colors.korail-blue-900}` 이 된다 [src:1].

### station-swap

두 역 입력창 사이의 원형 교환 버튼이다. 조회 화면 375 폭에서 31px 원이고, 바탕은 `{colors.white}`, 테두리는 1px `{colors.korail-gray-1100}` 이다 [src:2]. 인트로에서는 두 폭 모두 44px 이고 바탕이 `oklch(0.922 0.000 0)` 이다 [src:12]. 공통 스타일시트는 크기를 2.2222em 으로 정해 글자 크기를 따라 커진다 [src:1].

### text-input

옅은 파랑 바탕에 아래 선만 있는 입력창이다 [src:1].

```text
background      {colors.korail-blue-900}
border-bottom   1px solid {colors.korail-gray-1100}
hover           border {colors.korail-gray-600}
focus           outline 2px solid {colors.black}
font-size       1rem
max-width       28ch
```

### text-input-disabled

바탕이 `{colors.korail-gray-1400}` 이 된다 [src:1].

### search-input

네 변에 1px `{colors.korail-gray-1100}` 테두리를 두른 검색창이다. 스타일시트 규칙은 높이 50px, 좌우 여백 17px, 최소 폭 264px 다 [src:1]. 공지 화면에서 잰 검색칸은 높이 38px 이고 375 폭에서 30px 다 [src:5].

### underline-field

기차여행 예매 카드의 고르는 칸이다. 높이 38px, 반경 0px 이고 아래에만 1px `{colors.korail-gray-1100}` 선이 있다 [src:8].

### select

알약 셀렉트다 [src:1]. 크기는 역 안내 화면에서 잰 값이고 375 폭에서 113x29px 다 [src:4].

```text
border    1px solid {colors.korail-gray-1100}
type      18px / 600, 줄 높이 20.7px
radius    {rounded.border-radius-full}
size      145x37px
padding   0.3888em 2.4444em 0.3888em 1.1111em
```

### select-hover

hover, 눌림, focus 에서 테두리는 `{colors.korail-gray-600}`, 바탕은 `{colors.korail-blue-900}` 이 된다 [src:1].

### option-list

펼친 옵션 목록이다. 반경 `{rounded.border-radius-sm}`, 테두리 1px `{colors.korail-gray-1100}`, 굵기 600, 최대 폭 15rem 이다 [src:1].

### option-list-item-hover

항목의 바탕이 `{colors.korail-blue}`, 글자가 `{colors.white}` 가 된다 [src:1].

### checkbox

그림 스프라이트로 그린 체크박스다. 크기는 24px 이고 1240px 이하 20px, 768px 이하 18px 다. focus 에는 2px `{colors.black}` 윤곽선이 생긴다. 라디오도 같은 방식이고 크기도 같다 [src:1].

### service-tab

맨 위에서 한국철도, 승차권예매, 기차여행을 오가는 탭이다. 높이 40px, 최소 너비 114px 이고 비선택은 `{colors.white}` 바탕에 16px/400 글자다 [src:1][src:5]. hover 에는 글자가 `{colors.white}` 가 되고, 바탕이 한국철도는 `{colors.korail-blue}`, 승차권예매는 `{colors.korail-ticket-primary}`, 기차여행은 `{colors.korail-tour-primary}` 가 된다. 1024px 이하에서는 세 탭이 폭을 3등분한다 [src:1].

### service-tab-active-ticket

승차권예매 구역에서 선택된 탭이다. 바탕 `{colors.korail-ticket-primary}`, 글자 `{colors.white}`, 굵기 700 이다 [src:1].

### service-tab-active-tour

기차여행 구역에서 선택된 탭이다. 바탕 `{colors.korail-tour-primary}`, 글자 `{colors.white}`, 굵기 700 이다 [src:1][src:8].

### menu-band

주 메뉴를 담은 높이 100px 띠다. 바탕은 `oklch(0.000 0.000 0 / 50%)`, 글자는 `{colors.white}` 이고 `{typography.ticket-menu}` 로 적는다. 기차여행에서는 `{typography.tour-menu}` 를 쓰고 지금 메뉴 아래에 1px `oklch(0.785 0.166 66)` 선을 긋는다. 승차권예매 메뉴는 hover 에 글자가 `{colors.korail-ticket-primary}` 가 된다. 안쪽 화면에서는 뒤의 제목 띠 색과 겹쳐 짙은 청록으로 보이지만 따로 지정한 색이 아니다 [src:1][src:2][src:8].

### title-band-ticket

예매 구역 안쪽 화면의 제목 띠다. 예매 첫 화면에는 없다 [src:1][src:2].

```text
background    {colors.korail-ticket-primary}
color         {colors.white}
type          {typography.page-title}, 가운데 정렬
height        108px (1024px 이하는 제목 24px 에 위아래 여백 16px, 768px 이하에서는 숨김)
text-shadow   {elevation.text-shadow-md}
```

### title-band-tour

기차여행 구역의 제목 띠다. 바탕만 `{colors.korail-tour-primary}` 이고 `{colors.white}` 글자, `{typography.page-title}`, 높이 108px 은 예매와 같은 뼈대를 따른다 [src:2][src:8][src:10].

### breadcrumb

제목 띠 아래의 경로 줄이다. 높이 50px, 바탕 `{colors.white}`, 글자 16px/600 `{colors.korail-gray-100}` 이고 아래에 1px `oklch(0.802 0.011 275)` 선이 있다. 활성 항목은 구역 색 바탕에 2px `{colors.black}` 테두리다. 1024px 이하에서는 바탕이 구역 색으로 바뀌고, 지금 항목만 높이 45px 띠에 16px/700 `{colors.white}` 글자로 왼쪽에 남는다 [src:1][src:2]. 768px 이하에서는 그 글자에 `{elevation.text-shadow-md}` 가 붙는다 [src:1].

### menu-modal-title

최대 너비 1024px 인 전체 메뉴 모달의 제목 띠다. 바탕 `{colors.korail-ticket-primary}`, 글자는 가운데에 놓인 1.3333rem/700 `{colors.white}`, 위아래 여백은 15px 이고 모달에는 `{elevation.box-shadow-lg}` 가 붙는다. 1024px 이하에서는 제목 띠를 숨긴다 [src:1].

### footer

어두운 청회색 바탕 `oklch(0.352 0.019 251)` 에 약관 링크 줄, 관련 사이트 알약, 소셜 원이 놓인다. 링크는 `{typography.footer-link}` 이고 관련 사이트 알약은 147x36px 에 1px 흰 테두리다. 소셜 원은 ≈ 31px, `oklch(0.481 0.017 264)` 이다(캡처에서 추정) [src:2].

### train-type-tab

열차 종류를 고르는 알약 탭이다. 글자 0.8888rem `{colors.korail-gray-700}`, 테두리 1px `{colors.korail-gray-1200}`, 높이 32px(1240px 이하 30px), 반경 `{rounded.border-radius-full}` 이다 [src:1].

### train-type-tab-active

테두리와 글자가 `{colors.black}` 이 되고 굵기가 700 이 된다 [src:1].

### station-chip

역을 고르는 알약 칩이다. 테두리 1px `{colors.korail-gray-1100}`, 굵기 600, 반경 `{rounded.border-radius-full}` 이다. hover 에는 바탕이 `{colors.korail-blue-900}`, 테두리가 `{colors.korail-gray-600}` 이 된다 [src:1].

### station-chip-selected

바탕 `{colors.korail-blue}`, 글자 `{colors.white}`, 테두리 `{colors.korail-gray-600}` 이다 [src:1].

### payment-option

결제 수단을 고르는 알약이다. 테두리 `{colors.korail-gray-600}`, 굵기 600, 반경 `{rounded.border-radius-full}` 이다. hover 에는 테두리와 글자가 `{colors.korail-blue}` 가 된다 [src:1].

### payment-option-active

테두리와 글자가 `{colors.korail-blue}` 가 되고 오른쪽 위에 체크가 붙는다. 따로 있는 간편결제 버튼(`.easy_pay`)은 누르는 동안 바탕이 `{colors.korail-blue}` 가 된다 [src:1].

### tour-visual-tab

기차여행 메인의 사진 위에 뜨는 알약 탭이다. 바탕 `oklch(0.000 0.000 0 / 75%)`, 글자 `{colors.white}` 0.8888rem, 여백 0.2222em 0.7777em, 반경 `{rounded.border-radius-full}`, 그림자 `{elevation.box-shadow-sm}` 이다 [src:1].

### tour-visual-tab-selected

바탕이 `{colors.korail-tour-primary}` 이고 글자는 `{colors.white}`, 굵기 600 이다 [src:1].

### tour-visual-tab-hover

바탕이 `{colors.white}`, 글자가 `{colors.black}` 으로 뒤집힌다 [src:1].

### tour-chip

기차여행 메인의 예매 카드 위에 놓이는 작은 칩이다. 바탕 `oklch(0.000 0.000 0 / 75%)`, 글자 `{colors.white}` 15.9984px/400, 반경 `{rounded.border-radius-full}` 이고 높이는 29px 다. 375 폭에서는 높이 23px, 글자 12.4432px 다 [src:8]. 색, 여백, 반경이 공통 스타일시트의 `tour-visual-tab` 과 같아 ≈ 같은 요소로 보인다(캡처 판독) [src:1][src:8].

### tour-chip-selected

바탕이 `{colors.korail-tour-primary}`, 글자 굵기가 600 이 되고 글자색은 `{colors.white}` 그대로다 [src:8].

### guide-tab

안내 화면의 각진 탭 칸이다. 테두리 1px `{colors.korail-gray-1200}`, 글자 `{typography.button}`, 반경 0px 이다. 375 폭에서는 375x42px 의 각진 전폭 선택상자로 바뀐다 [src:3].

### guide-tab-current

글자와 2px 밑줄이 `{colors.korail-blue}` 가 되고 굵기는 700 이다 [src:1][src:3]. 375 폭의 선택상자는 위아래에만 테두리가 있고, 아래 선은 1px `{colors.korail-gray-1100}` 이며 글자가 600 `{colors.black}` 이다 [src:1].

### notice-badge

공지 목록의 말머리다. 바탕과 1px 테두리가 `{colors.korail-orange-500}`, 글자는 `{colors.white}` 에 `{typography.badge}`, 반경은 `{rounded.border-radius-xs}` 다. 다른 게시판 말머리의 공통 바탕은 `{colors.korail-gray-600}` 이다 [src:1][src:5].

### flag-badge

태그 `.flag` 다. 바탕 `{colors.korail-blue}`, 글자 `{colors.white}`, `{typography.badge}`, 반경 `{rounded.border-radius-sm}` 이다 [src:1].

### reserve-badge

예약 표시 `.reserv_tag` 다. 바탕 `{colors.korail-blue}`, 글자 `{colors.white}`, 반경 `{rounded.border-radius-xs}` 이다 [src:1].

### count-badge

총 개수 `.total_num` 이다. 바탕 `{colors.korail-orange-500}`, 글자 `{colors.white}`, 반경 `{rounded.border-radius-xs}` 이다 [src:1].

### region-badge

여행상품 카드 왼쪽 위에 놓이는 권역 표시다. `{colors.korail-blue}` 로 채운 3.8888em 원에 `{colors.white}` 글씨다 [src:10].

### lookup-band

예매 메인의 사진 위에 놓이는 조회 띠다. 바탕은 구역 색에 불투명도 85% 를 준 `oklch(0.605 0.117 229 / 85%)` 이고, 칸마다 흰 밑줄이 있다. 라벨은 15.9984px/700, 값은 20px/600 이며 모두 `{colors.white}` 다 [src:1].

### lookup-panel

조회 화면에서 조건을 고르는 패널이다. 조회 버튼은 패널 밖 아래에 둔다 [src:2].

```text
background      {colors.korail-blue-1000}
border          1px solid {colors.korail-gray-1300}
radius          위 24px 24px 0 0, 아래 옵션 영역 0 0 24px 24px
```

### discount-card

사진 없이 글씨만 있는 할인상품 카드다 [src:1].

```text
background   {colors.white}
color        {colors.korail-ticket-primary}
type         {typography.ticket-card-title}
border       1px solid {colors.korail-gray-1200}
radius       {rounded.border-radius-lg} (1024px 이하 {rounded.border-radius-md})
height       198px (1024px 이하 110px)
align        가로와 세로 모두 가운데
hover        border 2px solid {colors.korail-ticket-primary}
```

### tour-product-card

사진이 카드를 채우고 아래쪽에 반투명 정보 띠가 겹친다. 반경은 `{rounded.border-radius-md}`, 띠는 `oklch(0.000 0.000 0 / 75%)` 에 반경 0 0 16px 16px 이다. 띠 안의 상품명은 `{colors.white}`, 가격은 `{colors.korail-tour-primary}` 이고 하트가 붙는다. 상품 추천 화면에서는 그림자가 없다 [src:9][src:10].

```tsx
// radius: {rounded.border-radius-md}, price: {colors.korail-tour-primary}
<article className="photo-card">
  <img src={photo} alt="" />
  <div className="photo-card-info">
    <h3>{title}</h3>
    <strong>{price}</strong>
  </div>
</article>
```

### ticket-card

승차권 카드 `.tck_confirm-wrap` 이다. 반경 `{rounded.border-radius-md}` 이고 색 머리띠 아래에 `{colors.korail-blue-1000}` 바탕의 열차 정보 줄이 온다 [src:1].

### ticket-card-head

기본 승차권의 머리띠이고 바탕은 `{colors.korail-blue}`, 글자는 1rem/600 `{colors.white}`, 여백은 0.6666em 1.3333em 이다 [src:1].

### ticket-card-head-ncard

N카드 승차권의 머리띠이고 바탕은 `{colors.korail-red-500}` 이다 [src:1].

### ticket-card-head-special

특가 승차권의 머리띠이고 바탕은 `{colors.korail-orange-500}` 이다 [src:1].

### train-list

열차 조회 결과 목록이다. 테두리 1px `{colors.korail-gray-1300}`, 반경 `{rounded.border-radius-sm}`, 왼쪽에 6px `{colors.korail-blue}` 띠가 있다. 인접역 줄은 `{colors.korail-yellow-900}` 바탕으로 가른다 [src:1].

### fare-cell-hover

요금 칸에 반경 8px(배포 CSS 의 맨 값)의 2px `{colors.korail-blue}` 테두리와 `{colors.korail-blue-900}` 바탕이 생긴다 [src:1].

### fare-cell-low

매진 임박 요금 칸이고 바탕은 `{colors.korail-red-900}` 이다 [src:1].

### fare-cell-soldout

매진된 요금 칸이고 바탕은 `{colors.korail-gray-1400}`, 글자는 `{colors.korail-gray-600}` 이다 [src:1].

### info-box

안내 문구를 담는 상자다. 바탕 `{colors.korail-gray-1450}`, 테두리 1px `{colors.korail-gray-1300}`, 반경 `{rounded.border-radius-sm}`, 여백 1.3333em 이다 [src:1].

### board-list

공지 같은 게시판 목록이다. 윗선 2px 과 아랫선 1px 은 `{colors.korail-gray-600}`, 행 사이 선 1px 은 `{colors.korail-gray-1300}` 이고 제목은 hover 에 밑줄이 생긴다 [src:1][src:5].

### faq-row

자주찾는 질문의 접힌 줄이다. 높이 74px, 질문 굵기 600, 행 선 1px `{colors.korail-gray-1300}` 이다. 목록 맨 윗줄은 1px `{colors.korail-gray-600}` 이고, 열리면 화살표가 180도 돈다. 375 폭에서는 58px 이고 두 줄이면 73px 다 [src:1][src:6].

### faq-answer

펼친 답변이다. 바탕 `{colors.korail-gray-1480}`, 글자 `{typography.paragraph}`, 여백 1em 이다 [src:1][src:6].

### table-head

본문 표의 머리 칸이다. 바탕 `{colors.korail-blue-1000}`, 글자 0.8888rem/700, 가운데 정렬이다. 표의 윗선은 2px `{colors.korail-gray-600}`, 칸 선은 1px `{colors.korail-gray-1300}` 이다 [src:1].

### timetable-head

열차 시간표의 열 머리다. 바탕 `{colors.korail-tour-primary}`, 글자 `{colors.white}` 다. 표 안의 강조 글자는 `{colors.korail-blue}` 다 [src:1].

### timetable-row-head

열차 시간표의 행 머리이고 바탕은 `{colors.korail-gray-1450}` 이다 [src:1].

### layer-popup

폭 626px, 최대 높이 90% 인 팝업이다. 제목줄 아래에 1px `{colors.korail-gray-1200}` 선이 있고 `{elevation.box-shadow-sm-md}` 가 붙는다. 제목은 1.2222rem 이고 제목줄 위아래 여백은 24px, 768px 이하에서는 16px 다. 모서리는 둥글리지 않아 반경 0px 이다 [src:1].

### time-option

시간을 고르는 알약 칸이다. 바탕 `{colors.white}`, 테두리 1px `{colors.korail-gray-1100}`, 굵기 600, 반경 `{rounded.border-radius-full}` 이다. 고르지 않은 칸은 hover 에 바탕이 `{colors.korail-blue-900}`, 테두리가 `{colors.korail-gray-600}` 이 된다 [src:1].

### time-option-current

바탕 `{colors.korail-blue}`, 글자 `{colors.white}`, 굵기 700 이다 [src:1].

### time-option-disabled

바탕 `{colors.korail-gray-1400}`, 글자 `{colors.korail-gray-1000}`, 테두리 1px `{colors.korail-gray-1300}` 이다 [src:1].

### date-tab

날짜를 넘기는 탭이다. 테두리 1px `{colors.korail-gray-1300}`, 반경 `{rounded.border-radius-sm}` 이고 일자는 1.1111rem/700 `{colors.korail-blue}` 다 [src:1].

### pagination

쪽 번호 한 칸은 52px 의 각진 칸(반경 0px)이고 글자는 `{colors.korail-gray-700}` 이다. 승차권예매 구역은 이 글자를 `{colors.korail-gray-100}` 로 덮어쓴다. 앞뒤로 넘기는 버튼도 52px 이고 1px `{colors.korail-gray-1300}` 테두리가 있다. 목록을 이어 보는 더보기 버튼은 1px `{colors.korail-gray-1100}` 테두리의 알약에 1.1111rem 글자다 [src:1].

### pagination-current

현재 쪽은 바탕 `{colors.korail-blue}`, 글자 `{colors.white}` 다 [src:1].

### slide-pause

슬라이드를 멈추는 28px 원형 버튼이고 테두리는 1px `{colors.black}` 이다. 1024px 이하에서는 24px 다 [src:1].

### slide-dot

예매 메인 슬라이드의 쪽 점이다. 크기 11px, 반경 3px, 바탕 `{colors.white}`, 테두리 1px `{colors.black}` 이고 hover 에 바탕이 `{colors.korail-blue-900}` 이 된다. 1024px 이하에서는 8px, 반경 2px 로 준다 [src:1].

### slide-dot-current

지금 쪽을 가리키는 점이다. 바탕 `{colors.white}` 와 테두리는 다른 점과 같고, 24px, 반경 6px(배포 CSS 의 맨 값)로 커지며 안에 쪽 번호가 0.7777rem/700 으로 보인다. 1024px 이하에서는 18px, 반경 4px 다 [src:1].

### intro-quick-menu

인트로에서 세 구역으로 들어가는 칸이다. 한국철도는 `{colors.korail-blue}`, 승차권예매는 `{colors.korail-ticket-primary}`, 기차여행은 `{colors.korail-tour-primary}` 로 세 색이 나란히 보인다. 누르는 영역은 400x700px 이고 375 폭에서 100x95px, 반경 18px 이다 [src:12].

### process-step

명절 예매의 진행 단계 칸 `.processWrap .process_inner li` 다. 바탕 `{colors.korail-blue}`, 글자 `{colors.white}` 가운데 정렬, 높이 40px, 반경 10px 이고, 안의 링크는 `{colors.korail-orange-500}` 바탕에 반경 10px, 최소 폭 50px 인 칸이다 [src:1].

### 기관 사이트와 영문 메인의 차이

아래는 기본 컴포넌트가 아니라 다른 점의 기록이다. 예매 화면과 섞어 쓰지 않도록 토큰과 `components:` 맵에는 싣지 않았다.

| 자리 | 다른 점 | 출처 |
| --- | --- | --- |
| 기관 사이트 글꼴 | `NotoKr, "Malgun Gothic"` 으로 시작하는 스택이고 글꼴을 직접 호스팅한다 | [src:13] |
| 기관 사이트 글자 기준 | 두 폭 모두 루트 16px. 하위 화면 제목은 50px/500 | [src:13][src:16] |
| 기관 사이트 내려받기 버튼 | 흰 바탕, 1px 회색 테두리, 반경 3px, 114x40px (375 폭 93x30px) | [src:14] |
| 기관 사이트 입력칸 | 높이 35px, 반경 3px, 1px `oklch(0.640 0.000 0)` 테두리 | [src:14] |
| 기관 사이트 페이지 탭 | 높이 50px, 선택은 파란 글자에 밑줄 3px. 375 폭에서는 반경 5px 펼침 상자 | [src:14] |
| 기관 사이트 푸터 | 바탕 `oklch(0.332 0.023 264)` | [src:13] |
| 영문 메인 조회 띠 | `oklch(0.504 0.145 251 / 50%)` 로 예매 메인의 띠와 색이 다르다 | [src:11] |

## Do's and Don'ts

**Do** 대표색을 물으면 `{colors.ci-korail-blue}` 를, 버튼을 칠할 때는 `{colors.korail-blue}` 를 쓴다 [src:15][src:1].

**Do** 한 화면에는 구역 색을 하나만 골라 활성 탭과 제목 띠에 함께 칠한다. 예매 성격이면 `{colors.korail-ticket-primary}`, 여행 성격이면 `{colors.korail-tour-primary}` 다 [src:1][src:2][src:8][src:10].

**Do** 버튼, 셀렉트, 역 입력창, 칩은 `{rounded.border-radius-full}` 로 둥글게, 제목 띠와 안내 탭 칸은 각지게 둔다 [src:1][src:3].

**Do** 목록과 표는 `{colors.korail-gray-600}` 윗선과 `{colors.korail-gray-1300}` 행 선으로 나눈다 [src:1].

**Do** 흰 알약과 셀렉트의 hover 는 `{colors.korail-blue-900}` 바탕과 `{colors.korail-gray-600}` 테두리로 통일한다 [src:1].

**Don't** 구역 색을 코레일 전체의 대표색으로 쓰지 않는다. 이름의 primary 는 그 구역 안에서의 뜻이다 [src:8].

**Don't** 안쪽 화면의 카드와 표마다 그림자를 붙이지 않는다. 그림자는 슬라이드, 팝업, 모달처럼 떠 있는 것에 쓴다 [src:1][src:2][src:3][src:4][src:5][src:6][src:7].

**Don't** 기관 사이트의 3px, 5px 모서리와 16px 글자 기준을 예매 화면 값과 섞지 않는다 [src:13][src:14].

**Don't** 로고의 색이나 모양을 바꾸거나 심볼을 다시 그리지 않는다 [src:14].

**Don't** 코레일체와 코레일2007을 화면 글꼴로 넣지 않는다. 화면이 지정한 글꼴은 `{fonts.font-sans}` 다 [src:1][src:14][src:16].

**Don't** 열차 조회, 좌석과 운임, 승차권, N카드, 명절 예매 같은 철도 예매의 개념과 흐름, 역 이름과 버튼 문구를 다른 제품에 그대로 가져가지 않는다. 빌릴 것은 구역 색과 알약, 선으로 나눈 목록 같은 시각 처리다.

## Responsive Behavior

1440 과 375 두 폭을 관측했고, 그 사이는 배포 스타일시트의 분기점으로만 안다 [src:1]. 분기점을 정한 발행 문서는 찾지 못했다.

| 분기점 | Key Changes | 출처 |
| --- | --- | --- |
| 1440px | 내비게이션, 표, 목록의 분기에 쓰인다 | [src:1] |
| 1240px 이하 | 원형 화살표 36px 에서 28px, 체크박스 24px 에서 20px | [src:1] |
| 1024px 이하 | 할인상품 카드 반경이 `{rounded.border-radius-md}` 로, 높이가 110px 로, 예매 메인 조회 버튼 폭이 200px 로 바뀐다. 주 메뉴를 숨기고 경로 줄이 구역 색 띠가 된다 | [src:1] |
| 768px 이하 | 원형 화살표 24px, 체크박스 18px, 팝업 좌우 여백 24px, 요금 칸 폭 16% 에서 50%, 제목 띠를 숨김 | [src:1] |

루트 글자가 18px 에서 14px 로 줄어 rem 과 em 으로 적힌 글자와 여백이 약 0.78배로 함께 작아진다 [src:1]. 컴포넌트는 아래처럼 접힌다.

| 부분 | 1440 | 375 | 출처 |
| --- | --- | --- | --- |
| 머리 로고 자리 | 211x100px | 169x59px, 흰 바탕, 아래 선 1px `{colors.korail-gray-1300}` | [src:3] |
| 제목 띠와 경로 줄 | 제목 띠 108px, 흰 경로 줄 50px | 제목 띠는 숨고 경로 줄이 구역 색 45px 띠가 됨 | [src:1][src:2][src:3] |
| 안내 탭 줄 | 각진 칸 | 전폭 선택상자 375x42px | [src:3] |
| 윤곽 알약과 흰 알약 | 높이 41px | 32px | [src:4] |
| 역 입력창 | 350x52px | 127x41px | [src:2] |
| 출발일 칸 | 높이 50px | 43px | [src:2] |
| 여행상품 카드 | 4열, ≈ 316x439px (캡처에서 추정) | 1열, ≈ 323x450px (캡처에서 추정) | [src:10] |
| 인트로 검색 카드 | 옆으로 긴 알약, 반경 400px | 세로 카드, 반경 24px | [src:12] |
| 본문 구획 | 왼쪽 제목, 오른쪽 내용 | ≈ 한 단 (캡처에서 추정) | [src:3][src:7] |

여행상품 카드의 사진은 카드 전체를 채우고 정보 띠가 그 위에 겹치므로, 열 수가 줄어도 띠를 사진 밖으로 빼지 않는다 [src:10]. 고객센터의 역명코드 표는 접히지 않고 옆으로 밀어 본다(≈ 캡처 판독) [src:7].

375 폭의 누르는 크기는 작다. 윤곽 알약과 흰 알약 32px, 셀렉트 29px, 칩 23px 이고 역 교환 원도 조회 화면에서 31px 다 [src:2][src:4][src:8]. 최소 터치 크기를 정한 브랜드 지침은 찾지 못했다. 새 화면을 만들 때는 보이는 높이를 유지하더라도 누르는 영역을 44x44px 이상으로 넓히는 편이 안전하고, 이 수치는 브랜드 값이 아니라 카탈로그의 권고다.

## Known Gaps

- 어두운 테마 값은 확인하지 못했다. 수집 기록이 모두 밝은 화면이라 문서에는 밝은 값만 싣는다. 카탈로그 미리보기의 어두운 화면은 카탈로그가 따로 만든 것이고 코레일의 값이 아니다.
- 입력 오류 모습은 관측되지 않았다. 눌림과 초점은 Components 의 절에 적은 것만 확인했다.
- 예매 사이트가 Noto Sans KR 을 지정하지만 실제로 그려진 글꼴 파일은 확인되지 않았다. 인트로 빠른 메뉴의 이름은 다른 서체로 보이며(≈ 보드 판독, 공개 출처 없음) 무엇인지 모른다.
- 심볼의 벡터 파일과 앱스토어 앱 아이콘은 얻지 못했다.
- 1440 과 375 사이 폭의 실제 화면, 기차여행 조회 상자의 열린 상태, 이벤트 카드, 지도 상자, 소식 목록, 이용내역, 영수증, 쿠폰, 회원가입 화면은 조사하지 않았다.

## References

1. https://www.korail.com/ticket/main (승차권예매 메인과 공통 스타일시트)
2. https://www.korail.com/ticket/search/general (열차 조회)
3. https://www.korail.com/ticket/discountSystem/child (할인제도 안내)
4. https://www.korail.com/ticket/train/stationGuide/station (역 안내)
5. https://www.korail.com/ticket/guest/notice (공지사항)
6. https://www.korail.com/ticket/reserve/guide/faq (자주찾는 질문)
7. https://www.korail.com/ticket/guest/csc/korailcs (고객센터)
8. https://www.korail.com/tour/main (기차여행 메인)
9. https://www.korail.com/tour (기차여행)
10. https://www.korail.com/tour/themeTravel/productRecommend (여행상품 추천)
11. https://www.korail.com/global/eng/main (영문 메인)
12. https://www.korail.com/intro (인트로)
13. https://info.korail.com/info/index.do (기관 사이트)
14. https://info.korail.com/info/contents.do?key=719 (CI 로고 안내, 공공누리 제4유형)
15. https://info.korail.com/info/contents.do?key=720 (CI 색상 안내, 공공누리 제4유형)
16. https://info.korail.com/info/contents.do?key=721 (CI 서체 안내, 공공누리 제4유형)
17. https://raw.githubusercontent.com/google/fonts/main/ofl/notosanskr/OFL.txt (Noto Sans KR 라이선스)
18. https://cdn.jsdelivr.net/npm/@fontsource/noto-sans-kr@5.2.9/index.css (Noto Sans KR 400)
19. https://cdn.jsdelivr.net/npm/@fontsource/noto-sans-kr@5.2.9/500.css (Noto Sans KR 500)
20. https://cdn.jsdelivr.net/npm/@fontsource/noto-sans-kr@5.2.9/600.css (Noto Sans KR 600)
21. https://cdn.jsdelivr.net/npm/@fontsource/noto-sans-kr@5.2.9/700.css (Noto Sans KR 700)
22. https://cdn.jsdelivr.net/npm/@fontsource/noto-sans-kr@5.2.9/800.css (Noto Sans KR 800)
23. https://info.korail.com/info/contents.do?key=717 (공사연혁)
24. https://info.korail.com/common/images/favicon/android-icon-192x192.png (기관 사이트 웹 아이콘)
25. https://www.korail.com/src/assets/common/img/logo2.png (예매 사이트 가로 로고)
