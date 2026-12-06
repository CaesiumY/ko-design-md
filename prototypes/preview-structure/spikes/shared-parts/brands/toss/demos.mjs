// Brand-supplied data: which cells, which parts, which variants/sizes/states,
// and every text (cell labels copied from today's preview, unchanged).
export const zones = [
  {
    id: "buttons",
    title: "버튼",
    cells: [
      {
        id: "T1", wide: true,
        label: "SIZE · XL 56 / L 48 / M 40 / S 32",
        rows: [{ items: [
          { part: "button", variant: "brand", size: "xl", text: "송금하기" },
          { part: "button", variant: "brand", size: "l", text: "다음" },
          { part: "button", variant: "brand", size: "m", text: "확인" },
          { part: "button", variant: "brand", size: "s", text: "선택" },
        ] }],
      },
      {
        id: "T2", wide: true,
        label: "VARIANT · primary / neutral / danger / ghost",
        rows: [{ items: [
          { part: "button", variant: "brand", size: "l", text: "송금하기" },
          { part: "button", variant: "neutral", size: "l", text: "취소" },
          { part: "button", variant: "danger", size: "l", text: "삭제" },
          { part: "button", variant: "ghost", size: "l", text: "자세히" },
        ] }],
      },
      {
        id: "T3", wide: true,
        label: {
          light: "STATE · default / pressed (검정 26% overlay) / disabled (opacity 30%)",
          dark: "STATE · default / pressed (가정) / disabled (opacity 30%)",
        },
        rows: [{ items: [
          { part: "button", variant: "brand", size: "l", text: "송금하기" },
          { part: "button", variant: "brand", size: "l", text: "송금하기", state: "pressed" },
          { part: "button", variant: "brand", size: "l", text: "송금하기", state: "disabled" },
        ] }],
      },
      {
        id: "T4", wide: true,
        label: "TEXT-BUTTON · 인라인 링크 위계 · default / neutral / disabled",
        rows: [{ items: [
          { part: "button", variant: "text", text: "전체보기 ", trail: "›" },
          { part: "button", variant: "text-neutral", text: "접기 ", trail: "›" },
          { part: "button", variant: "text-danger", text: "연결 해제" },
          { part: "button", variant: "text", text: "더 불러올 수 없어요", state: "disabled" },
        ] }],
      },
    ],
  },
  {
    id: "inputs",
    title: "입력",
    cells: [
      {
        id: "T6",
        label: "TEXT FIELD — idle / focused / error",
        rows: [{ items: [
          { part: "field", id: "t-1", label: "받는 분", placeholder: "이름 또는 계좌번호", helper: "최근 송금한 사람부터 자동 추천돼요." },
          { part: "field", id: "t-2", label: "금액", value: "120,000원", state: "focus", helper: "잔액 1,234,567원 중 사용" },
          { part: "field", id: "t-3", label: "받는 분 메모", value: "20자 초과 입력했어요", state: "error", helper: "20자까지 입력할 수 있어요." },
        ] }],
      },
      {
        id: "T9",
        label: "Search Field",
        note: {
          light: "grey-100 resting → focus white + 1.5px blue",
          dark: "grey-100 resting → focus near-black + 1.5px blue",
        },
        rows: [{ items: [
          { part: "search", placeholder: "검색어를 입력해주세요", ariaLabel: "검색어를 입력해주세요" },
          { part: "search", value: "토스뱅크", state: "focus", clear: true, ariaLabel: "검색어를 입력해주세요" },
        ] }],
      },
    ],
  },
  {
    id: "selection",
    title: "선택",
    cells: [
      {
        id: "T5", wide: true,
        label: "CHIP · resting / active / brand · removable",
        rows: [{ items: [
          { part: "group", kind: "chips", multi: true, items: [
            { text: "전체" },
            { text: "입금", on: true },
            { text: "출금" },
            { text: "자동이체" },
            { text: "+ 카테고리 추가", variant: "brand" },
            { text: "엄마 ", on: true, trail: "×" },
          ] },
        ] }],
      },
      {
        id: "T7",
        label: "SWITCH · CHECKBOX (resting / on)",
        rows: [{ items: [
          { part: "check", kind: "switch", text: "잔액 자동 채우기", checked: true },
          { part: "check", kind: "switch", text: "매월 정기 송금 알림" },
          { part: "check", kind: "checkbox", text: "토스 서비스 이용약관에 동의해요", checked: true },
          { part: "check", kind: "checkbox", text: "마케팅 정보 수신에 동의해요 (선택)" },
        ] }],
      },
      {
        id: "T8",
        label: "Segmented Control",
        note: "pill 3-segments · underline tab",
        rows: [
          { items: [{ part: "group", kind: "segmented", items: [
            { text: "전체", on: true }, { text: "입금" }, { text: "출금" },
          ] }] },
          { items: [{ part: "group", kind: "tabs", variant: "fill", items: [
            { text: "예금", on: true }, { text: "적금" }, { text: "투자" }, { text: "대출" },
          ] }] },
        ],
      },
      {
        id: "T10",
        label: "Filter Chips — scrollable row",
        note: "multi-select · grey-900 active · S 28 / M 34 / L 42",
        rows: [
          { items: [{ part: "group", kind: "chips", multi: true, variant: "scroll", items: [
            { text: "전체", on: true, lead: "check" },
            { text: "결제" }, { text: "송금" }, { text: "이자" }, { text: "투자" }, { text: "자동이체" }, { text: "기타" },
          ] }] },
          { label: "size · S 28 / M 34 / L 42", items: [{ part: "group", kind: "chips", multi: true, items: [
            { text: "S", size: "s" }, { text: "M · 34" }, { text: "L · 42", size: "l" },
          ] }] },
        ],
      },
      {
        id: "T11",
        label: "TAB",
        rows: [{ items: [{ part: "group", kind: "tabs", variant: "inline", items: [
          { text: "홈", on: true }, { text: "송금" }, { text: "내역" },
        ] }] }],
      },
    ],
  },
]
