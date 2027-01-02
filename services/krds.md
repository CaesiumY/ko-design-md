---
name: KRDS
slug: krds
category: gov
last_updated: "2027-01-02"
created_at: 2026-05-09
lang: ko
logo: https://getdesign.kr/logos/krds.svg
colors:
  ## 단계 색 (일반 모드)
  # Gray (13단계). 화면의 바탕, 글자, 구분선
  gray-0: oklch(1 0 0)   # #FFFFFF — 흰 바탕, 색 바탕 위 글자
  gray-5: oklch(0.97 0.002 248)   # #F4F5F6 — 공식 surface-gray-subtler, 푸터 바탕
  gray-10: oklch(0.93 0.003 248)   # #E6E8EA — 옅은 회색 면
  gray-20: oklch(0.859 0.007 248)   # #CDD1D5 — 비활성 바탕, 옅은 구분선과 테두리
  gray-30: oklch(0.779 0.012 244)   # #B1B8BE — 비활성 테두리, 카드와 모달 테두리
  gray-40: oklch(0.662 0.019 248)   # #8A949E — 공식 divider-gray, 비활성 글자와 플레이스홀더
  gray-50: oklch(0.567 0.02 246)   # #6D7882 — 회색 바탕 위 비활성 글자
  gray-60: oklch(0.488 0.018 248)   # #58616A — 입력란과 tertiary 버튼의 테두리
  gray-70: oklch(0.414 0.014 252)   # #464C53 — 공식 text-subtle, 2차 텍스트
  gray-80: oklch(0.333 0.013 267)   # #33363D — 아이콘 기본색
  gray-90: oklch(0.246 0.007 248)   # #1E2124 — 공식 text-basic 이자 background-inverse
  gray-95: oklch(0.191 0.004 264)   # #131416 — 공식 text-bolder
  gray-100: oklch(0 0 0)   # #000000
  # Primary (11단계). 정부 블루
  primary-5: oklch(0.96 0.017 264)   # #ECF2FE — secondary 버튼 바탕, 선택 바탕
  primary-10: oklch(0.919 0.036 263)   # #D8E5FD
  primary-20: oklch(0.845 0.071 259)   # #B1CEFB
  primary-30: oklch(0.754 0.116 262)   # #86AFF9
  primary-40: oklch(0.64 0.177 262)   # #4C87F6
  primary: "{colors.primary-50}"
  primary-50: oklch(0.575 0.214 261)   # #256EF4 — 브랜드 블루, 포커스 고리, primary 버튼
  primary-60: oklch(0.481 0.207 262)   # #0B50D0 — primary 버튼 hover, 링크 hover
  primary-70: oklch(0.375 0.155 262)   # #083891 — primary 버튼 pressed, 링크 pressed
  primary-80: oklch(0.286 0.113 261)   # #052561
  primary-90: oklch(0.211 0.075 260)   # #03163A
  primary-95: oklch(0.173 0.054 258)   # #020F27
  # Secondary (11단계). 채도를 낮춘 남색, 선택된 메뉴와 탭
  secondary-5: oklch(0.96 0.008 254)   # #EEF2F7 — hero 바탕, 보조 동작의 hover, 표 머리
  secondary-10: oklch(0.902 0.019 251)   # #D6E0EB — 보조 동작의 pressed
  secondary-20: oklch(0.835 0.032 251)   # #BACBDE
  secondary-30: oklch(0.747 0.064 252)   # #90B0D5
  secondary-40: oklch(0.661 0.087 252)   # #6B96C7
  secondary-50: oklch(0.535 0.122 253)   # #346FB2
  secondary-60: oklch(0.46 0.126 254)   # #1C589C
  secondary-70: oklch(0.353 0.112 256)   # #063A74 — 선택된 탭, 현재 페이지, 워드마크
  secondary-80: oklch(0.292 0.09 255)   # #052B57 — 선택된 메뉴 글자
  secondary-90: oklch(0.24 0.07 254)   # #031F3F
  secondary-95: oklch(0.197 0.052 251)   # #02162C
  # Point (11단계). 색상 페이지의 이름은 Accent, 토큰 이름은 point
  point-5: oklch(0.962 0.013 12)   # #FBEFF0
  point-10: oklch(0.903 0.035 11)   # #F5D6D9
  point-20: oklch(0.807 0.073 13)   # #EBADB2
  point-30: oklch(0.715 0.112 15)   # #E0858C
  point-40: oklch(0.631 0.154 18)   # #D65C66
  point-50: oklch(0.589 0.189 21)   # #D63D4A — 새 알림 배지
  point-60: oklch(0.494 0.164 21)   # #AB2B36
  point-70: oklch(0.39 0.125 21)   # #7A1F26
  point-80: oklch(0.298 0.092 20)   # #521419
  point-90: oklch(0.219 0.06 19)   # #310C0F
  point-95: oklch(0.178 0.043 17)   # #21080A
  # Graphic (5단계). 그래프, 배너, 일러스트의 보조 색
  graphic-10: oklch(0.942 0.019 263)   # #E5ECF9
  graphic-30: oklch(0.737 0.043 254)   # #98ACC5
  graphic-50: oklch(0.556 0.047 255)   # #61758F
  graphic-70: oklch(0.425 0.055 254)   # #39506C
  graphic-90: oklch(0.344 0.061 255)   # #223A58
  # System. 상태마다 11단계
  information-5: oklch(0.96 0.019 241)   # #E7F4FE
  information-10: oklch(0.928 0.035 240)   # #D3EBFD
  information-20: oklch(0.842 0.078 242)   # #9ED2FA
  information-30: oklch(0.747 0.127 244)   # #5FB5F7
  information-40: oklch(0.662 0.167 248)   # #2098F3
  information-50: oklch(0.563 0.154 250)   # #0B78CB
  information-60: oklch(0.514 0.14 249)   # #096AB3
  information-70: oklch(0.444 0.118 249)   # #085691
  information-80: oklch(0.336 0.087 248)   # #053961
  information-90: oklch(0.256 0.062 246)   # #03253F
  information-95: oklch(0.21 0.047 244)   # #021A2C
  success-5: oklch(0.961 0.018 151)   # #EAF6EC
  success-10: oklch(0.928 0.033 152)   # #D8EEDD
  success-20: oklch(0.844 0.073 151)   # #A9DAB4
  success-30: oklch(0.769 0.111 150)   # #7EC88E
  success-40: oklch(0.646 0.152 148)   # #3FA654
  success-50: oklch(0.549 0.147 147)   # #228738
  success-60: oklch(0.493 0.119 148)   # #267337
  success-70: oklch(0.43 0.089 148)   # #285D33
  success-80: oklch(0.359 0.071 148)   # #1F4727
  success-90: oklch(0.263 0.047 150)   # #122B18
  success-95: oklch(0.223 0.036 150)   # #0E2012
  warning-5: oklch(0.967 0.034 85)   # #FFF3DB
  warning-10: oklch(0.918 0.085 84)   # #FFE0A3
  warning-20: oklch(0.864 0.139 83)   # #FFC95C
  warning-30: oklch(0.815 0.168 76)   # #FFB114 — warning 배지 바탕
  warning-40: oklch(0.668 0.141 74)   # #C78500
  warning-50: oklch(0.565 0.119 75)   # #9E6A00
  warning-60: oklch(0.512 0.108 75)   # #8A5C00
  warning-70: oklch(0.402 0.084 77)   # #614100
  warning-80: oklch(0.311 0.065 79)   # #422C00
  warning-90: oklch(0.251 0.052 82)   # #2E1F00
  warning-95: oklch(0.218 0.045 84)   # #241800
  danger-5: oklch(0.962 0.016 32)   # #FDEFEC
  danger-10: oklch(0.926 0.033 32)   # #FCDFD9
  danger-20: oklch(0.819 0.087 31)   # #F7AFA1
  danger-30: oklch(0.738 0.138 33)   # #F48771
  danger-40: oklch(0.668 0.185 33)   # #F05F42
  danger-50: oklch(0.589 0.21 33)   # #DE3412
  danger-60: oklch(0.524 0.185 33)   # #BD2C0F
  danger-70: oklch(0.422 0.141 33)   # #8A240F
  danger-80: oklch(0.321 0.102 33)   # #5C180A
  danger-90: oklch(0.235 0.072 33)   # #390D05
  danger-95: oklch(0.189 0.052 37)   # #260903
  # Alpha. 이름의 숫자는 불투명도(%)
  alpha-black0: oklch(0 0 0 / 0)   # #00000000
  alpha-black10: oklch(0 0 0 / 0.1)   # #0000001A
  alpha-black25: oklch(0 0 0 / 0.25)   # #00000040
  alpha-black50: oklch(0 0 0 / 0.5)   # #00000080
  alpha-black75: oklch(0 0 0 / 0.75)   # #000000BF
  alpha-black100: oklch(0 0 0)   # #000000
  alpha-white0: oklch(1 0 0 / 0)   # #FFFFFF00
  alpha-white10: oklch(1 0 0 / 0.1)   # #FFFFFF1A
  alpha-white25: oklch(1 0 0 / 0.25)   # #FFFFFF40
  alpha-white50: oklch(1 0 0 / 0.5)   # #FFFFFF80
  alpha-white75: oklch(1 0 0 / 0.75)   # #FFFFFFBF
  alpha-white100: oklch(1 0 0)   # #FFFFFF
  ## 단계 색 (선명한 화면 모드)
  # 공식 이름은 --krds-color-high-contrast-*. 값이 같아도 일반 모드와 따로 발행된다
  # Gray. 값은 일반 모드와 같다
  dark-gray-0: oklch(1 0 0)   # #FFFFFF
  dark-gray-5: oklch(0.97 0.002 248)   # #F4F5F6
  dark-gray-10: oklch(0.93 0.003 248)   # #E6E8EA
  dark-gray-20: oklch(0.859 0.007 248)   # #CDD1D5
  dark-gray-30: oklch(0.779 0.012 244)   # #B1B8BE
  dark-gray-40: oklch(0.662 0.019 248)   # #8A949E
  dark-gray-50: oklch(0.567 0.02 246)   # #6D7882
  dark-gray-60: oklch(0.488 0.018 248)   # #58616A
  dark-gray-70: oklch(0.414 0.014 252)   # #464C53
  dark-gray-80: oklch(0.333 0.013 267)   # #33363D
  dark-gray-90: oklch(0.246 0.007 248)   # #1E2124
  dark-gray-95: oklch(0.191 0.004 264)   # #131416
  dark-gray-100: oklch(0 0 0)   # #000000
  # Primary. 값은 일반 모드와 같다
  dark-primary-5: oklch(0.96 0.017 264)   # #ECF2FE
  dark-primary-10: oklch(0.919 0.036 263)   # #D8E5FD
  dark-primary-20: oklch(0.845 0.071 259)   # #B1CEFB
  dark-primary-30: oklch(0.754 0.116 262)   # #86AFF9
  dark-primary-40: oklch(0.64 0.177 262)   # #4C87F6
  dark-primary-50: oklch(0.575 0.214 261)   # #256EF4
  dark-primary-60: oklch(0.481 0.207 262)   # #0B50D0
  dark-primary-70: oklch(0.375 0.155 262)   # #083891
  dark-primary-80: oklch(0.286 0.113 261)   # #052561
  dark-primary-90: oklch(0.211 0.075 260)   # #03163A
  dark-primary-95: oklch(0.173 0.054 258)   # #020F27
  # Secondary. 일반 모드와 값이 다른 계열
  dark-secondary-5: oklch(0.967 0.01 213)   # #EDF6F8
  dark-secondary-10: oklch(0.926 0.025 216)   # #D5EBF1
  dark-secondary-20: oklch(0.854 0.049 214)   # #ABD8E3
  dark-secondary-30: oklch(0.765 0.078 214)   # #75C0D1
  dark-secondary-40: oklch(0.656 0.097 218)   # #3D9FB8
  dark-secondary-50: oklch(0.558 0.089 219)   # #268097
  dark-secondary-60: oklch(0.481 0.075 218)   # #1F687A
  dark-secondary-70: oklch(0.401 0.062 218)   # #17505E
  dark-secondary-80: oklch(0.328 0.049 217)   # #113B45
  dark-secondary-90: oklch(0.292 0.042 216)   # #0E3139
  dark-secondary-95: oklch(0.225 0.03 218)   # #091F25
  # Point. 값은 일반 모드와 같다
  dark-point-5: oklch(0.962 0.013 12)   # #FBEFF0
  dark-point-10: oklch(0.903 0.035 11)   # #F5D6D9
  dark-point-20: oklch(0.807 0.073 13)   # #EBADB2
  dark-point-30: oklch(0.715 0.112 15)   # #E0858C
  dark-point-40: oklch(0.631 0.154 18)   # #D65C66
  dark-point-50: oklch(0.589 0.189 21)   # #D63D4A
  dark-point-60: oklch(0.494 0.164 21)   # #AB2B36
  dark-point-70: oklch(0.39 0.125 21)   # #7A1F26
  dark-point-80: oklch(0.298 0.092 20)   # #521419
  dark-point-90: oklch(0.219 0.06 19)   # #310C0F
  dark-point-95: oklch(0.178 0.043 17)   # #21080A
  # Graphic. 값은 일반 모드와 같다
  dark-graphic-10: oklch(0.942 0.019 263)   # #E5ECF9
  dark-graphic-30: oklch(0.737 0.043 254)   # #98ACC5
  dark-graphic-50: oklch(0.556 0.047 255)   # #61758F
  dark-graphic-70: oklch(0.425 0.055 254)   # #39506C
  dark-graphic-90: oklch(0.344 0.061 255)   # #223A58
  # System. 값은 일반 모드와 같다
  dark-information-5: oklch(0.96 0.019 241)   # #E7F4FE
  dark-information-10: oklch(0.928 0.035 240)   # #D3EBFD
  dark-information-20: oklch(0.842 0.078 242)   # #9ED2FA
  dark-information-30: oklch(0.747 0.127 244)   # #5FB5F7
  dark-information-40: oklch(0.662 0.167 248)   # #2098F3
  dark-information-50: oklch(0.563 0.154 250)   # #0B78CB
  dark-information-60: oklch(0.514 0.14 249)   # #096AB3
  dark-information-70: oklch(0.444 0.118 249)   # #085691
  dark-information-80: oklch(0.336 0.087 248)   # #053961
  dark-information-90: oklch(0.256 0.062 246)   # #03253F
  dark-information-95: oklch(0.21 0.047 244)   # #021A2C
  dark-success-5: oklch(0.961 0.018 151)   # #EAF6EC
  dark-success-10: oklch(0.928 0.033 152)   # #D8EEDD
  dark-success-20: oklch(0.844 0.073 151)   # #A9DAB4
  dark-success-30: oklch(0.769 0.111 150)   # #7EC88E
  dark-success-40: oklch(0.646 0.152 148)   # #3FA654
  dark-success-50: oklch(0.549 0.147 147)   # #228738
  dark-success-60: oklch(0.493 0.119 148)   # #267337
  dark-success-70: oklch(0.43 0.089 148)   # #285D33
  dark-success-80: oklch(0.359 0.071 148)   # #1F4727
  dark-success-90: oklch(0.263 0.047 150)   # #122B18
  dark-success-95: oklch(0.223 0.036 150)   # #0E2012
  dark-warning-5: oklch(0.967 0.034 85)   # #FFF3DB
  dark-warning-10: oklch(0.918 0.085 84)   # #FFE0A3
  dark-warning-20: oklch(0.864 0.139 83)   # #FFC95C
  dark-warning-30: oklch(0.815 0.168 76)   # #FFB114
  dark-warning-40: oklch(0.668 0.141 74)   # #C78500
  dark-warning-50: oklch(0.565 0.119 75)   # #9E6A00
  dark-warning-60: oklch(0.512 0.108 75)   # #8A5C00
  dark-warning-70: oklch(0.402 0.084 77)   # #614100
  dark-warning-80: oklch(0.311 0.065 79)   # #422C00
  dark-warning-90: oklch(0.251 0.052 82)   # #2E1F00
  dark-warning-95: oklch(0.218 0.045 84)   # #241800
  dark-danger-5: oklch(0.962 0.016 32)   # #FDEFEC
  dark-danger-10: oklch(0.926 0.033 32)   # #FCDFD9
  dark-danger-20: oklch(0.819 0.087 31)   # #F7AFA1
  dark-danger-30: oklch(0.738 0.138 33)   # #F48771
  dark-danger-40: oklch(0.668 0.185 33)   # #F05F42
  dark-danger-50: oklch(0.589 0.21 33)   # #DE3412
  dark-danger-60: oklch(0.524 0.185 33)   # #BD2C0F
  dark-danger-70: oklch(0.422 0.141 33)   # #8A240F
  dark-danger-80: oklch(0.321 0.102 33)   # #5C180A
  dark-danger-90: oklch(0.235 0.072 33)   # #390D05
  dark-danger-95: oklch(0.189 0.052 37)   # #260903
  # Alpha. 값은 일반 모드와 같다
  dark-alpha-black0: oklch(0 0 0 / 0)   # #00000000
  dark-alpha-black10: oklch(0 0 0 / 0.1)   # #0000001A
  dark-alpha-black25: oklch(0 0 0 / 0.25)   # #00000040
  dark-alpha-black50: oklch(0 0 0 / 0.5)   # #00000080
  dark-alpha-black75: oklch(0 0 0 / 0.75)   # #000000BF
  dark-alpha-black100: oklch(0 0 0)   # #000000
  dark-alpha-white0: oklch(1 0 0 / 0)   # #FFFFFF00
  dark-alpha-white10: oklch(1 0 0 / 0.1)   # #FFFFFF1A
  dark-alpha-white25: oklch(1 0 0 / 0.25)   # #FFFFFF40
  dark-alpha-white50: oklch(1 0 0 / 0.5)   # #FFFFFF80
  dark-alpha-white75: oklch(1 0 0 / 0.75)   # #FFFFFFBF
  dark-alpha-white100: oklch(1 0 0)   # #FFFFFF
  ## 역할 표면 (surface-*)
  surface-gray-subtler: "{colors.gray-5}"
  surface-gray-subtle: "{colors.gray-10}"
  surface-disabled: "{colors.gray-20}"
  surface-primary-subtler: "{colors.primary-5}"
  surface-secondary-subtler: "{colors.secondary-5}"
  surface-danger-subtler: "{colors.danger-5}"
  surface-warning-subtler: "{colors.warning-5}"
  surface-success-subtler: "{colors.success-5}"
  surface-information-subtler: "{colors.information-5}"
  surface-point-subtler: "{colors.point-5}"
  surface-white: "{colors.gray-0}"
  surface-inverse: "{colors.gray-90}"
  surface-white-static: "{colors.gray-0}"
  surface-inverse-static: "{colors.gray-90}"
  surface-white-subtle: "{colors.gray-0}"
  surface-white-subtler: "{colors.gray-0}"
  dark-surface-gray-subtler: "{colors.dark-gray-95}"
  dark-surface-gray-subtle: "{colors.dark-gray-90}"
  dark-surface-disabled: "{colors.dark-gray-70}"
  dark-surface-primary-subtler: "{colors.dark-primary-95}"
  dark-surface-secondary-subtler: "{colors.dark-secondary-95}"
  dark-surface-danger-subtler: "{colors.dark-danger-95}"
  dark-surface-warning-subtler: "{colors.dark-warning-95}"
  dark-surface-success-subtler: "{colors.dark-success-95}"
  dark-surface-information-subtler: "{colors.dark-information-95}"
  dark-surface-point-subtler: "{colors.dark-point-95}"
  dark-surface-white: "{colors.dark-gray-100}"
  dark-surface-inverse: "{colors.dark-gray-10}"
  dark-surface-white-static: "{colors.dark-gray-0}"
  dark-surface-inverse-static: "{colors.dark-gray-90}"
  dark-surface-white-subtle: "{colors.dark-gray-95}"
  dark-surface-white-subtler: "{colors.dark-gray-90}"
  ## 역할 테두리 (border-*)
  border-gray-light: "{colors.gray-20}"   # 1px 기본 디바이더
  border-gray: "{colors.gray-30}"
  border-secondary-light: "{colors.secondary-10}"
  border-danger-light: "{colors.danger-10}"
  border-danger: "{colors.danger-50}"
  border-warning-light: "{colors.warning-10}"
  border-warning: "{colors.warning-50}"
  border-success-light: "{colors.success-10}"
  border-success: "{colors.success-50}"
  border-information-light: "{colors.information-10}"
  border-information: "{colors.information-50}"
  border-gray-dark: "{colors.gray-60}"
  border-primary: "{colors.primary-50}"
  border-disabled: "{colors.gray-30}"
  border-gray-darker: "{colors.gray-90}"
  border-secondary: "{colors.secondary-70}"
  border-inverse: "{colors.gray-0}"
  border-transparency: "{colors.alpha-black0}"
  border-primary-light: "{colors.primary-10}"
  border-point: "{colors.point-50}"
  border-point-light: "{colors.point-10}"
  dark-border-gray-light: "{colors.dark-gray-80}"
  dark-border-gray: "{colors.dark-gray-70}"
  dark-border-secondary-light: "{colors.dark-secondary-90}"
  dark-border-danger-light: "{colors.dark-danger-90}"
  dark-border-danger: "{colors.dark-danger-50}"
  dark-border-warning-light: "{colors.dark-warning-90}"
  dark-border-warning: "{colors.dark-warning-50}"
  dark-border-success-light: "{colors.dark-success-90}"
  dark-border-success: "{colors.dark-success-50}"
  dark-border-information-light: "{colors.dark-information-90}"
  dark-border-information: "{colors.dark-information-50}"
  dark-border-gray-dark: "{colors.dark-gray-40}"
  dark-border-primary: "{colors.dark-primary-50}"
  dark-border-disabled: "{colors.dark-gray-70}"
  dark-border-gray-darker: "{colors.dark-gray-10}"
  dark-border-secondary: "{colors.dark-secondary-60}"
  dark-border-inverse: "{colors.dark-gray-100}"
  dark-border-transparency: "{colors.dark-alpha-white25}"
  dark-border-primary-light: "{colors.dark-primary-90}"
  dark-border-point: "{colors.dark-point-50}"
  dark-border-point-light: "{colors.dark-point-90}"
  ## 역할 구분선 (divider-*)
  divider-gray-light: "{colors.gray-20}"
  divider-gray: "{colors.gray-40}"
  divider-gray-dark: "{colors.gray-50}"
  divider-primary: "{colors.primary-50}"
  divider-secondary-light: "{colors.secondary-10}"
  divider-secondary: "{colors.secondary-70}"
  divider-error: "{colors.danger-50}"
  divider-primary-light: "{colors.primary-10}"
  divider-inverse: "{colors.gray-0}"
  divider-gray-darker: "{colors.gray-90}"
  divider-point: "{colors.point-50}"
  dark-divider-gray-light: "{colors.dark-gray-80}"
  dark-divider-gray: "{colors.dark-gray-70}"
  dark-divider-gray-dark: "{colors.dark-gray-50}"
  dark-divider-primary: "{colors.dark-primary-50}"
  dark-divider-secondary-light: "{colors.dark-secondary-90}"
  dark-divider-secondary: "{colors.dark-secondary-60}"
  dark-divider-error: "{colors.dark-danger-50}"
  dark-divider-primary-light: "{colors.dark-primary-90}"
  dark-divider-inverse: "{colors.dark-gray-100}"
  dark-divider-gray-darker: "{colors.dark-gray-10}"
  dark-divider-point: "{colors.dark-point-50}"
  ## 역할 글자 (text-*)
  text-bolder: "{colors.gray-95}"   # 제목과 본문 1차 텍스트
  text-subtle: "{colors.gray-70}"   # 2차 텍스트
  text-disabled: "{colors.gray-40}"   # 비활성과 플레이스홀더
  text-disabled-on: "{colors.gray-50}"
  text-primary: "{colors.primary-60}"
  text-secondary: "{colors.secondary-80}"
  text-danger: "{colors.danger-60}"
  text-warning: "{colors.warning-60}"
  text-success: "{colors.success-60}"
  text-information: "{colors.information-60}"
  text-basic: "{colors.gray-90}"
  text-point: "{colors.point-60}"
  text-bolder-inverse: "{colors.gray-0}"
  text-basic-inverse: "{colors.gray-0}"
  text-subtle-inverse: "{colors.gray-30}"
  text-inverse-static: "{colors.gray-0}"   # 색 바탕 위 글자
  text-static: "{colors.gray-90}"
  dark-text-bolder: "{colors.dark-gray-10}"
  dark-text-subtle: "{colors.dark-gray-20}"
  dark-text-disabled: "{colors.dark-gray-60}"
  dark-text-disabled-on: "{colors.dark-gray-50}"
  dark-text-primary: "{colors.dark-primary-20}"
  dark-text-secondary: "{colors.dark-secondary-20}"
  dark-text-danger: "{colors.dark-danger-20}"
  dark-text-warning: "{colors.dark-warning-20}"
  dark-text-success: "{colors.dark-success-20}"
  dark-text-information: "{colors.dark-information-20}"
  dark-text-basic: "{colors.dark-gray-5}"
  dark-text-point: "{colors.dark-point-20}"
  dark-text-bolder-inverse: "{colors.dark-gray-95}"
  dark-text-basic-inverse: "{colors.dark-gray-90}"
  dark-text-subtle-inverse: "{colors.dark-gray-70}"
  dark-text-inverse-static: "{colors.dark-gray-0}"
  dark-text-static: "{colors.dark-gray-90}"
  ## 역할 아이콘 (icon-*)
  icon-gray: "{colors.gray-80}"
  icon-gray-fill: "{colors.gray-20}"
  icon-inverse: "{colors.gray-0}"
  icon-primary: "{colors.primary-50}"
  icon-secondary: "{colors.secondary-80}"
  icon-point: "{colors.point-50}"
  icon-danger: "{colors.danger-50}"
  icon-warning: "{colors.warning-50}"
  icon-success: "{colors.success-50}"
  icon-information: "{colors.information-50}"
  icon-gray-light: "{colors.gray-70}"
  icon-disabled: "{colors.gray-40}"
  icon-disabled-on: "{colors.gray-50}"
  icon-inverse-static: "{colors.gray-0}"
  icon-primary-static: "{colors.primary-50}"
  icon-secondary-static: "{colors.secondary-80}"
  icon-point-static: "{colors.point-50}"
  icon-danger-static: "{colors.danger-50}"
  icon-warning-static: "{colors.warning-50}"
  icon-success-static: "{colors.success-50}"
  icon-information-static: "{colors.information-50}"
  icon-gray-static: "{colors.gray-80}"
  dark-icon-gray: "{colors.dark-gray-5}"
  dark-icon-gray-fill: "{colors.dark-gray-70}"
  dark-icon-inverse: "{colors.dark-gray-90}"
  dark-icon-primary: "{colors.dark-primary-20}"
  dark-icon-secondary: "{colors.dark-secondary-20}"
  dark-icon-point: "{colors.dark-point-20}"
  dark-icon-danger: "{colors.dark-danger-20}"
  dark-icon-warning: "{colors.dark-warning-20}"
  dark-icon-success: "{colors.dark-success-20}"
  dark-icon-information: "{colors.dark-information-20}"
  dark-icon-gray-light: "{colors.dark-gray-20}"
  dark-icon-disabled: "{colors.dark-gray-60}"
  dark-icon-disabled-on: "{colors.dark-gray-50}"
  dark-icon-inverse-static: "{colors.dark-gray-0}"
  dark-icon-primary-static: "{colors.dark-primary-50}"
  dark-icon-secondary-static: "{colors.dark-secondary-80}"
  dark-icon-point-static: "{colors.dark-point-50}"
  dark-icon-danger-static: "{colors.dark-danger-50}"
  dark-icon-warning-static: "{colors.dark-warning-50}"
  dark-icon-success-static: "{colors.dark-success-50}"
  dark-icon-information-static: "{colors.dark-information-50}"
  dark-icon-gray-static: "{colors.dark-gray-80}"
  ## 역할 링크 (link-*)
  link-default: "{colors.primary-50}"
  link-hover: "{colors.primary-60}"
  link-pressed: "{colors.primary-70}"
  dark-link-default: "{colors.dark-primary-30}"
  dark-link-hover: "{colors.dark-primary-20}"
  dark-link-pressed: "{colors.dark-primary-10}"
  ## 역할 버튼 (button-*)
  button-primary-fill: "{colors.primary-50}"
  button-primary-fill-hover: "{colors.primary-60}"
  button-primary-fill-pressed: "{colors.primary-70}"
  button-secondary-fill: "{colors.primary-5}"
  button-secondary-fill-hover: "{colors.primary-10}"
  button-secondary-fill-pressed: "{colors.primary-20}"
  button-secondary-border: "{colors.primary-50}"
  button-tertiary-fill: "{colors.alpha-white0}"
  button-tertiary-fill-hover: "{colors.gray-5}"
  button-tertiary-fill-pressed: "{colors.gray-10}"
  button-tertiary-border: "{colors.gray-60}"
  button-disabled-fill: "{colors.gray-20}"
  button-text-fill-hover: "{colors.secondary-5}"
  button-text-fill-pressed: "{colors.secondary-10}"
  button-text-fill: "{colors.alpha-white0}"
  button-text-border: "{colors.alpha-black0}"
  button-disabled-border: "{colors.gray-30}"
  dark-button-primary-fill: "{colors.dark-primary-50}"
  dark-button-primary-fill-hover: "{colors.dark-primary-60}"
  dark-button-primary-fill-pressed: "{colors.dark-primary-70}"
  dark-button-secondary-fill: "{colors.dark-primary-95}"
  dark-button-secondary-fill-hover: "{colors.dark-primary-90}"
  dark-button-secondary-fill-pressed: "{colors.dark-primary-80}"
  dark-button-secondary-border: "{colors.dark-primary-50}"
  dark-button-tertiary-fill: "{colors.dark-alpha-black0}"
  dark-button-tertiary-fill-hover: "{colors.dark-gray-95}"
  dark-button-tertiary-fill-pressed: "{colors.dark-gray-80}"
  dark-button-tertiary-border: "{colors.dark-gray-40}"
  dark-button-disabled-fill: "{colors.dark-gray-80}"
  dark-button-text-fill-hover: "{colors.dark-secondary-95}"
  dark-button-text-fill-pressed: "{colors.dark-secondary-90}"
  dark-button-text-fill: "{colors.dark-alpha-black0}"
  dark-button-text-border: "{colors.dark-alpha-white50}"
  dark-button-disabled-border: "{colors.dark-gray-70}"
  ## 역할 바탕 (background-*)
  background-white: "{colors.gray-0}"   # 페이지 바탕
  background-inverse: "{colors.gray-90}"
  background-gray-subtler: "{colors.gray-5}"
  background-gray-subtle: "{colors.gray-10}"
  background-dim: "{colors.alpha-black75}"
  dark-background-white: "{colors.dark-gray-100}"
  dark-background-inverse: "{colors.dark-gray-10}"
  dark-background-gray-subtler: "{colors.dark-gray-95}"
  dark-background-gray-subtle: "{colors.dark-gray-90}"
  dark-background-dim: "{colors.dark-alpha-black75}"
  ## 역할 요소 (element-*)
  element-disabled-light: "{colors.gray-20}"
  element-disabled-dark: "{colors.gray-40}"
  element-gray-lighter: "{colors.gray-5}"
  element-gray-light: "{colors.gray-10}"
  element-gray: "{colors.gray-50}"
  element-primary-lighter: "{colors.primary-5}"
  element-primary-light: "{colors.primary-10}"
  element-primary: "{colors.primary-50}"
  element-secondary-lighter: "{colors.secondary-5}"
  element-secondary-light: "{colors.secondary-10}"
  element-secondary: "{colors.secondary-70}"
  element-point-lighter: "{colors.point-5}"
  element-point-light: "{colors.point-10}"
  element-point: "{colors.point-50}"
  element-danger-lighter: "{colors.danger-5}"
  element-danger: "{colors.danger-50}"
  element-warning-lighter: "{colors.warning-5}"
  element-warning: "{colors.warning-30}"
  element-success-lighter: "{colors.success-5}"
  element-success: "{colors.success-50}"
  element-information-lighter: "{colors.information-5}"
  element-information: "{colors.information-50}"
  element-inverse: "{colors.gray-0}"
  element-gray-dark: "{colors.gray-60}"
  element-inverse-static: "{colors.gray-0}"
  dark-element-disabled-light: "{colors.dark-gray-80}"
  dark-element-disabled-dark: "{colors.dark-gray-60}"
  dark-element-gray-lighter: "{colors.dark-gray-95}"
  dark-element-gray-light: "{colors.dark-gray-90}"
  dark-element-gray: "{colors.dark-gray-50}"
  dark-element-primary-lighter: "{colors.dark-primary-95}"
  dark-element-primary-light: "{colors.dark-primary-90}"
  dark-element-primary: "{colors.dark-primary-50}"
  dark-element-secondary-lighter: "{colors.dark-secondary-95}"
  dark-element-secondary-light: "{colors.dark-secondary-90}"
  dark-element-secondary: "{colors.dark-secondary-60}"
  dark-element-point-lighter: "{colors.dark-point-95}"
  dark-element-point-light: "{colors.dark-point-90}"
  dark-element-point: "{colors.dark-point-50}"
  dark-element-danger-lighter: "{colors.dark-danger-95}"
  dark-element-danger: "{colors.dark-danger-50}"
  dark-element-warning-lighter: "{colors.dark-warning-95}"
  dark-element-warning: "{colors.dark-warning-30}"
  dark-element-success-lighter: "{colors.dark-success-95}"
  dark-element-success: "{colors.dark-success-50}"
  dark-element-information-lighter: "{colors.dark-information-95}"
  dark-element-information: "{colors.dark-information-50}"
  dark-element-inverse: "{colors.dark-gray-95}"
  dark-element-gray-dark: "{colors.dark-gray-40}"
  dark-element-inverse-static: "{colors.dark-gray-0}"
  ## 역할 동작 (action-*)
  action-white: "{colors.gray-0}"
  action-primary: "{colors.alpha-white0}"
  action-primary-hover: "{colors.primary-5}"
  action-primary-pressed: "{colors.primary-10}"
  action-secondary: "{colors.alpha-white0}"
  action-secondary-hover: "{colors.secondary-5}"
  action-secondary-pressed: "{colors.secondary-10}"
  action-secondary-selected: "{colors.secondary-5}"
  action-secondary-on: "{colors.alpha-white0}"
  action-secondary-on-hover: "{colors.gray-0}"
  action-secondary-on-pressed: "{colors.secondary-10}"
  action-secondary-on-selected: "{colors.gray-0}"
  action-secondary-active: "{colors.secondary-70}"
  action-primary-active: "{colors.primary-50}"
  action-disabled: "{colors.gray-20}"
  action-primary-selected: "{colors.primary-5}"
  dark-action-white: "{colors.gray-100}"
  dark-action-primary: "{colors.dark-alpha-black0}"
  dark-action-primary-hover: "{colors.dark-primary-95}"
  dark-action-primary-pressed: "{colors.dark-primary-90}"
  dark-action-secondary: "{colors.alpha-black0}"
  dark-action-secondary-hover: "{colors.dark-secondary-95}"
  dark-action-secondary-pressed: "{colors.dark-secondary-90}"
  dark-action-secondary-selected: "{colors.dark-secondary-95}"
  dark-action-secondary-on: "{colors.dark-alpha-black0}"
  dark-action-secondary-on-hover: "{colors.dark-gray-100}"
  dark-action-secondary-on-pressed: "{colors.dark-secondary-90}"
  dark-action-secondary-on-selected: "{colors.dark-gray-95}"
  dark-action-secondary-active: "{colors.dark-secondary-60}"
  dark-action-primary-active: "{colors.dark-primary-50}"
  dark-action-disabled: "{colors.dark-gray-80}"
  dark-action-primary-selected: "{colors.dark-primary-95}"
  ## 역할 입력 (input-*)
  input-border: "{colors.gray-60}"
  input-border-disabled: "{colors.gray-30}"
  input-border-active: "{colors.primary-50}"
  input-border-error: "{colors.danger-50}"
  input-surface: "{colors.gray-0}"
  input-surface-disabled: "{colors.gray-20}"
  dark-input-border: "{colors.dark-gray-40}"
  dark-input-border-disabled: "{colors.dark-gray-70}"
  dark-input-border-active: "{colors.dark-primary-50}"
  dark-input-border-error: "{colors.dark-danger-50}"
  dark-input-surface: "{colors.dark-gray-90}"
  dark-input-surface-disabled: "{colors.dark-gray-95}"
  ## 역할 그래픽 (graphic-*)
  graphic-blue-subtler: "{colors.graphic-10}"
  graphic-blue-subtle: "{colors.graphic-30}"
  graphic-blue: "{colors.graphic-50}"
  graphic-blue-dark: "{colors.graphic-70}"
  graphic-blue-darker: "{colors.graphic-90}"
  graphic-red-subtler: "{colors.point-5}"
  graphic-red-subtle: "{colors.point-10}"
  graphic-red: "{colors.dark-point-20}"
  graphic-red-dark: "{colors.dark-point-40}"
  graphic-red-darker: "{colors.dark-point-70}"
  graphic-brand: "{colors.primary-50}"
  dark-graphic-blue-subtler: "{colors.dark-graphic-10}"
  dark-graphic-blue-subtle: "{colors.dark-graphic-30}"
  dark-graphic-blue: "{colors.dark-graphic-50}"
  dark-graphic-blue-dark: "{colors.dark-graphic-70}"
  dark-graphic-blue-darker: "{colors.dark-graphic-90}"
  dark-graphic-red-subtler: "{colors.dark-point-5}"
  dark-graphic-red-subtle: "{colors.dark-point-10}"
  dark-graphic-red: "{colors.dark-point-20}"
  dark-graphic-red-dark: "{colors.dark-point-40}"
  dark-graphic-red-darker: "{colors.dark-point-70}"
  dark-graphic-brand: "{colors.dark-primary-50}"
  ## 역할 투명도와 그림자 (alpha-*)
  alpha-base100: "{colors.alpha-white100}"
  alpha-base50: "{colors.alpha-white50}"
  alpha-base25: "{colors.dark-alpha-white25}"
  alpha-base0: "{colors.alpha-white0}"
  alpha-inverse100: "{colors.alpha-black100}"
  alpha-inverse50: "{colors.alpha-black50}"
  alpha-inverse25: "{colors.alpha-black25}"
  alpha-inverse0: "{colors.alpha-black0}"
  alpha-base75: "{colors.alpha-white75}"
  alpha-inverse75: "{colors.alpha-black75}"
  alpha-inverse10: "{colors.alpha-black10}"
  alpha-base10: "{colors.dark-alpha-white10}"
  dark-alpha-base100: "{colors.dark-alpha-black100}"
  dark-alpha-base50: "{colors.dark-alpha-black50}"
  dark-alpha-base25: "{colors.dark-alpha-black25}"
  dark-alpha-base0: "{colors.alpha-black0}"
  dark-alpha-inverse100: "{colors.dark-alpha-white100}"
  dark-alpha-inverse50: "{colors.dark-alpha-white50}"
  dark-alpha-inverse25: "{colors.dark-alpha-white25}"
  dark-alpha-inverse0: "{colors.dark-alpha-white0}"
  dark-alpha-base75: "{colors.dark-alpha-black75}"
  dark-alpha-inverse75: "{colors.dark-alpha-white75}"
  dark-alpha-inverse10: "{colors.dark-alpha-black25}"
  dark-alpha-base10: "{colors.dark-alpha-black10}"
typography:
  display-l:
    fontSize: 60px
    lineHeight: 1.5
    letterSpacing: 1px
  display-m:
    fontSize: 44px
    lineHeight: 1.5
    letterSpacing: 1px
  display-s:
    fontSize: 36px
    lineHeight: 1.5
    letterSpacing: 1px
  heading-xl:
    fontSize: 40px
    lineHeight: 1.5
    letterSpacing: 1px
  heading-l:
    fontSize: 32px
    lineHeight: 1.5
    letterSpacing: 1px
  heading-m:
    fontSize: 24px
    lineHeight: 1.5
  heading-s:
    fontSize: 19px
    lineHeight: 1.5
  heading-xs:
    fontSize: 17px
    lineHeight: 1.5
  heading-xxs:
    fontSize: 15px
    lineHeight: 1.5
  body-l:
    fontSize: 19px
    lineHeight: 1.5
  body-m:
    fontSize: 17px
    lineHeight: 1.5
  body-s:
    fontSize: 15px
    lineHeight: 1.5
  body-xs:
    fontSize: 13px
    lineHeight: 1.5
spacing:
  space-1: 4px
  space-2: 8px
  space-3: 12px
  space-4: 16px
  space-5: 20px
  space-6: 24px
  space-8: 32px
  space-10: 40px
  space-12: 48px
  space-16: 64px
  space-20: 80px
rounded:
  radius-xsmall: 2px
  radius-small: 4px   # badge, tooltip, 체크박스, 32px 버튼
  radius-medium1: 6px   # 40px과 48px 버튼, 입력란, 채운 탭
  radius-medium3: 8px   # 56px과 64px 버튼, 56px 입력란. 컴포넌트 CSS 기준이고, 형태 페이지의 표는 이 높이에도 6px
  radius-large: 10px   # accordion, 긴급 공지 배너
  radius-xlarge: 12px   # 카드, 모달, 캘린더. 컴포넌트 CSS 기준이고, 형태 페이지의 표는 카드를 10px 단계에 둠
  radius-max: 1000px   # tag, 라디오, 단계 표시의 원. 컴포넌트 CSS 기준이고, 형태 페이지의 표는 태그와 라디오를 4px 단계에 둠
elevation:
  shadow-2: 0 0 2px 0 oklch(0 0 0 / 0.05), 0 4px 8px 0 oklch(0 0 0 / 0.08)   # 드롭다운, 긴급 공지 배너. 엘리베이션 페이지의 적용 예도 shadow2, 같은 페이지의 단계 설명은 긴급 알림을 4단계로 적음
  shadow-3: 0 0 2px 0 oklch(0 0 0 / 0.08), 0 8px 16px 0 oklch(0 0 0 / 0.12)   # 도움말 풍선, 도움 패널. 엘리베이션 페이지는 툴팁에도 shadow3, 컴포넌트 CSS의 툴팁에는 그림자 없음
  shadow-4: 0 0 2px 0 oklch(0 0 0 / 0.08), 0 16px 24px 0 oklch(0 0 0 / 0.12)   # 모달
fonts:
  font-sans: Pretendard GOV   # 상류 --krds-typo-font-type 값 그대로, 대체 글꼴 없이 하나만 발행. 본문 Typography 스택의 "Pretendard" 부터는 이 값에 없음
font-sans-src: https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard-gov-dynamic-subset.min.css
---

# KRDS — design.md

KRDS는 정부와 공공기관이 함께 쓰는 공공 디지털 서비스 표준이고 [src:2], 일반 모드와 선명한 화면 모드를 함께 제공해 접근성을 고려한다 [src:3].

> Korea government Reusable Design System (전자정부 디자인 시스템) v1.0.0. 행정안전부가 발행하는 대한민국 공공 부문 디지털 서비스의 공식 UI/UX 표준이다 [src:2].

## Brand & Style

KRDS는 중앙행정기관·공공기관·지방자치단체가 공유하는 단일 시각 언어로, 신뢰·안정·접근성을 핵심 정서로 삼는다 [src:2]. 톤은 "informational, neutral and respectful — not marketing" — 정보 전달과 절차 안내가 목적이며, 마케팅적 과장이나 유희적 표현은 배제한다. v1.0.0 핸드오프 번들은 38개 컴포넌트 프리뷰와 11개 패턴 페이지(포털 홈·로그인·회원가입·5단계 민원 신청 폼·신청 완료·게시판 목록/상세·마이페이지·고객센터·오류 페이지·모바일 홈)를 갖춘 포괄적 UI 킷으로 제공되며, 단일 컴포넌트부터 완성된 화면 흐름까지 동일한 토큰 체계 위에서 조립된다 [src:1][src:4].

대상 사용자는 세 층위로 정의된다. 디자이너에게는 Figma 라이브러리와 스타일 가이드를, 개발자에게는 컴포넌트와 토큰을, 그리고 도입·QA를 담당하는 공무원에게는 적용 지침을 제공한다 [src:1]. 최종 수혜자는 대한민국 국민이며, 그중에서도 **사용자 접근성 (accessibility)** 즉 장애인·고령자·아동·외국인을 명시적으로 고려한다 [src:3]. 이를 위해 표준형 스타일은 일반 모드와 **선명한 화면 모드**(색상 대비를 높인 모드)를 함께 제공한다 [src:3].

시각 언어는 절제와 정형으로 요약된다. 표면은 평면(flat)이며 그라디언트는 장식 목적으로 사용하지 않는다. 이미지는 마케팅 모듈에 한해 풀블리드 사진(따뜻하고 가공이 적은 실사)을 쓰고, 빈 상태(empty state)는 평면 기하학 일러스트레이션으로 처리한다. 손그림·텍스처·반복 패턴은 사용하지 않는다. **이모지는 어떤 자리에도 사용하지 않으며**, 유니코드 글리프로 아이콘을 대체하지도 않는다. 표준 스타일(Standard Style)은 정부 상징을 표시하는 중앙행정기관에 강제 적용되고, 자체 로고를 가진 공공기관에는 기본 규칙을 유지하면서 부분적으로 변형 가능한 적응 스타일(Adaptive Style)이 허용된다 [src:2].

## Colors

> **역할 색 추가와 이름 정정(2027-01-02).** npm 패키지 `krds-uiux` 1.1.0 의 토큰 파일 [src:17]과 대조해, 그 파일이 발행하는 역할 색 186개를 두 모드 모두 공식 이름으로 실었다(아래 「역할 색」). 이전 판이 지어 쓰던 글자, 바탕, 테두리 역할 이름은 없앴다. 단계 색은 이 대조에서 바뀐 값이 없고, 빠져 있던 System 단계와 투명도 단계, 선명한 화면 모드의 단계를 더했다. 2026년 판의 단계 이름은 공식과 어긋난 곳이 있으므로(공식 `gray-5` 를 `gray-10` 으로 적음, 다른 계열에는 공식 단계와 다른 값도 섞여 있었음), 그 판에서 색을 옮겨 쓴 곳은 이름이 아니라 hex 로 다시 찾는다.

KRDS 색 체계는 **Gray, Primary, Secondary, Accent, Graphic, System** 6분류로 구성되며, Gray는 13단계다 [src:3]. Accent는 공식 정의상 **"강조 요소로 제한적 사용 (새로운 알림, 중요 알림 배지 등)"**이고, Graphic은 "그래프나 배너, 일러스트 등 보조 요소"다 [src:3]. 토큰 파일은 Accent 를 `point` 라는 이름으로 발행하므로 아래 토큰도 `point-*` 로 적는다 [src:8].

위 토큰의 hex 는 토큰 파일이 발행하는 값이고, OKLCH 는 그 hex 를 변환한 것이다. 접두 없는 단계는 일반 모드(`--krds-color-light-*`), `dark-` 가 붙은 단계는 선명한 화면 모드(`--krds-color-high-contrast-*`)의 값이다 [src:17]. System 은 information, success, warning, danger 네 계열이 11단계씩이고, `alpha-black*` 과 `alpha-white*` 는 이름의 숫자만큼 불투명한 검정과 흰색이다. 두 모드는 단계 이름이 같고, 값이 다른 것은 Secondary 계열이다 [src:17].

KRDS 색상 가이드는 단계 번호 40, 50, 70, 90을 WCAG 명도 대비 3:1, 4.5:1, 7:1, 15:1에 대응시키는 "매직 넘버" 규약을 둔다 [src:3].

**동작의 색.** 버튼, 입력란, 선택 컨트롤은 Primary 를 쓰고, 메뉴, 탭, 페이지 번호, 표 머리는 Secondary 를 쓴다 [src:10]. 보조 동작의 바탕은 투명에서 hover `{colors.secondary-5}`, pressed `{colors.secondary-10}` 로 바뀐다 [src:8].

### 역할 색

토큰 파일은 쓰임새마다 이름 붙인 역할 색을 일반 모드(`--krds-light-color-*`)와 선명한 화면 모드(`--krds-high-contrast-color-*`)에 같은 이름으로 186개씩 발행한다 [src:17]. 이 문서의 이름은 그 접두를 뗀 것이다. `--krds-light-color-text-bolder` 는 `{colors.text-bolder}`, `--krds-high-contrast-color-text-bolder` 는 `{colors.dark-text-bolder}` 로 찾는다.

선명한 화면 모드에 `dark-` 를 붙인 까닭은 이 모드의 바탕이 검정이고, 패키지의 공통 CSS 가 `data-krds-mode="theme"` 일 때 시스템의 다크 설정에서 이 모드의 색을 쓰기 때문이다 [src:11][src:17]. `dark-` 는 이 카탈로그가 붙인 접두이고, 공식 이름은 `high-contrast` 다.

- 역할 182개는 두 모드 모두 단계 색 하나를 가리킨다. `link-visited` 와 `alpha-shadow1`, `alpha-shadow2`, `alpha-shadow3` 은 토큰 파일이 값을 직접 적어 표에만 싣는다 [src:17].
- 토큰 파일이 반대 모드의 단계를 가리키는 역할은 그대로 옮겼다. 일반 모드의 `graphic-red`, `graphic-red-dark`, `graphic-red-darker`, `alpha-base25`, `alpha-base10` 과 선명한 화면 모드의 `action-white`, `action-secondary`, `alpha-base0` 이다 [src:17].
- 이름 끝의 `-dark`, `-darker`, `-light` 는 같은 모드 안의 진하기이고 모드를 가리키지 않는다.

#### 표면 (`surface-*`)

| 역할 | 일반 모드 | 선명한 화면 모드(high-contrast) |
| --- | --- | --- |
| `surface-gray-subtler` | `{colors.gray-5}` | `{colors.dark-gray-95}` |
| `surface-gray-subtle` | `{colors.gray-10}` | `{colors.dark-gray-90}` |
| `surface-disabled` | `{colors.gray-20}` | `{colors.dark-gray-70}` |
| `surface-primary-subtler` | `{colors.primary-5}` | `{colors.dark-primary-95}` |
| `surface-secondary-subtler` | `{colors.secondary-5}` | `{colors.dark-secondary-95}` |
| `surface-danger-subtler` | `{colors.danger-5}` | `{colors.dark-danger-95}` |
| `surface-warning-subtler` | `{colors.warning-5}` | `{colors.dark-warning-95}` |
| `surface-success-subtler` | `{colors.success-5}` | `{colors.dark-success-95}` |
| `surface-information-subtler` | `{colors.information-5}` | `{colors.dark-information-95}` |
| `surface-point-subtler` | `{colors.point-5}` | `{colors.dark-point-95}` |
| `surface-white` | `{colors.gray-0}` | `{colors.dark-gray-100}` |
| `surface-inverse` | `{colors.gray-90}` | `{colors.dark-gray-10}` |
| `surface-white-static` | `{colors.gray-0}` | `{colors.dark-gray-0}` |
| `surface-inverse-static` | `{colors.gray-90}` | `{colors.dark-gray-90}` |
| `surface-white-subtle` | `{colors.gray-0}` | `{colors.dark-gray-95}` |
| `surface-white-subtler` | `{colors.gray-0}` | `{colors.dark-gray-90}` |

#### 테두리 (`border-*`)

| 역할 | 일반 모드 | 선명한 화면 모드(high-contrast) |
| --- | --- | --- |
| `border-gray-light` | `{colors.gray-20}` | `{colors.dark-gray-80}` |
| `border-gray` | `{colors.gray-30}` | `{colors.dark-gray-70}` |
| `border-secondary-light` | `{colors.secondary-10}` | `{colors.dark-secondary-90}` |
| `border-danger-light` | `{colors.danger-10}` | `{colors.dark-danger-90}` |
| `border-danger` | `{colors.danger-50}` | `{colors.dark-danger-50}` |
| `border-warning-light` | `{colors.warning-10}` | `{colors.dark-warning-90}` |
| `border-warning` | `{colors.warning-50}` | `{colors.dark-warning-50}` |
| `border-success-light` | `{colors.success-10}` | `{colors.dark-success-90}` |
| `border-success` | `{colors.success-50}` | `{colors.dark-success-50}` |
| `border-information-light` | `{colors.information-10}` | `{colors.dark-information-90}` |
| `border-information` | `{colors.information-50}` | `{colors.dark-information-50}` |
| `border-gray-dark` | `{colors.gray-60}` | `{colors.dark-gray-40}` |
| `border-primary` | `{colors.primary-50}` | `{colors.dark-primary-50}` |
| `border-disabled` | `{colors.gray-30}` | `{colors.dark-gray-70}` |
| `border-gray-darker` | `{colors.gray-90}` | `{colors.dark-gray-10}` |
| `border-secondary` | `{colors.secondary-70}` | `{colors.dark-secondary-60}` |
| `border-inverse` | `{colors.gray-0}` | `{colors.dark-gray-100}` |
| `border-transparency` | `{colors.alpha-black0}` | `{colors.dark-alpha-white25}` |
| `border-primary-light` | `{colors.primary-10}` | `{colors.dark-primary-90}` |
| `border-point` | `{colors.point-50}` | `{colors.dark-point-50}` |
| `border-point-light` | `{colors.point-10}` | `{colors.dark-point-90}` |

#### 구분선 (`divider-*`)

| 역할 | 일반 모드 | 선명한 화면 모드(high-contrast) |
| --- | --- | --- |
| `divider-gray-light` | `{colors.gray-20}` | `{colors.dark-gray-80}` |
| `divider-gray` | `{colors.gray-40}` | `{colors.dark-gray-70}` |
| `divider-gray-dark` | `{colors.gray-50}` | `{colors.dark-gray-50}` |
| `divider-primary` | `{colors.primary-50}` | `{colors.dark-primary-50}` |
| `divider-secondary-light` | `{colors.secondary-10}` | `{colors.dark-secondary-90}` |
| `divider-secondary` | `{colors.secondary-70}` | `{colors.dark-secondary-60}` |
| `divider-error` | `{colors.danger-50}` | `{colors.dark-danger-50}` |
| `divider-primary-light` | `{colors.primary-10}` | `{colors.dark-primary-90}` |
| `divider-inverse` | `{colors.gray-0}` | `{colors.dark-gray-100}` |
| `divider-gray-darker` | `{colors.gray-90}` | `{colors.dark-gray-10}` |
| `divider-point` | `{colors.point-50}` | `{colors.dark-point-50}` |

#### 글자 (`text-*`)

| 역할 | 일반 모드 | 선명한 화면 모드(high-contrast) |
| --- | --- | --- |
| `text-bolder` | `{colors.gray-95}` | `{colors.dark-gray-10}` |
| `text-subtle` | `{colors.gray-70}` | `{colors.dark-gray-20}` |
| `text-disabled` | `{colors.gray-40}` | `{colors.dark-gray-60}` |
| `text-disabled-on` | `{colors.gray-50}` | `{colors.dark-gray-50}` |
| `text-primary` | `{colors.primary-60}` | `{colors.dark-primary-20}` |
| `text-secondary` | `{colors.secondary-80}` | `{colors.dark-secondary-20}` |
| `text-danger` | `{colors.danger-60}` | `{colors.dark-danger-20}` |
| `text-warning` | `{colors.warning-60}` | `{colors.dark-warning-20}` |
| `text-success` | `{colors.success-60}` | `{colors.dark-success-20}` |
| `text-information` | `{colors.information-60}` | `{colors.dark-information-20}` |
| `text-basic` | `{colors.gray-90}` | `{colors.dark-gray-5}` |
| `text-point` | `{colors.point-60}` | `{colors.dark-point-20}` |
| `text-bolder-inverse` | `{colors.gray-0}` | `{colors.dark-gray-95}` |
| `text-basic-inverse` | `{colors.gray-0}` | `{colors.dark-gray-90}` |
| `text-subtle-inverse` | `{colors.gray-30}` | `{colors.dark-gray-70}` |
| `text-inverse-static` | `{colors.gray-0}` | `{colors.dark-gray-0}` |
| `text-static` | `{colors.gray-90}` | `{colors.dark-gray-90}` |

#### 아이콘 (`icon-*`)

| 역할 | 일반 모드 | 선명한 화면 모드(high-contrast) |
| --- | --- | --- |
| `icon-gray` | `{colors.gray-80}` | `{colors.dark-gray-5}` |
| `icon-gray-fill` | `{colors.gray-20}` | `{colors.dark-gray-70}` |
| `icon-inverse` | `{colors.gray-0}` | `{colors.dark-gray-90}` |
| `icon-primary` | `{colors.primary-50}` | `{colors.dark-primary-20}` |
| `icon-secondary` | `{colors.secondary-80}` | `{colors.dark-secondary-20}` |
| `icon-point` | `{colors.point-50}` | `{colors.dark-point-20}` |
| `icon-danger` | `{colors.danger-50}` | `{colors.dark-danger-20}` |
| `icon-warning` | `{colors.warning-50}` | `{colors.dark-warning-20}` |
| `icon-success` | `{colors.success-50}` | `{colors.dark-success-20}` |
| `icon-information` | `{colors.information-50}` | `{colors.dark-information-20}` |
| `icon-gray-light` | `{colors.gray-70}` | `{colors.dark-gray-20}` |
| `icon-disabled` | `{colors.gray-40}` | `{colors.dark-gray-60}` |
| `icon-disabled-on` | `{colors.gray-50}` | `{colors.dark-gray-50}` |
| `icon-inverse-static` | `{colors.gray-0}` | `{colors.dark-gray-0}` |
| `icon-primary-static` | `{colors.primary-50}` | `{colors.dark-primary-50}` |
| `icon-secondary-static` | `{colors.secondary-80}` | `{colors.dark-secondary-80}` |
| `icon-point-static` | `{colors.point-50}` | `{colors.dark-point-50}` |
| `icon-danger-static` | `{colors.danger-50}` | `{colors.dark-danger-50}` |
| `icon-warning-static` | `{colors.warning-50}` | `{colors.dark-warning-50}` |
| `icon-success-static` | `{colors.success-50}` | `{colors.dark-success-50}` |
| `icon-information-static` | `{colors.information-50}` | `{colors.dark-information-50}` |
| `icon-gray-static` | `{colors.gray-80}` | `{colors.dark-gray-80}` |

#### 링크 (`link-*`)

| 역할 | 일반 모드 | 선명한 화면 모드(high-contrast) |
| --- | --- | --- |
| `link-default` | `{colors.primary-50}` | `{colors.dark-primary-30}` |
| `link-hover` | `{colors.primary-60}` | `{colors.dark-primary-20}` |
| `link-pressed` | `{colors.primary-70}` | `{colors.dark-primary-10}` |
| `link-visited` | #5917b8 ≈ `oklch(0.424 0.22 292)` | #c49ff9 ≈ `oklch(0.769 0.131 302)` |

#### 버튼 (`button-*`)

| 역할 | 일반 모드 | 선명한 화면 모드(high-contrast) |
| --- | --- | --- |
| `button-primary-fill` | `{colors.primary-50}` | `{colors.dark-primary-50}` |
| `button-primary-fill-hover` | `{colors.primary-60}` | `{colors.dark-primary-60}` |
| `button-primary-fill-pressed` | `{colors.primary-70}` | `{colors.dark-primary-70}` |
| `button-secondary-fill` | `{colors.primary-5}` | `{colors.dark-primary-95}` |
| `button-secondary-fill-hover` | `{colors.primary-10}` | `{colors.dark-primary-90}` |
| `button-secondary-fill-pressed` | `{colors.primary-20}` | `{colors.dark-primary-80}` |
| `button-secondary-border` | `{colors.primary-50}` | `{colors.dark-primary-50}` |
| `button-tertiary-fill` | `{colors.alpha-white0}` | `{colors.dark-alpha-black0}` |
| `button-tertiary-fill-hover` | `{colors.gray-5}` | `{colors.dark-gray-95}` |
| `button-tertiary-fill-pressed` | `{colors.gray-10}` | `{colors.dark-gray-80}` |
| `button-tertiary-border` | `{colors.gray-60}` | `{colors.dark-gray-40}` |
| `button-disabled-fill` | `{colors.gray-20}` | `{colors.dark-gray-80}` |
| `button-text-fill-hover` | `{colors.secondary-5}` | `{colors.dark-secondary-95}` |
| `button-text-fill-pressed` | `{colors.secondary-10}` | `{colors.dark-secondary-90}` |
| `button-text-fill` | `{colors.alpha-white0}` | `{colors.dark-alpha-black0}` |
| `button-text-border` | `{colors.alpha-black0}` | `{colors.dark-alpha-white50}` |
| `button-disabled-border` | `{colors.gray-30}` | `{colors.dark-gray-70}` |

#### 바탕 (`background-*`)

| 역할 | 일반 모드 | 선명한 화면 모드(high-contrast) |
| --- | --- | --- |
| `background-white` | `{colors.gray-0}` | `{colors.dark-gray-100}` |
| `background-inverse` | `{colors.gray-90}` | `{colors.dark-gray-10}` |
| `background-gray-subtler` | `{colors.gray-5}` | `{colors.dark-gray-95}` |
| `background-gray-subtle` | `{colors.gray-10}` | `{colors.dark-gray-90}` |
| `background-dim` | `{colors.alpha-black75}` | `{colors.dark-alpha-black75}` |

#### 요소 (`element-*`)

| 역할 | 일반 모드 | 선명한 화면 모드(high-contrast) |
| --- | --- | --- |
| `element-disabled-light` | `{colors.gray-20}` | `{colors.dark-gray-80}` |
| `element-disabled-dark` | `{colors.gray-40}` | `{colors.dark-gray-60}` |
| `element-gray-lighter` | `{colors.gray-5}` | `{colors.dark-gray-95}` |
| `element-gray-light` | `{colors.gray-10}` | `{colors.dark-gray-90}` |
| `element-gray` | `{colors.gray-50}` | `{colors.dark-gray-50}` |
| `element-primary-lighter` | `{colors.primary-5}` | `{colors.dark-primary-95}` |
| `element-primary-light` | `{colors.primary-10}` | `{colors.dark-primary-90}` |
| `element-primary` | `{colors.primary-50}` | `{colors.dark-primary-50}` |
| `element-secondary-lighter` | `{colors.secondary-5}` | `{colors.dark-secondary-95}` |
| `element-secondary-light` | `{colors.secondary-10}` | `{colors.dark-secondary-90}` |
| `element-secondary` | `{colors.secondary-70}` | `{colors.dark-secondary-60}` |
| `element-point-lighter` | `{colors.point-5}` | `{colors.dark-point-95}` |
| `element-point-light` | `{colors.point-10}` | `{colors.dark-point-90}` |
| `element-point` | `{colors.point-50}` | `{colors.dark-point-50}` |
| `element-danger-lighter` | `{colors.danger-5}` | `{colors.dark-danger-95}` |
| `element-danger` | `{colors.danger-50}` | `{colors.dark-danger-50}` |
| `element-warning-lighter` | `{colors.warning-5}` | `{colors.dark-warning-95}` |
| `element-warning` | `{colors.warning-30}` | `{colors.dark-warning-30}` |
| `element-success-lighter` | `{colors.success-5}` | `{colors.dark-success-95}` |
| `element-success` | `{colors.success-50}` | `{colors.dark-success-50}` |
| `element-information-lighter` | `{colors.information-5}` | `{colors.dark-information-95}` |
| `element-information` | `{colors.information-50}` | `{colors.dark-information-50}` |
| `element-inverse` | `{colors.gray-0}` | `{colors.dark-gray-95}` |
| `element-gray-dark` | `{colors.gray-60}` | `{colors.dark-gray-40}` |
| `element-inverse-static` | `{colors.gray-0}` | `{colors.dark-gray-0}` |

#### 동작 (`action-*`)

| 역할 | 일반 모드 | 선명한 화면 모드(high-contrast) |
| --- | --- | --- |
| `action-white` | `{colors.gray-0}` | `{colors.gray-100}` |
| `action-primary` | `{colors.alpha-white0}` | `{colors.dark-alpha-black0}` |
| `action-primary-hover` | `{colors.primary-5}` | `{colors.dark-primary-95}` |
| `action-primary-pressed` | `{colors.primary-10}` | `{colors.dark-primary-90}` |
| `action-secondary` | `{colors.alpha-white0}` | `{colors.alpha-black0}` |
| `action-secondary-hover` | `{colors.secondary-5}` | `{colors.dark-secondary-95}` |
| `action-secondary-pressed` | `{colors.secondary-10}` | `{colors.dark-secondary-90}` |
| `action-secondary-selected` | `{colors.secondary-5}` | `{colors.dark-secondary-95}` |
| `action-secondary-on` | `{colors.alpha-white0}` | `{colors.dark-alpha-black0}` |
| `action-secondary-on-hover` | `{colors.gray-0}` | `{colors.dark-gray-100}` |
| `action-secondary-on-pressed` | `{colors.secondary-10}` | `{colors.dark-secondary-90}` |
| `action-secondary-on-selected` | `{colors.gray-0}` | `{colors.dark-gray-95}` |
| `action-secondary-active` | `{colors.secondary-70}` | `{colors.dark-secondary-60}` |
| `action-primary-active` | `{colors.primary-50}` | `{colors.dark-primary-50}` |
| `action-disabled` | `{colors.gray-20}` | `{colors.dark-gray-80}` |
| `action-primary-selected` | `{colors.primary-5}` | `{colors.dark-primary-95}` |

#### 입력 (`input-*`)

| 역할 | 일반 모드 | 선명한 화면 모드(high-contrast) |
| --- | --- | --- |
| `input-border` | `{colors.gray-60}` | `{colors.dark-gray-40}` |
| `input-border-disabled` | `{colors.gray-30}` | `{colors.dark-gray-70}` |
| `input-border-active` | `{colors.primary-50}` | `{colors.dark-primary-50}` |
| `input-border-error` | `{colors.danger-50}` | `{colors.dark-danger-50}` |
| `input-surface` | `{colors.gray-0}` | `{colors.dark-gray-90}` |
| `input-surface-disabled` | `{colors.gray-20}` | `{colors.dark-gray-95}` |

#### 그래픽 (`graphic-*`)

| 역할 | 일반 모드 | 선명한 화면 모드(high-contrast) |
| --- | --- | --- |
| `graphic-blue-subtler` | `{colors.graphic-10}` | `{colors.dark-graphic-10}` |
| `graphic-blue-subtle` | `{colors.graphic-30}` | `{colors.dark-graphic-30}` |
| `graphic-blue` | `{colors.graphic-50}` | `{colors.dark-graphic-50}` |
| `graphic-blue-dark` | `{colors.graphic-70}` | `{colors.dark-graphic-70}` |
| `graphic-blue-darker` | `{colors.graphic-90}` | `{colors.dark-graphic-90}` |
| `graphic-red-subtler` | `{colors.point-5}` | `{colors.dark-point-5}` |
| `graphic-red-subtle` | `{colors.point-10}` | `{colors.dark-point-10}` |
| `graphic-red` | `{colors.dark-point-20}` | `{colors.dark-point-20}` |
| `graphic-red-dark` | `{colors.dark-point-40}` | `{colors.dark-point-40}` |
| `graphic-red-darker` | `{colors.dark-point-70}` | `{colors.dark-point-70}` |
| `graphic-brand` | `{colors.primary-50}` | `{colors.dark-primary-50}` |

#### 투명도와 그림자 (`alpha-*`)

| 역할 | 일반 모드 | 선명한 화면 모드(high-contrast) |
| --- | --- | --- |
| `alpha-base100` | `{colors.alpha-white100}` | `{colors.dark-alpha-black100}` |
| `alpha-base50` | `{colors.alpha-white50}` | `{colors.dark-alpha-black50}` |
| `alpha-base25` | `{colors.dark-alpha-white25}` | `{colors.dark-alpha-black25}` |
| `alpha-base0` | `{colors.alpha-white0}` | `{colors.alpha-black0}` |
| `alpha-inverse100` | `{colors.alpha-black100}` | `{colors.dark-alpha-white100}` |
| `alpha-inverse50` | `{colors.alpha-black50}` | `{colors.dark-alpha-white50}` |
| `alpha-inverse25` | `{colors.alpha-black25}` | `{colors.dark-alpha-white25}` |
| `alpha-inverse0` | `{colors.alpha-black0}` | `{colors.dark-alpha-white0}` |
| `alpha-base75` | `{colors.alpha-white75}` | `{colors.dark-alpha-black75}` |
| `alpha-inverse75` | `{colors.alpha-black75}` | `{colors.dark-alpha-white75}` |
| `alpha-inverse10` | `{colors.alpha-black10}` | `{colors.dark-alpha-black25}` |
| `alpha-base10` | `{colors.dark-alpha-white10}` | `{colors.dark-alpha-black10}` |
| `alpha-shadow1` | #0000000d ≈ `oklch(0 0 0 / 0.05)` | #0000001f ≈ `oklch(0 0 0 / 0.12)` |
| `alpha-shadow2` | #00000014 ≈ `oklch(0 0 0 / 0.08)` | #00000033 ≈ `oklch(0 0 0 / 0.2)` |
| `alpha-shadow3` | #0000001f ≈ `oklch(0 0 0 / 0.12)` | #00000066 ≈ `oklch(0 0 0 / 0.4)` |

## Typography

> **크기 정정(2027-01-01).** 크기, 줄 간격, 자간을 공식 타이포그래피 표에 맞췄다 [src:5]. 이전 판은 Display L 을 64px, 제목 줄 간격을 1.3, 본문 줄 간격을 1.55, 자간을 음수로 적었다. `fonts:` 맵의 `font-sans` 는 KRDS 의 토큰 파일이 발행하는 `--krds-typo-font-type` 값 그대로이고 [src:8], 아래 스택의 `"Pretendard"` 부터는 그 값에 없는 대체 글꼴이다. `font-sans-src` 는 타이포그래피 가이드 쪽이 불러오는 jsdelivr 의 Pretendard v1.3.9 가운데 Pretendard GOV 스타일시트 주소다 [src:5].

**Family.** 단일 패밀리 — **Pretendard GOV (정부용 Pretendard)**, Pretendard을 공공 부문 접근성과 한글 가독성에 맞춰 튜닝한 정부 전용 컷을 사용한다 [src:5]. KRDS 의 토큰 파일은 `--krds-typo-font-type` 을 `Pretendard GOV` 하나로 발행한다 [src:8]. 스택은 다음과 같다:

```
"Pretendard GOV", "Pretendard", -apple-system, BlinkMacSystemFont,
"Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif
```

Pretendard v1.3.9 의 Pretendard GOV 라이선스 파일은 SIL Open Font License 1.1 이다 [src:9].

번들 자체의 헤더 주석에 따르면 Pretendard GOV woff2 파일이 환경에 준비되지 않았을 경우 공개 자매 컷인 Pretendard 1.3.9를 가장 가까운 대체로 로드한다. 다운스트림 구현체에서도 Pretendard Variable 또는 Pretendard로 폴백할 수 있다.

**Weights.** 토큰 파일이 발행하는 굵기는 400(regular)과 700(bold) 둘이다 [src:8]. 번들의 마스트헤드 워드마크는 800을 쓴다.

**Type scale (PC).** 공식 타이포그래피 페이지의 표가 display, heading, body 크기를 정한다 [src:5]. 모든 단계의 줄 간격은 150%이고, 자간은 display 세 단계와 heading xlarge, large 가 1px, 나머지가 0이다 [src:5]. display 와 heading 은 700, body 는 400과 700을 쓴다 [src:5].

**제목 위계.** 공식 표는 h1부터 h5까지를 heading 크기에 짝지으므로 본문 화면의 제목은 h1에서 시작한다 [src:5].

**Mobile step-down.** 모바일에서는 Display L 60→44, M 44→32, S 36→28, Heading XL 40→28, L 32→24, M 24→22로 줄고, Heading S 이하와 body 는 PC와 같다 [src:5].

## Spacing

토큰 파일이 발행하는 간격은 2, 4, 8, 10, 12, 16, 20, 24, 32, 40, 48, 64, 80px 단계이고 [src:8], 위 토큰은 그 가운데 4의 배수를 옮겼다.

**Reference layout** [src:11]:
- 콘텐츠 너비 1200px, 좌우 여백 24px를 더해 1248px (`--krds-contents-size`, `--krds-contents-padding-x`)
- 1023px 이하에서 좌우 여백 16px
- 카드 안쪽 여백 24 / 32 / 40px, 모달 안쪽 여백 40px(모바일 24px) [src:10]
- 섹션 간 수직 리듬 40 / 64 / 80px (번들 sample portal: `section.module { padding: 80px 0; }`)

## Rounded

> **단계 정정(2027-01-01).** 이전 판은 값이 공식보다 한 단계씩 밀려 있었다(공식 small 인 4px를 xsmall 로 적음). 형태 페이지 [src:7]와 토큰 파일 [src:8]에 맞췄다.

보수적인 스케일이며 원과 알약을 뺀 최댓값은 12px이다. 형태 페이지는 신뢰감, 안정감, 친근함을 나타내려고 2px에서 12px까지를 쓰고, 지나치게 둥글어지지 않도록 최댓값을 둔다고 설명한다 [src:7]. 형태 페이지의 단계는 Xsmall 2px / Small 4px / Medium 6px / Large 10px / Xlarge 12px이고 [src:7], 토큰 파일은 단계마다 번호를 붙여 나눠 발행하며(`xsmall1`부터 `xsmall3` 등), 값이 갈리는 단계는 medium 이다. `medium1`, `medium2` 는 6px, `medium3`, `medium4` 는 8px이다 [src:8]. 위 토큰의 이름은 형태 페이지를 따르되, medium 은 토큰 파일의 번호를 붙여 나누고 `radius-max` 는 토큰 파일의 이름을 쓴다. `radius-max` 는 1000px이고 [src:8], 이 문서는 원과 알약 모양을 모두 이 이름으로 적는다. 컴포넌트별 쓰임은 컴포넌트 CSS를 따른다 [src:10]. 형태 페이지의 표는 높이 56px과 64px에도 6px을, 카드에는 10px을, 태그, 칩, 라디오, 스위치에는 4px을 예로 들어 [src:7] CSS와 다르다.

## Elevation & Depth

> **그림자 정정(2027-01-01).** 이전 판의 네 값은 번들 CSS에서 온 것이라 공식 컴포넌트 CSS [src:10]의 값으로 바꿨다. 이름의 번호는 공식 엘리베이션 페이지의 「엘리베이션 적용」을 따른다. 그 절은 셀렉트와 긴급 공지에 shadow2, 툴팁에 shadow3, 모달에 shadow4 를 쓴다고 적는다 [src:12]. 같은 페이지의 그림자 단계 설명은 긴급 알림을 4단계, 카드와 기본 버튼을 1단계의 예로 들어 이와 다른데, 컴포넌트 CSS는 긴급 공지에 드롭다운 [src:11]과 같은 그림자를 쓰고 카드, 버튼, 툴팁에는 그림자를 쓰지 않는다 [src:10]. 1단계의 값은 글이나 CSS에서 확인하지 못해 옮기지 않았다.

공식 컴포넌트가 쓰는 그림자는 세 가지다. 드롭다운과 긴급 공지 배너는 `{elevation.shadow-2}`, 도움말 풍선과 도움 패널은 `{elevation.shadow-3}`, 모달은 `{elevation.shadow-4}` 다 [src:10][src:11]. 색은 검정 5%, 8%, 12%(`--krds-light-color-alpha-shadow1`부터 `shadow3`)만 쓴다 [src:8]. 카드와 표는 그림자 없이 1px 테두리로 구분한다 [src:10].

기본 모드는 레이어가 쌓일 때 흰색 surface 와 색상 surface 를 번갈아 쓰고 border 나 shadow 를 함께 써서 고도를 표현하며, **선명한 화면 모드는 배경에서 레이어가 쌓일수록 점차 밝아지게 표현한다** [src:3]. 인너 섀도우 시스템은 정의되지 않는다.

## Shapes

기하학은 직각형 우위이며, 코너는 보수적으로 라운드된다(2–12px). 곡선·유기적 형태나 사선 분할 같은 표현은 사용하지 않는다. 카드는 흰 표면 위 1px `{colors.gray-30}` 테두리 + 라운드 12px가 표준 어휘이며 [src:10], 색상 좌측 보더 액센트는 사용하지 않는다.

장식의 부재는 의도적이다. 패턴·텍스처·반복 그래픽은 비치지 않고, 사진은 풀블리드 실사로만, 일러스트레이션은 평면 기하학으로만 운영된다. **이모지·유니코드 장식 글리프는 어디에도 등장하지 않으며**, 상태는 아이콘·색·뱃지로만 전달한다.

**Iconography**:
- 공식 아이콘 페이지의 크기는 16 / 20 / 24 / 32 / 40px이고 SVG를 쓴다. 선 두께는 24px 아이콘에서 1.6px이고 크기에 비례해 조정한다 [src:13].
- npm 패키지 `krds-uiux` 1.1.0 은 `resources/img/component/icon` 에 컴포넌트용 SVG 아이콘을 담아 배포한다 [src:16]. 컴포넌트 CSS는 이 파일을 대부분 mask 로 불러 글자색처럼 칠하고, 선택 상자의 셰브론, 정부 누리집 안내 띠의 태극기, 긴급 공지 배지처럼 파일의 색 그대로 그리는 아이콘도 있다 [src:10].
- 기본 아이콘 색은 `{colors.gray-80}`(공식 icon-gray), 비활성은 `{colors.gray-40}`(공식 icon-disabled)이다 [src:8].
- 채움(fill) 변형은 번들에서 상태 아이콘(`check-circle`, `system-info`, `system-warning`, `system-danger`, `system-success`)에 한정된다.
- KRDS 사이트의 자료는 공공누리 제1유형으로 배포되어 출처 표시가 필요하다 [src:14]. 이 카탈로그의 프리뷰는 공식 아이콘 대신 Material Symbols Outlined 를 쓴다.

**Focus state.** 초점은 두 겹의 고리로 그린다. 요소 바로 바깥에 2px 흰색 outline, 그 바깥에 2px `{colors.primary-50}` 고리가 온다(`outline: 2px` 흰색, `box-shadow: 0 0 0 4px`) [src:11]. 탭, 메뉴, 사이드 메뉴, 경로 링크, 라디오, 체크박스, 토글, 칩은 안쪽 2px 고리로, 입력란과 선택 상자는 고리 없이 2px 보더로 표시한다. 채운(fill) 탭은 안쪽 6px 고리 가운데에 2px 흰 선을 겹친다 [src:10][src:11]. `outline:none`으로 표시를 없애지 않는다.

**Motion.** 공통 CSS 는 전이 변수로 속성을 정하지 않은 기본 `0.4s ease-in-out`, 접고 펴는 높이와 폭 `0.4s ease`, 투명도 `0.4s linear` 를 정의한다 [src:11]. 바운스·스프링·패럴랙스는 사용하지 않는다.

## Components

> **값 정정(2027-01-01).** 컴포넌트 값을 공식 npm 패키지 `krds-uiux` 1.1.0 의 컴포넌트 CSS [src:10]와 토큰 파일 [src:8]에 맞췄다. 패키지에 짝이 없는 컴포넌트는 절에 그렇게 적었다. 그 구성과 크기는 v1.0.0 핸드오프 번들의 것이고, 색과 그림자는 공식 단계의 값으로 옮겼다. `{component.hero}` 와 `{component.service-tile}` 이 접히는 기준점은 이 카탈로그가 정했다(Collapsing Strategy).

KRDS v1.0.0 번들은 컴포넌트를 두 층위로 제공한다. ① sample portal `ui_kits/krds-website/index.html`이 정부 포털 홈을 조립하고(아래 `government-identifier-strip`~`footer`), ② `preview/*.html` 38종이 각 컴포넌트를 개별 스펙 카드로 노출한다. 모든 컴포넌트는 동일한 색·타이포·라운드·포커스·모션 토큰을 공유한다.

### government-identifier-strip — 정부 표식 / 공식 배너

모든 정부 페이지 최상단에 두는 옅은 `{colors.secondary-5}` 띠. 최소 높이 `{spacing.space-8}` (32px), 위아래 여백 4px(1023px 이하 0), 15px `{colors.gray-90}` 글자이고, 앞에 태극기 아이콘을 두고 콘텐츠 왼쪽 끝에 맞춘다 [src:10]. "이 누리집은 대한민국 공식 전자정부 누리집입니다." 문구가 들어간다. KRDS 카탈로그는 이 요소를 **공식 배너**·**운영 기관 식별자**로 명명한다 [src:1][src:6].

```tsx
<div
  role="region"
  aria-label="공식 전자정부 안내"
  className="flex min-h-8 items-center bg-secondary-5 px-6 py-1 text-[15px] text-gray-90"
>
  이 누리집은 대한민국 공식 전자정부 누리집입니다.
</div>
```

### header-brand-block — 마스트헤드

44×44 원형 seal + "대한민국정부" 워드마크(`{colors.secondary-70}`, 22px ExtraBold) + 좌측 보더로 분리된 슬로건(`{colors.gray-50}`)으로 구성된다. 슬로건 예시: "국민이 주인인 나라 / 믿을 수 있는 정부". 이 조합은 번들의 것이고, 패키지의 헤더는 로고 이미지를 넣는 자리를 둔다 [src:10].

### utility-row

우측 정렬 링크(로그인, 회원가입, 고객센터, EN). 링크 사이는 양쪽 12px 간격을 둔 1px × 16px `{colors.gray-20}` 디바이더로 분리된다 [src:10]. 번들은 높이 40px, 글자 13px로 조립한다.

### primary-nav

높이 56px, 좌우 여백 16px(1024px부터 1279px까지는 8px), 19px Bold. 글자는 `{colors.gray-70}`, 활성 메뉴는 글자색을 그대로 두고 아래에 4px `{colors.secondary-70}` 바를 표시한다. hover 바탕은 `{colors.secondary-5}`, pressed 는 `{colors.secondary-10}` 바탕에 `{colors.gray-90}` 글자다 [src:10].

### hero

`{colors.secondary-5}` 배경, 수직 패딩 `{spacing.space-16}` (64px), 1.1fr / 1fr 두 열 그리드(`{spacing.space-16}` (64px) 갭). H1 44px Bold, lede 19px. 패키지에 짝이 없는 번들 구성이다.

### button

KRDS Button은 5 사이즈 × 3 변형(primary / secondary / tertiary)으로 운영되고, 이 밖에 text 와 link 변형, 아이콘 전용 버튼이 있다 [src:10]. 변형은 functional kind에 해당하므로 아래 `button-*` 엔트리로 분해한다. 사이즈는 각 변형에 공통이고 글자 굵기는 400이다:

| 사이즈 | 높이 | 좌우 여백 | 텍스트 | radius |
| --- | --- | --- | --- | --- |
| XL | 64px | 24px | 19px | `{rounded.radius-medium3}` (8px) |
| L | 56px | 20px | 19px | `{rounded.radius-medium3}` (8px) |
| M | 48px | 16px | 17px | `{rounded.radius-medium1}` (6px) |
| S | 40px | 12px | 15px | `{rounded.radius-medium1}` (6px) |
| XS | 32px | 10px | 15px | `{rounded.radius-small}` (4px) |

라벨은 항상 동사 한 단어 또는 짧은 동사구로 작성한다(예: "신청", "확인", "취소", "계속").

### button-primary

`{colors.primary-50}` bg, 흰 텍스트 [src:10].

```tsx
<button
  type="button"
  className="h-12 rounded-md bg-primary-50 px-4 text-[17px] text-white hover:bg-primary-60 active:bg-primary-70"
>
  민원 신청
</button>
```

### button-primary-hover

`{colors.primary-60}` bg로 한 단계 어두워진다 [src:10]. transform·scale 없음.

### button-primary-pressed

`{colors.primary-60}`(hover)보다 한 단계 더 어두운 `{colors.primary-70}`로 swap한다 [src:10]. transform·scale은 쓰지 않는다.

### button-secondary

`{colors.primary-5}` bg, 1px `{colors.primary-50}` 보더, `{colors.primary-60}` 텍스트. hover 는 `{colors.primary-10}`, pressed 는 `{colors.primary-20}` bg 로 바뀐다 [src:10].

### button-tertiary

바탕 없이 1px `{colors.gray-60}` 보더, `{colors.gray-90}` 텍스트. hover 는 `{colors.gray-5}`, pressed 는 `{colors.gray-10}` bg 다 [src:10]. 가장 절제된 변형으로 보조 액션에 사용된다.

### button-disabled

비활성은 opacity로 흐리지 않고 평면 색 전환으로 처리한다. 세 변형 모두 `{colors.gray-20}` 배경 + 1px `{colors.gray-30}` 보더 + `{colors.gray-50}` 텍스트, cursor `default` 다 [src:10].

### search-bar

흰 표면, `{rounded.radius-xlarge}` (12px), `{elevation.shadow-2}`, `{spacing.space-2}` (8px) 패딩. select / divider / input / submit-button 합성 구조. 이 합성은 번들의 구성이고, 패키지의 검색 입력은 입력란 안 오른쪽에 검색 아이콘을 둔다 [src:10].

### service-tile — 4-up grid

흰 카드, 1px `{colors.border-gray-light}`, `{rounded.radius-xlarge}`, `{spacing.space-6}` (24px) 패딩. 48×48 아이콘 컨테이너는 `{colors.primary-5}` 배경. Hover에서 보더가 `{colors.primary-50}`로 전환되고 `{elevation.shadow-2}`가 추가된다. 패키지에 짝이 없는 번들 구성이다.

### notice-list — 공지사항 / 새소식 듀얼 컬럼

상단에 2px `{colors.gray-95}` 룰, 행 사이 1px `{colors.gray-10}` 디바이더. 뱃지는 공식 `{component.badge}` 의 outline primary 변형. 제목 링크는 hover 시 `{colors.primary-60}` 언더라인. 날짜는 우측 정렬 tabular-numeric, `{colors.gray-50}`. 패키지에 짝이 없는 번들 구성이다.

### card-default

`{colors.surface-white-subtle}` bg, 1px `{colors.gray-30}` 보더, `{rounded.radius-xlarge}` (12px), 그림자 없음. 안쪽 여백은 24 / 32 / 40px 세 크기, 제목 19px bold, 본문은 `{colors.gray-70}` 이다 [src:10]. 정보 카드의 표준 상태.

### card-elevated

`{colors.surface-white-subtle}` bg, 1px `{colors.gray-30}` 보더, `{elevation.shadow-2}` 적용. 페이지 안에서 강조해야 하는 정보 카드에 사용한다. 패키지의 카드에는 그림자를 쓰는 상태가 없고, 번들의 구성이다.

### card-selected

`{colors.surface-white-subtle}` bg, 2px `{colors.primary-50}` 외곽선, 그림자 없음 [src:10]. 사용자가 선택한 카드를 표시한다.

카드는 색상 좌측 보더 액센트를 사용하지 않는다 — 위 세 상태가 표면 카드의 유일한 어휘다.

### modal

너비 760 / 560 / 400px 세 크기, 흰 표면, 1px `{colors.gray-30}` 보더, `{rounded.radius-xlarge}` (12px), `{spacing.space-10}` (40px) 패딩(모바일 24px)에 헤더 위쪽만 56px(모바일 52px), `{elevation.shadow-4}` [src:10]. 제목은 24px bold(모바일 22px)이고, 뒤에는 검정 75% 스크림 `oklch(0 0 0 / 0.75)` 을 깐다 [src:8][src:10]. 헤더는 행동 질문형(예: "민원 신청을 시작하시겠습니까?"), 본문은 절차형 `합니다` 정중체(예: "본인 인증이 필요한 서비스입니다. 간편인증 또는 공동인증서로 본인 확인 후 진행됩니다.").

### toast

하단 중앙 배치, `{colors.gray-95}` bg, `{rounded.radius-medium3}` (8px), `{elevation.shadow-3}`. 옵션으로 `{colors.primary-50}` 상태 점, 2.4초 자동 dismiss. 본문은 상태 확인형 `합니다` 정중체(예: "본인 인증이 완료되었습니다."). 패키지에 짝이 없는 번들 구성이다.

### footer

`{colors.gray-5}` 배경, `{colors.gray-90}` 글자. 아래쪽 저작권 줄은 1px `{colors.gray-20}` 분할선으로 나누고 15px `{colors.gray-70}` 글자를 쓴다 [src:10]. 고객센터 번호·주소·저작권을 표기한다.

---

위 포털 조립 컴포넌트에 더해, v1.0.0 번들은 다음 컴포넌트를 개별 프리뷰 카드로 제공한다. 모두 같은 토큰을 쓰고, 초점은 `{colors.primary-50}` 로 표시하며(모양은 Focus state), 전이 기본값은 `0.4s ease-in-out` 이다 [src:11].

### input-text

높이 40 / 48 / 56px, 좌우 패딩 16px, radius 6 / 6 / 8px, 글자 15 / 17 / 19px, 1px `{colors.gray-60}` 보더이고, 이보다 큰 80px 크기(radius 10px, 24px bold 글자, 모바일 22px)도 있다 [src:10]. focus에서 `{colors.primary-50}` 2px 보더로 전환된다. 입력한 글자는 `{colors.gray-70}`, 플레이스홀더는 `{colors.gray-40}` 이다. 에러는 2px `{colors.danger-50}` 보더 + `{colors.danger-60}` helper text, 비활성과 읽기 전용은 `{colors.gray-20}` 배경 + 1px `{colors.gray-30}` 보더이고 비활성 글자는 `{colors.gray-50}`, 읽기 전용 글자는 `{colors.gray-70}` 이다. 라벨은 15px, helper text 는 13px이고 둘 다 `{colors.gray-70}` 이다 [src:10].

### textarea

`{component.input-text}`와 동일한 보더·포커스·에러 어휘를 다행 입력에 적용한다. 높이 144px, 패딩 8/16px이고 [src:10], 사용자가 크기를 바꾸지 못한다(`resize: none`) [src:11].

### select

높이 40 / 48 / 56px, 우측 16px에 셰브론(크기별 16 / 20 / 24px). 기본과 초점 보더, 비활성 색은 `{component.input-text}` 와 같고, 에러 보더는 2px `{colors.point-60}` 이다. 글자는 고르기 전 `{colors.gray-40}`(초점을 받으면 `{colors.gray-90}`), 고른 뒤에는 초점과 상관없이 `{colors.gray-70}` 이다 [src:10].

### date-input-calendar

캘린더 패널은 `{colors.secondary-5}` 바탕, 1px `{colors.secondary-10}` 보더, `{rounded.radius-xlarge}` (12px), 표 영역 패딩 16px [src:10]. 7열 요일 그리드에서 선택일은 `{colors.secondary-70}` 원에 흰 텍스트, 휴일은 `{colors.danger-60}`, 행사일은 `{colors.information-60}`, 오늘은 `{colors.point-50}` 점, 비활성 날짜는 `{colors.gray-40}`로 표시한다 [src:10].

### form-controls — radio · checkbox · toggle

라디오는 20px 원(1px `{colors.gray-60}`, 선택 시 `{colors.primary-50}` 보더와 내부 10px `{colors.primary-50}` 점). 체크박스는 20px 사각형 `{rounded.radius-small}` (4px), 선택 시 `{colors.primary-50}` 채움 + 12px 흰 체크. 라벨은 17px이다. 토글은 32×20 pill로 off `{colors.gray-50}` / on `{colors.primary-50}` 이고 흰 노브가 좌→우로 움직인다. 큰 크기는 라디오와 체크박스 24px, 토글 40×24px이다 [src:10].

### chip-tag

chip(선택)은 높이 40 / 48 / 56px, radius 6 / 6 / 8px, 1px `{colors.gray-30}` 보더에 체크 표시를 둔다. 선택하면 `{colors.primary-5}` 배경 + `{colors.primary-50}` 보더 + `{colors.primary-60}` 글자로 바뀐다 [src:10]. tag(제거하거나 누르는 라벨)는 높이 24 / 32 / 40px의 알약 모양(`{rounded.radius-max}`), 1px `{colors.gray-20}` 보더, 13 / 15 / 17px `{colors.gray-90}` 글자다 [src:10].

### file-upload

`{colors.gray-10}` 바탕, `{rounded.radius-xlarge}` (12px) 드롭존(안쪽 여백 64/40px, 19px 글자, 활성 상태에서만 1px `{colors.gray-30}` 점선 보더)이고, 업로드 후 파일명·용량·삭제 버튼을 가진 첨부 행 목록으로 전환된다. 첨부 행은 1px `{colors.gray-20}` 보더와 `{rounded.radius-medium3}` (8px), 오류 행은 `{colors.danger-5}` 배경 + 2px `{colors.danger-50}` 보더이고 오류 안내 문구가 `{colors.danger-60}` 이다 [src:10].

### breadcrumb

15px `{colors.gray-90}` 글자. 홈 앞의 집 아이콘과 단계 사이의 꺾쇠는 모두 16px SVG 아이콘이고 `{colors.gray-90}` 이며, 항목 사이 간격은 4px이다. 링크에는 밑줄이 있고 hover 바탕은 `{colors.secondary-5}` 다. 767px 이하에서는 홈과 마지막 단계를 남기고 가운데를 줄임표 아이콘으로 접는다 [src:10].

### pagination

40px 높이 아이템 `{rounded.radius-medium1}` (6px), 간격 8px, 글자 `{colors.gray-70}`. 현재 페이지는 `{colors.secondary-70}` 배경 흰 텍스트 bold, hover는 `{colors.secondary-5}` 배경, 비활성(처음/끝)은 `{colors.gray-40}` 이다 [src:10].

### tabs

높이 48px, 17px bold, 글자 `{colors.gray-70}`, 탭 사이 간격 8px(full 변형은 0). line 변형은 활성 탭에 4px `{colors.secondary-70}` 언더라인 + `{colors.secondary-80}` 텍스트를 준다. fill 변형은 활성 탭을 `{colors.secondary-70}` 배경 + 흰 텍스트, `{rounded.radius-medium1}` (6px)로 채운다. 폭을 다 쓰는 full 변형은 높이 56px, 글자 19px이다 [src:10].

### side-navigation

제목 24px bold 아래에 1px `{colors.gray-40}` 선을 긋고, 항목은 17px bold, 항목 사이는 1px `{colors.gray-20}` 선으로 나눈다. 활성 항목은 `{colors.secondary-80}` 텍스트, 하위 항목의 활성 상태는 `{colors.secondary-5}` 배경 + `{rounded.radius-medium1}` (6px) + bold로 전환된다. 그룹은 토글로 접힌다. 페이지 내 목차(in-page-navigation)는 폭 160px, 15px 앵커 목록이고 활성 앵커를 `{colors.secondary-5}` 배경 + `{colors.secondary-80}` 글자로 강조한다 [src:10].

### step-indicator

20px 원을 3px 커넥터로 잇는다. 완료 단계는 `{colors.gray-50}` 채움 + 흰 체크, 현재 단계는 흰 바탕 + 3px `{colors.primary-50}` 보더 + 12px `{colors.primary-50}` 점, 남은 단계는 `{colors.gray-10}` 채움 + 1px `{colors.gray-20}` 보더다. 완료 구간 커넥터는 `{colors.gray-50}` 이다. 원 아래에 단계 번호 13px `{colors.gray-70}` 와 제목 15px bold `{colors.gray-90}` 를 왼쪽에 맞춰 두고, 767px 이하에서는 글자를 숨기고 원과 선을 남긴다 [src:10]. 다단계 민원 신청 폼의 진행 표시에 쓰인다.

### skip-link · top-button

skip-link는 평소 숨겨졌다가 키보드 포커스 시 `{colors.gray-90}` 바탕 + 흰 15px 글자로 노출되어 본문으로 건너뛴다(접근성 필수) [src:10]. top-button은 우하단 원형 버튼으로 페이지 최상단으로 스크롤한다. top-button은 패키지에 짝이 없는 번들 구성이다.

### table

머리 셀은 `{colors.secondary-5}` 바탕, 15px bold `{colors.gray-95}`, 패딩 8/16px, 아래 1px `{colors.secondary-10}` 룰. 본문 셀은 17px `{colors.gray-70}`, 패딩 12/16px, 행 디바이더는 1px `{colors.gray-20}` 이다 [src:10]. 상태는 좌측 컬러 보더가 아니라 인라인 `{component.badge}` 로 표현한다.

### structured-list · text-list

structured-list는 `{component.card-default}` 를 쌓은 카드 목록이고 카드 사이 간격은 24px(767px 이하 16px)이다. text-list는 1단계와 2단계 17px, 3단계 15px `{colors.gray-70}` 글자의 머리표 목록이다 [src:10].

### accordion · disclosure

accordion 은 항목마다 `{rounded.radius-large}` (10px), 패딩 24px(767px 이하 16px), 헤더 17px bold `{colors.gray-90}` 이고, 24px 셰브론(767px 이하 20px, `{colors.gray-80}`)이 열림 시 180° 회전한다. hover 와 열림 상태의 바탕은 `{colors.secondary-5}`, 열린 헤더 글자는 `{colors.secondary-80}` 이다. line 변형은 바탕과 라운드 없이 1px `{colors.gray-20}` 선으로 나누고, 열린 항목의 선은 `{colors.gray-50}` 이다. disclosure는 17px "더 보기" 토글로 `{colors.gray-10}` 바탕, `{rounded.radius-xlarge}` (12px) 영역을 펼친다 [src:10].

### carousel

가로 슬라이드 모듈. 8px 도트 인디케이터(기본 `{colors.gray-50}`, 활성은 20px 폭의 `{colors.primary-50}`)와 1px `{colors.gray-20}` 보더의 40px 원형 좌우 화살표를 둔다 [src:10].

### badge

높이 24px(큰 크기 32px), 좌우 패딩 8px, `{rounded.radius-small}` (4px), 글자 15px(큰 크기 17px), 굵기 400 [src:10]. 모양은 셋이다.

- **outline**: 1px 보더와 같은 계열 글자. primary 는 `{colors.primary-50}` 보더 + `{colors.primary-60}` 글자, 나머지는 보더와 글자가 같은 색이고, gray 는 `{colors.gray-70}` 이다.
- **solid**: 계열의 50 단계 바탕 + 흰 글자(secondary 는 `{colors.secondary-70}`). warning 은 `{colors.warning-30}` 바탕 + `{colors.gray-90}` 글자.
- **light**: 계열의 5 단계 바탕 + 60 단계 글자. primary 는 `{colors.primary-5}` + `{colors.primary-60}`, success 는 `{colors.success-5}` + `{colors.success-60}`, warning 은 `{colors.warning-5}` + `{colors.warning-60}`, danger 는 `{colors.danger-5}` + `{colors.danger-60}`. secondary 는 `{colors.secondary-5}` + `{colors.secondary-80}`, gray 는 `{colors.gray-10}` + `{colors.gray-70}`.

`{component.notice-list}`의 뱃지가 outline primary 변형이다.

### alert

info / success / warning / danger 배너. 패딩 14/16, `{rounded.radius-medium3}` (8px), 1px 동색 보더 + 파스텔 배경 + 24px 아이콘 원, 제목 15px bold `{colors.text-bolder}`, 본문 13px `{colors.text-subtle}`. 색 앵커는 `{colors.information-50}` · `{colors.success-50}` · `{colors.warning-50}` · `{colors.danger-50}`, 배경은 같은 계열의 5 단계. 메시지는 원인과 다음 단계를 함께 적는다. 패키지에 짝이 없는 번들 구성이고 색을 공식 단계로 옮겼다.

### critical-alert

긴급 공지 배너. 흰 바탕, 1px `{colors.gray-20}` 보더, `{rounded.radius-large}` (10px), 패딩 16px(모바일 12px), `{elevation.shadow-2}`, 최대 폭 846px. 앞에 높이 48px(모바일 39px), 최소 폭 78px(모바일은 제한 없음), `{rounded.radius-medium1}` (6px) 배지를 두고 아이콘과 흰 17px 글자(모바일 15px)를 넣는다. 배지 바탕은 긴급 `{colors.danger-50}`, 안전 `{colors.success-50}`, 안내 `{colors.information-50}` 세 가지다 [src:10].

### infobox

info / tips / warning 콜아웃. 패딩 18/20, `{rounded.radius-large}` (10px), 흰 배경 + 1px 보더, 32px 아이콘 원(info `{colors.information-50}` · tips `{colors.primary-50}` · warning `{colors.warning-50}`), 제목 17px bold + 본문 15px + 선택 액션 버튼. `{component.alert}`보다 한 호흡 긴 안내·도움말에 쓴다. 패키지에 짝이 없는 번들 구성이다.

### bottom-sheet

모바일 하단 시트. 상단 코너 `{rounded.radius-xlarge}` (12px), 패딩 16px, 우측 위 닫기 버튼 [src:10]. 뒤에 `{component.modal}` 과 같은 검정 75% 스크림을 깐다.

### tooltip · contextual-help

tooltip은 패딩 4/12 `{rounded.radius-small}` (4px), `{colors.gray-90}` 배경 흰 텍스트 15px, 화살표. box 변형은 흰 바탕, 1px `{colors.gray-30}` 보더, `{rounded.radius-xlarge}` (12px)다. contextual-help는 누르면 열리는 360px 풍선으로 흰 바탕, 1px `{colors.gray-30}` 보더, `{rounded.radius-xlarge}` (12px), 패딩 24px, `{elevation.shadow-3}`, 제목 17px과 본문 15px이다 [src:10].

### progress-spinner

스피너는 20px, 2px 선, `{colors.gray-20}` 트랙 + `{colors.primary-50}` 활성 선이고 한 바퀴에 900ms가 걸린다. 옆 글자는 15px `{colors.gray-70}` 이다 [src:10].

### coach-mark · user-feedback

coach-mark는 온보딩 말풍선으로 최대 폭 360px, 패딩 24px, `{rounded.radius-xlarge}` (12px), 2px `{colors.primary-50}` 보더이고 단계 이동을 제공한다 [src:10]. user-feedback은 페이지 하단의 만족도(별점/예·아니오) 입력 모듈이다. user-feedback은 패키지에 짝이 없는 번들 구성이다.

### splash-screen · help-panel · masthead-language

splash-screen은 앱 초기 로딩 전체 화면(seal + 워드마크)이고, 패키지에 짝이 없는 번들 구성이다. help-panel은 폭 390px, 패딩 40px(1023px 이하에서는 화면 폭에서 30px을 뺀 폭, 패딩 16px), `{colors.gray-5}` 바탕의 우측 패널이고 `{elevation.shadow-3}` 를 쓴다 [src:10]. masthead-language는 KO/EN 언어 전환으로, `{component.utility-row}` 또는 마스트헤드에 배치한다. KO/EN 구성은 번들의 것이고, 패키지의 언어 변경은 최소 폭 200px 목록이 열리는 드롭다운이다 [src:10].

KRDS는 Figma UI 킷을 공식 배포 채널로 두며, 공식 사이트가 KRDS Figma 프로필을 직접 링크한다 [src:1][src:4]. Figma 원본은 위 컴포넌트 외에도 패턴 레이아웃과 다수 변형을 정의하며, 본 번들은 그중 38개 컴포넌트를 standalone 프리뷰로, 11개 흐름을 패턴 페이지로 구현했다. (Figma 파일 내부의 페이지·프레임·패턴 개수는 번들 작성 시점의 관찰값이며 공개 URL만으로는 대조할 수 없다.)

## Patterns — 페이지 UI 킷

번들의 `ui_kits/`는 컴포넌트를 실제 정부 서비스 흐름으로 조립한 11개 패턴 페이지를 제공한다. 각 페이지는 위 컴포넌트만으로 구성되며 별도의 일회성 스타일을 더하지 않는다.

- **krds-website** — 정부 포털 홈(identifier strip · masthead · hero · search · service-tile · notice-list · footer).
- **login** — 간편인증 / 공동·금융인증서 / 아이디 3-탭 로그인. 활성 탭을 흰 알약 모양으로 띄우는 번들 전용 탭 + 인증수단 6-그리드 + 폼 필드.
- **signup** — 약관 동의 → 본인인증 → 정보 입력 3-step 회원가입(`{component.step-indicator}`).
- **civil-application-form** — 5-step 민원 신청(본인 인증 → 정보 입력 → 발급 옵션 선택 → 신청 내용 확인 → 신청 완료). 좌측 `{component.step-indicator}` + 폼 그리드 + `{component.infobox}` + 요약.
- **application-complete** — 신청 완료 화면 + 처리 단계 타임라인.
- **board-list / board-detail** — 공지사항 목록(필터 + `{component.pagination}`)과 상세(첨부 + 이전/다음 글).
- **mypage** — 마이페이지 대시보드(활동 통계 + 최근 항목).
- **customer-center** — 고객센터(검색 + 연락처 + FAQ `{component.accordion}` + 채팅 위젯).
- **error-pages** — 404 / 500 / 점검중 오류 상태.
- **mobile** — 모바일(390 폭) 홈(퀵 그리드 + 하단 탭 바 + `{component.bottom-sheet}`).

이 패턴들은 정부 식별 요소(공식 배너·정부상징 seal·워드마크)와 민원 도메인 흐름(본인 인증·간편인증·공동인증서)을 포함한다. **이들을 비정부 제품에 그대로 이식하지 않는다** — KRDS에서 차용할 것은 접근성 우선의 시각 언어(색 단계·1px 보더 위계·포커스 아웃라인·절제된 모션)이지 정부 서비스의 제품 개념·법적 식별자가 아니다 [src:1].

## Do's and Don'ts

**Do**
- Pretendard GOV → Pretendard → 시스템 한글 폰트 순으로 폰트 스택을 작성한다.
- 본문 기본 사이즈는 17px / line-height 1.5 / letter-spacing 0을 유지한다.
- 표면은 흰색, `{colors.gray-5}`, `{colors.secondary-5}` 를 바탕으로 쓰고, 위계는 1px `{colors.gray-30}` 보더로 먼저 표현한다. 그림자는 화면 위에 뜨는 요소에 쓴다 [src:10].
- 모든 인터랙티브 요소에 초점을 표시한다. 기본은 2px 흰색 고리와 그 바깥 2px `{colors.primary-50}` 고리이고 [src:11], 안쪽 고리나 보더를 쓰는 컴포넌트는 Focus state 를 따른다.
- **선명한 화면 모드**를 일반 모드와 함께 제공하고, 두 모드 모두 배경과 표면 색을 elevation 에 따라 단계적으로 조절한다 [src:3].
- `{component.government-identifier-strip}` (공식 배너)은 모든 정부 페이지의 최상단에 배치한다 [src:1].
- **전자정부 웹사이트 품질관리 지침**과 **W3C 웹 콘텐츠 접근성 지침(WCAG) 레벨 AA**를 함께 만족시킨다 — 공식 문서가 명시하는 두 기준이다 [src:2]. (종전 판본은 이를 KWCAG로 적었으나 공식 문서는 KWCAG를 언급하지 않는다.)
- 영문 용어는 첫 노출에서 한글 풀이를 괄호로 병기한다(예: `Primary 색상 (primary color)`). 두 번째 등장부터는 한글만 사용한다.

**Don't**
- 이모지를 사용하지 않는다 — 장식 목적이라 해도 예외 없다.
- 유니코드 글리프로 아이콘을 대체하지 않는다 — 항상 SVG 아이콘을 사용한다.
- 그라디언트를 장식 목적으로 사용하지 않는다 — 히어로 사진 위 가독성 보호용 스크림에 한해 허용한다.
- 라운드 코너 12px를 초과하지 않는다(tag 와 원형 컨트롤의 `{rounded.radius-max}` 제외) — 유희적 인상을 주지 않기 위함이다.
- 색상 좌측 보더 액센트를 사용해 카드를 구분하지 않는다 — `{component.card-default}` / `{component.card-elevated}` / `{component.card-selected}` 세 상태가 유일한 어휘다.
- Accent 색(`{colors.point-50}`)을 넓게 쓰지 않는다. 새로운 알림, 중요 알림 배지처럼 강조할 곳에 제한적으로 쓴다 [src:3].
- 손그림·텍스처·반복 패턴 그래픽을 사용하지 않는다.
- 모션에 바운스·스프링·패럴랙스를 사용하지 않는다.
- 마케팅 톤(과장·감탄)을 사용하지 않는다. 레퍼런스 텍스트는 `~다` 평서체, 사용자 노출 카피는 `합니다` 정중체로 분리해 작성한다.
- "~해보세요!" 같은 챗봇 톤을 사용하지 않으며, 주어로 "여러분"·"우리"를 쓰지 않는다 — 문장의 주어는 UI 요소 자체로 둔다.
- `outline: none`을 사용해 포커스 표시를 제거하지 않는다.
- 정부 식별 요소(`{component.government-identifier-strip}`의 "공식 전자정부 누리집" 배너, `{component.header-brand-block}`의 대한민국정부 seal·워드마크)와 민원 도메인 흐름(본인 인증·간편인증·공동인증서)을 비정부 제품에 그대로 이식하지 않는다 — KRDS에서 차용할 것은 접근성 우선의 시각 언어(색 단계·1px 보더 위계·포커스 아웃라인·절제된 모션)이지 정부 서비스의 제품 개념·법적 식별자가 아니다 [src:1].
- 디자인시스템 이름 자체(`KRDS`·"Korea government Reusable Design System" 워드마크)를 생성하는 제품 UI의 헤더·타이틀·버튼·라벨에 넣지 않는다 — 차용할 것은 접근성 우선의 시각 언어이지 시스템 이름이 아니다. UI 텍스트·네이밍은 자기 제품 브랜드로 재정의하고, 출처 표기가 필요하면 footer attribution에만 둔다.

## Responsive Behavior

### Breakpoints

표준형은 360 / 768 / 1024 / 1280px 네 기준점을 쓴다 [src:15]. 컴포넌트 CSS는 767px 이하와 1023px 이하에서 모바일과 태블릿 배치로 바꾼다 [src:10]. 768–1023px 의 좌우 여백은 두 공식 자료가 다르다. 레이아웃 페이지는 최소 24px 로 적고 [src:15], 패키지의 CSS 는 16px 을 쓴다 [src:11]. 표의 Medium 여백은 패키지의 값이다.

| Name | Width | Key Changes |
|---|---|---|
| Small | 360–767px | Display L 60→44px, Heading L 32→24px; 단일 컬럼(`{component.service-tile}` 은 2열 유지); `{component.breadcrumb}` 가운데 단계 접기; `{component.step-indicator}` 글자 숨김 |
| Medium | 768–1023px | 좌우 여백 16px [src:11]; `{component.primary-nav}` 는 햄버거 메뉴; `{component.service-tile}` 2-up, `{component.notice-list}` 단일 컬럼 stack |
| Large | 1024–1279px | 주 메뉴를 가로로 펼침; 좌우 여백 24px |
| XLarge | ≥ 1280px | 콘텐츠 1200px, 여백을 더해 1248px 고정 |

### Touch Targets

최소 44 × 44px. 이 수치는 KRDS 공개 문서가 규정한 값이 아니라 일반적인 모바일 접근성 관행이므로, 공식 근거가 필요하면 KRDS가 준거로 삼는 전자정부 웹사이트 품질관리 지침·WCAG를 직접 확인할 것 [src:2]. `{component.button}` 의 48px 이상 크기가 이를 충족한다.

### Collapsing Strategy

- `{component.government-identifier-strip}`: 모든 폭에서 유지 (최소 32px, 법적·식별 요구) [src:1][src:10].
- `{component.utility-row}` 와 `{component.primary-nav}`: ≤ 1023px에서 햄버거 메뉴로 이동, ≥ 1024px에서 가로 배치 [src:10].
- `{component.hero}`: ≤ 1023px에서 1열 stack, 수직 패딩 64→40px.
- `{component.service-tile}` 4-up grid: 4 → 2 (≥ 1024 / ≤ 1023).

`{component.hero}` 와 `{component.service-tile}` 은 패키지에 짝이 없어 공식 접힘 기준점도 없다. 이 둘의 기준점 1023px 과 2열 유지는 번들이나 KRDS 가 정한 값이 아니라, 주 메뉴가 접히는 폭에 맞춰 이 카탈로그가 정한 것이다.

### Image Behavior

마케팅 모듈의 풀블리드 사진은 모바일에서 art direction 전환 — 가로 16:9 → 세로 4:5 또는 1:1. SVG 아이콘은 16 / 20 / 24 / 32 / 40px 단계로 유지 [src:13].

## Known Gaps

- 엘리베이션 1단계 그림자의 값은 확인하지 못했다. 공식 페이지는 기본 버튼과 카드를 1단계의 예로 들지만 [src:12], 컴포넌트 CSS의 버튼과 카드에는 그림자가 없고 그림자 값은 세 가지만 쓰인다 [src:10].
- 폼 검증·에러 상태는 이제 `{component.input-text}`의 error 상태(`{colors.danger-50}` 보더 + helper text)로 일부 토큰화되었다. 다만 폼 전체의 인라인 검증 타이밍·에러 메시지 카탈로그는 여전히 패턴 페이지에만 부분 노출된다.
- KRDS 표준형 스타일은 사용자 접근성을 고려해 일반 모드와 **선명한 화면 모드**(색상 대비를 높인 모드)를 제공한다 [src:3]. 프리뷰의 다크 테마는 선명한 화면 모드를 참고해 이 카탈로그가 만든 값이고, 토큰 파일이 선명한 화면 모드로 발행하는 값(이 문서의 `dark-*` 색)과 다르다 [src:17].
- `{component.service-tile}` 4-up grid의 정확한 gutter·column 토큰은 sample portal CSS 추출에 한계가 있어 24px·1248px 기준의 추정값을 사용했다.
- 모션은 전이의 기본값을 옮겼고, 컴포넌트별로 다른 전이는 옮기지 않았다.

## References

1. https://www.krds.go.kr/html/site/index.html — KRDS 공식 사이트 랜딩(미션, 원칙, 컴포넌트 카테고리)
2. https://www.krds.go.kr/html/site/style/style_01.html — 디자인 스타일 개요(Standard vs Adaptive Style, 전자정부 웹사이트 품질관리 지침 + WCAG 레벨 AA)
3. https://www.krds.go.kr/html/site/style/style_02.html — 색상 스타일 페이지(매직 넘버 대비 규약, 정부 블루/그레이/레드 앵커)
4. https://www.figma.com/@krds — KRDS 공식 Figma 프로필. 공식 사이트가 직접 링크하는 배포 채널이며, KRDS_v1.0.0 UI 킷의 출처. 평범한 GET에는 텍스트가 28자뿐인 JS 셸이라 브라우저로 열어야 프로필이 보인다.
5. https://www.krds.go.kr/html/site/style/style_03.html — 타이포그래피 스타일 페이지(Pretendard GOV 근거, PC/모바일 타입 스케일)
6. https://designcompass.org/en/2024/04/17/krds/ — KRDS 범위와 컴포넌트 보충 해설
7. https://www.krds.go.kr/html/site/style/style_04.html — 형태(Shape)·레이아웃 스타일 페이지(래디어스 표준형 5단계·2–12px 상한)
8. https://www.krds.go.kr/resources/css/token/krds_tokens.css — KRDS 사이트가 서빙하는 토큰 CSS. 글꼴 토큰 `--krds-typo-font-type` 이 여기 있다.
9. https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/packages/pretendard-gov/dist/LICENSE.txt — Pretendard v1.3.9 의 Pretendard GOV 라이선스 파일(SIL Open Font License 1.1).
10. https://cdn.jsdelivr.net/npm/krds-uiux@1.1.0/resources/css/component/component.css — KRDS 공식 npm 패키지 `krds-uiux` 1.1.0 의 컴포넌트 CSS(크기, 상태별 색, 그림자, 반응형 기준).
11. https://cdn.jsdelivr.net/npm/krds-uiux@1.1.0/resources/css/common/common.css — 같은 패키지의 공통 CSS(초점 표시, 전이 기본값, 콘텐츠 폭과 여백, 드롭다운의 그림자).
12. https://www.krds.go.kr/html/site/style/style_08.html — 엘리베이션 스타일 페이지(그림자 4단계의 용도). 그림자 값은 글로 적혀 있지 않다.
13. https://www.krds.go.kr/html/site/style/style_06.html — 아이콘 스타일 페이지(크기 단계, 선 두께, SVG).
14. https://www.krds.go.kr/html/site/utility/utility_06.html — 저작권 정책(공공누리 제1유형, 출처 표시).
15. https://www.krds.go.kr/html/site/style/style_05.html — 레이아웃 스타일 페이지(표준형 기준점과 콘텐츠 폭).
16. https://cdn.jsdelivr.net/npm/krds-uiux@1.1.0/resources/img/component/icon/ — 같은 패키지의 SVG 아이콘 폴더.
17. https://cdn.jsdelivr.net/npm/krds-uiux@1.1.0/resources/css/token/krds_tokens.css — 같은 패키지의 토큰 CSS(두 모드의 단계 색과 역할 색).
