// The mutation list `pnpm audit:contrast:mutations` runs: each entry breaks one
// branch of the measuring code and names the self-check anchors that must fail
// when it is broken. An entry whose before text has moved stops the command
// before it runs anything, and `src/lib/contrast-mutations-list.test.ts` stops
// `pnpm test` the same way, so a list that no longer matches the code is said at
// once rather than read as a mutation the self-check missed.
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

  // Text a form control draws (form-control-text.html).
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
    from:
      "const raw = Number.parseFloat(s.opacity)\n" +
      "      return Number.isFinite(raw) ? raw : 1",
    to: "return Number.parseFloat(s.opacity) || 1",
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
