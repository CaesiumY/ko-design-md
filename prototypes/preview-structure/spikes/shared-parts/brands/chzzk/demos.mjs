// Brand-supplied data (texts copied from today's chzzk preview, unchanged).
const b = (stateLabel, variant, text, state, extra = {}) => ({ stateLabel, part: "button", variant, text, state, ...extra })
export const zones = [
  {
    id: "buttons",
    title: "버튼",
    cells: [
      {
        id: "C1", wide: true,
        label: "button, 변형과 상태",
        rows: [
          { label: "primary", items: [
            b("기본", "primary", "팔로우"),
            b("hover, darken 5%", "primary", "팔로우", "hover"),
            b("selected, darken 12%", "primary", "팔로우", "selected"),
            b("비활성 (면 가정)", "primary", "팔로우", "disabled"),
          ] },
          { label: "secondary", items: [
            b("기본", "secondary", "알림"),
            b("hover, lighten 5%", "secondary", "알림", "hover"),
            b("selected, lighten 12%", "secondary", "알림", "selected"),
          ] },
          { label: { light: "tertiary, 라이트 (가정)", dark: "tertiary" }, items: [b("기본", "tertiary", "구독")] },
          { label: "outlined, 테두리와 글자 (가정)", items: [
            b("기본", "outlined", "로그인"),
            b("hover, 배경색 lighten 5%", "outlined", "로그인", "hover"),
            b("selected, 배경색 lighten 12%", "outlined", "로그인", "selected"),
          ] },
          { label: "아이콘 전용, danger (크기와 글자 가정)", items: [
            b("아이콘 전용, radius 6", "icon", null, null, { icon: "bell", ariaLabel: "알림 설정" }),
            b("danger, 면 live-red", "danger", "차단"),
          ] },
        ],
        specs: [
          "높이 34, radius 17, 좌우 12",
          "글자 Nemony 14 / 18 / 400",
          { light: "primary 면 brand-strongest, 글자 white", dark: "primary 면 brand-neon, 글자 dark-bg-weak" },
          { light: "tertiary 면 surface-strongest, 글자 white (가정)", dark: "tertiary 면 dark-surface-strongest, 글자 dark-bg-weak" },
        ],
      },
    ],
  },
  {
    id: "inputs",
    title: "입력",
    cells: [
      {
        id: "C2",
        label: "search-field",
        rows: [{ items: [
          { stateLabel: "기본", part: "search", placeholder: "채널, 라이브, 동영상 검색", ariaLabel: "검색 시연" },
          { stateLabel: "포커스, 테두리와 캐럿", part: "search", value: "검색어", state: "focus", caret: true, ariaLabel: "검색 시연" },
          { stateLabel: "직접 입력", part: "search", placeholder: "채널, 라이브, 동영상 검색", ariaLabel: "검색 시연" },
        ] }],
        specs: [
          "높이 38, 폭 400, radius 19, 15 / 19 / 400 시스템 서체",
          { light: "테두리 border-weak, 포커스 brand-strong, 캐럿 brand-stronger", dark: "테두리 dark-border-weak, 포커스 dark-brand-base, 캐럿 dark-brand-stronger" },
        ],
        hint: "검색창을 눌러 입력해 보세요",
      },
      {
        id: "C4",
        label: { light: "chat-input, 라이트 색, 전송 버튼, 헤더 높이 (가정)", dark: "chat-input, 전송 버튼과 헤더 높이 (가정)" },
        dummy: "채팅 닉네임과 메시지는 더미 데이터입니다.",
        extra: "chat-window.html",
        rows: [{ items: [
          { stateLabel: "포커스, 오버레이 (가정)", part: "action", placeholder: "채팅을 입력해주세요", state: "focus", button: "전송", ariaLabel: "채팅을 입력해주세요" },
          { stateLabel: "활성, 2px 테두리 (색 가정)", part: "action", value: "반가워요", state: "active", button: "전송", ariaLabel: "채팅을 입력해주세요" },
        ] }],
        specs: ["입력 42, radius 8, 패딩 6", "메시지 14 / 20 / 400, 행 28", "헤더 Nemony 15 / 18"],
      },
    ],
  },
  {
    id: "selection",
    title: "선택",
    cells: [
      {
        id: "C3",
        label: "상단 탭",
        rows: [{ items: [
          { stateLabel: "현재, 글자 (가정)", part: "group", kind: "tabs", items: [{ text: "게임", on: true }] },
          { stateLabel: { light: "비활성, 라이트 글자 (가정)", dark: "비활성" }, part: "group", kind: "tabs",
            items: [{ text: "e스포츠" }, { text: "스포츠" }, { text: "엔터+" }] },
        ] }],
        specs: ["17 / 21 / 800", { light: "비활성 글자 text-weak (가정)", dark: "비활성 글자 dark-text-weak" }],
      },
    ],
  },
]
