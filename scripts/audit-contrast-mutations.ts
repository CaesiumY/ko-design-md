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

// 임시: 이 PR 에서 돌연변이 단계를 돌리려고 더한 줄. 재고 나서 지운다.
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
    to: "out.push({ outer: padding, hole: null })",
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

  // Borders a pseudo-element paints alone (pseudo-background.html).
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
  // Painted elements that take no pointer events (unhit-cover.html).
  {
    id: "covers-not-collected",
    label: "클릭을 받지 않는 장식을 모으지 않음",
    file: COLLECTOR,
    from: "return covers.length === 0 ? {} : { covers }",
    to: "return {}",
    expect: ["text under a raised scrim", "text over a scrim over a bar"],
  },
  {
    id: "cover-always-holds",
    label: "장식이 있으면 칠하는 순서와 상관없이 늘 보류",
    file: PSEUDO,
    from: "if (c.transformStyles.length > 0) return false",
    to: "return false",
    expect: [
      "text on a bar over a scrim",
      "text on a bar in flow over a negative-z scrim",
      "a dot on a bar over a scrim",
    ],
  },
  {
    id: "cover-ignores-3d",
    label: "장식의 3D 맥락을 보지 않음",
    file: PSEUDO,
    from: "if (c.transformStyles.length > 0) return false",
    to: "if (false) return false",
    expect: ["text on a bar under a scrim raised in 3D"],
  },
  {
    id: "cover-ignores-children",
    label: "장식 안에서 따로 칠하는 자식을 보지 않음",
    file: PSEUDO,
    from: "if (c.holdsMore && makesContext(cover) !== true) return false",
    to: "if (false) return false",
    expect: ["text on a bar under a raised child of a scrim"],
  },
  {
    id: "cover-children-always-hold",
    label: "쌓임 맥락인 장식도 자식이 있으면 늘 보류",
    file: PSEUDO,
    from: "if (c.holdsMore && makesContext(cover) !== true) return false",
    to: "if (c.holdsMore) return false",
    expect: ["text on a bar over a stacking context with a raised child"],
  },
  {
    id: "cover-ignores-pseudo",
    label: "장식 자신의 의사요소를 보지 않음",
    file: COLLECTOR,
    from: "holdsMore: cover.children.length > 0 || hasShownPseudo(cover),",
    to: "holdsMore: cover.children.length > 0,",
    expect: ["text on a bar under a raised pseudo-element of a scrim"],
  },
  {
    id: "cover-ignores-animation",
    label: "끝난 값을 지키는 애니메이션을 보지 않음",
    file: PSEUDO,
    from: "if (c.animated) return false",
    to: "if (false) return false",
    expect: ["text on a bar in an animated wrapper under a scrim"],
  },
  {
    id: "cover-ignores-display",
    label: "상자가 없는 감싸개를 보통 상자로 봄",
    file: PSEUDO,
    from: "if (!c.displays.every((d) => PLAIN_BOX.has(d))) return false",
    to: "if (false) return false",
    expect: ["text on a bar in a wrapper with no box under a scrim"],
  },
  {
    id: "cover-flow-by-document",
    label: "일반 흐름끼리도 문서 순서로 가름",
    file: PSEUDO,
    from: "return mine.layer !== FLOW && c.coverFirst && c.orders.length === 0",
    to: "return c.coverFirst && c.orders.length === 0",
    expect: ["text over a float over a block in flow"],
  },
  {
    id: "cover-ignores-document-order",
    label: "같은 층의 장식을 문서 순서와 상관없이 아래로 봄",
    file: PSEUDO,
    from: "return mine.layer !== FLOW && c.coverFirst && c.orders.length === 0",
    to: "return mine.layer !== FLOW && c.orders.length === 0",
    expect: ["text on a bar before a scrim of the same z-index"],
  },
  {
    id: "cover-ignores-nesting",
    label: "장식과 층이 서로를 품은 경우를 보지 않음",
    file: COLLECTOR,
    from: "if (cover.contains(layer) || layer.contains(cover)) return null",
    to: "if (false) return null",
    expect: ["text over a bar inside a scrim"],
  },
  {
    id: "cover-ignores-order",
    label: "장식을 옮기는 order 를 보지 않음",
    file: PSEUDO,
    from: "return mine.layer !== FLOW && c.coverFirst && c.orders.length === 0",
    to: "return mine.layer !== FLOW && c.coverFirst",
    expect: ["text on a bar under a scrim moved by order"],
  },
  {
    id: "cover-ignores-layer-extent",
    label: "멈춘 층이 줄을 다 덮는지 보지 않음",
    file: PSEUDO,
    from: "if (!stopHolds(c.stop, area)) return false",
    to: "if (false) return false",
    expect: [
      "text wider than the bar over a scrim",
      "text over a bar cut by a clip on its wrapper",
    ],
  },
  {
    id: "cover-ignores-filter",
    label: "멈춘 층에 걸린 filter 를 보지 않음",
    file: PSEUDO,
    from: 'if (c.layer.some((b) => sets(b, "filter") || sets(b, "mix-blend-mode"))) {',
    to: 'if (c.layer.some((b) => sets(b, "mix-blend-mode"))) {',
    expect: ["text over a bar faded by a filter on its wrapper"],
  },
  {
    id: "cover-ignores-blend",
    label: "멈춘 층에 걸린 섞임을 보지 않음",
    file: PSEUDO,
    from: 'if (c.layer.some((b) => sets(b, "filter") || sets(b, "mix-blend-mode"))) {',
    to: 'if (c.layer.some((b) => sets(b, "filter"))) {',
    expect: ["text over a bar blended with the scrim under it"],
  },
]
