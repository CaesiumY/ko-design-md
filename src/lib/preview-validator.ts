import { brotliCompressSync, constants } from "node:zlib"
import { defined } from "./defined"
import { fontSrcStack, readFrontmatter } from "./frontmatter"
import { buildDoc } from "./site-frontmatter"
import { bodyOf, isBlankText, walkHtml } from "./html-walk"
import {
  ATTRIBUTION_CLASS,
  DISCLAIMER_CLASS,
  IFRAME_JS_SRC,
} from "./preview-marks"
import {
  FRAME_WRAPPER_CLASSES,
  previewStandardProblems,
} from "./preview-standard"
import { hasAppliedReduceBlock, hasCssMotion } from "./reduced-motion-block"
import {
  blankCssComments,
  endOfSpelling,
  lightSpellingOf,
  mentionsDarkScope,
  splitSelectorList,
  unscopeSelector,
  withoutStrings,
} from "./selector-text"
import { ColorRefError, extractTokensFromMarkdown } from "./token-extractor"
import { leavesSite, pageFontUrls } from "./preview-external-fonts"
import { UnreadableStylesheetError } from "./oklch-drift"
import { UNLISTED_FONT_LOADS_FILE } from "./unlisted-font-loads"
import type { WalkNode } from "./html-walk"
import type { ValidationIssue } from "./draft-validator"
import type { PageFontLoads } from "./preview-external-fonts"

// Deterministic validator for preview HTML pairs — CODEGEN/CI ONLY. Encodes
// the mechanically checkable half of
// `.claude/skills/design-md/references/rubric-preview.md` (Item 1 structure
// checks and the static slices of Items 2-5). Rendering-dependent checks
// (actual overflow, visual dark adaptation) stay with the /design-md skill's
// Stage 12 dev-server sweep and the preview-html-reviewer subagent.

/**
 * One thing a browser downloads, named by a path its author can open.
 *
 * Defined here rather than beside its producer because the size gate is what
 * gives it meaning, and because this file imports nothing that pulls in a
 * devDependency (see the head of `preview-halves.ts`).
 *
 * `bytes` is passed rather than derived from `html`: the split layout takes it
 * from `fs.stat`, and the size tests set it independently of the markup so the
 * raw safety net can be reached without generating 256 KiB of fixture.
 */
export interface ServedDocument {
  name: string
  html: string
  bytes: number
}

export interface PreviewValidationInput {
  slug: string
  lightRaw: string
  darkRaw: string
  // Byte sizes come from the caller (fs.stat) so the core stays fs-free.
  lightBytes: number
  darkBytes: number
  // What a browser actually downloads — see `PreviewHalves.served`. Under the
  // merged layout this is ONE document (both sheets), not the two halves, and
  // the size gate reads this instead of `light/darkRaw`.
  //
  // Optional so a caller that only has two documents still validates; when it
  // is absent the halves are treated as their own download units, which is
  // exactly true of the split layout and of the unit fixtures. Both real
  // callers (`scripts/validate-preview.ts` in bulk and staging mode) pass it,
  // so no production path takes the fallback.
  served?: Array<ServedDocument>
  // The dark variant pairing of the authored file — see `checkVariantAnchors`.
  // Required, so a caller cannot leave it out and switch that rule off without
  // the compiler noticing; a caller with no templates passes `[]`.
  variantAnchors: ReadonlyArray<VariantAnchor>
  designMdRaw: string
  // Skill mode: the orchestrator's resolved site-relative logo paths. When
  // either is present the hero-logo check is a block, mirroring the Stage 10
  // deterministic grep. When both are absent (CI bulk mode) only the softer
  // logo-img-missing warn applies.
  expectedLogoSrc?: string
  expectedWordmarkSrc?: string
  // The text of a style sheet on this site by its path from the root
  // (`/preview/_runtime/tokens.css`), undefined when there is none, so the
  // font source check counts what a linked sheet loads in turn — the shared
  // base sheet imports the base face. A caller without one leaves it out, and
  // such an address then reads as not loaded: a warning, never a silent pass.
  readSheet?: (path: string) => string | undefined
  // Addresses this preview may load although its design.md records none of
  // them under a font address key (`UNLISTED_FONT_LOADS[slug]`, `[]` for a slug
  // with no line). A caller that gives a register judges a published preview;
  // one that leaves it out is a draft, and an unrecorded load only warns.
  knownUnlistedFontLoads?: ReadonlyArray<string>
}

export interface CoverageMetric {
  matched: number
  total: number
}

export interface PreviewValidationResult {
  issues: Array<ValidationIssue>
  passed: boolean
  metrics: { light: CoverageMetric; dark: CoverageMetric }
}

const TOKENS_CSS_HREF = "/preview/_runtime/tokens.css"

// 크기 게이트는 실제로 배포되는 형태(brotli)를 잰다. Vercel 이 프리뷰 HTML 을
// `content-encoding: br` 로 서빙하므로 raw 바이트는 전송 비용이 아니다 —
// bezier 는 raw 155 KiB 인데 실제 다운로드는 19.5 KiB 다.
//
// **"배포되는 형태" 는 반쪽이 아니라 `preview.html` 한 파일이다.** 어느 테마를
// 보든 두 시트를 다 담은 그 문서를 받으므로, 재는 대상은 `PreviewHalves.served`
// 이고 재구성된 반쪽이 아니다. 임계값의 근거는 `checkServedSize` 주석에 있다.
//
// 이 단위가 게이트의 자체 문구("inline assets or duplicated markup have run
// away")와 실제로 일치한다: 반복 마크업은 압축돼 사라지고, base64 인라인
// 자산은 압축이 안 돼 그대로 남는다. 그리고 들여쓰기·가독성에 세금을 물리지
// 않는다 — 프리뷰는 사람이 읽고 고치는 산출물이고 prettier 대상이 아니다.
//
// q11 은 "호스트가 내보내는 정확한 바이트"의 약속이 아니라 결정론적 프록시다.
//
// ⚠️ 아래 두 임계값을 바꾸거나 **무엇을 재는지가 바뀌면** 문서의 **200 KiB
// 자가 점검선도 함께 다시 계산한다.** 프리뷰를 쓰는 에이전트는 brotli 를 계산할
// 수 없어서 rubric-preview.md · preview-html-author.md · preview-html-reviewer.md
// 가 raw 프록시를 준다. 그 수는 하드캡을 코퍼스의 최저 압축률로 나눠 역산한
// 값이라, 하드캡 안쪽이면서 실제 최대 파일보다 위에 있어야 한다. 재는 대상이 바뀌면 임계값을 건드리지 않아도 압축률과 최대 파일이
// 바뀌어 이 수가 거짓이 될 수 있다.
//
// 계약 테스트(design-md-skill-machine-gate.test.ts)는 이 역산을 다시 하지 않고,
// 세 문서가 같은 수를 적는지와 그 수가 raw 하드캡 아래인지만 본다. 셋이 함께
// 틀리는 경우는 이 주석만이 알려 준다.
const BROTLI_QUALITY = 11
const BLOCK_BROTLI_BYTES = 40 * 1024
const WARN_BROTLI_BYTES = 24 * 1024
// raw 안전망. 압축이 잘 되는 폭주(생성 루프가 같은 마크업을 무한 반복하는
// 종류)는 brotli 기준을 통과하므로 별도로 막는다.
const BLOCK_RAW_BYTES = 256 * 1024

// design.md `## Typography` 토큰 이름이 프리뷰 본문에 텍스트 라벨로 몇 개
// 등장하는가. 스탠드얼론 타입 스케일 쇼케이스는 필연적으로 각 단계에 이름을
// 달기 때문에, 마크업 구조나 클래스명과 무관하게 그 형태를 잡는다.
// rubric-preview.md Item 3(Typography hierarchy)의 "No standalone type-scale
// showcase" 조항을 기계화한 것이다. 줄 번호가 아니라 항목으로 가리키는 이유는
// 루브릭 본문이 편집되면 줄이 밀리기 때문이다.
//
// 위반의 정체는 "스케일을 통째로 열거"하는 것이므로 비율로 잰다. 절대 개수만으로는
// 타입 토큰이 7개인 시스템이 7개를 다 열거해도 통과하고, 22개인 시스템이 6개만
// 적용 맥락에서 언급해도 걸린다.
//
// 바닥(5)만으로는 작은 스케일을 보호하지 못한다. 루브릭은 컴포넌트 맥락에서
// 6개 안팎을 이름 붙이기를 원하는데, 비율이 0.5 면 타입 토큰이 10개 이하인
// 시스템은 이름 5개만 등장해도 block 된다. 0.7 은 10개 스케일에서 "맥락 속에서
// 몇 개만 이름 붙임"을 block 구간 밖에 두면서, 스케일을 다 열거한 경우(8/8,
// 7/7)는 그대로 막는다.
const TYPE_SCALE_LABEL_FLOOR = 5
const TYPE_SCALE_LABEL_RATIO = 0.7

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

// The disclosure strip has to be static markup: _runtime/iframe.js injects no
// disclosure, and its height reporting returns early when `window.parent === window`,
// so a standalone open, a screenshot, or a CC BY redistributed copy gets none.
// (`DISCLAIMER_CLASS`, in preview-marks.ts.)
// The class value is matched as a whole token, not with \b — a hyphen is a
// non-word character, so \b would also match inside `page-catalog-disclaimer`.
function classAttrPattern(cls: string): string {
  return `class=["'](?:[^"']*\\s)?${cls}(?:\\s[^"']*)?["']`
}
const DISCLAIMER_CLASS_ATTR = classAttrPattern(DISCLAIMER_CLASS)
const DISCLAIMER_PRESENT = new RegExp(DISCLAIMER_CLASS_ATTR, "i")
// Position is load-bearing, not cosmetic: the strip has to land in the first
// screen and in the hero crop that screenshots usually take. A strip anywhere
// else satisfies the letter of the rule and none of its purpose, so presence
// and placement are separate findings with separate fixes.
// `(?:\s|<!--[\s\S]*?-->)*` rather than `\s*`: an HTML comment between <body>
// and the strip is still a strip-first document, and flagging it as misplaced
// would be a false positive on markup that is doing nothing wrong.
const DISCLAIMER_FIRST_CHILD = new RegExp(
  `<body\\b[^>]*>(?:\\s|<!--[\\s\\S]*?-->)*<[a-z][a-z0-9]*\\b[^>]*${DISCLAIMER_CLASS_ATTR}`,
  "i"
)
// Captures the strip's own inner HTML (group 2) so the wording below is checked
// *inside it* rather than anywhere in the document. That distinction matters:
// previews carry .catalog-dummy captions that also say "더미 데이터", so a
// document-wide search would keep passing after the sentence is deleted from the
// strip itself. Non-greedy up to the matching close tag — the strip nests only
// inline markup, and a nested same-tag element would truncate the capture and
// warn, which is the safe direction.
const DISCLAIMER_ELEMENT = new RegExp(
  `<([a-z][a-z0-9]*)\\b[^>]*${DISCLAIMER_CLASS_ATTR}[^>]*>([\\s\\S]*?)</\\1>`,
  "i"
)
// Two sentences carrying two different jobs, so they are checked separately —
// matching the whole paragraph would freeze every word, and matching only the
// class would pass an empty strip.
//   부정경쟁방지법 제2조 제1호 나목 (영업주체 혼동) — same sentence as the site
//   footer, pinned there by src/lib/license-notice-consistency.test.ts.
const DISCLAIMER_NON_AFFILIATION = "제휴·후원 관계가 없습니다"
//   형법 제313·314조 / 제307조 제2항 — all require 허위의 사실.
const DISCLAIMER_DUMMY_DATA = "더미 데이터"

// A preview may legitimately render a government identifier — KRDS documents the
// seal and the official-site strip as components (`services/krds.md`,
// `government-identifier-strip` and `header-brand-block`), and removing them
// would stop the preview demonstrating what it exists to show. What it must not
// do is render one with nothing saying it is a display sample: the same file is
// a standalone, indexable page that a non-government site hosts.
// Kept to a few high-signal literals so this does not fire on ordinary prose.
//
// The question is answered structurally — see `unlabelledGovernmentIdentifiers`
// for the predicate. Three simpler answers fail on real markup and are easy to
// re-propose:
//
//   1. **Presence** of any caption in the file. An unrelated caption elsewhere
//      satisfies it, so a masthead "대한민국정부" with nothing labelling it
//      passes — the exact state the rule exists to catch.
//   2. **Distance.** A window tight enough to catch a masthead a few hundred
//      characters from its caption also fires on the footer heading
//      ("대한민국정부 — KRDS"), whose nearest caption is thousands of characters
//      away and which is a correct attribution rather than a display sample.
//      No threshold separates them. Tree depth ("common ancestor within N
//      levels") is the same threshold in another unit and breaks one nesting
//      level later.
//   3. **Counting** identifiers against captions document-wide. Any caption
//      anywhere satisfies any identifier anywhere, so krds can carry more
//      captions than identifiers while some identifiers share no container
//      with a caption.
//
// The seal has no text of its own, so it is read as a class token from the
// parsed attributes.
//
// **The structural answer rests on one assumption: previews have no single root
// wrapper.** `preview-html-author.md`'s required body composition puts header,
// hero, sections and footer as siblings under `<body>`. Wrap a whole document in
// `<div class="page">` and that div becomes an ancestor of everything — any
// caption would then label any identifier, which is failure (3) one level down.
// `<body>` is excluded by name; a root wrapper would not be.
//
// The preview standard (ADR 0015) does wrap, for the previews that follow it:
// the frame puts the whole document in one page, each zone's cells in one
// zone and one cell grid. Those three are excluded by class
// (`FRAME_WRAPPER_CLASSES`), so the container a caption shares with an
// identifier is the cell or the hero, never the page. Any other root wrapper
// needs the same exclusion.
const GOVERNMENT_IDENTIFIER_TEXT = [
  "공식 전자정부 누리집",
  "대한민국정부",
  "정부상징",
]
// A structural (non-text) signal: the masthead emblem carries no text of its
// own, so nothing above would see it.
const GOVERNMENT_IDENTIFIER_CLASS = "seal"
const DUMMY_CAPTION_CLASS = "catalog-dummy"
// Marks an element as the catalog's own attribution rather than a display
// sample. The Don'ts in `services/krds.md` make the footer the one sanctioned
// slot for source attribution, so the footer's `대한민국정부 — KRDS` heading is a true
// statement about who publishes KRDS — captioning it "표시 예시" would write a
// falsehood. The marker says "this answers the question a caption answers, and
// it answers it by being accurate rather than by disclaiming".
// (`ATTRIBUTION_CLASS`, in preview-marks.ts.)

// Deliberately narrower than "any ©". A copyright line can be exactly right:
// `bezier` credits `© Channel Corp.` beside Apache-2.0 and the upstream repo, and
// `line-design-system` renders one inside the app-footer component it is
// demonstrating — the copyright slot *is* the thing on display. What cannot be
// right in a file this catalog authored is the active reservation of rights in
// someone else's voice, so that phrase alone is the trigger.
//
// It matches the phrase, not the assertion — rendered prose that *negates* it
// ("원본에는 All rights reserved 문구가 없다") blocks too, and the message will
// read as a non sequitur there. Put that observation in the design.md or a
// comment instead; neither is scanned.
const RIGHTS_RESERVED = /all\s+rights\s+reserved/i

// The phrase is prose, not a literal the pipeline prescribes, so it survives being
// broken up the way prose is: `All&nbsp;rights&nbsp;reserved` (the natural way to
// keep a footer credit from wrapping — `&nbsp;` is already a separator in these
// files) and `All <b>rights reserved</b>` both slip past a raw-source regex.
// Dropping comments also means a note *about* this rule doesn't trip it.
// `<style>`/`<script>` bodies must go before tags are stripped, or their contents
// survive as text. That is a false-block waiting to happen at `block` severity:
// font license headers carry `All rights reserved` as a matter of routine, and a
// preview that inlines an `@font-face` would ship one in a CSS comment.
function visibleText(html: string): string {
  return html
    .replace(/<(style|script)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;|&#160;|&#xa0;/gi, " ")
    .replace(/\s+/g, " ")
}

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

// 이름이 "단독 라벨"로 등장한 경우만 센다. 앞뒤를 공백이나 구두점으로 묶어
// `scale1` 이 `scale10` 안에서 매칭되는 것을 막는다. visibleText 가 태그를
// 공백으로 치환하므로 태그 경계도 자연히 경계로 잡히고, 속성값은 제거된다.
//
// 뒤쪽 경계에 한글 음절을 포함하는 이유: 이 카탈로그의 프리뷰는 전부 한국어
// 산문이고 `title1 은 60px, title2 는 48px` 대신 `title1은`, `title2는` 처럼
// 조사를 붙여 쓰는 것이 자연스러운 문형이다. 구두점·공백만 경계로 두면 규칙이
// 자기가 검사하는 언어의 기본 서법에서 눈이 멀어, 스케일을 통째로 열거하고도
// 조사 하나로 빠져나간다. 토큰명은 ASCII 이므로 바로 뒤에 붙은 한글 음절은
// 사실상 조사다.
const HANGUL_SYLLABLE = "\\uac00-\\ud7a3"

function labelledTokenNames(html: string, names: Array<string>): number {
  const text = visibleText(bodyOf(html))
  let found = 0
  for (const raw of new Set(names)) {
    const name = raw.trim()
    if (name.length < 2) continue
    const re = new RegExp(
      `(?:^|[\\s(·|,/])${escapeRegExp(name)}(?:$|[\\s)·|,/:]|[${HANGUL_SYLLABLE}])`,
      "u"
    )
    if (re.test(text)) found++
  }
  return found
}

// Same dedup as `labelledTokenNames`'s numerator — a design.md that declares a
// typography token name twice must not deflate the ratio by counting it twice
// in the denominator while the numerator (a Set) counts it once.
function uniqueTokenNameCount(names: Array<string>): number {
  return new Set(names.map((n) => n.trim())).size
}

/**
 * Government identifiers that no caption labels, judged by structure.
 *
 * An identifier is labelled iff some ancestor of it — excluding `<body>` and
 * the frame's wrappers — is also a strict ancestor of a caption
 * (`.catalog-dummy`, or the attribution mark). That is the same
 * thing as "the caption sits inside the same container as the identifier",
 * which is what `.claude/agents/preview-html-author.md` already prescribes,
 * expressed as a tree question instead of a distance one. Why not distance or
 * a document-wide count is in the note above `GOVERNMENT_IDENTIFIER_TEXT`.
 *
 * `<body>` is excluded because everything shares it — allowing it would make
 * any caption anywhere label any identifier anywhere.
 *
 * Identifiers inside caption prose do not count. A caption that names what it
 * is captioning ("대한민국정부 워드마크는 …") would otherwise be an identifier
 * needing its own caption.
 *
 * This walks `<body>` and reads text nodes plus every attribute value — an
 * identifier in `alt` or `aria-label` is read aloud and indexed, so it is as
 * unlabelled as one in prose. `<head>` and `<style>` bodies, which a reader
 * never sees, are not read. Fixtures pin that an `alt` value is read and a
 * `<style>` body is not.
 */
interface GovNode {
  isDummy: boolean
  isAttribution: boolean
  /** Set after the walk: this element is a strict ancestor of a caption. */
  labelHost: boolean
  /** One of the frame's wrappers, which every cell shares: never a host. */
  isFrameWrapper: boolean
  /** Identifiers found in this element's own text, plus the seal class. */
  found: Array<string>
}

function unlabelledGovernmentIdentifiers(
  html: string
): Array<{ what: string; where: string }> {
  const captions: Array<WalkNode<GovNode>> = []
  const carriers: Array<WalkNode<GovNode>> = []
  // Text sitting directly under `<body>` with no element around it. It has no
  // container, so no caption can ever share an ancestor with it — the most
  // unlabelled a phrase can be. Collected separately because there is no node
  // to hang it on, and reported unconditionally.
  const bare: Array<string> = []

  walkHtml<GovNode>(html, {
    init: (node) => {
      const classes = (node.attrs.get("class") ?? "").split(/\s+/)
      const found = classes.includes(GOVERNMENT_IDENTIFIER_CLASS)
        ? [`the masthead seal (class="${GOVERNMENT_IDENTIFIER_CLASS}")`]
        : []
      // Attribute values count as well as text. `alt="대한민국정부 상징"` is
      // read aloud by a screen reader and indexed by a crawler, so an
      // identifier that lives only there is exactly as unlabelled as one in
      // prose.
      for (const [name, value] of node.attrs) {
        if (name === "class") continue
        for (const term of GOVERNMENT_IDENTIFIER_TEXT) {
          if (value.includes(term) && !found.includes(term)) found.push(term)
        }
      }
      return {
        isDummy: classes.includes(DUMMY_CAPTION_CLASS),
        isAttribution: classes.includes(ATTRIBUTION_CLASS),
        labelHost: false,
        isFrameWrapper: classes.some((c) => FRAME_WRAPPER_CLASSES.includes(c)),
        found,
      }
    },
    onOpen: (node) => {
      if (node.data.isDummy || node.data.isAttribution) captions.push(node)
      if (node.data.found.length > 0) carriers.push(node)
    },
    onText: (top, raw) => {
      if (top === null) {
        for (const term of GOVERNMENT_IDENTIFIER_TEXT) {
          if (raw.includes(term) && !bare.includes(term)) bare.push(term)
        }
        return
      }
      // `<script>`/`<style>` bodies reach here because jsdom counts them in
      // `textContent` and fill counting needs that. This rule asks whether a
      // reader would see a government identifier, and nobody reads a CSS
      // comment — so a phrase that only exists in a stylesheet is not one.
      if (top.tag === "script" || top.tag === "style") return
      for (const term of GOVERNMENT_IDENTIFIER_TEXT) {
        if (!raw.includes(term)) continue
        if (top.data.found.length === 0) carriers.push(top)
        if (!top.data.found.includes(term)) top.data.found.push(term)
      }
    },
  })

  const hasSelfOrAncestor = (
    node: WalkNode<GovNode>,
    test: (n: WalkNode<GovNode>) => boolean
  ): boolean => {
    for (let n: WalkNode<GovNode> | null = node; n !== null; n = n.parent) {
      if (test(n)) return true
    }
    return false
  }

  // A caption labels every container it sits inside, so mark its strict
  // ancestors. Walking up from each caption is why the walk has to retain
  // parents: in the real markup the caption comes *after* the identifier, so
  // nothing can be decided while an element is still closing.
  for (const caption of captions) {
    for (let n = caption.parent; n !== null; n = n.parent)
      n.data.labelHost = !n.data.isFrameWrapper
  }

  const out: Array<{ what: string; where: string }> = []
  for (const carrier of carriers) {
    // A caption naming its own subject is not an unlabelled identifier.
    if (
      hasSelfOrAncestor(carrier, (n) => n.data.isDummy || n.data.isAttribution)
    ) {
      continue
    }
    if (hasSelfOrAncestor(carrier, (n) => n.data.labelHost)) continue
    for (const what of carrier.data.found) {
      out.push({ what, where: carrier.tag })
    }
  }
  // Bare body-level text last: it has no container, so the loop above has no
  // node to judge it with, and there is nothing to judge — a caption cannot
  // reach it.
  for (const what of bare) out.push({ what, where: "body" })
  return out
}

function block(rule: string, section: string, fix: string): ValidationIssue {
  return { severity: "block", rule, section, fix }
}

function warn(rule: string, section: string, fix: string): ValidationIssue {
  return { severity: "warn", rule, section, fix }
}

function brotliBytes(html: string): number {
  return brotliCompressSync(Buffer.from(html, "utf8"), {
    params: { [constants.BROTLI_PARAM_QUALITY]: BROTLI_QUALITY },
  }).length
}

// ── CSS segmentation (comment-stripped, depth-tracked) ───────────────────────

interface CssRule {
  selector: string
  declarations: string
  inMedia: boolean
  /**
   * The at-rule preludes this rule sits under, outermost first, each followed
   * by " / " — empty at the top level. `.a` and `@media (…) { .a }` are
   * different rules to anything that pairs rules across sheets, and `inMedia`
   * alone cannot tell two media queries apart.
   */
  condition: string
  /**
   * `condition` as text two sheets can be paired on, whatever spelling each
   * one used (`atRulePreludeKey`). `condition` stays as written, for naming
   * the rule in a finding.
   */
  conditionKey: string
}

/** A block the splitter does not look inside: `@font-face`, `@keyframes`. */
interface CssAtBlock {
  prelude: string
  body: string
  condition: string
  conditionKey: string
}

/**
 * An at-rule prelude as text two sheets can be paired on. The name is the same
 * at-rule in any case. In a media, supports or container query the spaces
 * just inside a bracket and around a colon, comma, slash or comparison sign
 * say nothing, so `(max-width:720px)` is `( max-width : 720px )`. Neither
 * does the space between the name and a bracket right behind it: a minifier
 * writes `@media(max-width:720px)`.
 *
 * Left as written: the space in front of any other bracket (`not (…)` is a
 * query, `not(…)` a function the browser does not know), a quoted string, and
 * the case of everything after the name — a container, a layer and a
 * keyframes block are named in a case, and a query's own words are simply not
 * folded.
 * A prelude that holds a selector (`@scope`, `@supports selector(…)`) or a
 * style query (`style(--k: a, b)`) keeps every space that is not a run of
 * them: in a selector a space is a combinator, in a custom property's value
 * it is part of the value.
 *
 * This reads text, it does not parse it. A run of spaces is one space
 * everywhere, a string included, and a string ends at its first closing
 * quote, an escaped one too. Text no browser accepts can fold onto text one
 * does (`< =` onto `<=`).
 */
function atRulePreludeKey(prelude: string): string {
  const text = prelude
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^@[\w-]+/, (name) => name.toLowerCase())
  const isQuery =
    /^@(media|container|supports)\b/.test(text) &&
    !/(selector|style)\(/i.test(text)
  if (!isQuery) return text
  return text
    .replace(/^(@[\w-]+) \(/, "$1(")
    .replace(/"[^"]*"|'[^']*'|\(\s+|\s+\)|\s*[:,/<>=]\s*/g, (found) =>
      /^["']/.test(found) ? found : found.trim()
    )
}

const CSS_COMMENT = /\/\*[\s\S]*?\*\//g

function stripCssComments(css: string): string {
  return css.replace(CSS_COMMENT, " ")
}

// Block-less statement at-rules (`@import url(…);`, `@layer a, b;`) sit in
// front of the next rule's selector, because the rule walk (`walkCssRules`)
// reads everything up to the next "{" as the selector. Left there, they make
// the selector start with "@" and the real rule is skipped. Keep only what
// follows the last top-level ";". Quotes and parentheses are skipped because
// an @import URL carries its own semicolons (`wght@400;500;700`).
function dropStatementAtRules(prelude: string): string {
  let cut = 0
  let depth = 0
  for (let k = 0; k < prelude.length; k++) {
    const ch = prelude[k]
    if (ch === "(") depth++
    else if (ch === ")") depth--
    else if (ch === ";" && depth === 0) cut = k + 1
    else k = endOfSpelling(prelude, k)
  }
  return prelude.slice(cut)
}

/**
 * The "{" that opens the next block at or after `from`, or -1. One that only
 * spells a character (`[title="{"]`, `.a\{`) opens nothing: read as the end of
 * the prelude, it leaves the rest of the sheet inside one rule's body, and
 * every rule behind it unread.
 */
function blockOpen(css: string, from: number): number {
  for (let k = from; k < css.length; k++) {
    if (css[k] === "{") return k
    k = endOfSpelling(css, k)
  }
  return -1
}

function parseCssRules(css: string): Array<CssRule> {
  const out: Array<CssRule> = []
  walkCssRules(css, false, { text: "", key: "" }, out, [])
  return out
}

/**
 * The walk behind `parseCssRules`. `atBlocks` collects the at-rule blocks the
 * walk does not descend into, for the one reader that asks whether a dark sheet
 * repeats them.
 */
function walkCssRules(
  css: string,
  inMedia: boolean,
  condition: { text: string; key: string },
  out: Array<CssRule>,
  atBlocks: Array<CssAtBlock>
): void {
  let i = 0
  while (i < css.length) {
    const open = blockOpen(css, i)
    if (open === -1) break
    const selector = dropStatementAtRules(css.slice(i, open)).trim()
    let depth = 1
    let j = open + 1
    // Braces that only spell a character (`content: "{"`, a data URI, `\}`)
    // must not distort the depth count — otherwise one such declaration
    // swallows every later rule (including @media collapse redeclarations)
    // into this rule.
    while (j < css.length && depth > 0) {
      const ch = css[j]
      if (ch === "{") depth++
      else if (ch === "}") depth--
      else j = endOfSpelling(css, j)
      j++
    }
    const inner = css.slice(open + 1, j - 1)
    const nested = {
      text: `${condition.text}${selector.replace(/\s+/g, " ")} / `,
      key: `${condition.key}${atRulePreludeKey(selector)} / `,
    }
    // An at-rule's name is the same rule in any case.
    if (/^@(media|supports|container)\b/i.test(selector)) {
      walkCssRules(inner, true, nested, out, atBlocks)
    } else if (/^@(layer|scope|starting-style)\b/i.test(selector)) {
      // Rule-containing blocks that are not conditions: the browser applies
      // their rules unconditionally, so they keep the enclosing `inMedia`.
      walkCssRules(inner, inMedia, nested, out, atBlocks)
    } else if (!selector.startsWith("@")) {
      out.push({
        selector,
        declarations: inner,
        inMedia,
        condition: condition.text,
        conditionKey: condition.key,
      })
    } else {
      atBlocks.push({
        prelude: selector,
        body: inner,
        condition: condition.text,
        conditionKey: condition.key,
      })
    }
    i = j
  }
}

/** Where a tag's name ends: HTML's white space, a slash, or the tag's ">". */
const TAG_NAME_END = String.raw`(?=[\t\n\f\r />])`

const STYLE_ELEMENT = new RegExp(
  `<style${TAG_NAME_END}[^>]*>([\\s\\S]*?)</style${TAG_NAME_END}[^>]*>`,
  "gi"
)

/**
 * Each `<style>` element of a document as written: its text, and where that
 * text starts in the document.
 *
 * Both tags are read as a browser reads them. A tag's name ends at a tab, a
 * line break, a form feed, a space, a slash or ">", whatever is written from
 * there up to the first ">" (`<style media="all">`, `</style >`,
 * `</style/>`). A longer name is another element — `<style-guide>` opens no
 * sheet and `</stylex>` closes none — and no other space character ends a
 * name. Read loosely, the start tag hands the markup behind such an element
 * over as CSS, and the end tag read as `</style>` alone runs a sheet closed
 * any other way on into the next one.
 *
 * The sheets are still cut out of the document's text by a pattern, not found
 * in its tree, and where the two part this reads the text. Among those
 * places, with no claim to have them all:
 *
 * - Text a browser reads as no sheet is handed over as one, wherever
 *   `<style>` is written that a browser reads as text and not as a tag: inside
 *   an HTML comment, a script's string, an element whose content is text
 *   (`<textarea>`, `<title>`), an attribute's value. Every check that reads
 *   the sheets through this function reads it as live (`unreadDarkScopes`
 *   says what that does to a dark rule).
 *   Where it has no end tag of its own in there, the pattern runs on to the end
 *   tag of the real sheet behind it and the two are handed over as one: the
 *   real sheet's rules are read behind that text, and inside whatever block it
 *   leaves open (`strayClosingBraces` says what that hides from it).
 * - A start tag ends here at its first ">", so one with ">" inside a quoted
 *   attribute value hands the rest of the tag over as the sheet's first text.
 * - A `<style>` with no end tag anywhere behind it is no sheet here. A browser
 *   reads it to the end of the document.
 */
function styleSheets(html: string): Array<{ css: string; start: number }> {
  return [...html.matchAll(STYLE_ELEMENT)].map((m) => ({
    css: defined(m[1], "the body of a <style> element"),
    start: m.index + m[0].indexOf(">") + 1,
  }))
}

function styleContent(html: string): string {
  return styleSheets(html)
    .map((sheet) => sheet.css)
    .join("\n")
}

// ── a closing brace with no block to close ───────────────────────────────────

/**
 * The stray braces of one prelude: one brace, or several with no block between
 * them. A browser reads those into the same prelude and drops one block for
 * all of them, so they are one finding.
 */
interface StrayBraces {
  /** 1-based line of the document each brace is on, in the order written. */
  lines: Array<number>
  /** Which `<style>` element of the document, counted from 1. */
  sheet: number
  /** The prelude of the top-level block closed in front of the first, if any. */
  after: string | null
  /**
   * The braces with whatever is written between that block and the first of
   * them, and between one and the next. A statement at-rule in front of the
   * first is a rule of its own and is left out. Each stretch is cut short on
   * its own (`PRELUDE_QUOTED`); the braces are all there, however many.
   */
  written: string
  /**
   * What a browser drops with them: the text behind the last, up to the "{" of
   * the next block or, when no block follows, to the end of the sheet. Empty
   * when a block follows with nothing written in front of it, and null when
   * nothing is written between the last brace and the end of the sheet.
   */
  drops: string | null
  /** Whether a block follows that text, and is dropped with it. */
  dropsBlock: boolean
}

/** How much of a prelude a finding quotes before it cuts it short. */
const PRELUDE_QUOTED = 80

function quotePrelude(text: string): string {
  const flat = text.replace(/\s+/g, " ").trim()
  return flat.length > PRELUDE_QUOTED
    ? `${flat.slice(0, PRELUDE_QUOTED)}…`
    : flat
}

/**
 * Every "}" in a document's sheets that closes nothing: one met while no block
 * is open. They come back by the prelude they are in — one entry for a brace,
 * and one for several with no block between them (`} }`, `} @layer x; }`).
 *
 * A browser does not skip it. At the top level of a sheet a "}" is one more
 * token of the rule being read, so it becomes part of the next rule's prelude
 * (`} @media (max-width: 720px)`), that prelude is no selector, and the rule is
 * dropped with its block — all the rules of an `@media`, when that is what the
 * block was. Nothing reports it: the page renders, without those rules. The
 * same prelude takes in a scope written in front of the brace
 * (`[data-theme="dark"] }`), a statement at-rule written behind it
 * (`} @layer x;`, dropped alone when only the end of the sheet follows) and a
 * second brace: it runs on to the next "{", and one block is dropped however
 * many braces are in front of it.
 *
 * Each sheet is read on its own, as a browser reads it: a block left open in
 * one `<style>` ends with that element, and a "}" in the next one closes
 * nothing. `styleContent` joins the sheets and would have the two balance.
 *
 * The rule walk (`walkCssRules`) cannot be asked this. It hands such a brace
 * over inside the next rule's selector, but not one at the end of a sheet,
 * and not one in front of a statement at-rule (`} @import url(x.css);`),
 * which `dropStatementAtRules` cuts off with the statement. The braces are
 * read as the walk reads them — comments out, then `endOfSpelling` — so the
 * two agree on which brace opens or closes a block, except over the comments
 * `blankCssComments` names (an opener inside a string or a url, a comment
 * never closed): there this reads what a browser reads.
 *
 * Two readings are inherited, and each can refuse a document in which a
 * browser drops no rule:
 *
 * - From the walk (`unreadDarkScopes` lists what gets past it): a "}" inside
 *   round or square brackets that nothing spells (`--x: (})`) is counted as
 *   closing a block. A browser reads it as part of the bracket, and drops the
 *   declaration as CSS it does not accept.
 * - From `styleSheets`: a "}" with nothing to close in text it hands over as a
 *   sheet where a browser reads none — a `<style>` commented out, say — is
 *   refused like any other.
 *
 * Not asked here: a block that is never closed. A browser closes it at the end
 * of the sheet and applies it, with every rule written after it inside.
 *
 * Not found, both by way of `styleSheets` (its comment names such places): a
 * brace in a `<style>` with no end tag behind it, which is not read at all,
 * and a brace in a sheet cut together with dead text in front of it — a
 * `<style>` with no end tag of its own, written where a browser reads it as
 * text and not as a tag. Where that text leaves a "{" open, the brace is read
 * as closing it.
 */
function strayClosingBraces(html: string): Array<StrayBraces> {
  const out: Array<StrayBraces> = []
  styleSheets(html).forEach(({ css: raw, start }, n) => {
    const css = blankCssComments(raw)
    let depth = 0
    // Where the text now being read starts: behind the last "}" at the top
    // level, whether it closed a block or nothing.
    let mark = 0
    let opening = ""
    let after: string | null = null
    // The entry for the prelude now being read, once a stray brace is met in
    // it. The prelude ends at the next "{".
    let found: StrayBraces | null = null
    for (let k = 0; k < css.length; k++) {
      const ch = css[k]
      if (ch === "{") {
        if (depth === 0) {
          opening = css.slice(mark, k)
          found = null
        }
        depth++
      } else if (ch !== "}") {
        k = endOfSpelling(css, k)
      } else if (depth > 0) {
        depth--
        if (depth > 0) continue
        after = quotePrelude(dropStatementAtRules(opening))
        mark = k + 1
      } else {
        const open = blockOpen(css, k + 1)
        const dropsBlock = open !== -1
        const behind = quotePrelude(
          css.slice(k + 1, dropsBlock ? open : css.length)
        )
        // A statement in front of the first brace is a rule of its own and
        // stays. One behind it is in the prelude the braces spoil.
        const inFront = css.slice(mark, k)
        if (found === null) {
          found = {
            lines: [],
            sheet: n + 1,
            after,
            written: quotePrelude(dropStatementAtRules(inFront)),
            drops: null,
            dropsBlock,
          }
          out.push(found)
        } else {
          found.written = `${found.written} ${quotePrelude(inFront)}`.trim()
        }
        found.lines.push(html.slice(0, start + k).split("\n").length)
        found.written = `${found.written} }`.trim()
        found.drops = dropsBlock || behind !== "" ? behind : null
        mark = k + 1
      }
    }
  })
  return out
}

/** How many places a finding names before it only counts the braces left. */
const STRAY_BRACE_NAMED = 3

/**
 * Per download, like the size and reduced-motion checks: the finding places a
 * brace by line and by `<style>` element, and only the file as served has the
 * author's lines and sheets. The halves of a merged file are reconstructions —
 * the dark one holds the dark sheet alone, rewritten.
 */
function checkStrayBraces(
  doc: ServedDocument,
  issues: Array<ValidationIssue>
): void {
  const strays = strayClosingBraces(doc.html)
  if (strays.length === 0) return
  const place = (s: StrayBraces): string => {
    const lines = [...new Set(s.lines)]
    return (
      `line${lines.length > 1 ? "s" : ""} ${lines.join(", ")} (<style> #${s.sheet}), ` +
      `${s.after === null ? "at the top of the sheet" : `after \`${s.after}\``}: ` +
      `\`${s.written}\` ` +
      (s.drops === null
        ? "ends the sheet, so the next rule written behind it would be dropped"
        : s.dropsBlock
          ? `takes ${s.drops === "" ? "the block behind it" : `\`${s.drops}\``} { … } with it`
          : `takes \`${s.drops}\` with it, up to the end of the sheet`)
    )
  }
  // Counted by the brace, since each one is to be deleted.
  const braces = (list: Array<StrayBraces>): number =>
    list.reduce((sum, s) => sum + s.lines.length, 0)
  const named = strays.slice(0, STRAY_BRACE_NAMED)
  const total = braces(strays)
  const rest = total - braces(named)
  // Only where a block is dropped is there one to read again.
  const reread = strays.some((s) => s.dropsBlock)
    ? " Then read the block behind it before trusting it: it has never applied, so it was never seen at any width or in either theme. In the dark sheet, a block that only repeats light's rules goes out with the brace instead of coming back — the dark sheet says only what dark changes."
    : ""
  issues.push(
    block(
      "stray-closing-brace",
      doc.name,
      `${doc.name} has ${total} closing brace(s) "}" with no block to close — ` +
        `${named.map(place).join("; ")}${rest > 0 ? `; and ${rest} more of them` : ""}. ` +
        'A browser does not skip a stray "}": it reads it into the selector of the rule behind it, finds no selector it knows there, and drops that rule and everything in its block — every rule of an @media, when that is the block. Nothing reports it; the page renders without those rules. ' +
        "Delete each brace, with the scope in front of it if one is written there, or put back the opening line it once closed." +
        reread
    )
  )
}

// ── what the dark sheet repeats ──────────────────────────────────────────────

/**
 * One rule body as `property → value`, split on the `;` that separate
 * declarations — not the ones inside a `url(…)`, a quoted string or a nested
 * block. A property written twice keeps its last value, as the cascade does.
 * Property names are folded to lower case, custom properties excepted: `--Bg`
 * and `--bg` are two properties.
 */
function parseDeclarations(body: string): Map<string, string> {
  const out = new Map<string, string>()
  let depth = 0
  let quote: '"' | "'" | null = null
  let start = 0
  for (let i = 0; i <= body.length; i++) {
    const ch = body[i]
    if (i < body.length) {
      if (quote !== null) {
        if (ch === "\\") i++
        else if (ch === quote) quote = null
        continue
      }
      if (ch === '"' || ch === "'") {
        quote = ch
        continue
      }
      if (ch === "(" || ch === "{") depth++
      else if ((ch === ")" || ch === "}") && depth > 0) depth--
      if (ch !== ";" || depth > 0) continue
    }
    const piece = body.slice(start, i)
    start = i + 1
    const colon = piece.indexOf(":")
    if (colon === -1) continue
    const name = piece.slice(0, colon).trim()
    if (name === "") continue
    out.set(
      name.startsWith("--") ? name : name.toLowerCase(),
      piece
        .slice(colon + 1)
        .replace(/\s+/g, " ")
        .trim()
    )
  }
  return out
}

/** Selector text two sheets can be paired on, whatever spacing each one used. */
function selectorKey(selector: string): string {
  return selector
    .replace(/\s+/g, " ")
    .replace(/\s*([,>+~])\s*/g, "$1")
    .trim()
}

/** Every style rule and unopened at-rule block of a document's sheets. */
function readSheets(html: string): {
  rules: Array<CssRule>
  atBlocks: Array<CssAtBlock>
} {
  const rules: Array<CssRule> = []
  const atBlocks: Array<CssAtBlock> = []
  walkCssRules(
    stripCssComments(styleContent(html)),
    false,
    { text: "", key: "" },
    rules,
    atBlocks
  )
  return { rules, atBlocks }
}

/** A rule as a finding names it: its selector under the at-rules it sits in. */
function cssRuleName(rule: CssRule): string {
  return `${rule.condition}${rule.selector.replace(/\s+/g, " ").trim()}`
}

/** An at-rule block as a finding names it, under the at-rules it sits in. */
function cssAtBlockName(at: CssAtBlock): string {
  return `${at.condition}${at.prelude.replace(/\s+/g, " ")}`
}

/**
 * Does a rule body hold a block of its own — a rule or an at-rule nested in
 * it? The walk does not open one: it reaches the readers as part of a
 * declaration. A brace inside a string or a `url(…)` is not a block. A custom
 * property whose value is a brace block reads the same and is taken for one.
 */
function holdsNestedBlock(body: string): boolean {
  let depth = 0
  for (const ch of withoutStrings(body)) {
    if (ch === "(") depth++
    else if (ch === ")" && depth > 0) depth--
    else if (ch === "{" && depth === 0) return true
  }
  return false
}

/** Why `unreadDarkScopes` could not read a rule, as its finding says it. */
const UNREAD_WHY = {
  scope: "scope not leading",
  atRule: "under an at-rule naming the theme",
  nested: "nests a rule",
} as const

/**
 * The dark rules `darkSheetReport` cannot read, in either half, each named as
 * written and followed by why:
 *
 * - the selector names the dark theme anywhere but on the root element at its
 *   front (`:is([data-theme="dark"]) .btn`, `body[data-theme="dark"] .x`,
 *   `.wrap [data-theme="dark"] .y`)
 * - the rule sits under an at-rule whose prelude names the theme
 *   (`@scope ([data-theme="dark"]) { .btn { … } }`): a dark rule whose selector
 *   does not say so
 * - a rule is nested in it, and the rule is a dark one or the nested text
 *   names the theme (`[data-theme="dark"] { --bg: …; .hero { … } }`,
 *   `.btn { [data-theme="dark"] & { … } }`): the walk hands over flat rules,
 *   and the nested one arrives as part of a declaration
 *
 * Such a rule pairs with no light rule, so a copy behind it would be no copy.
 * It is refused instead of guessed at. Light nesting that says nothing of dark
 * is not this check's to refuse.
 *
 * A scope on the root at the front is read, with whatever else is written in
 * that compound. `html` and `:root` there name the root again and are folded
 * into it (`[data-theme="dark"]:root .btn` is read as `.btn`). Any other
 * compound is a condition on the root and is kept as written
 * (`[data-theme="dark"].panel .btn` is read as `:root.panel .btn`), also one
 * that names the root in other words (`:is(html)`, `:where(:root)`): that rule
 * is a copy beside a light rule written with the same compound, and beside a
 * bare `.btn` it is not refused and not a copy. It is counted in
 * `DARK_OVERRIDE_RULES` as any dark rule is (`darkSheetReport`): where it
 * writes a property that is not a custom one.
 *
 * This is a reading of the text in the document's `<style>` elements, not a
 * browser, and these get past it:
 *
 * - a dark rule that does not name the theme in so many words
 *   (`:root:not([data-theme="light"]) .x`, a CSS escape in the attribute or in
 *   an at-rule's name). Read as a light rule; if it is in the dark sheet,
 *   `DARK_OVERRIDE_RULES` counts it
 * - CSS that is not in a `<style>` element: imported, linked, or put in by a
 *   script
 * - text that throws the comment stripper: a comment opener inside a string
 *   or an unquoted `url(…)` (`content: "/*"`), which takes everything up to
 *   the next comment closer out with it. Strings, escaped characters and
 *   unquoted urls are otherwise read as a browser reads them, in a selector
 *   and in a body alike (`endOfSpelling`), so a brace or a quote that only
 *   spells a character does not move where a rule ends
 * - a brace inside round or square brackets that nothing spells
 *   (`[title={]`): no selector a browser accepts, and the rule is cut there
 *   all the same
 *
 * It errs the other way where `styleSheets` hands over text a browser reads
 * as no sheet (its comment names some of the places). A `<style>` element
 * inside an HTML comment is one: the sheets are cut out of the document's
 * text, so one that is commented out is read as live, and a dark rule in it
 * is judged like any other — refused, if it is written one of the ways this
 * function refuses.
 */
function unreadDarkScopes(lightRaw: string, darkRaw: string): Array<string> {
  const why = (rule: CssRule, isDark: boolean): string | null => {
    // A stray "}" lands in the next rule's prelude, and the browser drops a
    // rule whose prelude is no selector, block and all. Nothing in it
    // applies, so nothing in it is a dark rule left unread. The brace is
    // refused on its own account (`strayClosingBraces`).
    if (withoutStrings(rule.selector).includes("}")) return null
    const scopedElsewhere = splitSelectorList(rule.selector).some((arm) =>
      mentionsDarkScope(lightSpellingOf(arm))
    )
    if (scopedElsewhere) return UNREAD_WHY.scope
    if (mentionsDarkScope(rule.condition)) return UNREAD_WHY.atRule
    const dark =
      isDark ||
      mentionsDarkScope(rule.selector) ||
      mentionsDarkScope(rule.declarations)
    return dark && holdsNestedBlock(rule.declarations)
      ? UNREAD_WHY.nested
      : null
  }
  const out: Array<string> = []
  const halves: Array<[string, boolean]> = [
    [darkRaw, true],
    [lightRaw, false],
  ]
  for (const [raw, isDark] of halves) {
    const { rules, atBlocks } = readSheets(raw)
    for (const rule of rules) {
      const reason = why(rule, isDark)
      if (reason !== null) out.push(`${cssRuleName(rule)} [${reason}]`)
    }
    for (const at of atBlocks) {
      if (mentionsDarkScope(at.condition))
        out.push(`${cssAtBlockName(at)} [${UNREAD_WHY.atRule}]`)
    }
  }
  return out
}

export interface DarkSheetReport {
  /**
   * The dark rules that restate light, each named by its selector under the
   * at-rules it sits in (`.btn:hover`, `@media (max-width: 720px) / .grid`).
   * Order and membership are defined at `darkSheetReport`.
   */
  copies: Array<string>
  /**
   * How many dark rules and at-rule blocks say something light does not —
   * defined in full at `darkSheetReport`, recorded per slug in
   * `DARK_OVERRIDE_RULES`.
   */
  overrideRules: number
}

/**
 * Read a dark sheet against the light sheets it ships beside (ADR 0015: the
 * dark sheet says only what dark changes).
 *
 * `lightRaw` and `darkRaw` are the two halves `preview-halves.ts` deals out of
 * a merged file — the dark one with its `[data-theme="dark"]` scope already
 * taken off, so a dark rule and the light rule it shadows carry the same
 * selector and can be paired on it. A pair is the same selector under the same
 * at-rules; where a sheet writes one selector several times, the nth dark rule
 * is read against the nth light one, which is how a copied sheet lines up.
 *
 * A dark declaration **restates** light when its pair gives the property the
 * same value, or when the last light rule for that selector does (the value
 * light ends up with, where a walked preview's two sheets do not line up one to
 * one). A dark rule is a **copy** when
 *
 * - every declaration in it restates light, or
 * - any declaration that is not a custom property does.
 *
 * The second arm is what keeps a half-walked rule from passing: `color`
 * retuned, `padding` and `border-radius` still carried along beside it. Custom
 * properties are left out of that arm on purpose. A dark token block that
 * redeclares a few tokens at their light value beside the ones it changes is
 * the shape this rule asks authors to write towards, and the catalogue's
 * token-only dark sheets do exactly that.
 *
 * Position is read before outcome. Where light writes one selector twice and
 * the later rule overrides the earlier, a lone dark rule that puts the earlier
 * value back is paired with that earlier rule and read as restating it, though
 * dark ends up unlike light. Light written as one rule leaves nothing to
 * mistake.
 *
 * Pairs are found by text, not by what a browser makes of it. The text is
 * folded where two spellings are plainly one thing: the spacing of a selector
 * (`selectorKey`), the spelling of the dark scope (`lightSpellingOf`), the
 * name of an at-rule and the spacing of its query (`atRulePreludeKey`), the
 * case of a property name, the run of spaces inside a value. Everything else
 * is compared as written — a value spelled another way (`#FFF` for `#fff`,
 * `.5` for `0.5`), a query's words in another case (`(MAX-WIDTH: 720px)`), a
 * renamed class, the body of an at-rule block. So is the light side of a
 * pair. A light rule written under a scope that names the light theme
 * (`[data-theme="light"] .btn`, `:where(html[data-theme="light"]) .btn`) is
 * not the light rule of `.btn`: the scope is not folded away, because a rule
 * light alone applies leaves the dark rule beside it the only one giving dark
 * that value, which is an override and no copy. And a selector list is one
 * selector: it pairs with the same list in the same order, not with one
 * selector out of it, the list reordered, or two rules gathered into one. A
 * copy behind such a difference is not found as one. It lands in
 * `overrideRules` instead, a count that has to be recorded and answered for.
 *
 * "Copy" is not "dead code". `[data-theme="dark"] .btn` outranks a light
 * `.btn:hover` it would otherwise lose to, so a same-valued dark rule can be
 * holding the dark rendering in place. That is why the finding's remedy is to
 * move the colours into tokens and compare the rendering, never to delete.
 *
 * An at-rule block the splitter does not open (`@font-face`, `@keyframes`) is a
 * copy when light carries the same block word for word.
 *
 * "The dark sheet" is where dark rules belong, not the only place they are
 * read. The layout deals out the LAST sheet as dark; a rule in an earlier sheet
 * that names the dark theme (`[data-theme="dark"] .btn`,
 * `html[data-theme="dark"] .snackbar`) stays in the light half with its scope
 * on, and it is a dark rule all the same. Such a rule is judged the way the
 * dark sheet's are, as a group of its own — paired with light by its own
 * position, so neither group moves how the other lines up — and a copy among
 * them is named as it is written, scope and all, so it can be found. Otherwise
 * which sheet a rule sits in would decide whether it is read at all.
 *
 * Such a rule also stays on the light side, under the selector it is written
 * with. A sheet copied whole repeats it with the scope on twice
 * (`html[data-theme="dark"][data-theme="dark"] .snackbar`), which comes off to
 * exactly that selector: the repeat pairs with the rule it repeats and is a
 * copy, and the override is counted once, where it is written. The rule
 * itself is read against the light rules that are not dark, so it can never be
 * paired with its own text.
 *
 * The scope has one spelling the merge writes and several a hand can
 * (`html[data-theme="dark"] .btn`, `:root[data-theme="dark"] .btn`,
 * `[data-theme='dark'] .btn`). A rule that pairs with nothing under its own
 * text is paired under the selector light would have written for it
 * (`lightSpellingOf`), in either group — or a sheet copied whole behind another
 * spelling would be no copy at all. Its own text comes first because the
 * doubled-scope repeat above must go on pairing with the rule it repeats.
 * The root named again beside the scope (`[data-theme="dark"]:root .btn`,
 * `html:root[data-theme="dark"] .btn`) is one more such spelling. Another
 * compound there (`.panel`, `:not(.x)`, `:is(html)`) is not: it is part of the
 * selector, and the rule pairs with a light rule that carries it or with none
 * (`unreadDarkScopes`).
 *
 * A rule that does pair under its own text, where light would have written
 * another, shares that text with a rule already there: an earlier sheet's
 * dark rule, or a light rule written out from the root (`html .btn`). It may
 * be that rule again or a copy of light's `.btn` behind the same spelling,
 * and nothing in the text says which. So besides its pairing it is
 * read against every light rule of its selector, and a declaration restates
 * when the pairing or any of those gives its value: were the earlier rule to
 * stand in for light, a rule restating light's `.btn` would stop being a copy
 * the moment an earlier sheet overrode `.btn` under that spelling. The reading
 * is added to the pairing, never put in its place, and takes no position among
 * light's rules, so no other rule is paired anywhere else for it. Two things
 * follow, both where light writes one selector more than once. Such a rule is
 * a copy when any light rule of its selector gives the value, a middle one
 * too, where a rule paired with light is held to its own position and the
 * last. And it uses up no position among light's rules though it would were
 * the earlier rule not there: with light's `.s` written three times, an
 * earlier sheet's `:root[data-theme="dark"] .s`, and a dark sheet of
 * `:root[data-theme="dark"] .s` then `.s`, `.s` copying the three in turn, the
 * second is read at the first position and is not named a copy.
 *
 * A scope written anywhere else (`:is([data-theme="dark"]) .btn`,
 * `body[data-theme="dark"] .btn`) cannot be taken off and is not judged here
 * at all: `unreadDarkScopes` names the rule and the validator refuses it. A
 * dark rule nested in another rule, or put under an at-rule that names the
 * theme, is refused the same way — the walk hands this function neither.
 *
 * What `overrideRules` counts, in full — the one place it is defined:
 *
 * - a dark rule, from either group, with at least one declaration that is not
 *   a custom property and does not restate light. A rule that pairs with no
 *   light rule restates nothing, so every such declaration in it counts
 * - a dark-sheet at-rule block the splitter does not open (`@keyframes`,
 *   `@font-face`) that light does not carry word for word, as one each
 *
 * A rule can be both a copy and counted: `color` retuned beside a `padding`
 * carried along. `copies` lists the dark sheet's rules, then an earlier
 * sheet's, then the at-rule blocks.
 */
export function darkSheetReport(
  lightRaw: string,
  darkRaw: string
): DarkSheetReport {
  const light = readSheets(lightRaw)
  const dark = readSheets(darkRaw)
  const keyOf = (rule: CssRule) =>
    `${rule.conditionKey}${selectorKey(rule.selector)}`
  const nameOf = cssRuleName
  const atBlockName = cssAtBlockName
  const atBlockKey = (at: CssAtBlock) =>
    `${at.conditionKey}${atRulePreludeKey(at.prelude)} { ${at.body.replace(/\s+/g, " ").trim()} }`

  type Twins = Map<string, Array<Map<string, string>>>
  // What the dark sheet's rules are read against: every rule of the light
  // half, as written. What a dark rule from the light half is read against:
  // the same without the rules that are dark themselves, or one whose scope
  // does not come off would pair with itself and pass as a copy of nothing.
  const lightByKey: Twins = new Map()
  const plainLightByKey: Twins = new Map()
  const addTwin = (twinsByKey: Twins, rule: CssRule) => {
    const key = keyOf(rule)
    const list = twinsByKey.get(key) ?? []
    list.push(parseDeclarations(rule.declarations))
    twinsByKey.set(key, list)
  }
  // A dark rule a light sheet carries: the rule with its scope taken off, to
  // be paired on, and the name it is written under, to be found by.
  const carried: Array<{ rule: CssRule; name: string }> = []
  for (const rule of light.rules) {
    const arms = splitSelectorList(rule.selector)
    const scoped = arms.filter(mentionsDarkScope)
    if (scoped.length > 0) {
      carried.push({
        rule: { ...rule, selector: scoped.map(unscopeSelector).join(", ") },
        name: nameOf(rule),
      })
    }
    addTwin(lightByKey, rule)
    if (scoped.length < arms.length) addTwin(plainLightByKey, rule)
  }
  const lightAtBlocks = new Set(light.atBlocks.map(atBlockKey))

  const copies: Array<string> = []
  let overrideRules = 0
  // One group of dark rules against the light rules it is read beside. The nth
  // rule of a selector pairs with the nth light one, counted within the group:
  // the dark sheet and an earlier sheet's dark rules each line up with light
  // on their own, and neither uses up a position the other is paired at.
  const judge = (
    darkRules: Array<{ rule: CssRule; name: string }>,
    twinsByKey: Twins
  ) => {
    const seen = new Map<string, number>()
    for (const { rule, name } of darkRules) {
      // Paired under its own text first; failing that, under the selector
      // light would have written for it, so a scope spelled another way
      // (`html[data-theme="dark"] .btn`) still finds the `.btn` it restates.
      const ownKey = keyOf(rule)
      const lightKey = keyOf({
        ...rule,
        selector: lightSpellingOf(rule.selector),
      })
      const key = twinsByKey.has(ownKey) ? ownKey : lightKey
      const nth = seen.get(key) ?? 0
      seen.set(key, nth + 1)
      const twins = twinsByKey.get(key) ?? []
      const pair = twins.at(nth)
      const last = twins.at(-1)
      // A rule paired under a text light would not have written shares that
      // text with a rule already there. It may be that rule again or a copy
      // of light behind the same spelling, and the text does not say which,
      // so it is read against every light rule of its selector besides. That
      // reading is added to the pairing and takes no position.
      const lightToo = key === lightKey ? [] : (twinsByKey.get(lightKey) ?? [])
      const declarations = [...parseDeclarations(rule.declarations)]
      if (declarations.length === 0) continue
      const restated = declarations.filter(
        ([property, value]) =>
          pair?.get(property) === value ||
          last?.get(property) === value ||
          lightToo.some((twin) => twin.get(property) === value)
      )
      const isToken = ([property]: [string, string]) =>
        property.startsWith("--")
      if (
        restated.length === declarations.length ||
        restated.some((d) => !isToken(d))
      ) {
        copies.push(name)
      }
      if (declarations.some((d) => !isToken(d) && !restated.includes(d))) {
        overrideRules++
      }
    }
  }
  judge(
    dark.rules.map((rule) => ({ rule, name: nameOf(rule) })),
    lightByKey
  )
  judge(carried, plainLightByKey)
  for (const at of dark.atBlocks) {
    if (lightAtBlocks.has(atBlockKey(at))) copies.push(atBlockName(at))
    else overrideRules++
  }
  return { copies, overrideRules }
}

// `minmax(min(170px, 100%), 1fr)` — the inner call's ")" is not the outer
// call's. `/minmax\([^)]*\)/` stops at the FIRST ")" and leaves ", 1fr)"
// behind: `scanCss` then reads a guarded track as a bare `1fr`, and
// `countTracks` reads one track as two (a false no-mobile-collapse). Counting
// parenthesis depth handles any nesting — a one-level regex
// (`/minmax\((?:[^()]|\([^()]*\))*\)/`) would still miss
// `minmax(calc(var(--gap) * 2), 1fr)`, and miss it silently. Same idiom as
// `parseCssRules` above, including its string tracking: a `var()` fallback
// may quote a parenthesis (`var(--min, "fallback(")`), and counting that one
// would never close the call and swallow the genuine track behind it. An
// unterminated call runs to the end of the value (EOF closes what is open),
// which errs toward fewer tracks and no warning — the direction that cannot
// manufacture a finding out of broken CSS.
function replaceMinmax(value: string, replacement: string): string {
  const head = "minmax("
  let out = ""
  let i = 0
  while (i < value.length) {
    const start = value.indexOf(head, i)
    if (start === -1) break
    let depth = 0
    let quote: '"' | "'" | null = null
    // Start on the call's own "(" so it is the first thing counted.
    let j = start + head.length - 1
    for (; j < value.length; j++) {
      const ch = value[j]
      if (quote !== null) {
        if (ch === quote && value[j - 1] !== "\\") quote = null
        continue
      }
      if (ch === '"' || ch === "'") quote = ch
      else if (ch === "(") depth++
      else if (ch === ")") {
        depth--
        if (depth === 0) {
          j++
          break
        }
      }
    }
    out += value.slice(i, start) + replacement
    i = j
  }
  return out + value.slice(i)
}

// Track counting for `grid-template-columns` values. `repeat(auto-fill|fit,…)`
// self-collapses, so it never counts as a fixed multi-column layout. Numeric
// repeat() expands into its full track list so mixed values
// (`repeat(1, minmax(0,1fr)) minmax(0,1fr)`) count correctly. It still splits
// the repeat body on whitespace and stops at the first ")", so
// `repeat(2, calc(50% - 1rem))` is over-counted (6, not 2); no preview writes
// that, and fixing it means a real track tokenizer, not another regex.
function countTracks(value: string): number {
  let v = value.trim()
  if (/repeat\(\s*(auto-fill|auto-fit)/.test(v)) return 1
  v = replaceMinmax(v, "T")
  v = v.replace(
    /repeat\(\s*(\d+)\s*,([^)]*)\)/g,
    (_, n: string, body: string) => {
      const perRepeat = body.trim().split(/\s+/).filter(Boolean).length || 1
      return Array<string>(Number(n) * perRepeat)
        .fill("T")
        .join(" ")
    }
  )
  return v.split(/\s+/).filter(Boolean).length
}

interface FileScan {
  bareOneFr: number
  uncollapsedSelectors: Array<string>
  invalidFontSites: Array<string>
}

// A CSS-wide keyword is valid only as the *whole* value of a property. Mixed
// into the `font` shorthand (`font: 700 15px/1 inherit`) it makes the
// declaration invalid, and the browser drops it at parse time — silently, and
// while the same rule's `color` still applies, so the page looks nearly right.
// Unlike the grid heuristics below this is not a guess about layout: the
// declaration is invalid by the spec, so it blocks.
const CSS_WIDE_KEYWORD = /^(?:inherit|initial|unset|revert|revert-layer)$/i

function fontShorthandMixesKeyword(value: string): boolean {
  const v = value.replace(/!\s*important\s*$/i, "").trim()
  // Decide "keyword alone" on the raw value: stripping quotes first would
  // reduce the invalid `inherit "Open Sans"` to a lone, valid-looking keyword.
  if (CSS_WIDE_KEYWORD.test(v)) return false
  // Quoted family names cannot be keywords (`"Inherit Sans"`).
  return v
    .replace(/"[^"]*"|'[^']*'/g, " ")
    .split(/[\s,/]+/)
    .some((token) => CSS_WIDE_KEYWORD.test(token))
}

// The same drop happens when the shorthand ends without its required
// `font-family`: `font: 500 13px/1.2` is invalid and discarded whole. The size
// token is the anchor — the family must follow it (after an optional
// `/line-height`).
const FONT_SIZE_TOKEN =
  /^(?:[\d.]+(?:[a-z]+|%)|xx-small|x-small|small|medium|large|x-large|xx-large|xxx-large|smaller|larger|(?:calc|clamp|min|max)§)$/i
const SYSTEM_FONT =
  /^(?:caption|icon|menu|message-box|small-caption|status-bar)$/i

function fontShorthandMissesFamily(value: string): boolean {
  const v = value.replace(/!\s*important\s*$/i, "").trim()
  // A var() may stand for any part, family included — only the computed value
  // knows, so it errs toward passing.
  if (/\bvar\(/i.test(v) || SYSTEM_FONT.test(v) || CSS_WIDE_KEYWORD.test(v)) {
    return false
  }
  // Collapse every parenthesised group, innermost first, into one "§" so a
  // spaced `calc(1rem + 2px)` stays a single token (`calc§`) when split.
  let flat = v
  for (let prev = ""; prev !== flat;) {
    prev = flat
    flat = flat.replace(/\([^()]*\)/g, "§")
  }
  // `oblique` may carry an angle (`oblique 10deg`) ahead of the size; drop the
  // angle so it is not taken for the first dimension.
  flat = flat.replace(
    /\boblique\s+[-+]?[\d.]+(?:deg|grad|rad|turn)\b/gi,
    "oblique"
  )
  const tokens = flat.replace(/\s*\/\s*/g, "/").split(/\s+/)
  const size = tokens.findIndex((t) =>
    FONT_SIZE_TOKEN.test(
      defined(t.split("/")[0], "the size before a line height")
    )
  )
  if (size === -1) return false
  // Something after the size is not enough: every comma-separated entry of
  // what follows must be a family name, or `font: 700 16px/1.2 50%` would pass
  // on a trailing token that no browser reads as a family.
  const families = tokens.slice(size + 1).join(" ")
  if (families === "") return true
  // Quoted names are reduced to a placeholder first so a comma inside one
  // (`"Foo, Bar Sans"`) is not taken for a list separator.
  return !families
    .replace(/"[^"]*"|'[^']*'/g, '"q"')
    .split(",")
    .every((f) => FONT_FAMILY_NAME.test(f.trim()))
}

// A quoted string, or one or more CSS identifiers (`Apple SD Gothic Neo`,
// `sans-serif`, `나눔고딕`, `Gill\ Sans`). An identifier cannot start with a
// digit, which is what rules out `50%` and `12px` — but it may be non-ASCII, so
// an unquoted Korean family stays valid, and it may use CSS escapes (a hex
// escape `\31 ` or a backslash before any other character).
const CSS_ESCAPE = String.raw`\\[0-9a-f]{1,6}\s?|\\[^\n\r0-9a-f]`
const IDENT_START = String.raw`(?:[a-z_\u0080-\uffff]|${CSS_ESCAPE})`
const IDENT_CHAR = String.raw`(?:[\w\u0080-\uffff-]|${CSS_ESCAPE})`
const CSS_IDENT = `-?${IDENT_START}${IDENT_CHAR}*`
const FONT_FAMILY_NAME = new RegExp(
  String.raw`^(?:"[^"]*"|'[^']*'|${CSS_IDENT}(?:\s+${CSS_IDENT})*)$`,
  "i"
)

function fontShorthandProblem(value: string): string | null {
  if (fontShorthandMixesKeyword(value)) return "CSS-wide keyword mixed in"
  if (fontShorthandMissesFamily(value)) return "no font-family"
  return null
}

function invalidFontDeclarations(declarations: string): Array<string> {
  const problems: Array<string> = []
  // `(?:^|;)` anchors on the property name, so `font-size:` never matches.
  for (const decl of declarations.matchAll(/(?:^|;)\s*font\s*:\s*([^;]+)/gi)) {
    const problem = fontShorthandProblem(
      defined(decl[1], "a font shorthand value")
    )
    if (problem !== null) problems.push(problem)
  }
  return problems
}

// Inline `style` attributes are CSS too — the browser drops an invalid
// declaration there exactly as it does in a `<style>` block, and previews do
// write inline `font` shorthands (bezier).
// An attribute value reaches CSS only after the HTML parser has decoded its
// entities. A double-quoted `style` spells its CSS quotes as `&quot;`, and left
// encoded that entity's own ";" would end the declaration mid-value.
function decodeQuoteEntities(value: string): string {
  return value
    .replace(/&quot;|&#0*34;|&#x0*22;/gi, '"')
    .replace(/&apos;|&#0*39;|&#x0*27;/gi, "'")
    .replace(/&amp;/gi, "&")
}

function inlineInvalidFonts(html: string): Array<string> {
  const out: Array<string> = []
  for (const m of html.matchAll(/\sstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) {
    // Exactly one of the two quote groups matched; the other is undefined and
    // `join` renders it as "".
    // Decode first, then drop comments: the CSS parser sees the decoded value
    // and treats a comment as whitespace, as it does inside `<style>`.
    for (const problem of invalidFontDeclarations(
      stripCssComments(decodeQuoteEntities(m.slice(1).join("")))
    )) {
      out.push(`[style] attribute (${problem})`)
    }
  }
  return out
}

function scanCss(css: string): FileScan {
  const rules = parseCssRules(stripCssComments(css))
  let bareOneFr = 0
  const multiColRoot = new Map<string, string>()
  const mediaRedeclared = new Set<string>()
  const invalidFontSites: Array<string> = []

  for (const rule of rules) {
    for (const problem of invalidFontDeclarations(rule.declarations)) {
      invalidFontSites.push(`${rule.selector} (${problem})`)
    }
    // A rule's selector may be a grouped list (`.two-up, .comp-grid`) — the
    // collapse bookkeeping must work per individual selector.
    const selectors = rule.selector.split(/\s*,\s*/).filter(Boolean)
    for (const decl of rule.declarations.matchAll(
      /grid-template-columns\s*:\s*([^;]+)/g
    )) {
      const value = defined(decl[1], "a grid-template-columns value")
      const bare = replaceMinmax(value, "")
      if (/\b1fr\b/.test(bare)) bareOneFr++
      if (rule.inMedia) {
        for (const sel of selectors) mediaRedeclared.add(sel)
      } else if (countTracks(value) >= 2) {
        for (const sel of selectors) multiColRoot.set(sel, value.trim())
      }
    }
  }

  const uncollapsedSelectors = [...multiColRoot.keys()].filter(
    (sel) => !mediaRedeclared.has(sel)
  )
  return { bareOneFr, uncollapsedSelectors, invalidFontSites }
}

// ── reduced motion ───────────────────────────────────────────────────────────

/**
 * A preview that moves must carry a reduced-motion block, or a viewer who asked
 * their system for less motion still gets all of it.
 *
 * What counts as motion and what counts as an applied block are not decided
 * here. `hasCssMotion` and `hasAppliedReduceBlock` are the definitions the
 * shipped-catalogue gate holds every preview to, so this warn — which reaches a
 * draft in the skill loop, before it lands — does not pass a file the gate
 * would block for a missing, misplaced, second or differently headed block.
 * Deciding either here would drift from the gate: a block nested in `@supports`,
 * motion behind a no-preference query, and heads the browser reads alike but
 * the gate does not (`screen and …`) are all what the gate rejects. What is left
 * to the gate alone is the block's body — whether the declarations inside are
 * the prescribed ones.
 *
 * A warn, not a block: leaving the block out breaks no spec, it is policy.
 * Whether the block actually stops anything takes a render.
 *
 * One finding per document a browser receives, like `checkServedSize` — not
 * per half. The dark half of a merged file keeps only the trailing dark sheet,
 * and the block belongs in the page sheet, so a per-half check would fire on
 * every merged preview whose dark sheet carries a transition.
 */
function checkReducedMotion(
  doc: ServedDocument,
  issues: Array<ValidationIssue>
): void {
  if (!hasCssMotion(doc.html) || hasAppliedReduceBlock(doc.html)) return
  issues.push(
    warn(
      "reduced-motion-missing",
      doc.name,
      `${doc.name} has CSS motion (\`@keyframes\`, or an \`animation\`/\`transition\` that moves) but no single reduced-motion block that applies, so a viewer who asked their system for less motion may still get it. Put one \`@media (prefers-reduced-motion: reduce)\` block at the top level of the page sheet — the first \`<style>\`, with no \`media\` attribute, not inside another at-rule — setting \`animation: none !important; transition: none !important\` on \`*, *::before, *::after\`, and handle reduced motion nowhere else: no second block, no \`no-preference\` branch, no copy in the dark sheet.`
    )
  )
}

// ── color hygiene ────────────────────────────────────────────────────────────

const ACHROMATIC_HEX = new Set(["#fff", "#ffffff", "#000", "#000000"])

// Color hygiene scans only CSS-bearing surfaces: <style> blocks plus
// style/fill/stroke attributes. Display text may legitimately QUOTE a hex
// (bezier's hero copy and stat cards show "#6157ea" as content, mirroring the
// design.md prose-provenance convention), and ids/anchors must never match.
function cssSurfaces(html: string): string {
  // The attribute name must follow whitespace or a quote — a bare \b would
  // also match hyphenated attributes (`data-style=`), since a hyphen is a
  // non-word character. The value runs lazily to the SAME quote that opened
  // it (backreference) so nested quotes (`url('…')` inside a double-quoted
  // style) don't cut the capture short and let later hex values escape.
  const attrValues = [
    ...html.matchAll(/[\s"'](?:style|fill|stroke)=(["'])(.*?)\1/gi),
  ]
    .map((m) => m[2])
    .join("\n")
  return `${styleContent(html)}\n${attrValues}`
}

function chromaticHexValues(css: string): Array<string> {
  const found = new Set<string>()
  for (const m of css.matchAll(/#[0-9a-fA-F]{3,8}\b/g)) {
    const v = m[0].toLowerCase()
    if (!ACHROMATIC_HEX.has(v)) found.add(v)
  }
  return [...found]
}

function chromaticRgbaValues(css: string): Array<string> {
  const found = new Set<string>()
  for (const m of css.matchAll(
    /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)[^)]*\)/g
  )) {
    const [r, g, b] = [m[1], m[2], m[3]].map(Number)
    const achromatic =
      (r === 0 && g === 0 && b === 0) || (r === 255 && g === 255 && b === 255)
    if (!achromatic) found.add(m[0].replace(/\s+/g, ""))
  }
  return [...found]
}

// ── quote-agnostic attribute matching ────────────────────────────────────────
// Generated previews use double quotes, but hand-authored entries
// (CONTRIBUTING allows them) may use single quotes — block-level rules must
// not false-positive on quote style.

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

function hasAttrValue(
  html: string,
  attr: "href" | "src",
  value: string
): boolean {
  // The halves of a merged preview are serialized again, which writes `&` in an
  // attribute as `&amp;`. Read it back, or an address with a query never matches.
  const read = html.replaceAll("&amp;", "&")
  // `[\s"']` (not \b) so `data-src=` / `data-href=` can never satisfy the
  // check — a hyphen is a non-word character, so \b matches inside them.
  return new RegExp(`[\\s"']${attr}=["']${escapeRegExp(value)}["']`).test(read)
}

// ── design.md helpers ────────────────────────────────────────────────────────

/** A top-level font address key (a `fonts:` stack name plus `-src`) and the address it records. */
export interface FontSrc {
  key: string
  address: string
}

/** Exported so a coverage test can assert on what this actually resolves.
 *  Asserting on a regex over the raw file instead would keep passing after this
 *  function stopped matching — the preview would silently fall back to the next
 *  family in its stack with every gate green. */
export function findFontSrcs(raw: string): Array<FontSrc> {
  // The webfont URL is a top-level frontmatter key — the spec's schema has no
  // field for it, and the catalog needs it where this validator can reach it.
  // Read with the one frontmatter reader (docs/adr/0011), so a
  // `font-display-src` written inside a token map does not read as the real
  // one, and a quoted URL is the URL. Every key is read, whether or not the
  // `fonts:` map has its stack: that pairing is the draft validator's to report.
  const read = readFrontmatter(raw)
  if (!read.ok) return []
  return read.keys.flatMap(({ key, value }) =>
    fontSrcStack(key) !== undefined && typeof value === "string" && value !== ""
      ? [{ key, address: value }]
      : []
  )
}

/**
 * The text of the design.md's `## Typography` section, where a face shipped as
 * one file per weight lists its other weights' files by full address (the
 * `-src` key holds only the regular one). Empty when the document has none. An
 * address written anywhere in the section counts, whatever the sentence says
 * about it; reading the sentence is left to review.
 */
function typographySection(raw: string): string {
  const start = /^## Typography[^\S\n]*$/m.exec(raw)
  if (!start) return ""
  const after = raw.slice(start.index + start[0].length)
  const next = /^## /m.exec(after)
  return next ? after.slice(0, next.index) : after
}

// What may stand right after an address that ends there: white space, a mark that
// closes a quote, bracket or emphasis (`*`, `|` close bold and table cells), or a
// character outside ASCII such as a Korean particle.
const AFTER_ADDRESS = "[\\s`\"'<>)\\]}*|]|\\P{ASCII}"
const ADDRESS_ENDS = new RegExp(
  `^(?:$|${AFTER_ADDRESS}|[.,;:!?](?:$|${AFTER_ADDRESS}))`,
  "u"
)

/**
 * Whether `text` writes `address` whole, not as the start of a longer one. It ends
 * at the end of the text or at a character in `AFTER_ADDRESS`, with or without
 * a full stop, comma, semicolon, colon or mark in between. Anything else (a query
 * `?v=2`, `&display=swap`, a family chosen after `?family=`, `#x`, `.map`)
 * goes on.
 */
function writesAddress(text: string, address: string): boolean {
  let at = text.indexOf(address)
  while (at !== -1) {
    const end = at + address.length
    if (ADDRESS_ENDS.test(text.slice(end))) return true
    at = text.indexOf(address, end)
  }
  return false
}

function coverage(html: string, values: Array<string>): CoverageMetric {
  const haystack = html.replace(/\s+/g, " ")
  const matched = values.filter((v) => haystack.includes(v)).length
  return { matched, total: values.length }
}

// ── per-half checks ──────────────────────────────────────────────────────────

// These labels name a THEME, not a file. Under the merged layout there is one
// `preview.html` and no `light.html` or `dark.html`, so telling an author to fix
// `dark.html` names a path they cannot open. That matters beyond readability:
// this output is fed back to `preview-html-author` as `prior_review_path` JSON
// by the skill's Stage 6a2/9a2 gate, and that agent is instructed to clear every
// blocking issue while being allowed to write exactly one file. Pointing it at a
// path that does not exist is an instruction it cannot follow.
//
// The checks stay pair-wise (the head comment of `preview-halves.ts` says why):
// the validator holds two halves, the `:root` scope and the `[data-theme="dark"]`
// scope of one document, which `preview-halves.ts` reconstructs.

/**
 * The size gate, weighed per download rather than per theme.
 *
 * It lives outside `checkFile` because its unit is a download, and under the
 * merged layout a download is not a half. Both themes fetch the same
 * `preview.html` carrying both stylesheets, so there is one thing to weigh and
 * one issue to report. Weighing each half would report one file twice, and
 * `brotliBytes` would weigh reconstructions nobody receives: each half holds
 * only part of the payload, so two halves under the cap can be one download
 * well over it.
 *
 * The thresholds are set for the served file and not for a half. Its brotli
 * size is what a viewer downloads, the catalogue's largest sits inside the
 * 24 KiB advisory budget, and the second sheet in every download is part of
 * the cost these numbers express, so there is no per-half headroom to give
 * back. The comment above the thresholds says what else to recompute when
 * they change.
 *
 * Rejected: dividing the caps by the number of halves. That is the same
 * reconstruction measured with a different ruler — it still cannot see a
 * payload that lands entirely in one sheet, and it invents a per-theme budget
 * that no HTTP response corresponds to.
 */
function checkServedSize(
  { name, html, bytes }: ServedDocument,
  issues: Array<ValidationIssue>
): void {
  if (bytes > BLOCK_RAW_BYTES) {
    issues.push(
      block(
        "file-too-large-raw",
        name,
        `${name} is ${Math.round(bytes / 1024)}KB raw (> ${BLOCK_RAW_BYTES / 1024}KB) — generated markup has run away. Compressed size is not the issue here; the source itself is unreviewable.`
      )
    )
  }
  const wire = brotliBytes(html)
  if (wire > BLOCK_BROTLI_BYTES) {
    issues.push(
      block(
        "file-too-large",
        name,
        `${name} compresses to ${Math.round(wire / 1024)}KB brotli (> ${BLOCK_BROTLI_BYTES / 1024}KB hard cap) — inline assets have run away. Repetitive markup compresses away, so this size means real payload.`
      )
    )
  } else if (wire > WARN_BROTLI_BYTES) {
    issues.push(
      warn(
        "file-size-budget",
        name,
        `${name} compresses to ${Math.round(wire / 1024)}KB brotli (> ${WARN_BROTLI_BYTES / 1024}KB budget) — consider trimming showcase markup.`
      )
    )
  }
}

// ── dark variant anchors ─────────────────────────────────────────────────────
//
// A merged preview carries theme-specific prose as `<template
// data-theme-variant="dark">`. Without `data-theme-op="insert"` the template is
// a swap, and a swap is defined by the node in FRONT of it: the runtime
// (`_runtime/iframe.js`) and `preview-halves.ts` both lift that node out of
// dark and put the template's content in its place. Nothing records which node
// the template was written for, so when the light node is deleted the swap
// silently takes whatever now stands in front of it: trimming one caption can
// cost dark its demos with every other gate green.
//
// The pairing is read with jsdom by `readVariantAnchors` in
// `preview-halves.ts` and handed over as `variantAnchors`; this file only
// judges it and stays dependency-free. Only a parser can say what dark
// removes: the `html-walk.ts` walker disagrees with it on stray end tags,
// character references, comments and templates in <head>.
//
// What is judged: both sides of the swap boundary. The node in front must be an
// element, and so must the first node the template renders, with the same tag
// and a class in common when both carry classes. A classless side is judged on
// the tag alone, so `<p>` swapped for `<p class="dim">` passes. Findings:
//   - Bare text on either side. A swap replaces exactly one node, and wording
//     that is text beside markup is several nodes: the runtime removes only
//     the text or only the element, and the rest of the light wording stays on
//     screen beside the dark (`foo <b>bold</b>` swapped for `foo <b>dark</b>`
//     renders "foo foo dark"). Whether such a shape happens to render correctly
//     depends on the words, not the structure, so the rule holds the convention
//     the author prompt states — wording inside elements — instead of guessing.
//   - A `<template>` in front. It renders nothing, so dark takes the inert
//     template away and leaves the real light node on screen beside the dark.
//
// Left alone: `insert` (light has no counterpart) and an empty template ("absent
// in dark"; one holding only `<template>`, `<script>` or `<style>` is empty).
// "Nothing in front" and "a variant template in front" never arrive:
// `assertReadableVariants` throws on both, and `scripts/validate-preview.ts`
// reports that refusal as a block for the file.
//
// What it cannot see: a light node deleted while a sibling of the same kind
// moves into its place. The signatures agree and the swap takes the twin.

export interface ElementSig {
  kind: "element"
  /** `localName`, lowercase. */
  tag: string
  /** `classList`, sorted. */
  classes: ReadonlyArray<string>
}

/** A node standing in front of a template, or the first one a template renders. */
export type AnchorSig = ElementSig | { kind: "text" }

export interface VariantAnchor {
  op: "swap" | "insert"
  /** The content node in front of the template — null when nothing is. */
  light: AnchorSig | null
  /** The first node the template renders — null when it renders nothing. */
  dark: AnchorSig | null
}

interface VariantAnchorMismatch {
  light: AnchorSig
  dark: AnchorSig
}

function anchorsAgree(light: AnchorSig, dark: AnchorSig): boolean {
  if (light.kind !== "element" || dark.kind !== "element") return false
  if (light.tag === "template" || light.tag !== dark.tag) return false
  // Both classed: the dark node may add a modifier, but must keep a class of
  // the node it replaces — a disjoint set is a different component wearing the
  // same tag.
  if (light.classes.length === 0 || dark.classes.length === 0) return true
  return light.classes.some((c) => dark.classes.includes(c))
}

/**
 * The swaps whose template does not open with the kind of element standing in
 * front of them.
 */
function darkSwapAnchorMismatches(
  anchors: ReadonlyArray<VariantAnchor>
): Array<VariantAnchorMismatch> {
  const out: Array<VariantAnchorMismatch> = []
  for (const { op, light, dark } of anchors) {
    if (op !== "swap" || light === null || dark === null) continue
    if (!anchorsAgree(light, dark)) out.push({ light, dark })
  }
  return out
}

/** `p.a.b` for an element, `#text` for a text node. */
function describeSig(sig: AnchorSig): string {
  if (sig.kind === "text") return "#text"
  return sig.classes.length > 0
    ? `${sig.tag}.${sig.classes.join(".")}`
    : sig.tag
}

/**
 * One finding per authored file, like `checkServedSize`: the templates live in
 * the one merged file an author opens, not in either reconstructed half.
 */
function checkVariantAnchors(
  input: PreviewValidationInput,
  issues: Array<ValidationIssue>
): void {
  const bad = darkSwapAnchorMismatches(input.variantAnchors)
  if (bad.length === 0) return
  const served = input.served
  const name =
    served?.length === 1
      ? defined(served[0], "the served document").name
      : "pair"
  const list = bad
    .slice(0, 5)
    .map((m) => `${describeSig(m.light)} → ${describeSig(m.dark)}`)
    .join(", ")
  issues.push(
    block(
      "dark-swap-anchor",
      name,
      `${name} has ${bad.length} dark swap template(s) standing behind a node they were not written for (light → template: ${list}${bad.length > 5 ? ", …" : ""}). A swap is defined by the node in front of it, so dark takes THAT node out. Put the template directly after the element it replaces and open it with the dark version of that element — the same tag, and a class in common when both carry classes, with the wording inside the element rather than beside it — or mark content light has no counterpart for with data-theme-op="insert".`
    )
  )
}

function checkFile(
  name: "the light half" | "the dark half",
  html: string,
  expectedTheme: "light" | "dark",
  expectedLang: string,
  heroSrc: string | undefined,
  typographyNames: Array<string>,
  issues: Array<ValidationIssue>
): void {
  const theme = html.match(/<html\b[^>]*\sdata-theme=["']([^"']*)["']/)?.[1]
  if (theme !== expectedTheme) {
    issues.push(
      block(
        "data-theme-mismatch",
        name,
        `<html data-theme="${theme ?? "(none)"}"> must be "${expectedTheme}" in ${name}.`
      )
    )
  }
  // \s (not \b) so `xml:lang=` / `data-lang=` never shadow the real lang.
  const lang = html.match(/<html\b[^>]*\slang=["']([^"']*)["']/)?.[1]
  if (lang !== expectedLang) {
    issues.push(
      block(
        "lang-mismatch",
        name,
        `<html lang="${lang ?? "(none)"}"> must match the design.md lang "${expectedLang}".`
      )
    )
  }
  if (!hasAttrValue(html, "href", TOKENS_CSS_HREF)) {
    issues.push(
      block(
        "missing-tokens-css",
        name,
        `${name} must load the shared runtime via <link rel="stylesheet" href="${TOKENS_CSS_HREF}"> (absolute path).`
      )
    )
  }
  const scriptSrcs = [
    ...html.matchAll(/<script\b[^>]*\ssrc=["']([^"']*)["'][^>]*>/gi),
  ]
  const iframeTag = scriptSrcs.find((m) => m[1] === IFRAME_JS_SRC)
  if (!iframeTag) {
    issues.push(
      block(
        "missing-iframe-js",
        name,
        `${name} must load <script src="${IFRAME_JS_SRC}" defer></script> for the height-messaging contract.`
      )
    )
  } else if (!/\bdefer\b/.test(iframeTag[0])) {
    issues.push(
      warn(
        "iframe-js-defer",
        name,
        `${name} loads iframe.js without \`defer\` — add it so the script never blocks parsing.`
      )
    )
  }
  for (const m of scriptSrcs) {
    if (m[1] !== IFRAME_JS_SRC) {
      issues.push(
        block(
          "foreign-script",
          name,
          `${name} loads a script other than the shared runtime: \`${m[1]}\`. Previews must stay self-contained (no frameworks, no per-slug runtime copies).`
        )
      )
    }
  }
  const surfaces = cssSurfaces(html)
  const hex = chromaticHexValues(surfaces)
  if (hex.length > 0) {
    issues.push(
      warn(
        "hex-colors-present",
        name,
        `${name} carries ${hex.length} chromatic hex value(s) (${hex.slice(0, 5).join(", ")}${hex.length > 5 ? ", …" : ""}) — brand colors must be the design.md OKLCH values.`
      )
    )
  }
  const rgba = chromaticRgbaValues(surfaces)
  if (rgba.length > 0) {
    issues.push(
      warn(
        "rgba-colors-present",
        name,
        `${name} carries ${rgba.length} chromatic rgb/rgba value(s) (${rgba.slice(0, 5).join(", ")}${rgba.length > 5 ? ", …" : ""}) — express chromatic colors in OKLCH (achromatic shadow alphas are fine).`
      )
    )
  }
  if (heroSrc && !hasAttrValue(html, "src", heroSrc)) {
    issues.push(
      block(
        "hero-logo-missing",
        name,
        `${name} must render the hero logo <img src="${heroSrc}"> (site-relative form, both themes).`
      )
    )
  }

  const scaleLabels = labelledTokenNames(html, typographyNames)
  const scaleTotal = uniqueTokenNameCount(typographyNames)
  const scaleShare = scaleTotal ? scaleLabels / scaleTotal : 0
  if (
    scaleLabels >= TYPE_SCALE_LABEL_FLOOR &&
    scaleShare >= TYPE_SCALE_LABEL_RATIO
  ) {
    issues.push(
      block(
        "type-scale-showcase",
        name,
        `${name} prints ${scaleLabels} of the design.md's ${scaleTotal} typography token names as text labels (${Math.round(scaleShare * 100)}% — limit is ${TYPE_SCALE_LABEL_RATIO * 100}% once ${TYPE_SCALE_LABEL_FLOOR} names appear) — rubric-preview.md forbids a standalone type-scale showcase; the documented scale lives in {slug}.tokens.json. Naming a few scales in component context is fine; enumerating the scale is not.`
      )
    )
  }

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

  // `block`, matching the sibling structural rules (missing-tokens-css,
  // missing-iframe-js, hero-logo-missing). .claude/agents/preview-html-author.md
  // carries the verbatim strip and its halt conditions, so the pipeline can
  // always satisfy its own Stage 9a2 gate and the fix is mechanical.
  if (!DISCLAIMER_PRESENT.test(html)) {
    issues.push(
      block(
        "missing-disclaimer-banner",
        name,
        `${name} must open <body> with <div class="${DISCLAIMER_CLASS}" role="note">…</div> — iframe.js cannot inject it into a standalone or redistributed copy.`
      )
    )
  } else {
    if (!DISCLAIMER_FIRST_CHILD.test(html)) {
      issues.push(
        block(
          "disclaimer-banner-misplaced",
          name,
          `${name} has a .${DISCLAIMER_CLASS} strip but it is not the first child of <body> — move it there so it lands in the first screen and in the hero crop a screenshot takes.`
        )
      )
    }
    // Every preview is held to the Korean wording: entries are Korean-only
    // (docs/adr/0001-korean-design-md-only.md), so there is no English strip
    // to exempt.
    const strip = html.match(DISCLAIMER_ELEMENT)?.[2] ?? ""
    const missing = [DISCLAIMER_NON_AFFILIATION, DISCLAIMER_DUMMY_DATA].filter(
      (phrase) => !strip.includes(phrase)
    )
    if (missing.length > 0) {
      // Separate rule from `missing-disclaimer-banner`, for the same reason
      // `disclaimer-banner-misplaced` is separate: "there is no strip" and
      // "the strip lost a sentence" are different fixes, and a consumer
      // filtering by rule name should not have to parse the message to tell
      // them apart.
      issues.push(
        block(
          "disclaimer-banner-incomplete",
          name,
          `${name} has a .${DISCLAIMER_CLASS} strip but is missing ${missing.map((p) => `"${p}"`).join(" and ")} — the non-affiliation and dummy-data sentences each carry a separate claim and both must survive edits.`
        )
      )
    }
  }

  const unlabelled = unlabelledGovernmentIdentifiers(html)
  if (unlabelled.length > 0) {
    issues.push(
      block(
        "government-identifier-unlabelled",
        name,
        `${name} renders ${unlabelled.length} government identifier(s) with no .${DUMMY_CAPTION_CLASS} dummy-data label anywhere under a shared ancestor — ${unlabelled.map((u) => `${u.what} in <${u.where}>`).join(", ")}. A standalone, indexable copy of this file would read as an official government page. Put the label inside the same container as the identifier (a label elsewhere in the document does not cover it), or mark a genuine attribution with class="${ATTRIBUTION_CLASS}".`
      )
    )
  }

  // `block`: `public/preview` carries no occurrence and the pipeline never
  // prescribes this phrase, so no author can emit it and then be unable to fix
  // itself against a Stage 9a2 block.
  //
  // No `.catalog-dummy` exemption, unlike the government-identifier rule above.
  // That rule asks "is this identifier labelled?", so a caption answers it. This
  // one asks something a label cannot answer: the phrase is wrong in a file this
  // catalog wrote *regardless* of how it is framed, because the reservation is
  // asserted in a brand's voice either way. The fix is to rewrite it, and the
  // message below says which way.
  if (RIGHTS_RESERVED.test(visibleText(html))) {
    issues.push(
      block(
        "rights-reserved-claim",
        name,
        `${name} contains "All rights reserved" — this catalog authored the markup, so a reservation of rights in a brand's voice cannot be accurate here. Name who publishes the design system instead.`
      )
    )
  }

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

  const scan = scanCss(styleContent(html))
  const invalidFontSites = [
    ...scan.invalidFontSites,
    ...inlineInvalidFonts(html),
  ]
  if (invalidFontSites.length > 0) {
    const list = [...new Set(invalidFontSites)].slice(0, 5).join(", ")
    issues.push(
      block(
        "font-shorthand-invalid",
        name,
        `${name} has ${invalidFontSites.length} invalid \`font\` shorthand declaration(s) — mixing a CSS-wide keyword (inherit/initial/unset/revert/revert-layer) with other values, or ending without a font-family — and the browser drops each whole declaration: ${list}. Write longhands instead (\`font-weight\` · \`font-size\` · \`line-height\` · \`font-family: inherit\`); a keyword alone (\`font: inherit\`) is fine.`
      )
    )
  }
  if (scan.bareOneFr > 0) {
    issues.push(
      warn(
        "bare-1fr",
        name,
        `${name} has ${scan.bareOneFr} bare \`1fr\` grid track(s) — prefer \`minmax(0, 1fr)\` so a wide child can't floor the track at min-content and overflow.`
      )
    )
  }
  if (scan.uncollapsedSelectors.length > 0) {
    const list = scan.uncollapsedSelectors.slice(0, 5).join(", ")
    issues.push(
      warn(
        "no-mobile-collapse",
        name,
        `${name} has multi-column grid(s) with no @media grid-template-columns redeclaration: ${list} — add a mobile collapse rule.`
      )
    )
  }
}

// ── entry point ──────────────────────────────────────────────────────────────

/** How many copied rules a finding names before it says "and N more". */
const DARK_COPY_NAMED = 3

/**
 * The dark sheet says only what dark changes (ADR 0015); a rule in it that
 * restates light is a finding. `darkSheetReport` decides what restating means.
 *
 * Only the merged layout is judged. A split pair's dark file is the whole page
 * and has to carry every structural rule itself, so there every rule would pair
 * as a copy. One download unit is how this file tells the two apart — the same
 * signal the size gate reads. A preview cannot leave this check by shipping as
 * a pair, because the catalogue ships none: `preview-dark-copy-corpus.test.ts`
 * fails on a slug in `public/preview/` that holds two files. A pair still
 * arrives here from staging (`--light` with `--dark`), and is not judged.
 *
 * A copy blocks, in every preview. One issue per document however many rules
 * there are: the finding is the sheet, not each rule in it.
 */
function checkDarkSheetCopy(
  input: PreviewValidationInput,
  issues: Array<ValidationIssue>
): void {
  const served = input.served
  if (served?.length !== 1) return
  const { name } = defined(served[0], "the served document")
  // Before the copies: a rule the pairing cannot read is not one it found
  // clean.
  const unread = unreadDarkScopes(input.lightRaw, input.darkRaw)
  if (unread.length > 0) {
    const rest = unread.length - DARK_COPY_NAMED
    issues.push(
      block(
        "dark-scope-unread",
        name,
        `${unread.length} dark rule(s) are written where the copy check cannot read them — ` +
          `${unread.slice(0, DARK_COPY_NAMED).join("; ")}${rest > 0 ? ` and ${rest} more` : ""}. ` +
          'Write each dark rule flat, with the scope as a leading [data-theme="dark"] on its own selector (data-theme sits on the root element): ' +
          '[data-theme="dark"] .btn, not :is([data-theme="dark"]) .btn or body[data-theme="dark"] .btn, not a rule nested inside another rule, and not a rule under an at-rule that names the theme. ' +
          "A dark rule is read against the light rule with the same selector, and one written any other way pairs with nothing — a copied rule behind it would not be found. " +
          "A rule meant for light only needs no scope: light is what is written bare, and the dark rule overrides it. " +
          "data-theme is the page's theme switch and nothing else: a demo element that needs an attribute of its own (a theme picker's option) takes another name."
      )
    )
  }
  const { copies } = darkSheetReport(input.lightRaw, input.darkRaw)
  if (copies.length === 0) return
  // Joined with a semicolon: a selector list carries commas of its own.
  const named = copies.slice(0, DARK_COPY_NAMED).join("; ")
  const rest = copies.length - DARK_COPY_NAMED
  const what =
    `the [data-theme="dark"] sheet restates ${copies.length} light ` +
    `rule(s) — ${named}${rest > 0 ? ` and ${rest} more` : ""}. `
  const remedy =
    "The dark sheet says only what dark changes: move each colour that " +
    'differs into a custom property redefined under [data-theme="dark"], ' +
    "keep a colour-property rule only where a token cannot carry the " +
    "change, and let the rest go. Do not delete on sight — the dark scope " +
    "outranks light rules a same-valued copy would otherwise lose to, so " +
    "open the preview in dark before and after, at every width and with " +
    "hover, press and focus, and check that nothing moved."
  issues.push(block("dark-sheet-copy", name, what + remedy))
}

/**
 * Whether a preview document loads every address the design.md records under a font
 * address key (a `fonts:` stack name plus `-src`), in any way a browser takes
 * it: a stylesheet or fetched-ahead `<link>`, an `@import`, an `@font-face`
 * `src`, or the same in a sheet on this site the document links (the shared base
 * sheet), as `pageFontUrls` reads them.
 * An @import below another rule does not count, since a browser ignores it.
 * An address left out leaves its face to fall back to the next family in its
 * stack without a word, so it blocks. Where this check cannot tell (a recorded
 * address that does not name another server), it warns under another rule,
 * since no edit to the preview might answer a block. A load `readFontLoads`
 * cannot read is warned there.
 */
function checkFontSrcsLoaded(
  name: string,
  found: PageFontLoads,
  fontSrcs: ReadonlyArray<FontSrc>,
  issues: Array<ValidationIssue>
): void {
  const loaded = new Set(found.loaded)
  const late = new Set(found.lateImports)
  for (const address of found.unparsed) {
    issues.push(
      warn(
        "font-load-unreadable",
        name,
        `${name} asks for a style sheet at an address that does not parse as a URL (${address}), so a browser loads nothing from it. Fix the address or remove the line.`
      )
    )
  }
  for (const { key, address } of fontSrcs) {
    if (loaded.has(address)) continue
    // `loaded` holds only addresses on another server.
    if (!leavesSite(address)) {
      issues.push(
        warn(
          "font-load-unreadable",
          name,
          `the design.md's \`${key}\` address (${address}) cannot be read as an address on another server, and this check compares only those, so it cannot tell whether ${name} loads it. Check it by hand, or record in the design.md the full https:// address the face loads from.`
        )
      )
      continue
    }
    issues.push(
      block(
        "font-display-link-missing",
        name,
        late.has(address)
          ? `${name} names the design.md's \`${key}\` address (${address}) only in an @import written after another rule, and a browser ignores an @import there, so the face that loads from it will silently fall back to the next family in its stack. Move the @import to the top of its sheet, behind nothing but @charset, an @layer with no block and other @imports.`
          : `${name} does not load the design.md's \`${key}\` address (${address}) — the face that loads from it will silently fall back to the next family in its stack. Load it from <head> as written, where both themes keep it: a stylesheet <link>, an @import, or an @font-face src for a font file. A <link> or <style> inside a <template>, or in what a dark variant swaps out, does not count.`
      )
    )
  }
}

/**
 * What a preview document loads its fonts from, as `pageFontUrls` reads it, or
 * undefined (with a warning) when the document loads them in a way that
 * cannot be read. The two font checks share this one reading, so what the
 * first counts as loaded is what the second counts as loaded.
 */
function readFontLoads(
  name: string,
  html: string,
  fontSrcs: ReadonlyArray<FontSrc>,
  readSheet: PreviewValidationInput["readSheet"],
  issues: Array<ValidationIssue>
): PageFontLoads | undefined {
  try {
    return pageFontUrls(html, readSheet ?? (() => undefined))
  } catch (e) {
    if (!(e instanceof UnreadableStylesheetError)) throw e
    const asked =
      fontSrcs.length > 0
        ? `whether the design.md's font address keys' addresses (${fontSrcs.map((s) => s.key).join(", ")}) are loaded, or whether it loads an address the design.md does not record`
        : "whether it loads an address the design.md does not record"
    issues.push(
      warn(
        "font-load-unreadable",
        name,
        `${name} loads its fonts in a way this check cannot read, so it cannot tell ${asked}: ${e.message}`
      )
    )
    return undefined
  }
}

/**
 * The sheet every preview links, read as a page of its own: what it loads for
 * every preview is the shared base face, which no design.md has to record.
 */
const SHARED_BASE_PAGE = `<link rel="stylesheet" href="${TOKENS_CSS_HREF}">`

/**
 * Whether every address a preview loads its fonts from is one the design.md
 * records: under a font address key (a `<stack>-src`), or written whole in its
 * `## Typography` section, where a face with one file per weight lists the
 * other weights. The reverse of `checkFontSrcsLoaded`.
 * An address the design.md leaves out is a face the
 * page loads and the document never says the brand uses, and nothing else
 * reports it: the other direction passes while the preview keeps loading what
 * the design.md dropped.
 *
 * Read as `checkFontSrcsLoaded` reads, except that a load only one theme
 * makes (a `<link>` in a dark variant) is judged, and an @import below another
 * rule, which a browser ignores, is not.
 * What the shared base sheet loads is left out, since every preview links it.
 * `known` holds addresses allowed to stay unrecorded (`UNLISTED_FONT_LOADS`),
 * and one of those that is not a finding any more (not loaded, or recorded
 * now) is itself blocked, so the register shrinks with the gap. A pair of
 * documents is judged as one: an address either half loads is a finding, and a
 * known address only has to be found in one of them.
 */
function checkFontLoadsRecorded(
  reads: ReadonlyArray<{ name: string; found: PageFontLoads }>,
  fontSrcs: ReadonlyArray<FontSrc>,
  typography: string,
  known: ReadonlyArray<string> | undefined,
  readEveryDocument: boolean,
  readSheet: PreviewValidationInput["readSheet"],
  issues: Array<ValidationIssue>
): void {
  const recorded = new Set(fontSrcs.map((s) => s.address))
  // A shared sheet this check cannot read leaves nothing to excuse; the
  // documents' own read warns about it.
  let shared = new Set<string>()
  try {
    shared = new Set(
      pageFontUrls(SHARED_BASE_PAGE, readSheet ?? (() => undefined)).loaded
    )
  } catch (e) {
    if (!(e instanceof UnreadableStylesheetError)) throw e
  }
  const allowed = new Set(known)
  // No register means a draft in staging: the author may not edit the register,
  // so a load it cannot clear stays a warning until the preview is placed.
  const report = known === undefined ? warn : block
  const unrecorded = new Set<string>()
  for (const { name, found } of reads) {
    // Any theme's load counts here, unlike the other check: switching the
    // theme loads what a variant names.
    for (const address of [...found.loaded, ...found.oneThemeOnly]) {
      if (recorded.has(address) || shared.has(address)) continue
      if (writesAddress(typography, address)) continue
      unrecorded.add(address)
      if (allowed.has(address)) continue
      issues.push(
        report(
          "font-load-unlisted",
          name,
          `${name} loads ${address}, which neither a font address key in the design.md nor its ## Typography section records. Decide which of three it is. ` +
            "A face the brand uses and the design.md should say: record the address in the design.md, as the `-src` of the stack that names its family, or, for another weight file of a face the `-src` already records, by its full address in the ## Typography section. " +
            "A face the design.md names but records no address for (a proprietary face from the brand's own server, or a substitute for one): keep the load, add the address to this preview's line in " +
            `${UNLISTED_FONT_LOADS_FILE}, and say in the PR which face it is and why the design.md records no address. ` +
            "A face the design.md does not say the brand uses (a family it dropped, or one left behind): take the load out of the preview, with the @font-face or family name that only it feeds, and its row out of NOTICE's external font list. " +
            "Do not add a key you cannot source."
        )
      )
    }
  }
  // A document that could not be read says nothing about what it loads.
  for (const address of readEveryDocument ? (known ?? []) : []) {
    if (unrecorded.has(address)) continue
    issues.push(
      block(
        "font-load-register-stale",
        "design.md",
        `${UNLISTED_FONT_LOADS_FILE} lists ${address} for this preview, but it does not load it unrecorded: either the preview does not load it, or the design.md records it. Delete that line from the register.`
      )
    )
  }
}

/**
 * The selectors a sheet writes anywhere but as a rule's own selector, each
 * once: the prelude of every `@scope` in the sheets (its root and its
 * `to (…)` limit are selectors), and the selector of every rule nested in
 * another rule's body, at any depth. `walkCssRules` hands a rule's body over
 * unopened and keeps an at-rule's prelude apart from the rules under it, so a
 * name written in either place reaches no reader of `selector`.
 *
 * The preludes are read off the sheets' text, comments out, and not off the
 * rules: an `@scope` that holds declarations and no rule styles its root
 * (`@scope (.a) { padding: 0 }`), and the walk makes no rule of it. An empty
 * one is read the same and styles nothing; it has no reason to be there.
 */
function selectorsElsewhere(
  css: string,
  rules: ReadonlyArray<CssRule>
): Array<string> {
  const found = new Set<string>()
  // A string is blanked so that a brace or a semicolon in one does not end
  // the prelude, and the prelude is taken as written.
  for (const m of withoutStrings(css).matchAll(/@scope\b[^{};]*/gi))
    found.add(css.slice(m.index, m.index + m[0].length).trim())
  const read = (rule: CssRule): void => {
    if (!holdsNestedBlock(rule.declarations)) return
    const nested: Array<CssRule> = []
    walkCssRules(rule.declarations, false, { text: "", key: "" }, nested, [])
    for (const inner of nested) {
      found.add(inner.selector)
      read(inner)
    }
  }
  rules.forEach(read)
  return [...found]
}

/**
 * The preview standard (ADR 0015), held to what a browser downloads: the one
 * served document, not the two halves dealt out of it. A split pair is two
 * downloads, and a finding both of them carry is reported once.
 *
 * The rules themselves, and what they leave to the review rubric, are in
 * `preview-standard.ts`. This only decides how much a finding weighs.
 */
function checkStandard(
  input: PreviewValidationInput,
  issues: Array<ValidationIssue>
): void {
  const seen = new Set<string>()
  for (const doc of input.served ?? [
    { name: "the light half", html: input.lightRaw },
    { name: "the dark half", html: input.darkRaw },
  ]) {
    const { rules } = readSheets(doc.html)
    const found = previewStandardProblems({
      html: doc.html,
      selectors: rules.map((rule) => rule.selector),
      selectorsElsewhere: selectorsElsewhere(
        stripCssComments(styleContent(doc.html)),
        rules
      ),
    })
    for (const problem of found) {
      const key = `${problem.rule} ${problem.fix}`
      if (seen.has(key)) continue
      seen.add(key)
      issues.push({
        severity: problem.advisory ? "warn" : "block",
        rule: problem.rule,
        section: doc.name,
        fix: problem.fix,
      })
    }
  }
}

export function validatePreviewPair(
  input: PreviewValidationInput
): PreviewValidationResult {
  const issues: Array<ValidationIssue> = []

  let expectedLang = "ko"
  let mdLogo: string | undefined
  let colorValues: Array<string> = []
  let typographyNames: Array<string> = []
  let fontSrcs: Array<FontSrc> = []
  let typography = ""
  let designMdRead = false
  try {
    const doc = buildDoc(`/services/${input.slug}.md`, input.designMdRaw)
    expectedLang = doc.frontmatter.lang
    mdLogo = doc.frontmatter.logo
    const tokens = extractTokensFromMarkdown(doc.raw)
    // The palette only: a role reference row (`ref`) carries a palette value it
    // shares, and counting it would scale the metric with the role layer.
    colorValues = tokens.colors
      .filter((c) => c.ref === undefined)
      .map((c) => c.value)
    typographyNames = tokens.typography.map((t) => t.name)
    fontSrcs = findFontSrcs(doc.raw)
    typography = typographySection(doc.raw)
    designMdRead = true
  } catch (e) {
    issues.push(
      block(
        "design-md-unreadable",
        "design.md",
        e instanceof ColorRefError
          ? `The paired design.md parses, but a \`colors:\` reference row does not end at a colour: ${e.message}.`
          : `The paired design.md failed to parse: ${e instanceof Error ? e.message : String(e)}`
      )
    )
  }

  const heroSrc = input.expectedWordmarkSrc ?? input.expectedLogoSrc

  checkFile(
    "the light half",
    input.lightRaw,
    "light",
    expectedLang,
    heroSrc,
    typographyNames,
    issues
  )
  checkFile(
    "the dark half",
    input.darkRaw,
    "dark",
    expectedLang,
    heroSrc,
    typographyNames,
    issues
  )

  // Sizes, the reduced-motion block and stray braces are per download, not per
  // theme — see `checkServedSize`, `checkReducedMotion` and `checkStrayBraces`.
  // The fallback treats each half as its own file, which is what the split
  // layout is and what every fixture that omits `served` means.
  const served = input.served ?? [
    { name: "the light half", html: input.lightRaw, bytes: input.lightBytes },
    { name: "the dark half", html: input.darkRaw, bytes: input.darkBytes },
  ]
  for (const doc of served) {
    checkServedSize(doc, issues)
    checkReducedMotion(doc, issues)
    checkStrayBraces(doc, issues)
  }
  checkVariantAnchors(input, issues)
  checkStandard(input, issues)

  // CI bulk mode has no orchestrator-resolved logo paths; fall back to a soft
  // "renders any /logos/ image" check driven by the design.md frontmatter.
  if (!heroSrc && mdLogo) {
    for (const [name, html] of [
      ["the light half", input.lightRaw],
      ["the dark half", input.darkRaw],
    ] as const) {
      if (!/<img\b[^>]*\ssrc=["']\/logos\//.test(html)) {
        issues.push(
          warn(
            "logo-img-missing",
            name,
            `${name} renders no /logos/* image although the design.md frontmatter declares a logo — the hero should carry the brand mark.`
          )
        )
      }
    }
  }

  // Fonts are per download too: a merged file is one page to the browser.
  const fontReads: Array<{ name: string; found: PageFontLoads }> = []
  for (const { name, html } of served) {
    const found = readFontLoads(name, html, fontSrcs, input.readSheet, issues)
    if (found === undefined) continue
    fontReads.push({ name, found })
    if (fontSrcs.length > 0) checkFontSrcsLoaded(name, found, fontSrcs, issues)
  }
  // A design.md that could not be read records nothing, so judging against it
  // would block an address it does record; `design-md-unreadable` already blocks.
  if (designMdRead)
    checkFontLoadsRecorded(
      fontReads,
      fontSrcs,
      typography,
      input.knownUnlistedFontLoads,
      fontReads.length === served.length,
      input.readSheet,
      issues
    )

  // Compare styles after stripping comments and collapsing whitespace — a
  // dark file that differs only by a `/* dark */` comment is still a copy.
  //
  // Whitespace AROUND the structural punctuation goes too, and that is not
  // cosmetic tidying. The catalogue's dark sheets keep the spacing of the
  // converter that merged them (`prelude + " {"`, a selector list joined with
  // `", "`, rules with "\n"), and their light twins keep the author's own bytes,
  // so a dark sheet copied verbatim from light would still differ here by
  // spacing alone. `preview-halves.test.ts` pins that spacing with the
  // converter's captured output. `src/lib/preview-halves.ts` takes the scope
  // prefix back off but cannot put those bytes back, so the comparison meets
  // the spacing on a canonical form instead. Nothing is lost by it: two sheets
  // that agree once brace and comma spacing is normalised ARE the same sheet.
  //
  // The two spellings of the theme root are folded together for the same
  // reason. The merge replaced a leading `:root` with the attribute and left an
  // author's own `[data-theme="dark"]` alone, so the merged file does not record
  // which was which, and the deal-out guesses `:root`. A dark sheet carrying a
  // `:root` block AND a `[data-theme="dark"]` one (codeit's) comes back as two
  // `:root` blocks while light keeps one of each, and without the fold the copy
  // goes unseen. Folding asks the question in the vocabulary that survived the
  // merge, on both sides equally.
  //
  // Neither normalisation can invent a match: a pair that agrees only after
  // whitespace and root-scope spelling are folded is a copy.
  //
  // The fold does not ask which layout it was handed, and that is deliberate
  // rather than an oversight to guard later. A split `dark.html` whose rules
  // differ from `light.html` only in spelling the root as the attribute is a
  // copy under a new scope, which is the thing this rule exists to name — so
  // reading both spellings as one is the right answer for a pair too, not a
  // merged-only shortcut. A pair reaches here from staging mode, where an
  // author may hand over two files.
  //
  // The fold is textual, and it does not always leave valid CSS behind: an
  // attribute compounded onto an element (`html[data-theme="dark"]`) comes out
  // as `html:root`. That is harmless HERE and only here — both sides get the
  // identical rewrite and the result is never parsed, only compared for
  // equality. Anything that reuses this to reason about selectors, rather than
  // to test two strings for sameness, needs a real parser instead.
  const normalizeStyle = (css: string): string =>
    stripCssComments(css)
      .replace(/\s+/g, " ")
      .replace(/\s*([{};,])\s*/g, "$1")
      .replace(/\[data-theme="dark"\]/g, ":root")
      .trim()
  const lightStyle = normalizeStyle(styleContent(input.lightRaw))
  const darkStyle = normalizeStyle(styleContent(input.darkRaw))
  if (lightStyle !== "" && lightStyle === darkStyle) {
    issues.push(
      warn(
        "identical-style-blocks",
        "pair",
        // Named by scope rather than by file for the reason given above
        // `checkFile`, and here the scope is also the more accurate word: the
        // two sides being compared are the `:root` rules and the
        // `[data-theme="dark"]` rules of one `preview.html`, folded to a common
        // spelling by `normalizeStyle` just above.
        'the :root scope and the [data-theme="dark"] scope carry the same <style> rules — dark must be a considered adaptation (surface hue, primary lightness shift), not a copy.'
      )
    )
  }

  checkDarkSheetCopy(input, issues)

  return {
    issues,
    passed: !issues.some((i) => i.severity === "block"),
    metrics: {
      light: coverage(input.lightRaw, colorValues),
      dark: coverage(input.darkRaw, colorValues),
    },
  }
}
