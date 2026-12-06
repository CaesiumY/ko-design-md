// Brand-supplied data for laftel. Only the components named in laftel.md's
// components: block that fall in these zones. Texts other than "보러가기" and the
// search placeholder are not given by the document and are marked as dummy.
export const zones = [
  {
    id: "buttons",
    title: "버튼",
    cells: [
      {
        id: "L1",
        label: "button-cta, 글자 크기와 굵기, 배경 (가정)",
        rows: [{ items: [
          { stateLabel: "기본", part: "button", variant: "cta", text: "보러가기" },
          { stateLabel: "hover, 흰색 70%", part: "button", variant: "cta", text: "보러가기", state: "hover" },
        ] }],
        specs: ["높이 45, 폭 114, radius 3"],
      },
      {
        id: "L2",
        label: { light: "button-secondary, 라이트 면과 테두리 (가정)", dark: "button-secondary" },
        dummy: "버튼 글자는 더미 데이터입니다.",
        rows: [{ items: [
          { stateLabel: "기본", part: "button", variant: "secondary", text: "더보기" },
        ] }],
        specs: ["높이 29.8, radius 3, 1em 700, 1em = 11.9 (가정)"],
      },
    ],
  },
  {
    id: "inputs",
    title: "입력",
    cells: [
      {
        id: "L3",
        label: { light: "search-field, 라이트 색 (가정)", dark: "search-field" },
        rows: [{ items: [
          { stateLabel: "펼친 검색창", part: "search", icon: false, placeholder: "제목(초성), 제작사, 감독으로 검색", ariaLabel: "검색 시연" },
        ] }],
        specs: ["높이 40, 폭 288, radius 4, 14 / 21 / 600"],
        hint: "검색창을 눌러 입력해 보세요",
      },
    ],
  },
  {
    id: "selection",
    title: "선택",
    cells: [
      {
        id: "L4",
        wide: true,
        label: { light: "chip-active, chip-inactive, 라이트 색과 글자 굵기 (가정)", dark: "chip-active, chip-inactive, 글자 굵기 (가정)" },
        dummy: "칩 글자는 더미 데이터입니다.",
        rows: [{ items: [
          { part: "group", kind: "chips", multi: true, ariaLabel: "칩 시연", items: [
            { text: "전체", on: true },
            { text: "판타지" },
            { text: "로맨스" },
            { text: "개그" },
          ] },
        ] }],
        specs: ["높이 35.7 (3em), 좌우 1em, radius 9999"],
      },
    ],
  },
]
