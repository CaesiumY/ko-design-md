import { effectiveRole, isImageRole } from "./aria-role"
import { defined } from "./defined"
import { isBlankText, startTagsOf, walkHtml } from "./html-walk"
import {
  ATTRIBUTION_CLASS,
  DISCLAIMER_CLASS,
  FRAME_CSS_HREF,
  IFRAME_JS_SRC,
} from "./preview-marks"
import { SCREENS_ZONE, TITLED_ZONES } from "./preview-zones"
import { splitSelectorList, withoutStrings } from "./selector-text"
import type { StartTag } from "./html-walk"
import type { TitledZone } from "./preview-zones"

// The preview standard (ADR 0015) as far as a machine can hold a preview to
// it: the frame's markup and stylesheet (ADR 0017) and the order and names of
// the zones. It reads the served document's text. The one thing it asks of
// rendered styles, which hidden input has neither the mark nor a focus rule of
// its own, its caller hands it (`preview-focus-floor.ts`). Like the validator
// it serves (`preview-validator.ts`, which calls this and decides whether a
// finding blocks or warns), it has no dependency beyond the shared HTML walk.
//
// What it does not ask, because the answer is a reading of the entry's
// DESIGN.md and not of the preview: whether a zone that is absent was right to
// be left out, whether a component sits in the zone its use belongs to, and
// whether the hover, press and focus responses the DESIGN.md defines are
// there. The review rubric asks those.
//
// What it reads past, with no claim to have it all:
//
// - Markup inside `<template>`. The dark half of a cell (a label, a logo) is
//   written there, and the shared walk does not open it. So no check that
//   walks the body sees in there: not the zones and cells, not a frame class
//   or a `style` on a frame element, not a frame element out of its place,
//   not a toggle group. Three checks read
//   every start tag of the document and so do look in there: the class and id
//   names written in a template are collected for the unused-rule check, and
//   a `<script>` in one is counted as a script of the preview's own, since it
//   runs once the template's content is put in the page. A frame link in one
//   is not counted: until then it loads nothing.
// - A `<template>` inside a `<template>`. The shared walk ends a template at
//   the first `</template>` it meets, so what is written after the inner one
//   closes, still inside the outer one, is walked as if it stood on the page.
//   The three checks that read start tags count the templates they are in.
// - `<noscript>`. Those three checks take what it holds for text, as a page
//   that runs scripts does, and a preview runs the shared script. The shared
//   walk opens it as an element.
// - An HTML comment closed the short way. The shared walk ends a comment at
//   `-->` and nowhere else, so it reads on past `<!-->`, `<!--->` and `--!>`,
//   where a browser closes it, and what stands between there and the next
//   `-->` is seen by no check that walks the body. The three checks that read
//   start tags close a comment where a browser does.
// - What a browser takes for a comment and closes at the first `>`: `<!` that
//   opens no `<!--`, `<?`, and `</` with no letter after it. The shared walk
//   skips a quoted `>` there as it does in a tag, so what stands between the
//   first `>` and the next one outside quotes is seen by no check that walks
//   the body. The three checks that read start tags close it at the first `>`.
// - A style rule that reaches the frame without naming it, by a part of a
//   name, or by a name spelt with a backslash (`frameNamesIn` says what it
//   takes as naming the frame).
// - What the reading of start tags itself reads past (`startTagsOf` in
//   `html-walk.ts` says what): a quote character in an unquoted attribute
//   value, and a `<title>`, `<style>` or `<script>` inside an `<svg>`.
// - What stands beside the page and is not rendered: a `<template>` that is no
//   dark variant, a `<script>`, a `<style>`. The check of what stands outside
//   the page passes them by; a script of the preview's own is stopped by its
//   own check. A dark variant (`<template data-theme-variant>`) is stopped
//   there, whatever it holds: the shared script renders it in the dark theme.
// - Text written straight in a cell, in no element. What a cell carries
//   beside its label and its stage is not decided (ADR 0015).
// - An `<h1>` outside the hero. The hero is held to exactly one; whether a
//   screen reproduction may carry one of its own is not decided (ADR 0015).
// - A script of the preview's own written some other way than a `<script>`
//   element, an inline event handler or a `javascript:` address on a tag: an
//   address spelt with a character reference (`isScriptAddress`), and a
//   document that an `<iframe>`, an `<embed>` or an `<object>` brings in
//   (`srcdoc`, a `data:` address).
// - What the disclaimer strip holds. The check of what stands outside the
//   page passes the strip by whole; the older disclaimer rule reads its
//   sentences, and nothing reads what else is put in it.
// - Whether the frame's stylesheet loads. A `<link rel="stylesheet">` with
//   the frame's address is counted where a browser makes an element of it,
//   and not fetched: one a `media` attribute switches off, or one the address
//   of which the server does not answer, still counts.
// - A style rule that selects nothing for a reason other than a class or an id
//   no element carries (`unusedRules` says what it takes as selecting).

/**
 * Every rule id this module reports. The skill's documents must not quote a
 * validator rule id (`design-md-skill-machine-gate.test.ts` reads this list).
 */
export const STANDARD_RULES = [
  "standard-frame-link",
  "standard-own-script",
  "standard-frame-selector",
  "standard-page",
  "standard-outside-page",
  "standard-hero",
  "standard-foot",
  "standard-zone-shape",
  "standard-zone-unknown",
  "standard-zone-duplicate",
  "standard-zone-missing",
  "standard-screens",
  "standard-zone-order",
  "standard-zone-title",
  "standard-zone-empty",
  "standard-cell-shape",
  "standard-cell-label",
  "standard-cell-stage",
  "standard-frame-class",
  "standard-toggle",
  "standard-choice-group",
  "standard-focus-floor",
  "standard-unused-rule",
  "standard-inline-style-repeat",
] as const

export type StandardRule = (typeof STANDARD_RULES)[number]

export interface StandardProblem {
  rule: StandardRule
  /** What is wrong and where, then how to fix it. */
  fix: string
  /** Never more than a warning. */
  advisory?: true
}

/** One served preview document, as the standard reads it. */
export interface StandardDocument {
  html: string
  /**
   * The selector list of every style rule in the document's `<style>` sheets,
   * at-rule blocks opened: the validator's CSS reader has them already, and
   * this module does not read CSS a second way.
   */
  selectors: ReadonlyArray<string>
  /**
   * The selectors the sheets write anywhere else: the prelude of each
   * `@scope`, and the selector of each rule nested in another rule's body.
   * Read for the frame's names only. A rule nested in another is not held to
   * selecting something, and no real preview has one.
   */
  selectorsElsewhere?: ReadonlyArray<string>
  /**
   * The hidden checkboxes and radios with neither the mark nor a focus rule of
   * their own, as `unringedInputs` (`preview-focus-floor.ts`) names them.
   * Read from the rendered document by the caller: which input is hidden is
   * in the CSS.
   */
  unringedInputs: ReadonlyArray<string>
}

/** One element of `<body>`, with the children the shared walk does not keep. */
interface El {
  tag: string
  attrs: ReadonlyMap<string, string>
  classes: ReadonlyArray<string>
  children: Array<El>
  /** Text written directly in this element, raw. */
  text: string
}

const PAGE_CLASS = "pv-page"
const HERO_CLASS = "pv-hero"
const ZONE_CLASS = "pv-zone"
const ZONE_TITLE_CLASS = "pv-zone-title"
const CELLS_CLASS = "pv-cells"
const CELL_CLASS = "pv-cell"
const CELL_WIDE_CLASS = "pv-cell--wide"
const LABEL_CLASS = "pv-label"
const STAGE_CLASS = "pv-stage"
const STAGE_STACK_CLASS = "pv-stage--stack"
const FOOT_CLASS = "pv-foot"
const ZONE_ATTR = "data-pv-zone"

const TOGGLE_ATTR = "data-pv-toggle"
const OPTION_ATTR = "data-pv-option"

/**
 * The states the shared script moves when one of a set is chosen. The script
 * (`public/preview/_runtime/iframe.js`) keeps its own copy, being a file no
 * module can import; `preview-runtime.test.ts` holds the two together.
 */
export const TOGGLE_STATES: ReadonlyArray<string> = [
  "aria-selected",
  "aria-pressed",
  "aria-checked",
]

/**
 * The roles of a group that chooses one of a set. A radio group of real
 * radio buttons is one a press already moves, with no script (ADR 0015); one
 * of anything else needs the shared script.
 */
const CHOICE_ROLES = new Set(["tablist", "radiogroup"])

/**
 * The words that name a tab or a segment, read as a whole class word or as a
 * part of one between hyphens and underscores (`tabs`, `tab-item`,
 * `seg_btn`), and the roles that do. How a group of radio buttons is drawn is
 * in its CSS, which this module does not read: the name it is given stands in
 * for its shape.
 */
const TAB_OR_SEGMENT_WORDS = new Set([
  "tab",
  "tabs",
  "tabbar",
  "seg",
  "segment",
  "segmented",
])
const TAB_ROLES = new Set(["tab", "tablist"])
/**
 * The words that make a class name what a tab shows rather than the tab bar
 * (`tab-panel`, `tab_content`): a class with one of them names no tab.
 */
const TAB_PANEL_WORDS = new Set(["panel", "panels", "pane", "content"])

const namesTabOrSegment = (el: El): boolean =>
  TAB_ROLES.has(effectiveRole(el.attrs.get("role")) ?? "") ||
  el.classes.some((c) => {
    const parts = c.toLowerCase().split(/[-_]+/)
    return (
      parts.some((part) => TAB_OR_SEGMENT_WORDS.has(part)) &&
      !parts.some((part) => TAB_PANEL_WORDS.has(part))
    )
  })

/**
 * The attribute an entry puts on the element it draws in place of a hidden
 * checkbox or radio, right after the input. The frame rings that element when
 * the input has keyboard focus (`public/preview/_runtime/frame.css`), at no
 * weight, so a focus style the DESIGN.md defines wins.
 */
export const FOCUS_MARK_ATTR = "data-pv-mark"

/**
 * The value an entry gives that attribute when a checkbox that is no switch is
 * drawn as a filled dot. Under forced colours the frame fills the background of
 * a dot and not of a tick, and the input's kind alone says tick there.
 */
const FOCUS_MARK_DOT = "dot"

/** The frame's selector for that ring. `preview-frame.test.ts` holds it. */
export const FOCUS_MARK_SELECTOR = `:where(input:focus-visible + [${FOCUS_MARK_ATTR}])`

/** What marks a name as the frame's: every class it has starts with this. */
const FRAME_PREFIX = "pv-"

/**
 * Every class the frame's stylesheet styles. `preview-frame.test.ts` holds
 * this to `public/preview/_runtime/frame.css`, both ways.
 */
export const FRAME_CLASSES: ReadonlyArray<string> = [
  PAGE_CLASS,
  HERO_CLASS,
  ZONE_CLASS,
  ZONE_TITLE_CLASS,
  CELLS_CLASS,
  CELL_CLASS,
  CELL_WIDE_CLASS,
  LABEL_CLASS,
  STAGE_CLASS,
  STAGE_STACK_CLASS,
  FOOT_CLASS,
]

/**
 * Where each element of the frame stands and what element it is: the class
 * its parent carries (`null` for the page, whose parent is `<body>`), and its
 * tag. A variant stands where the class it varies does and has no tag of its
 * own.
 */
const FRAME_HOMES: ReadonlyMap<
  string,
  { under: string | null; tag: string | null }
> = new Map([
  [PAGE_CLASS, { under: null, tag: "main" }],
  [HERO_CLASS, { under: PAGE_CLASS, tag: "header" }],
  [ZONE_CLASS, { under: PAGE_CLASS, tag: "section" }],
  [FOOT_CLASS, { under: PAGE_CLASS, tag: "footer" }],
  [ZONE_TITLE_CLASS, { under: ZONE_CLASS, tag: "h2" }],
  [CELLS_CLASS, { under: ZONE_CLASS, tag: "div" }],
  [CELL_CLASS, { under: CELLS_CLASS, tag: "div" }],
  [CELL_WIDE_CLASS, { under: CELLS_CLASS, tag: null }],
  [LABEL_CLASS, { under: CELL_CLASS, tag: "p" }],
  [STAGE_CLASS, { under: CELL_CLASS, tag: "div" }],
  [STAGE_STACK_CLASS, { under: CELL_CLASS, tag: null }],
])

/** `FRAME_HOMES` as a finding says it. */
const FRAME_PLACES = `The frame's elements stand in one place each: <main class="${PAGE_CLASS}"> straight in <body>; <header class="${HERO_CLASS}">, <section class="${ZONE_CLASS}"> and <footer class="${FOOT_CLASS}"> straight in ${PAGE_CLASS}; <h2 class="${ZONE_TITLE_CLASS}"> and <div class="${CELLS_CLASS}"> straight in a ${ZONE_CLASS}; <div class="${CELL_CLASS}"> straight in ${CELLS_CLASS}; <p class="${LABEL_CLASS}"> and <div class="${STAGE_CLASS}"> straight in a ${CELL_CLASS}.`

/**
 * The frame's elements that wrap more than one cell. Any rule that asks
 * whether two things share a container reads past these: every cell of a
 * preview shares them (the validator's government-identifier rule does).
 */
export const FRAME_WRAPPER_CLASSES: ReadonlyArray<string> = [
  PAGE_CLASS,
  ZONE_CLASS,
  CELLS_CLASS,
]

/** Content a browser does not render, so it is no text of the element's. */
const UNRENDERED = new Set(["template", "script", "style"])

/** How many offenders a finding names before it only counts the rest. */
const NAMES_IN_A_FINDING = 3

/**
 * How many elements may carry the same `style` before it is a repeat. Two is
 * how a pair is written (a name beside its value); the third is a pattern, and
 * a pattern is a class.
 */
export const INLINE_STYLE_REPEAT_LIMIT = 3

function classesOf(attrs: ReadonlyMap<string, string>): Array<string> {
  return (attrs.get("class") ?? "").split(/\s+/).filter((c) => c !== "")
}

/**
 * The element children of `<body>`, each with its subtree, and the text
 * written straight in `<body>`, raw.
 */
function bodyTree(html: string): { roots: Array<El>; text: string } {
  const roots: Array<El> = []
  let text = ""
  walkHtml<El>(html, {
    init: (node) => ({
      tag: node.tag,
      attrs: node.attrs,
      classes: classesOf(node.attrs),
      children: [],
      text: "",
    }),
    onOpen: (node) => {
      if (node.parent === null) roots.push(node.data)
      else node.parent.data.children.push(node.data)
    },
    onText: (top, raw) => {
      if (top === null) text += raw
      else top.data.text += raw
    },
  })
  return { roots, text }
}

/** How much of a stray text a finding quotes. */
const TEXT_IN_A_FINDING = 40

/**
 * Text written straight in an element of the frame's, quoted for a finding,
 * or null when there is none. The frame's wrappers hold elements of the frame
 * and nothing else, so text straight in one sits in no cell and under no
 * label. An entity that renders as space is no text (`isBlankText`).
 */
function strayText(raw: string): string | null {
  if (isBlankText(raw)) return null
  const said = raw.replace(/\s+/g, " ").trim()
  return said.length > TEXT_IN_A_FINDING
    ? `"${said.slice(0, TEXT_IN_A_FINDING)}…"`
    : `"${said}"`
}

const is = (el: El, tag: string, cls: string): boolean =>
  el.tag === tag && el.classes.includes(cls)

/** The text an element shows, its descendants' included, as one line. */
function shownText(el: El): string {
  if (UNRENDERED.has(el.tag)) return ""
  return [el.text, ...el.children.map(shownText)]
    .join(" ")
    .replace(/\s+/g, " ")
    .trim()
}

/**
 * Marks a `<template>` as the dark side of what stands in front of it. The
 * shared script (`public/preview/_runtime/iframe.js`) reads it.
 */
const VARIANT_ATTR = "data-theme-variant"

/** What SVG keeps for a `<use>` to call and draws nowhere by itself. */
const SVG_KEPT = new Set(["defs", "symbol"])

/**
 * Whether an `<svg>` is an icon sprite: it holds definitions and symbols and
 * nothing else, so it draws nothing where it stands. Read from the markup
 * alone. A size of zero or a `hidden` is not asked for, and an `<svg>` that
 * draws and that the entry's CSS hides is not taken for one.
 */
function isIconSprite(el: El): boolean {
  return (
    el.tag === "svg" &&
    isBlankText(el.text) &&
    el.children.every((child) => SVG_KEPT.has(child.tag))
  )
}

/** Whether a browser draws anything for this element: an element or text. */
function rendersSomething(el: El): boolean {
  if (!isBlankText(el.text)) return true
  return el.children.some((child) => !UNRENDERED.has(child.tag))
}

const isRadio = (el: El): boolean =>
  el.tag === "input" && (el.attrs.get("type") ?? "").toLowerCase() === "radio"

function holdsRadio(el: El): boolean {
  return el.children.some((child) => isRadio(child) || holdsRadio(child))
}

function count(el: El, tag: string): number {
  return el.children.reduce(
    (n, child) => n + (child.tag === tag ? 1 : 0) + count(child, tag),
    0
  )
}

function everyElement(roots: ReadonlyArray<El>, visit: (el: El) => void): void {
  for (const el of roots) {
    visit(el)
    everyElement(el.children, visit)
  }
}

const describe = (el: El): string =>
  `<${el.tag}${el.classes.length > 0 ? ` class="${el.classes.join(" ")}"` : ""}>`

export function firstFew(all: ReadonlyArray<string>): string {
  const more = all.length - NAMES_IN_A_FINDING
  return `${all.slice(0, NAMES_IN_A_FINDING).join(", ")}${more > 0 ? ` and ${more} more` : ""}`
}

const firstFewQuoted = (all: ReadonlyArray<string>): string =>
  firstFew(all.map((one) => `\`${one}\``))

const zoneIds = (): string => TITLED_ZONES.map((zone) => zone.id).join(", ")

/** The id of a zone's title, which the zone's `aria-labelledby` names. */
const titleId = (zoneId: string): string => `${FRAME_PREFIX}${zoneId}`

const zoneTag = (id: string): string =>
  `<section class="${ZONE_CLASS}" ${ZONE_ATTR}="${id}" aria-labelledby="${titleId(id)}">`

const titleTag = (zone: TitledZone): string =>
  `<h2 class="${ZONE_TITLE_CLASS}" id="${titleId(zone.id)}">${zone.title}</h2>`

const FRAME_LINK = `<link rel="stylesheet" href="${FRAME_CSS_HREF}">`

/**
 * The name of an inline event handler: `on` and letters (`onclick`,
 * `onsubmit`). Taken by its shape and not from a list of the events a browser
 * knows, so an attribute of the entry's own that is spelt this way (`once`)
 * is stopped with them; `data-onclick` and `on-press` are not.
 */
const HANDLER_ATTR = /^on[a-z]+$/

/** The attributes an address that is a script is written in. */
const ADDRESS_ATTRS = ["href", "xlink:href", "src", "action", "formaction"]

/**
 * Whether an attribute's value is a `javascript:` address, read as a browser
 * reads an address: tabs and line breaks dropped wherever they stand, the
 * spaces and control characters in front dropped too (U+0020 and below, so a
 * no-break space is kept and makes the address no script), the scheme in any
 * case. Read past: one spelt with a character reference (`&#106;avascript:`),
 * which the shared reading of attributes does not decode.
 */
function isScriptAddress(value: string | undefined): boolean {
  const address = (value ?? "").replace(/[\t\n\r]/g, "")
  let start = 0
  while (start < address.length && address.charCodeAt(start) <= 0x20) start++
  return address.slice(start).toLowerCase().startsWith("javascript:")
}

/**
 * Whether a `<link>` applies a stylesheet: `rel` holds the token `stylesheet`
 * and not `alternate`, which names a sheet the browser leaves off until the
 * reader picks it.
 */
function isStylesheetLink(link: StartTag): boolean {
  const rel = (link.attrs.get("rel") ?? "").toLowerCase().split(/\s+/)
  return rel.includes("stylesheet") && !rel.includes("alternate")
}

/**
 * The attributes the frame's markup writes its names in, besides the
 * `data-pv-…` attributes, which are the frame's by their own name.
 */
const FRAME_NAMED_IN = new Set(["class", "id", "aria-labelledby"])

/**
 * The frame names a selector mentions: `.pv-…`, `#pv-…`, `[data-pv-…]`, and
 * a test of the attribute a frame name is written in (`[class~=pv-cell]`,
 * `[id^="pv-"]`, `[aria-labelledby="pv-buttons"]`).
 *
 * An attribute test names the frame when a word of its value starts with the
 * frame's prefix, or when it asks for a value that starts with `pv` alone
 * (`[class^=pv]`, `[class|=pv]`). Read past: a test that reaches the frame's
 * names by a part of them (`[class^="p"]`, `[class*="-cell"]`), a name spelt
 * with a backslash, and a selector that reaches a frame element by no name
 * at all (`section`, `main > div`; an `@scope` with no prelude in a `<style>`
 * written inside a frame element is one of these).
 *
 * Asked of every selector the sheets write: a rule's own, the prelude of an
 * `@scope` (which styles its root even with no rule in it), and a rule
 * nested in another rule's body. The
 * prelude of an `@supports` is not one: `selector(.pv-cell)` asks about the
 * name and styles nothing.
 */
function frameNamesIn(selector: string): Array<string> {
  // Blanked first, so a quoted value (`[title=".pv-x"]`) names nothing. The
  // blanking writes one character for each it reads (a backslash that ends
  // the text aside, and nothing stands behind that), so a place found in the
  // blanked text is the same place in the selector as written.
  const blanked = withoutStrings(selector)
  const names = [
    ...blanked.matchAll(
      new RegExp(
        `[.#]${FRAME_PREFIX}[\\w-]*|\\[\\s*data-${FRAME_PREFIX}[\\w-]*`,
        "gi"
      )
    ),
  ].map((m) => m[0].replace(/^\[\s*/, "["))
  // `[^\][]` and not `[^\]]`: a run of `[` with no `]` behind it would else
  // be read again from every `[` in it.
  for (const m of blanked.matchAll(/\[[^\][]*\]/g)) {
    const written = selector.slice(m.index, m.index + m[0].length)
    // The name may carry a namespace in front (`*|class`, `|class`).
    const test =
      /^\[\s*(?:[\w*-]*\|)?([\w-]+)\s*([~|^$*]?=)\s*("[^"]*"|'[^']*'|[^\s\]]*)/.exec(
        written
      )
    if (test === null) continue
    const attrName = defined(test[1], "the attribute name of a frame selector")
    if (!FRAME_NAMED_IN.has(attrName.toLowerCase())) continue
    const value = defined(test[3], "the value of a frame selector")
      .replace(/^["']|["']$/g, "")
      .toLowerCase()
    const prefixAsked = test[2] === "^=" || test[2] === "|="
    if (
      value.split(/\s+/).some((word) => word.startsWith(FRAME_PREFIX)) ||
      (prefixAsked && `${value}-` === FRAME_PREFIX)
    )
      names.push(written.replace(/\s+/g, " "))
  }
  return names
}

function namesWritten(tags: ReadonlyArray<StartTag>): {
  classes: Set<string>
  ids: Set<string>
} {
  const classes = new Set<string>()
  const ids = new Set<string>()
  for (const { attrs } of tags) {
    const id = attrs.get("id")
    if (id !== undefined) ids.add(id.trim())
    for (const c of classesOf(attrs)) classes.add(c)
  }
  return { classes, ids }
}

const IDENT = String.raw`-?[_a-z\u0080-\uffff][\w\u0080-\uffff-]*`
const CLASS_OR_ID = new RegExp(`([.#])(${IDENT})`, "gi")

/**
 * The class or id a selector asks for that the document writes on no tag, or
 * null when it asks for none such.
 *
 * Only what must be on an element for the selector to match is read: the
 * class and id tokens of its compounds. Read past, so taken as selecting:
 * an attribute test, the argument of a functional pseudo-class (`:not(.a)`
 * needs no `.a`, `:is(.a, .b)` needs only one of them), element names,
 * pseudo-classes, and a selector that spells any character with a backslash.
 */
function missingName(
  selector: string,
  written: { classes: Set<string>; ids: Set<string> }
): string | null {
  if (selector.includes("\\")) return null
  // `[^\][]` here as in `frameNamesIn`, for the same run of `[`.
  let text = withoutStrings(selector).replace(/\[[^\][]*\]/g, " ")
  for (let before = ""; before !== text;) {
    before = text
    text = text.replace(/\([^()]*\)/g, " ")
  }
  for (const m of text.matchAll(CLASS_OR_ID)) {
    const name = defined(m[2], "the name of a class or id selector")
    if (m[1] === "." && !written.classes.has(name)) return `class "${name}"`
    if (m[1] === "#" && !written.ids.has(name)) return `id "${name}"`
  }
  return null
}

/**
 * The style rules of a document that select nothing in it, with what the
 * first selector of each is missing.
 *
 * A rule is unused when every selector of its list asks for a class or an id
 * that the document writes on no tag. The names are collected from every
 * start tag of the document, those in a `<template>` included, since the dark
 * half of a cell lives in one: reading more names only spares a rule. A name
 * written where a browser makes no element of it (an HTML comment, the value
 * of another attribute, a `<textarea>`) is not collected. Nothing adds a
 * class after load (the shared script sets `data-theme` and the aria state of
 * a chosen option, and a preview has no script of its own), so a class no tag
 * carries is a class no element will have.
 *
 * A rule that names the frame is not judged here: `standard-frame-selector`
 * takes it out whole.
 */
function unusedRules(
  selectors: ReadonlyArray<string>,
  tags: ReadonlyArray<StartTag>
): Array<{ rule: string; missing: string }> {
  const written = namesWritten(tags)
  const out: Array<{ rule: string; missing: string }> = []
  for (const list of selectors) {
    if (frameNamesIn(list).length > 0) continue
    const missing = splitSelectorList(list).map((selector) =>
      missingName(selector, written)
    )
    const first = missing.at(0)
    if (first === undefined || first === null || missing.includes(null))
      continue
    out.push({ rule: list.replace(/\s+/g, " ").trim(), missing: first })
  }
  return out
}

/** A `style` attribute as declarations two elements can be compared on. */
function declarationsKey(style: string): string {
  return style
    .split(";")
    .map((d) =>
      d
        .trim()
        .replace(/\s*:\s*/, ": ")
        .replace(/\s+/g, " ")
    )
    .filter((d) => d !== "")
    .join("; ")
}

/**
 * Everything the standard finds wrong with one served preview document, in
 * the order a reader meets it. An empty list is a preview that follows the
 * standard as far as this can tell.
 */
export function previewStandardProblems(
  doc: StandardDocument
): Array<StandardProblem> {
  const { html } = doc
  const problems: Array<StandardProblem> = []
  const add = (rule: StandardRule, fix: string) => problems.push({ rule, fix })

  // ── the document: what it loads and what its own styles say ──────────────
  // Asked of every preview, whatever shape its body has: a preview written
  // before the standard is exactly where these are still to be answered.

  // The start tags a browser makes elements of, the whole document over. Text
  // that only looks like a tag (in a comment, in an attribute's value, in a
  // `<style>` or a `<textarea>`) is none of them.
  const tags = startTagsOf(html)

  // A link in a `<template>` loads nothing until a script puts it in the page.
  const frameLinks = tags.filter(
    (el) =>
      el.tag === "link" &&
      !el.inTemplate &&
      isStylesheetLink(el) &&
      el.attrs.get("href") === FRAME_CSS_HREF
  )
  if (frameLinks.length !== 1)
    add(
      "standard-frame-link",
      `The preview loads the frame's stylesheet ${frameLinks.length} time(s). Add ${FRAME_LINK} to <head>, once: the zone titles, the cell grid and the labels are styled there and nowhere in the entry.`
    )

  // A script of the preview's own, in three of the ways a document writes
  // one. A `<script src>` that is not the shared script is stopped by the
  // older `foreign-script` rule of the preview validator.
  const ownScripts = tags.filter(
    (el) => el.tag === "script" && !el.attrs.has("src")
  )
  const handlers = tags.flatMap((el) =>
    [...el.attrs.keys()]
      .filter((name) => HANDLER_ATTR.test(name))
      .map((name) => `${name} on <${el.tag}>`)
  )
  const scriptAddresses = tags.flatMap((el) =>
    ADDRESS_ATTRS.filter((name) => isScriptAddress(el.attrs.get(name))).map(
      (name) => `${name} on <${el.tag}>`
    )
  )
  const ownWritten = [
    ownScripts.length > 0 ? `${ownScripts.length} <script> element(s)` : "",
    handlers.length > 0
      ? `${handlers.length} inline event handler(s) (${firstFew(handlers)})`
      : "",
    scriptAddresses.length > 0
      ? `${scriptAddresses.length} javascript: address(es) (${firstFew(scriptAddresses)})`
      : "",
  ].filter((part) => part !== "")
  if (ownWritten.length > 0)
    add(
      "standard-own-script",
      `The preview carries a script of its own: ${ownWritten.join(", ")}. A preview runs the shared script ${IFRAME_JS_SRC} and no other: take each out. Choosing one of a set (tabs, a segmented control, chips) is done by the shared script, on a group marked data-pv-toggle, and a control that must do nothing on a press is a <button type="button">.`
    )

  const frameSelectors = [...doc.selectors, ...(doc.selectorsElsewhere ?? [])]
    .filter((selector) => frameNamesIn(selector).length > 0)
    .map((selector) => selector.replace(/\s+/g, " ").trim())
  if (frameSelectors.length > 0)
    add(
      "standard-frame-selector",
      `${frameSelectors.length} style rule(s) of the entry name the frame (${[...new Set(frameSelectors.flatMap(frameNamesIn))].join(", ")}): ${firstFewQuoted(frameSelectors)}. The frame is styled in ${FRAME_CSS_HREF} alone. Take the rule out and style an element of the entry's own instead; what the frame takes from the entry it takes as variables (--pv-font, --pv-ink and the rest, set on :root).`
    )

  if (doc.unringedInputs.length > 0)
    add(
      "standard-focus-floor",
      `A hidden checkbox or radio has neither the frame's mark nor a focus rule of the entry's own: ${firstFew(doc.unringedInputs)}. The browser rings the input, which cannot be seen. When the element you draw stands right after the input, mark it ${FOCUS_MARK_ATTR} and the frame rings it. When it does not (a whole tile or row, a mark reached by for), give it a :focus-visible rule of the entry's own, led from that input: .tile:has(.input:focus-visible), or #input:focus-visible ~ …. A rule only for forced colours does not count.`
    )

  // ── the body: the page, its zones and their cells ────────────────────────

  const { roots, text: bodyText } = bodyTree(html)
  const pages = roots.filter((el) => is(el, "main", PAGE_CLASS))
  const [onlyPage] = pages
  if (pages.length !== 1 || onlyPage === undefined) {
    add(
      "standard-page",
      `<body> holds ${pages.length} <main class="${PAGE_CLASS}"> element(s) as a direct child; the standard asks for exactly one. Put one <main class="${PAGE_CLASS}"> right after the ${DISCLAIMER_CLASS} strip and move the hero and every zone into it.`
    )
  } else {
    checkPage(onlyPage)
    // Beside the page: one disclaimer strip, icon sprites, and the elements a
    // browser does not render (the shared script's tag is one).
    const strip = roots.find((el) => el.classes.includes(DISCLAIMER_CLASS))
    for (const el of roots) {
      if (el.tag === "template" && el.attrs.has(VARIANT_ATTR)) {
        add(
          "standard-outside-page",
          `<body> holds ${describe(el)} beside the page. In the dark theme the shared script puts what a <template ${VARIANT_ATTR}> holds on screen where the template stands, which here is outside <main class="${PAGE_CLASS}">. Move the template into the cell whose dark side it is.`
        )
        continue
      }
      if (
        el === pages[0] ||
        el === strip ||
        isIconSprite(el) ||
        UNRENDERED.has(el.tag)
      )
        continue
      add(
        "standard-outside-page",
        `<body> holds ${describe(el)} beside the page. Everything a preview shows is inside <main class="${PAGE_CLASS}">: move this element into a cell of the zone its use belongs to. Only one ${DISCLAIMER_CLASS} strip and <svg> icon sprites stand outside, and a sprite holds <defs> and <symbol> only.`
      )
    }
    const beside = strayText(bodyText)
    if (beside !== null)
      add(
        "standard-outside-page",
        `<body> holds the text ${beside} beside the page, in no element. Everything a preview shows is inside <main class="${PAGE_CLASS}">: take the text out, or put what it names into a cell of the zone its use belongs to.`
      )
  }

  checkFrameClasses(roots)
  // With no one page there is no place to hold the rest to, and the finding
  // above already says to move everything into one.
  if (pages.length === 1) checkFramePlaces(roots)
  checkToggles(roots, false)
  checkChoiceGroups(roots)

  // ── no leftover code (ADR 0017) ──────────────────────────────────────────

  const unused = unusedRules(doc.selectors, tags)
  const [firstUnused] = unused
  if (firstUnused !== undefined)
    add(
      "standard-unused-rule",
      `${unused.length} style rule(s) select nothing in the document: ${firstFewQuoted(unused.map((u) => u.rule))}. Each asks for a class or an id that no element carries (the first: ${firstUnused.missing}). Take the rule out; if the element it was written for is missing, add the element instead.`
    )

  const styles = new Map<string, number>()
  everyElement(roots, (el) => {
    const key = declarationsKey(el.attrs.get("style") ?? "")
    if (key !== "") styles.set(key, (styles.get(key) ?? 0) + 1)
  })
  const repeats = [...styles]
    .filter(([, times]) => times >= INLINE_STYLE_REPEAT_LIMIT)
    .sort((a, b) => b[1] - a[1])
  if (repeats.length > 0)
    problems.push({
      rule: "standard-inline-style-repeat",
      advisory: true,
      fix: `${repeats.length} inline style(s) are written on ${INLINE_STYLE_REPEAT_LIMIT} or more elements: ${firstFew(
        repeats.map(([key, times]) => `\`style="${key}"\` ${times} times`)
      )}. Give those elements one class and write the declarations once, in the entry's <style>.`,
    })

  return problems

  function checkPage(page: El): void {
    const isHero = (el: El): boolean =>
      is(el, "header", HERO_CLASS) && el.attrs.get(ZONE_ATTR) === "hero"
    const hero = page.children.find(isHero)
    if (
      hero === undefined ||
      page.children[0] !== hero ||
      count(hero, "h1") !== 1
    )
      add(
        "standard-hero",
        `The first element of <main class="${PAGE_CLASS}"> is not a hero that carries exactly one <h1>. Open the page with <header class="${HERO_CLASS}" ${ZONE_ATTR}="hero"> and put one <h1>, the preview's title, inside it; the hero has no zone title, the <h1> is its title.`
      )

    const inPage = strayText(page.text)
    if (inPage !== null)
      add(
        "standard-zone-shape",
        `<main class="${PAGE_CLASS}"> holds the text ${inPage} straight in it, in no zone. The page's children are the hero and <section class="${ZONE_CLASS}" ${ZONE_ATTR}="…"> zones only: take the text out, or write it as the label of the cell it describes.`
      )

    const feet = page.children.filter((el) => is(el, "footer", FOOT_CLASS))
    checkFeet(page, feet)

    // Zones, in the order written. A zone that is absent is not a finding: one
    // the entry's DESIGN.md defines nothing for is left out, and what is left
    // keeps its order and its names.
    const seen = new Set<string>()
    let last: { id: string; index: number } | undefined
    let firstZone = true
    for (const el of page.children) {
      if (el === hero || feet.includes(el)) continue
      const id = el.attrs.get(ZONE_ATTR)
      if (!is(el, "section", ZONE_CLASS) || id === undefined) {
        add(
          "standard-zone-shape",
          `<main class="${PAGE_CLASS}"> holds ${describe(el)}, which is neither the hero nor a zone. The page's children are the hero and <section class="${ZONE_CLASS}" ${ZONE_ATTR}="…"> zones only: move this element into a cell of the zone its use belongs to.`
        )
        continue
      }
      const first = firstZone
      firstZone = false
      const index = TITLED_ZONES.findIndex((zone) => zone.id === id)
      const titled = TITLED_ZONES[index]
      if (index === -1 || titled === undefined) {
        add(
          "standard-zone-unknown",
          `The zone "${id}" is not in the zone list. ${ZONE_ATTR} is one of ${zoneIds()} (src/lib/preview-zones.ts): move its cells into the zone their use belongs to, or into "brand" when no fixed zone fits.`
        )
        continue
      }
      if (seen.has(id)) {
        add(
          "standard-zone-duplicate",
          `The zone "${id}" appears twice. Move the cells of the second ${zoneTag(id)} into the first and take the second out.`
        )
        continue
      }
      seen.add(id)
      if (id === SCREENS_ZONE) {
        if (!first)
          add(
            "standard-screens",
            `The "${SCREENS_ZONE}" zone is not the first zone after the hero. Move the whole ${zoneTag(SCREENS_ZONE)} to right after the hero: the screen reproductions come before every component zone.`
          )
      } else if (last !== undefined && index < last.index) {
        add(
          "standard-zone-order",
          `The zone "${id}" comes after the zone "${last.id}". Move the whole "${id}" <section> in front of the "${last.id}" zone; the order is ${zoneIds()}.`
        )
      } else {
        last = { id, index }
      }
      checkZone(el, titled)
    }
    for (const zone of TITLED_ZONES) {
      if (!zone.required || seen.has(zone.id)) continue
      add(
        "standard-zone-missing",
        `The preview has no "${zone.id}" zone, and every preview has one. Add ${zoneTag(zone.id)}, titled ${titleTag(zone)}, in its place in the order: ${zoneIds()}.`
      )
    }
  }

  // The attribution line at the end of a preview, when it has one: a foot
  // after the last zone that holds attribution lines and nothing else. A
  // line that belongs to one cell stays in that cell.
  function checkFeet(page: El, feet: ReadonlyArray<El>): void {
    const footTag = `<footer class="${FOOT_CLASS}">`
    if (feet.length > 1)
      add(
        "standard-foot",
        `The page has ${feet.length} ${footTag} elements. A preview ends with one: move every attribution line into the last one and take the others out.`
      )
    else if (feet.length === 1 && page.children.at(-1) !== feet[0])
      add(
        "standard-foot",
        `${footTag} is not the page's last element. Move it behind the last zone: it holds the attribution lines the whole preview ends with.`
      )
    for (const foot of feet.slice(0, 1)) {
      const lines = foot.children.filter((el) => is(el, "p", ATTRIBUTION_CLASS))
      const inFoot = strayText(foot.text)
      if (lines.length === 0 || lines.length !== foot.children.length)
        add(
          "standard-foot",
          `${footTag} holds something other than attribution lines, or none. It holds <p class="${ATTRIBUTION_CLASS}"> lines only: take the foot out when the preview has no such line, and move anything else into a cell.`
        )
      else if (inFoot !== null)
        add(
          "standard-foot",
          `${footTag} holds the text ${inFoot} straight in it, in no attribution line. It holds <p class="${ATTRIBUTION_CLASS}"> lines only: write the text as one, or take it out.`
        )
    }
  }

  function checkZone(el: El, zone: TitledZone): void {
    const labelled = titleId(zone.id)
    if (el.attrs.get("aria-labelledby") !== labelled)
      add(
        "standard-zone-shape",
        `The zone "${zone.id}" is not named by its own title. Give the <section> aria-labelledby="${labelled}", the id of its title.`
      )
    const title = el.children.at(0)
    const cells = el.children.at(1)
    const rest = el.children.slice(2)
    if (
      title === undefined ||
      !is(title, "h2", ZONE_TITLE_CLASS) ||
      title.attrs.get("id") !== labelled
    )
      add(
        "standard-zone-shape",
        `The zone "${zone.id}" does not open with its title. Make ${titleTag(zone)} the zone's first child.`
      )
    else if (shownText(title) !== zone.title)
      add(
        "standard-zone-title",
        `The zone "${zone.id}" is titled "${shownText(title)}". Its title is "${zone.title}", letter for letter: a zone has the same name in every preview. What the old title said about the components goes into the labels of the cells.`
      )
    if (
      cells === undefined ||
      !is(cells, "div", CELLS_CLASS) ||
      rest.length > 0
    ) {
      add(
        "standard-zone-shape",
        `The zone "${zone.id}" does not hold its title and then one <div class="${CELLS_CLASS}"> and nothing else. Put every cell of the zone inside that one <div class="${CELLS_CLASS}">.`
      )
      return
    }
    const inZone = strayText(el.text)
    if (inZone !== null)
      add(
        "standard-zone-shape",
        `The zone "${zone.id}" holds the text ${inZone} straight in it, beside its title and its cells. A zone holds its title and one <div class="${CELLS_CLASS}"> and nothing else: take the text out, or write it as the label of the cell it describes.`
      )
    const inCells = strayText(cells.text)
    if (inCells !== null)
      add(
        "standard-cell-shape",
        `The cell grid of the "${zone.id}" zone holds the text ${inCells} straight in it, in no cell. <div class="${CELLS_CLASS}"> holds cells only: take the text out, or write it as the label of the cell it describes.`
      )
    if (cells.children.length === 0) {
      add(
        "standard-zone-empty",
        `The zone "${zone.id}" holds no cell. A zone the entry's DESIGN.md defines nothing for is left out whole: take the <section> out, or add a <div class="${CELL_CLASS}"> for each component the DESIGN.md defines for it.`
      )
      return
    }
    cells.children.forEach((cell, at) => checkCell(cell, at + 1, zone.id))
  }

  // A cell is one label and one stage. What else it carries between them (the
  // dark label, a dummy-data mark, its own attribution line) and in what order
  // is not decided (ADR 0015), so it is not held.
  function checkCell(el: El, nth: number, zoneId: string): void {
    if (!is(el, "div", CELL_CLASS)) {
      add(
        "standard-cell-shape",
        `The cell grid of the "${zoneId}" zone holds ${describe(el)}, which is not a cell. Wrap it: <div class="${CELL_CLASS}"> with a <p class="${LABEL_CLASS}"> label and the element inside a <div class="${STAGE_CLASS}">.`
      )
      return
    }
    const labels = el.children.filter((child) => is(child, "p", LABEL_CLASS))
    const first = el.children.at(0)
    const [firstLabel] = labels
    const named =
      first !== undefined && firstLabel === first && shownText(first) !== ""
    const where = named
      ? `The cell "${shownText(first)}" of the "${zoneId}" zone`
      : `cell ${nth} of the "${zoneId}" zone`
    if (!named)
      add(
        "standard-cell-label",
        `${where} does not open with its label. Make <p class="${LABEL_CLASS}"> the cell's first child and write the component's name in it.`
      )
    else if (labels.length > 1)
      add(
        "standard-cell-label",
        `${where} has ${labels.length} labels of its own. A cell has one <p class="${LABEL_CLASS}">: put the names and values on one line, or give the second label its own cell.`
      )
    const stages = el.children.filter((child) => is(child, "div", STAGE_CLASS))
    const [stage] = stages
    if (stages.length !== 1 || stage === undefined)
      add(
        "standard-cell-stage",
        `${where} has ${stages.length} stages. A cell shows its component in exactly one <div class="${STAGE_CLASS}">: put what the cell demonstrates inside it.`
      )
    else if (!rendersSomething(stage))
      add(
        "standard-cell-stage",
        `${where} has an empty stage. Put the component the label names inside <div class="${STAGE_CLASS}">, or take the cell out.`
      )
  }

  // Choosing one of a set is the one thing a preview does on a press, and
  // the shared script does it only for a group that names one of the three
  // states. It passes over anything else without a word, so this says it.
  function checkToggles(tree: ReadonlyArray<El>, inGroup: boolean): void {
    for (const el of tree) {
      const state = el.attrs.get(TOGGLE_ATTR)
      if (el.attrs.has(OPTION_ATTR) && !inGroup)
        add(
          "standard-toggle",
          `${describe(el)} is marked ${OPTION_ATTR} and sits in no group. Put it inside an element marked ${TOGGLE_ATTR}="…" together with the other options of its set, or take the attribute off: the shared script answers a press only inside a group.`
        )
      if (state !== undefined && !TOGGLE_STATES.includes(state))
        add(
          "standard-toggle",
          `${describe(el)} is marked ${TOGGLE_ATTR}="${state}". The shared script moves one of ${TOGGLE_STATES.join(", ")} and nothing else, so a press in this group does nothing: name the state the options carry.`
        )
      checkToggles(el.children, inGroup || state !== undefined)
    }
  }

  // A tab bar, a segmented control or a radio group of buttons that no
  // data-pv-toggle marks: a press moves nothing, or moves it some way of the
  // preview's own. Passed by: a group inside a screen reproduction
  // (role="img" or "image"), which is a picture and takes no press; a group a
  // data-pv-toggle marks over two or more data-pv-option of its own
  // (checkToggles reads the state it names), with all it holds; and radio
  // buttons that are drawn as radio buttons. A group of radio buttons of one
  // name is read as a tab bar or a segmented control when one of them names
  // a tab or a segment (`namesTabOrSegment`, which leaves out a class that
  // names a tab's panel), or an element around it does, or a <label for>
  // that points at it does. So a real radio group in a tab's panel is still
  // stopped when an element further out names the tab bar. The element right
  // after a radio, where the shape of a hidden one is drawn, counts only when
  // every radio of a group of two or more is followed by one that names a tab or
  // a segment: what follows the last radio alone may not be its shape. A picture
  // or a group the shared script runs is never such a shape. A role is read as a
  // browser reads it (`effectiveRole`).
  function checkChoiceGroups(tree: ReadonlyArray<El>): void {
    // A group the shared script runs: marked, with options of its own for a
    // press to move. The script ties an option to the nearest mark around
    // it, so options under an inner mark are not this one's. A mark over
    // fewer than two options moves nothing, so it is read like any other
    // element.
    const runsOptions = (el: El): boolean => {
      if (!el.attrs.has(TOGGLE_ATTR)) return false
      let options = 0
      const countIn = (els: ReadonlyArray<El>): void => {
        for (const child of els) {
          if (child.attrs.has(OPTION_ATTR)) options++
          if (!child.attrs.has(TOGGLE_ATTR)) countIn(child.children)
        }
      }
      countIn(el.children)
      return options >= 2
    }
    const isPassedBy = (el: El): boolean =>
      isImageRole(el.attrs.get("role")) || runsOptions(el)
    const groups: Array<string> = []
    const radioInTabs = new Map<string, boolean>()
    const shapesNameTabs = new Map<string, Array<boolean>>()
    const labelsFor = new Map<string, Array<El>>()
    everyElement(tree, (el) => {
      const target = el.tag === "label" ? el.attrs.get("for") : undefined
      if (target !== undefined)
        labelsFor.set(target, [...(labelsFor.get(target) ?? []), el])
    })
    const walk = (els: ReadonlyArray<El>, around: ReadonlyArray<El>): void => {
      for (const [at, el] of els.entries()) {
        if (isPassedBy(el)) continue
        const role = effectiveRole(el.attrs.get("role")) ?? ""
        if (CHOICE_ROLES.has(role) && (role === "tablist" || !holdsRadio(el))) {
          groups.push(describe(el))
          continue
        }
        const name = el.attrs.get("name")
        if (isRadio(el) && name !== undefined) {
          const id = el.attrs.get("id")
          const labels = id === undefined ? [] : (labelsFor.get(id) ?? [])
          radioInTabs.set(
            name,
            (radioInTabs.get(name) ?? false) ||
              [el, ...around, ...labels].some(namesTabOrSegment)
          )
          const next = els.at(at + 1)
          shapesNameTabs.set(name, [
            ...(shapesNameTabs.get(name) ?? []),
            next !== undefined && !isPassedBy(next) && namesTabOrSegment(next),
          ])
        }
        walk(el.children, [...around, el])
      }
    }
    walk(tree, [])
    const drawnAsTabs = (name: string): boolean => {
      const shapes = shapesNameTabs.get(name) ?? []
      return shapes.length > 1 && shapes.every(Boolean)
    }
    const tabRadioGroups = [...radioInTabs]
      .filter(([name, inTabs]) => inTabs || drawnAsTabs(name))
      .map(([name]) => `the radio buttons name="${name}"`)
    const all = [...groups, ...tabRadioGroups]
    if (all.length > 0)
      add(
        "standard-choice-group",
        `${all.length} group(s) choose one of a set without the shared script: ${firstFew(all)}. Tabs, a segmented control and chips of which one is chosen are run by the shared script ${IFRAME_JS_SRC}: write them as <button type="button"> options, each marked data-pv-option, in a group marked ${TOGGLE_ATTR}="aria-selected" (or aria-pressed, aria-checked), and draw the chosen look from that state. A radio group stays one of real radio buttons, drawn as radio buttons; a tab bar drawn inside a screen reproduction (role="img" or "image") is a picture and is left as it is.`
      )
  }

  // An element of the frame stands in one place and is one element
  // (`FRAME_HOMES`). The checks of the page, the zones and the cells walk
  // down to the stage and no further, each stops at the first thing wrong
  // with a shape, and each counts the elements it knows by tag and class
  // together. So they never meet a frame element put inside a stage, a label
  // or the hero (a second zone there, a cell in a cell), nor a frame class on
  // another element beside the right one (a <span> for a second stage), which
  // the frame's sheet styles all the same. Held by the element's parent
  // alone, so what stands rightly inside a misplaced element is not named
  // again. Where a shape check finds the same element, both say so.
  function checkFramePlaces(tree: ReadonlyArray<El>): void {
    const misplaced: Array<string> = []
    const walk = (els: ReadonlyArray<El>, parent: El | null): void => {
      for (const el of els) {
        const astray = el.classes.some((c) => {
          const home = FRAME_HOMES.get(c)
          if (home === undefined) return false
          if (home.tag !== null && el.tag !== home.tag) return true
          return home.under === null
            ? parent !== null
            : parent === null || !parent.classes.includes(home.under)
        })
        if (astray)
          misplaced.push(
            `${describe(el)} in ${parent === null ? "<body>" : describe(parent)}`
          )
        walk(el.children, el)
      }
    }
    walk(tree, null)
    if (misplaced.length > 0)
      add(
        "standard-frame-class",
        `${misplaced.length} element(s) carry a class of the frame's and are not the frame's element in its place: ${firstFew(misplaced)}. ${FRAME_PLACES} A second zone or cell is written in its place in the page; an element of the entry's own takes a name without the ${FRAME_PREFIX} prefix.`
      )
  }

  // An element of the frame is the frame's alone: it carries the frame's
  // classes and no class or style of the entry's, or the entry is restyling
  // the frame one element at a time.
  function checkFrameClasses(tree: ReadonlyArray<El>): void {
    const unknown = new Set<string>()
    everyElement(tree, (el) => {
      const frames = el.classes.filter((c) => c.startsWith(FRAME_PREFIX))
      if (frames.length === 0) return
      for (const c of frames) if (!FRAME_CLASSES.includes(c)) unknown.add(c)
      const own = el.classes.filter((c) => !c.startsWith(FRAME_PREFIX))
      if (own.length === 0 && !el.attrs.has("style")) return
      const what =
        own.length > 0
          ? `the entry's class ${own.map((c) => `"${c}"`).join(", ")}`
          : "a style attribute"
      add(
        "standard-frame-class",
        `${describe(el)} is an element of the frame and carries ${what}. An element of the frame takes nothing from the entry: put the class or the style on an element of the entry's own inside it. The frame's variants are ${CELL_WIDE_CLASS} (a cell across the whole row) and ${STAGE_STACK_CLASS} (a stage that stacks what it holds).`
      )
    })
    if (unknown.size > 0)
      add(
        "standard-frame-class",
        `The frame has no class ${[...unknown].map((c) => `"${c}"`).join(", ")}. Names that start with ${FRAME_PREFIX} are the frame's (${FRAME_CLASSES.join(", ")}): give the entry's own element a name without the prefix.`
      )
  }
}

// ── the frame's own stylesheet ──────────────────────────────────────────────

/** CSS's named colours (CSS Color 4), lower case. */
const NAMED_COLORS = new Set(
  (
    "aliceblue antiquewhite aqua aquamarine azure beige bisque black " +
    "blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse " +
    "chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan " +
    "darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta " +
    "darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen " +
    "darkslateblue darkslategray darkslategrey darkturquoise darkviolet " +
    "deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite " +
    "forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green " +
    "greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender " +
    "lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan " +
    "lightgoldenrodyellow lightgray lightgreen lightgrey lightpink " +
    "lightsalmon lightseagreen lightskyblue lightslategray lightslategrey " +
    "lightsteelblue lightyellow lime limegreen linen magenta maroon " +
    "mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen " +
    "mediumslateblue mediumspringgreen mediumturquoise mediumvioletred " +
    "midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive " +
    "olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise " +
    "palevioletred papayawhip peachpuff peru pink plum powderblue purple " +
    "rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown " +
    "seagreen seashell sienna silver skyblue slateblue slategray slategrey " +
    "snow springgreen steelblue tan teal thistle tomato turquoise violet " +
    "wheat white whitesmoke yellow yellowgreen"
  ).split(" ")
)

/**
 * CSS's system colours (CSS Color 4). Each is a colour the browser picks, and
 * picks differently by colour scheme: in the frame's sheet it would be a dark
 * rule and a colour at once, outside the one place `withoutForcedMarkColours`
 * leaves it. The deprecated ones (`WindowText`,
 * `ButtonHighlight`) are left out and pass: several are everyday words in
 * other values (`background` in a transition, `menu` as a system font), and
 * a list that stops those would stop the frame's own layout.
 */
const SYSTEM_COLORS = new Set(
  (
    "accentcolor accentcolortext activetext buttonborder buttonface " +
    "buttontext canvas canvastext field fieldtext graytext highlight " +
    "highlighttext linktext mark marktext selecteditem selecteditemtext " +
    "visitedtext"
  ).split(" ")
)

const COLOR_FUNCTION =
  /(?<![\w-])(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix|light-dark)\(/gi
const HEX_COLOR = /#[0-9a-f]{3,8}(?![\w-])/gi
const WORD = /(?<![\w-])[a-z]+(?![\w-(])/gi

/** The one query under which the frame may name a system colour. */
export const FORCED_COLOURS_BLOCK =
  /@media\s*\(\s*forced-colors\s*:\s*active\s*\)\s*\{((?:[^{}]*\{[^{}]*\})*)[^{}]*\}/gi

/**
 * An entry's marked element, or what is inside it. A selector that goes on to
 * a sibling, or only asks whether a mark is there (`:has()`), picks something
 * else.
 *
 * Narrower than that on purpose, so some spellings of the same element are
 * stopped too, such as an attribute on the input (`input[type="radio"] + …`), a state
 * on the mark itself (`[data-pv-mark]:hover`), a value of the mark's attribute
 * other than `FOCUS_MARK_DOT`, and a `+` or `~` inside the mark (`> i + i`,
 * `:nth-child(2n+1)`). Write the rule with the input's own states, name its
 * kind inside `:is()` (`input:is([type="radio"]) + …`), or draw it in the
 * entry's own CSS.
 */
export const MARK_SELECTOR = new RegExp(
  `^input(?::[\\w-]+(?:\\([^()+~]*\\))?)*\\s+\\+ \\[${FOCUS_MARK_ATTR}(?:="${FOCUS_MARK_DOT}")?\\](?:::[\\w-]+|\\s[^+~]+)?$`
)

/**
 * The sheet without the system colours it may carry: those that draw an
 * entry's marked element under forced colours. They are the reader's colours
 * and not the brand's, so there is nothing for the entry to hand over
 * (ADR 0017). A rule there that also picks anything else keeps its colours, and
 * so does a block with another query beside this one.
 */
function withoutForcedMarkColours(text: string): string {
  return text.replace(FORCED_COLOURS_BLOCK, (block) =>
    block.replace(
      /([^{}]*)\{([^{}]*)\}/g,
      (rule, selectors: string, body: string) =>
        splitSelectorList(selectors).every((s) => MARK_SELECTOR.test(s.trim()))
          ? `${selectors}{${body.replace(WORD, (word) => (SYSTEM_COLORS.has(word.toLowerCase()) ? "" : word))}}`
          : rule
    )
  )
}

const isColourWord = (word: string): boolean =>
  NAMED_COLORS.has(word.toLowerCase()) || SYSTEM_COLORS.has(word.toLowerCase())

/**
 * What the frame's stylesheet carries that it must not, each as a message
 * that says how to fix it. An empty list is a sheet with no dark-theme
 * rule in it, and no colour value but those system colours that draw the
 * marked element under forced colours.
 *
 * The preview validator's colour checks read the CSS a preview document
 * writes (its `<style>` sheets and `style`, `fill`, `stroke` attributes) and
 * nothing a `<link>` loads, so a colour in the frame's sheet is a colour no
 * check sees (ADR 0017). The frame takes its colours from the entry as
 * variables instead.
 *
 * Read as colour values: a hex colour, a colour function (`rgb()` to
 * `oklch()`, `color()`, `color-mix()`, `light-dark()`), CSS's named colours
 * and its system colours (`Canvas`), in a declaration's value. Read past:
 * `currentColor` and `transparent`, which name no colour of their own, a
 * deprecated system colour, a system colour that draws the marked element
 * under forced colours (`withoutForcedMarkColours`), and anything in a comment.
 *
 * Read as a dark-theme rule: `data-theme` and `prefers-color-scheme` anywhere
 * in the sheet, and `color-scheme:` wherever it is written, with any value
 * (a declaration, and an `@supports` query on one). The declaration carries
 * no colour value and no query, and hands what the browser paints itself in
 * every cell (form controls, scrollbars, the canvas) to the reader's system
 * setting, whatever the preview's theme. Read past: a property that changes
 * what a colour looks like and names none (`filter`, `mix-blend-mode`,
 * `opacity`), one that leaves a colour to the system by saying nothing
 * (`accent-color: auto`, `appearance`, a system font), and a query that is no
 * theme (`forced-colors`, `prefers-contrast`, `inverted-colors`).
 *
 * A word is read as a colour wherever it stands in a value, whatever the
 * property: a grid area or an animation the sheet names `canvas` or `tan` is
 * stopped as one. This is one file and its names are ours, so the name gives
 * way; telling the two apart would mean knowing every property's grammar.
 */
export function frameSheetProblems(css: string): Array<string> {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, " ")
  const problems: Array<string> = []

  const colours = new Set<string>()
  for (const m of withoutForcedMarkColours(text).matchAll(
    /:\s*([^;{}]+)[;}]/g
  )) {
    const value = defined(m[1], "the value of a declaration")
    for (const hex of value.matchAll(HEX_COLOR)) colours.add(hex[0])
    for (const fn of value.matchAll(COLOR_FUNCTION)) colours.add(fn[0])
    for (const word of value.matchAll(WORD))
      if (isColourWord(word[0])) colours.add(word[0])
  }
  if (colours.size > 0)
    problems.push(
      `The frame's stylesheet carries colour value(s): ${[...colours].join(", ")}. No preview check reads this file, so a colour here is checked by nothing. Take the value out and read a variable the entry sets instead (var(--pv-ink), var(--pv-line) and the rest; the file's header lists them).`
    )

  if (/data-theme|prefers-color-scheme|(?<![\w-])color-scheme\s*:/i.test(text))
    problems.push(
      `The frame's stylesheet carries a dark-theme rule (data-theme, prefers-color-scheme or the color-scheme property). The frame is the same in both themes: what changes in dark is the entry's tokens, which reach the frame through the --pv- variables. Take the rule out; a color-scheme is the entry's to set, where the theme switch can reach it.`
    )

  return problems
}
