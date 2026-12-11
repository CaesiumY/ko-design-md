// The mutation list `pnpm audit:contrast:mutations` runs: each entry breaks one
// branch of the measuring code and names the self-check anchors that must fail
// when it is broken. An entry whose before text is not in its file stops the
// command before it runs anything, and `src/lib/contrast-mutations-list.test.ts`
// fails `pnpm test` the same way, so an entry out of step with the code shows up
// at once instead of reading as a break the self-check missed.
//
// Each before text is one line, so a checkout with CRLF line ends still finds
// it.
//
// `expect` is the anchors the entry guards, not every line that fails: a break
// that also fails other anchors is still caught, and the table counts those.

import type { ContrastMutation } from "../src/lib/contrast-mutations"

const PSEUDO = "src/lib/contrast-pseudo.ts"
const COLLECTOR = "scripts/audit-contrast-collector.ts"

export const CONTRAST_MUTATIONS: ReadonlyArray<ContrastMutation> = [
  // Shadows and outlines of a pseudo-element (pseudo-background.html).
  {
    id: "inset-ring-as-box",
    label: "안쪽 그림자를 고리 대신 패딩 상자 전체로 봄",
    file: PSEUDO,
    from: "out.push(hollow(padding, grow(padding, -depth), Math.max(0, -s.spread)))",
    to: "out.push({ outer: padding, hole: null, corners: [] })",
    expect: ["text inside a hairline ring an inset shadow draws"],
  },
  {
    id: "shadow-paints-nothing",
    label: "그림자를 칠로 세지 않음",
    file: PSEUDO,
    from: "if (s.clear) continue",
    to: "continue",
    expect: [
      "text a shadow reaches from a block that misses it",
      "text a shadow of a block behind it reaches",
    ],
  },
  {
    id: "shadow-always-holds",
    label: "그림자가 있으면 자리와 상관없이 늘 보류",
    file: PSEUDO,
    from: "if (edges === null || edges.some((e) => turned(e) || touches(e, a))) {",
    to:
      'if (p.boxShadow !== "none" || edges === null || ' +
      "edges.some((e) => turned(e) || touches(e, a))) {",
    expect: [
      "text clear of a block and its shadow",
      "text inside a hairline ring an inset shadow draws",
    ],
  },
  {
    id: "collector-skips-shadow-only",
    label: "수집기가 그림자만 그리는 의사요소를 모으지 않음",
    file: COLLECTOR,
    from: "(paintsBorder(cs) || paintsShadow(cs) || paintsOutline(cs))",
    to: "(paintsBorder(cs) || paintsOutline(cs))",
    expect: ["text a shadow of a block behind it reaches"],
  },
  {
    id: "collector-skips-outline-only",
    label: "수집기가 외곽선만 그리는 의사요소를 모으지 않음",
    file: COLLECTOR,
    from: "(paintsBorder(cs) || paintsShadow(cs) || paintsOutline(cs))",
    to: "(paintsBorder(cs) || paintsShadow(cs))",
    expect: ["text an outline of a block behind it reaches"],
  },

  // Borders a pseudo-element paints alone (pseudo-background.html, #699).
  {
    id: "border-only-pseudo-skipped",
    label: "테두리만 칠하는 의사요소를 모으지 않음",
    file: COLLECTOR,
    from: "(paintsBorder(cs) || paintsShadow(cs) || paintsOutline(cs))",
    to: "(paintsShadow(cs) || paintsOutline(cs))",
    expect: ["text a border triangle of a block behind it reaches"],
  },
  {
    id: "border-bands-as-box",
    label: "테두리 띠 대신 상자 전체로 겹침을 봄",
    file: PSEUDO,
    from: "bands.some((b) => overlaps(b, a))",
    to: "true",
    expect: ["text inside a hollow border frame whose bands miss it"],
  },
  // Text a form control draws (form-control-text.html).
  {
    id: "controls-not-collected",
    label: "폼 컨트롤을 모으지 않음",
    file: COLLECTOR,
    from: "controls.push({",
    to: "void ({",
    expect: [
      "placeholder, in the ::placeholder colour",
      "large placeholder, judged on its own size",
      "value",
      "closed select, its chosen option",
      "closed select, an option shown by its label attribute",
      "closed select, an empty label attribute falling back to the text",
    ],
  },
  {
    id: "placeholder-in-field-colour",
    label: "안내 문구를 입력창 자신의 색과 크기로 읽음",
    file: COLLECTOR,
    from: "placeholderStyle: styleOf(ph, opacityOf(el) * placeholderOpacity(ph)),",
    to:
      "placeholderStyle: styleOf(getComputedStyle(el), " +
      "opacityOf(el) * placeholderOpacity(ph)),",
    expect: [
      "placeholder, in the ::placeholder colour",
      "large placeholder, judged on its own size",
    ],
  },
  {
    id: "placeholder-opacity-or-one",
    label: "안내 문구의 투명도를 parseFloat(…) || 1 로 읽음",
    file: COLLECTOR,
    // `ownOpacity` has the same line on `cs`, so `s.opacity` picks this one.
    from: "const raw = Number.parseFloat(s.opacity)",
    to: "const raw = Number.parseFloat(s.opacity) || 1",
    expect: ["placeholder faded out by its own opacity"],
  },
  {
    id: "option-text-only",
    label: "닫힌 select 의 옵션을 .text 로만 읽음",
    file: COLLECTOR,
    from: "option.label || option.text",
    to: "option.text",
    expect: ["closed select, an option shown by its label attribute"],
  },
  {
    id: "option-label-only",
    label: "닫힌 select 의 옵션을 .label 로만 읽음",
    file: COLLECTOR,
    from: "option.label || option.text",
    to: "option.label",
    expect: [
      "closed select, an empty label attribute falling back to the text",
    ],
  },
]
