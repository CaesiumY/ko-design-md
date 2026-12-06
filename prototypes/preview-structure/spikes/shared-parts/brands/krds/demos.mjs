// Brand-supplied data (texts copied from today's krds preview, unchanged).
const btn = (variant, size, text, state) => ({ part: "button", variant, size, text, state })
export const zones = [
  {
    id: "buttons",
    title: "버튼",
    cells: [
      { id: "K1", label: "SIZE · L 56px / M 48px / S 40px",
        rows: [{ items: [btn("primary", "l", "민원 신청"), btn("primary", "m", "민원 신청"), btn("primary", "s", "민원 신청")] }] },
      { id: "K2", label: "VARIANT · primary / secondary / tertiary",
        rows: [{ items: [btn("primary", "m", "신청"), btn("secondary", "m", "미리보기"), btn("tertiary", "m", "취소")] }] },
      { id: "K3", label: "STATE · default / hover / disabled",
        rows: [{ items: [btn("primary", "m", "기본"), btn("primary", "m", "호버", "hover"), btn("primary", "m", "비활성", "disabled")] }] },
    ],
  },
  {
    id: "inputs",
    title: "입력",
    cells: [
      { id: "K4", label: "TEXT INPUT · default / focus / error / disabled",
        rows: [{ items: [
          { part: "field", id: "fc-name", label: "신청자 성명", required: true, placeholder: "홍길동", helper: "본인 인증 시 등록된 이름이 자동 입력됩니다." },
          { part: "field", id: "fc-tel", label: "연락처", value: "010-1234-5678", state: "focus", helper: "포커스 상태" },
          { part: "field", id: "fc-email", label: "이메일", value: "hong@", state: "error", helper: "올바른 이메일 형식이 아닙니다." },
          { part: "field", id: "fc-rrn", label: "주민등록번호", value: "본인 인증 후 입력", state: "disabled", helper: "본인 인증 후 활성화됩니다." },
        ] }] },
      { id: "K5", label: "SELECT · TEXTAREA",
        rows: [{ items: [
          { part: "field", input: "select", id: "fc-purpose", label: "발급 용도", options: ["금융기관 제출", "회사 제출", "관공서 제출"] },
          { part: "field", input: "textarea", id: "fc-memo", label: "요청 사항", placeholder: "추가 요청 사항을 입력하세요" },
        ] }] },
    ],
  },
  {
    id: "selection",
    title: "선택",
    cells: [
      { id: "K6", label: "RADIO · CHECKBOX · TOGGLE",
        rows: [{ items: [
          { part: "check", kind: "radio", name: "k-lang", text: "국문", checked: true },
          { part: "check", kind: "radio", name: "k-lang", text: "영문" },
          { part: "check", kind: "checkbox", text: "전자문서 수령 동의", checked: true },
          { part: "check", kind: "checkbox", text: "우편 수령" },
          { part: "check", kind: "switch", text: "알림 받기", checked: true },
        ] }] },
      { id: "K7", label: "TABS · underline",
        dummy: "탭의 건수는 레이아웃 시연용 더미 데이터이며, 실제 민원 처리 건수가 아닙니다.",
        rows: [{ items: [{ part: "group", kind: "tabs", variant: "underline", ariaLabel: "신청 현황 탭", items: [
          { text: "전체", count: "128", on: true }, { text: "처리중", count: "12" }, { text: "완료", count: "116" },
        ] }] }] },
      { id: "K8", label: "TABS · pill",
        rows: [{ items: [{ part: "group", kind: "tabs", variant: "pill", ariaLabel: "인증수단 탭", items: [
          { text: "간편인증", on: true }, { text: "공동인증서" }, { text: "아이디" },
        ] }] }] },
    ],
  },
]
