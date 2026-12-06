// Brand-supplied data for wanted. Only components that wanted.md defines in the
// zones 버튼, 입력, 선택. Texts the document gives: 지원하기, 저장하기, 둘러보기,
// 더보기, 취소, 닫기, 이메일, email@wanted.co.kr, 회사 이메일 권장. Every other
// text is marked as dummy in its cell.
const b = (stateLabel, variant, text, extra = {}) => ({ stateLabel, part: "button", variant, size: "md", text, ...extra })
const ib = (stateLabel, variant, size, extra = {}) => ({ stateLabel, part: "button", variant, size, icon: "bell", ariaLabel: "알림", ...extra })
const email = { part: "field", label: "이메일", placeholder: "email@wanted.co.kr", helper: "회사 이메일 권장" }

export const zones = [
  {
    id: "buttons",
    title: "버튼",
    cells: [
      {
        id: "button", wide: true,
        label: "button, xs / sm / md / lg / xl",
        rows: [{ items: ["xs", "sm", "md", "lg", "xl"].map((s) => ({ stateLabel: s, part: "button", variant: "primary", size: s, text: "지원하기" })) }],
        specs: ["높이 28 / 32 / 40 / 48 / 56", "radius 8 / 8 / 10 / 12 / 14", "글자 13 / 14 / 15 / 16 / 17"],
      },
      {
        id: "button-primary",
        label: "button-primary",
        rows: [{ items: [
          b("기본", "primary", "지원하기"),
          b("hover", "primary", "지원하기", { state: "hover" }),
          b("active", "primary", "지원하기", { state: "active" }),
          b("focus", "primary", "지원하기", { state: "focus" }),
        ] }],
      },
      {
        id: "button-danger",
        label: "button-danger",
        dummy: "버튼 글자는 더미 데이터입니다.",
        rows: [{ items: [
          b("기본", "danger", "삭제하기"),
          b("hover", "danger", "삭제하기", { state: "hover" }),
          b("active", "danger", "삭제하기", { state: "active" }),
        ] }],
      },
      {
        id: "button-secondary",
        label: "button-secondary",
        rows: [{ items: [b("기본", "secondary", "저장하기"), b("hover", "secondary", "저장하기", { state: "hover" })] }],
      },
      {
        id: "button-tertiary",
        label: "button-tertiary",
        rows: [{ items: [b("기본", "tertiary", "둘러보기"), b("hover", "tertiary", "둘러보기", { state: "hover" })] }],
      },
      {
        id: "button-ghost",
        label: "button-ghost",
        rows: [{ items: [b("기본", "ghost", "더보기"), b("hover", "ghost", "더보기", { state: "hover" })] }],
      },
      {
        id: "button-assistive-text",
        label: "button-assistive-text",
        rows: [{ items: [b("기본", "assistive-text", "취소"), b("hover", "assistive-text", "닫기", { state: "hover" })] }],
      },
      {
        id: "button-disabled",
        label: "button-disabled",
        rows: [{ items: [
          b("solid", "primary", "지원하기", { state: "disabled" }),
          b("outlined", "secondary", "저장하기", { state: "disabled" }),
          b("text", "ghost", "더보기", { state: "disabled" }),
        ] }],
      },
      {
        id: "icon-button",
        label: "icon-button, sm 32 / md 40 / lg 48",
        rows: [{ items: [
          ib("sm", "icon", "sm"),
          ib("md", "icon", "md"),
          ib("lg", "icon", "lg"),
          ib("hover", "icon", "md", { state: "hover" }),
          ib("filled", "icon-filled", "md"),
        ] }],
      },
      {
        id: "icon-button-header",
        label: "icon-button (header right), notification-dot",
        rows: [{ items: [ib("기본", "icon-header", null), ib("hover", "icon-header", null, { state: "hover" })] }],
      },
      {
        id: "hero-banner-cta",
        label: "hero-banner, cta",
        rows: [{ items: [{ part: "button", variant: "hero-cta", text: "둘러보기" }] }],
      },
      {
        id: "job-card-save-button",
        label: "job-card, save-button, 28 / 32",
        rows: [{ items: [
          { part: "button", variant: "save", size: "28", icon: "bookmark", ariaLabel: "저장" },
          { part: "button", variant: "save", size: "32", icon: "bookmark", ariaLabel: "저장" },
        ] }],
      },
    ],
  },
  {
    id: "inputs",
    title: "입력",
    cells: [
      {
        id: "input", wide: true,
        label: "input / form field",
        dummy: "오류 안내 글은 더미 데이터입니다.",
        rows: [{ items: [
          { stateLabel: "기본", ...email, id: "w-in-1" },
          { stateLabel: "hover", ...email, id: "w-in-2", state: "hover" },
          { stateLabel: "focus", ...email, id: "w-in-3", value: "email@wanted.co.kr", state: "focus" },
          { stateLabel: "error", ...email, id: "w-in-4", value: "email@", state: "error", helper: "이메일 형식을 확인해 주세요" },
          { stateLabel: "disabled", ...email, id: "w-in-5", value: "email@wanted.co.kr", state: "disabled" },
        ] }],
        hint: "입력창을 눌러 입력해 보세요",
      },
      {
        id: "input-sm",
        label: "input, sm-variant",
        rows: [{ items: [
          { stateLabel: "기본", ...email, id: "w-in-6", size: "sm" },
          { stateLabel: "focus", ...email, id: "w-in-7", size: "sm", value: "email@wanted.co.kr", state: "focus" },
        ] }],
        specs: ["높이 40, radius 10, 글자 15"],
      },
      {
        id: "input-slots",
        label: "input, affix 아이콘, char-count",
        dummy: "이름표와 글자 수는 더미 데이터입니다.",
        rows: [{ items: [
          { part: "field", id: "w-in-8", label: "포지션 검색", lead: "search", placeholder: "포지션 검색", count: "0/50" },
        ] }],
      },
      {
        id: "textarea",
        label: "textarea",
        dummy: "이름표와 안내 글은 더미 데이터입니다.",
        rows: [{ items: [
          { part: "field", input: "textarea", id: "w-in-9", label: "자기소개", placeholder: "자기소개를 입력해 주세요" },
        ] }],
        specs: ["min-height 96, padding 12 16, line-height 1.6"],
      },
      {
        id: "search",
        label: "search (header)",
        dummy: "안내 글은 더미 데이터입니다.",
        rows: [{ items: [{ part: "search", placeholder: "검색어를 입력해 주세요", ariaLabel: "검색 시연" }] }],
        specs: ["높이 38, 폭 240"],
        hint: "검색창을 눌러 입력해 보세요",
      },
      {
        id: "stepper",
        label: "stepper",
        dummy: "수량은 더미 데이터입니다.",
        extra: "stepper.html",
      },
    ],
  },
  {
    id: "selection",
    title: "선택",
    cells: [
      {
        id: "checkbox",
        label: "checkbox",
        dummy: "선택지 글은 더미 데이터입니다.",
        rows: [{ items: [
          { part: "check", kind: "checkbox", text: "이력서 공개" },
          { part: "check", kind: "checkbox", text: "제안 받기", checked: true },
        ] }, { items: [
          { stateLabel: "disabled", part: "check", kind: "checkbox", text: "이력서 공개", state: "disabled" },
          { stateLabel: "negative", part: "check", kind: "checkbox", text: "약관 동의", state: "negative" },
        ] }],
        hint: "눌러서 켜고 꺼 보세요",
      },
      {
        id: "radio",
        label: "radio",
        dummy: "선택지 글은 더미 데이터입니다.",
        rows: [{ items: [
          { part: "check", kind: "radio", name: "w-r", text: "정규직", checked: true },
          { part: "check", kind: "radio", name: "w-r", text: "계약직" },
        ] }, { items: [
          { stateLabel: "disabled", part: "check", kind: "radio", name: "w-r2", text: "인턴", state: "disabled" },
        ] }],
        hint: "눌러서 골라 보세요",
      },
      {
        id: "toggle",
        label: "toggle (switch), 44×26 / sm 36×22",
        dummy: "선택지 글은 더미 데이터입니다.",
        rows: [{ items: [
          { stateLabel: "md", part: "check", kind: "switch", text: "알림 받기" },
          { stateLabel: "md", part: "check", kind: "switch", text: "알림 받기", checked: true },
          { stateLabel: "sm", part: "check", kind: "switch", size: "sm", text: "알림 받기" },
          { stateLabel: "sm", part: "check", kind: "switch", size: "sm", text: "알림 받기", checked: true },
        ] }],
        hint: "눌러서 켜고 꺼 보세요",
      },
      {
        id: "chip",
        label: "chip (category selector)",
        dummy: "칩 글자는 더미 데이터입니다.",
        rows: [{ items: [
          { stateLabel: "resting", part: "group", kind: "chips", multi: true, ariaLabel: "chip resting", items: [{ text: "개발" }] },
          { stateLabel: "hover", part: "group", kind: "chips", multi: true, ariaLabel: "chip hover", items: [{ text: "개발", state: "hover" }] },
          { stateLabel: "active", part: "group", kind: "chips", multi: true, ariaLabel: "chip active", items: [{ text: "개발", on: true }] },
          { stateLabel: "brand", part: "group", kind: "chips", multi: true, ariaLabel: "chip brand", items: [{ text: "개발", variant: "brand" }] },
        ] }],
      },
      {
        id: "filter-pill",
        label: "filter-pill",
        dummy: "필터 글자는 더미 데이터입니다.",
        rows: [{ items: [
          { stateLabel: "default", part: "group", kind: "chips", variant: "filter", multi: true, ariaLabel: "filter-pill default", items: [{ text: "경력" }] },
          { stateLabel: "brand-active", part: "group", kind: "chips", variant: "filter", multi: true, ariaLabel: "filter-pill brand-active", items: [{ text: "서울", variant: "brand" }] },
        ] }],
      },
      {
        id: "filter-bar-sort",
        label: "filter-bar, sort",
        dummy: "정렬 글자는 더미 데이터입니다.",
        rows: [{ items: [{ part: "group", kind: "sort", ariaLabel: "정렬", items: [
          { text: "응답률순", on: true }, { text: "최신순" }, { text: "보상금순" },
        ] }] }],
      },
      {
        id: "tabs", wide: true,
        label: "tabs",
        dummy: "탭 글자는 더미 데이터입니다.",
        rows: [{ items: [{ part: "group", kind: "tabs", ariaLabel: "탭 시연", items: [
          { text: "전체", on: true }, { text: "개발" }, { text: "디자인" }, { text: "마케팅" },
        ] }] }],
      },
    ],
  },
]
