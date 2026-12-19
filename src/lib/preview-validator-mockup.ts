import { isBlankText, walkHtml } from "./html-walk"
import { block, warn } from "./preview-validator-issue"
import type { ValidationIssue } from "./draft-validator"
import type { WalkNode } from "./html-walk"

// A preview demonstrates components: it is not a swatch catalog, and its
// mockups are pictures, not controls.

// 인라인 background 를 칠하고 자기 텍스트가 없는 요소 — 오직 색을 보여주려고
// 존재하는 요소의 수. rubric-preview.md Item 2(Color fidelity)의 "component
// demo, not a swatch catalog" 조항을 기계화한 것이다(줄 번호가 아니라 항목으로
// 가리키는 이유는 위 TYPE_SCALE 주석 참조). 이 규칙이 실제로 보장하는 것은
// "인라인 style= 로 칠한 fill-only 요소가 적다"이지, 스와치 자체를 잡는 게
// 아니다 — 이 계수가 인라인 style= 속성만 읽으므로 클래스 기반 스와치
// 그리드(배경색을 CSS 클래스로 칠하는 경우)는 이 검사에 보이지 않는다.
//
// 계수는 브라우저가 세는 수와 같아야 한다. preview-validator-corpus.test.ts 가
// 배포본 전부에서 두 수의 **일치**를 검사하므로, 어긋나면 그 자리에서 실패한다.
const SWATCH_FILL_LIMIT = 24

// 병합 단일 파일은 양 테마의 fill 을 둘 다 싣고 한쪽을 CSS 로 숨긴다. 단순
// 합계로 세면 규칙을 지킨 파일이 두 배로 세어져 자기 자신을 block 하므로,
// "한 테마가 실제로 렌더하는 수"로 정의한다.
//
// 계수는 문서를 한 번 훑으며 열린 요소 스택을 유지한다. 줄 단위 정규식으로
// 세면 "한 줄 = 한 엘리먼트"라는, 이 저장소가 강제하지 않고 format:check 가
// 프리뷰 HTML 을 보지도 않는 불변식에 기대게 되어, 같은 내용이 줄 배치만
// 달라져도 다른 답이 나온다. 여러 줄에 걸친 fill 이나 data-theme-only 래퍼,
// 줄 중간에서 닫히는 래퍼, 한 줄에 중첩된 같은 태그가 그런 경우이고, 틀리는
// 방향도 거짓 통과와 거짓 block 양쪽이다. 태그 닫힘 추적만 덧대서는 다 막히지
// 않아 구조를 읽는다.
//
// 기준 의미는 preview-validator-corpus.test.ts 의 `domFillCount`(jsdom)와
// 글자 그대로 같다: `<body>` 아래에서 인라인 style 에 background 가 있고
// 자손을 포함한 텍스트가 비어 있는 요소를, 자기 자신을 포함해 가장 가까운
// data-theme-only 조상에 귀속시킨다(= `closest()`). 그 테스트가 배포본 전부에서
// 두 계수의 **일치**를 검사하므로 의미가 어긋나는 순간 CI 가 잡는다. jsdom 을
// 런타임 의존성으로 두지 않는 것은 이 파일이 node:zlib 외에는 의존성이 없는
// 코어이기 때문이다 — 정확성은 devDependency 인 jsdom 과의 대조로 얻는다.
//
// 남는 한계 둘:
//   - 인라인 style= 만 읽는다. CSS 클래스로 칠한 스와치 그리드는 이 검사에
//     보이지 않는다(SWATCH_FILL_LIMIT 주석 참조). 규칙의 정의이지 이 함수의
//     결함이 아니다.
//   - 닫는 태그를 생략하는 서법(`<li>`·`<p>` 를 닫지 않는 HTML)은 파서의
//     암묵적 종료 규칙을 따르지 않으므로 DOM 과 어긋날 수 있다. 어긋나면
//     코퍼스 테스트가 그 파일 이름과 함께 실패한다.

interface FillData {
  isFill: boolean
  /** 자신을 포함해 가장 가까운 `data-theme-only` 의 값 (= `closest()`). */
  theme: string | null
  /** 자손을 포함해 텍스트가 있었는가 (= `textContent.trim() !== ""`). */
  hasText: boolean
}

// ── focusable controls inside role="img" ─────────────────────────────────────

// `role="img"` flattens its subtree into one picture for assistive tech, but an
// element that is really focusable inside it still takes a Tab stop — one that
// announces nothing. Mockup controls belong in `<span aria-hidden="true">`.
// Warn, not block: it is an accessibility defect in a demo, not a broken render.
//
// Only actual Tab stops count. A widget role alone (`<span role="switch">`)
// does not enter the Tab order, and inside role=img it is flattened away with
// the rest of the picture, so it is left alone unless a tabindex adds a stop.
const FOCUSABLE_TAGS = new Set(["button", "input", "select", "textarea"])

// ARIA `role` is a fallback list: the first token the browser recognises wins.
// Enough of the vocabulary to tell `img` from a role listed ahead of it; an
// unknown token (`graphics-unknown`) is skipped, as a browser would.
const ARIA_ROLES = new Set(
  (
    "alert alertdialog application article banner blockquote button caption " +
    "cell checkbox code columnheader combobox complementary contentinfo " +
    "definition deletion dialog document emphasis feed figure form generic " +
    "grid gridcell group heading img image insertion link list listbox " +
    "listitem log main mark marquee math menu menubar menuitem " +
    "menuitemcheckbox menuitemradio meter navigation none note option " +
    "paragraph presentation progressbar radio radiogroup region row rowgroup " +
    "rowheader scrollbar search searchbox separator slider spinbutton status " +
    "strong subscript superscript switch tab table tablist tabpanel term " +
    "textbox time timer toolbar tooltip tree treegrid treeitem"
  ).split(" ")
)

function effectiveRole(value: string | undefined): string | null {
  if (value === undefined) return null
  for (const token of value.toLowerCase().split(/\s+/)) {
    if (ARIA_ROLES.has(token)) return token
  }
  return null
}

function focusableKind(node: {
  readonly tag: string
  readonly attrs: ReadonlyMap<string, string>
  readonly parent: { readonly tag: string } | null
}): string | null {
  // Exclusions first: a disabled form control and a hidden input never take
  // focus, whatever their tabindex. `disabled` means nothing on a link or a
  // span, so only form controls get that exemption.
  if (FOCUSABLE_TAGS.has(node.tag) && node.attrs.has("disabled")) return null
  if (
    node.tag === "input" &&
    node.attrs.get("type")?.toLowerCase() === "hidden"
  ) {
    return null
  }
  // Only a valid integer tabindex counts; an empty or malformed one is ignored
  // by the browser, and a negative one takes even a native control out of the
  // Tab order — the stop this rule is about.
  const raw = node.attrs.get("tabindex")?.trim() ?? ""
  const tabindex = /^[+-]?\d+$/.test(raw) ? Number(raw) : null
  if (tabindex !== null && tabindex < 0) return null
  if (tabindex !== null) return "tabindex≥0"
  if (FOCUSABLE_TAGS.has(node.tag)) return `<${node.tag}>`
  // Also an SVG link, which may still spell its target `xlink:href`.
  if (
    node.tag === "a" &&
    (node.attrs.has("href") || node.attrs.has("xlink:href"))
  ) {
    return "<a href>"
  }
  if (node.tag === "iframe") return "<iframe>"
  if (
    (node.tag === "audio" || node.tag === "video") &&
    node.attrs.has("controls")
  ) {
    return `<${node.tag} controls>`
  }
  // A summary is the disclosure button of its <details>.
  if (node.tag === "summary" && node.parent?.tag === "details") {
    return "<summary>"
  }
  // An editable region joins the Tab order on its own. Only the three
  // enabled keywords count: `false` switches it off, and an invalid value falls
  // to the inherit state, which is not editable without an editable ancestor.
  const editable = node.attrs.get("contenteditable")?.trim().toLowerCase()
  if (editable === "" || editable === "true" || editable === "plaintext-only") {
    return "contenteditable"
  }
  return null
}

// ARIA 1.3 adds `image` as a synonym of `img`, so either names the picture.
const IMAGE_ROLES = new Set(["img", "image"])

function focusableInImg(html: string): Array<string> {
  const found: Array<string> = []
  walkHtml<{ inImg: boolean; offTab: boolean }>(html, {
    init: (node) => ({
      inImg:
        (node.parent?.data.inImg ?? false) ||
        IMAGE_ROLES.has(effectiveRole(node.attrs.get("role")) ?? ""),
      // `hidden` (not rendered) and `inert` take the element and its whole
      // subtree out of the Tab order.
      offTab:
        (node.parent?.data.offTab ?? false) ||
        node.attrs.has("hidden") ||
        node.attrs.has("inert"),
    }),
    onOpen: (node) => {
      if (!(node.parent?.data.inImg ?? false) || node.data.offTab) return
      const kind = focusableKind(node)
      if (kind !== null) found.push(kind)
    },
  })
  return found
}

// Exported so preview-validator-corpus.test.ts can assert count equality with a
// jsdom walk, not merely verdict equality — the tighter check.
export function swatchFillCount(html: string): number {
  let shared = 0
  let light = 0
  let dark = 0

  // 조상 사슬을 타고 올라가다 이미 true 인 노드를 만나면 멈춘다. 표시는 늘
  // 안쪽부터 연속으로 올라가므로 "어떤 노드가 true 면 그 조상도 전부 true" 가
  // 불변식이고, 그래서 조기 종료가 안전하다.
  const markText = (from: WalkNode<FillData> | null): void => {
    for (let n = from; n !== null; n = n.parent) {
      if (n.data.hasText) break
      n.data.hasText = true
    }
  }

  walkHtml<FillData>(html, {
    init: (node) => {
      const style = node.attrs.get("style")
      const own = node.attrs.get("data-theme-only")
      return {
        isFill: style !== undefined && style.includes("background"),
        theme:
          own !== undefined
            ? own.toLowerCase()
            : (node.parent?.data.theme ?? null),
        hasText: false,
      }
    },
    // 워커는 원문을 그대로 넘기므로 공백 판정은 여기서 한다 — 정부 식별자
    // 규칙은 같은 텍스트를 필터 없이 받아야 하기 때문이다.
    onText: (top, raw) => {
      if (!isBlankText(raw)) markText(top)
    },
    onClose: (node) => {
      if (!node.data.isFill || node.data.hasText) return
      if (node.data.theme === "light") light++
      else if (node.data.theme === "dark") dark++
      else shared++
    },
  })

  return shared + Math.max(light, dark)
}

/** A preview that paints more fill-only elements than a demo needs. */
export function checkSwatchCatalog(
  name: string,
  html: string,
  issues: Array<ValidationIssue>
): void {
  const swatchFills = swatchFillCount(html)
  if (swatchFills >= SWATCH_FILL_LIMIT) {
    issues.push(
      block(
        "swatch-catalog",
        name,
        `${name} renders ${swatchFills} fill-only elements per theme (limit ${SWATCH_FILL_LIMIT}) — rubric-preview.md says the preview is a component demo, not a swatch catalog. The ramp catalogue belongs in {slug}.tokens.json; show colours applied to components instead.`
      )
    )
  }
}

/** Tab stops inside a mockup that assistive tech reads as one picture. */
export function checkFocusableInImg(
  name: string,
  html: string,
  issues: Array<ValidationIssue>
): void {
  const inImg = focusableInImg(html)
  if (inImg.length > 0) {
    issues.push(
      warn(
        "focusable-in-img",
        name,
        `${name} has ${inImg.length} focusable control(s) inside a role="img" mockup (${[...new Set(inImg)].join(", ")}) — assistive tech reads the mockup as one picture, yet each still takes a Tab stop with nothing to announce. Render mockup controls as <span aria-hidden="true">.`
      )
    )
  }
}
