import { existsSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"
import { JSDOM } from "jsdom"
import {
  DARK_PREVIEW_FILE,
  LIGHT_PREVIEW_FILE,
  MERGED_PREVIEW_FILE,
  resolvePreviewLayout,
} from "./preview-layout"
import { defined } from "./defined"
import { unringedInputs } from "./preview-focus-floor"
import { DARK_SCOPE, endOfSpelling, unscopeSelector } from "./selector-text"
import type { ServedDocument } from "./preview-validator-size"
import type {
  AnchorSig,
  VariantAnchor,
} from "./preview-validator-variant-anchors"

// Give a caller two theme documents whichever layout is on disk.
//
// The split layout hands over its two files. The merged one is rendered twice, once with the
// dark variant templates taken out and once with them applied, and its sheets are dealt out:
// every sheet before the last to light, the trailing `[data-theme="dark"]` one to dark.
//
// Reconstructing two documents here, rather than teaching each rule about templates, keeps
// every pair rule meaningful. `identical-style-blocks` asks whether dark is a considered
// adaptation or a copy of light; fed the same merged document twice it would answer "copy" for
// every slug. Why the dark sheet is also unscoped is under «Undoing the dark scope» below.
//
// Build-time only (the validator script and its tests). It uses jsdom, which
// the `preview-validator*.ts` modules (tests aside) keep out so the gate cannot
// fail on a devDependency.

export interface PreviewHalves {
  light: string
  dark: string
  /**
   * On-disk size of the file each half came out of; under the merged layout the same number
   * twice. Kept for `PreviewValidationInput`, whose size checks fall back to them only when
   * `served` is absent.
   */
  lightBytes: number
  darkBytes: number
  /**
   * The download units. Under the merged layout `light` and `dark` are reconstructions nobody
   * receives: a viewer of either theme downloads the one `preview.html` carrying both sheets,
   * so that is the single entry. Under the split layout each half is a file and there are two.
   *
   * Every size check reads this and only this. The brotli caps recompress the text they are
   * handed, and a reconstruction, missing one of the sheets, is smaller than the served file, so
   * a cap measured on it would pass a file that is over it.
   */
  served: Array<ServedDocument>
  /** What each dark variant swaps — see `readVariantAnchors`. Empty under the split layout. */
  variantAnchors: Array<VariantAnchor>
  /** The hidden inputs `unringedInputs` finds in either half, each label once with its count. */
  unringedInputs: Array<string>
}

function unringedIn(...halves: Array<string>): Array<string> {
  const most = new Map<string, number>()
  for (const half of halves) {
    const labels = unringedInputs(half)
    for (const label of new Set(labels)) {
      const count = labels.filter((other) => other === label).length
      most.set(label, Math.max(count, most.get(label) ?? 0))
    }
  }
  return [...most]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([label, count]) => (count === 1 ? label : `${label} (${count})`))
}

/**
 * The file is not in a shape the merged layout can be dealt out of; each throw
 * says which. A class of its own so `scripts/validate-preview.ts` can report
 * exactly these as a finding for the file, and still stop on anything else — a
 * path that does not exist, or a bug here — which is not the author's to fix.
 */
export class UnreadablePreviewError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "UnreadablePreviewError"
  }
}

export function readPreviewHalves(dir: string): PreviewHalves | null {
  const layout = resolvePreviewLayout((file) => existsSync(join(dir, file)))
  if (layout === null) return null

  if (layout === "split") {
    const lightPath = join(dir, LIGHT_PREVIEW_FILE)
    const darkPath = join(dir, DARK_PREVIEW_FILE)
    return splitLayoutHalves(
      readFileSync(lightPath, "utf8"),
      readFileSync(darkPath, "utf8"),
      statSync(lightPath).size,
      statSync(darkPath).size
    )
  }

  // The deal-out assumes the shape `.claude/agents/preview-html-author.md` asks authors to
  // write: the page's structural CSS and light tokens first, then one trailing sheet of
  // `[data-theme="dark"]` overrides. Structural rules mixed into the dark sheet would split the
  // wrong way without failing, because the counts still line up.
  const mergedPath = join(dir, MERGED_PREVIEW_FILE)
  return splitMergedPreview(
    readFileSync(mergedPath, "utf8"),
    statSync(mergedPath).size
  )
}

/**
 * The split layout's two files, which are also its two download units. Exported for the
 * staging path's `--light`/`--dark` arm, so both arms of that CLI agree on what a download
 * unit is.
 */
export function splitLayoutHalves(
  light: string,
  dark: string,
  lightBytes: number,
  darkBytes: number
): PreviewHalves {
  return {
    light,
    dark,
    lightBytes,
    darkBytes,
    served: [
      { name: LIGHT_PREVIEW_FILE, html: light, bytes: lightBytes },
      { name: DARK_PREVIEW_FILE, html: dark, bytes: darkBytes },
    ],
    // The split layout carries no templates.
    variantAnchors: [],
    unringedInputs: unringedIn(light, dark),
  }
}

/**
 * The merged-file half of `readPreviewHalves`, exposed for the staging path:
 * the skill pipeline validates a file the author just wrote, before it has a
 * slug directory to live in.
 */
export function splitMergedPreview(raw: string, bytes: number): PreviewHalves {
  const lightDom = new JSDOM(raw)
  const lightDoc = lightDom.window.document
  const lightStyles = [...lightDoc.querySelectorAll("style")]
  // The invariant is "the last block is dark, everything before it is light", not "there are
  // two": a light half may ship two blocks of its own. Fewer than two means no dark sheet, and
  // dealing the blocks out would hand back two light documents.
  if (lightStyles.length < 2) {
    throw new UnreadablePreviewError(
      `${MERGED_PREVIEW_FILE} carries ${lightStyles.length} <style> block(s); ` +
        `the merged layout needs the page's own CSS plus a trailing ` +
        `[data-theme="dark"] sheet.`
    )
  }
  // Every step below trusts that the last block is dark: the light half drops the last
  // `<style>`, the dark sheet is unscoped in the source text, and the dark half keeps the last
  // `<style>` left standing. If another sheet ends up last, it becomes the dark sheet and the
  // real one leaks into the light half without any rule noticing. Two checks keep "last"
  // meaning "dark".
  //
  // Every sheet sits in `<head>`. A live `<style>` in the body comes after the dark sheet,
  // whether written directly, in an icon's `<svg>`, or inside an SVG-namespace `<template>`
  // (a live element, not inert content).
  const stray = lightStyles.find((s) => !lightDoc.head.contains(s))
  if (stray !== undefined) {
    throw new UnreadablePreviewError(
      `${MERGED_PREVIEW_FILE}: a <style> block sits outside <head>, inside ` +
        `<${stray.parentElement?.localName ?? "body"}>. The merged layout ` +
        `finds its [data-theme="dark"] sheet as the last <style> in the file, ` +
        `and a sheet after it takes its place. Keep every <style> in <head>, ` +
        `with the [data-theme="dark"] sheet last.`
    )
  }
  // And the last sheet carries the dark scope. Staying in `<head>` is not enough: the parser
  // moves a `<style>` written between `</head>` and `<body>` into `<head>`, and reads one inside
  // a `<noscript>` there as live (it parses with scripting off; a browser does not apply it).
  // Either lands after the dark sheet. A light sheet may carry the dark scope too, so only the
  // last is checked.
  const darkSheet = defined(lightStyles.at(-1), "the last <style> block")
  const darkCss = darkSheet.textContent
  if (!darkCss.includes(DARK_SCOPE)) {
    throw new UnreadablePreviewError(
      `${MERGED_PREVIEW_FILE}: the last <style> block does not carry the ` +
        `[data-theme="dark"] scope, so a sheet written after the dark one would ` +
        `be read as the dark sheet. Keep the [data-theme="dark"] sheet as the ` +
        `last <style> in <head>, with nothing after it.`
    )
  }
  assertReadableVariants(lightDoc)
  // Read before the templates are taken out of the light document below.
  const variantAnchors = readVariantAnchors(lightDoc)
  darkSheet.remove()
  removeDarkVariants(lightDoc)

  // The dark sheet is unscoped in the source text, not by assigning the parsed element's
  // textContent: that assignment re-parses the sheet, and a sheet jsdom cannot parse (a stray
  // "}", a nested rule) would print a second "Could not parse CSS stylesheet" line for no change
  // in what the gate decides. That line is jsdom's own, not a finding; the validator reports a
  // stray brace itself (`strayClosingBraces`).
  const darkDom = new JSDOM(unscopeDarkBlock(raw, darkCss))
  const darkDoc = darkDom.window.document
  applyDarkVariants(darkDoc)
  const darkStyles = [...darkDoc.querySelectorAll("style")]
  for (const el of darkStyles.slice(0, -1)) el.remove()
  // This makes the validator's `data-theme-mismatch` check vacuous for the dark half of a
  // merged file. There is one `<html>`, and the light half checks that it rests in light.
  darkDoc.documentElement.setAttribute("data-theme", "dark")

  const light = lightDom.serialize()
  const dark = darkDom.serialize()
  return {
    light,
    dark,
    lightBytes: bytes,
    darkBytes: bytes,
    // `raw`, not a serialized half (`PreviewHalves.served`).
    served: [{ name: MERGED_PREVIEW_FILE, html: raw, bytes }],
    variantAnchors,
    unringedInputs: unringedIn(light, dark),
  }
}

/* ------------------------------------------------------------------------ *
 * Undoing the dark scope
 *
 * Every dark selector carries a `[data-theme="dark"]` prefix so the two sheets can share one
 * document. Left in place, it makes `identical-style-blocks` unanswerable: every prefixed
 * selector differs from its light twin, so the rule could never fire on the merged layout.
 * Stripping the prefix restores that question and hands the other selector-reading rules the
 * selectors their authors wrote.
 * ------------------------------------------------------------------------ */

// `DARK_SCOPE` and `unscopeSelector` live in `selector-text.ts`, where the validator can reach
// them without taking this module's jsdom along.
const NESTED_AT_RULE = /^@(media|supports|container|layer|scope)\b/i

/**
 * Blank comments, string literals, escaped characters and the inside of unquoted `url(…)` out
 * in place, so every byte offset in the copy still names the same byte in the original.
 *
 * The walk below finds rule boundaries with `indexOf("{")` and a brace counter, `statementCut`
 * looks for `;`, and `splitTopLevel` looks for `,`. Any of them would read such a character out
 * of a comment or a quoted value, and one stray character desynchronises the walk for the rest
 * of the sheet: each following rule keeps its `[data-theme="dark"]` prefix. `content: "{"` is
 * ordinary in a preview that puts code on screen.
 *
 * Strings, escapes and urls are read through `endOfSpelling`, as the validator's rule walk reads
 * them, so the two cut a sheet at the same braces. Comments the validator's rule walk does not
 * read this way: its stripper (`stripCssComments`) knows no strings, and a comment opener inside
 * one is on the list `unreadDarkScopes` keeps.
 *
 * Blanking rather than deleting keeps the scan index-for-index aligned with the original, so
 * every slice can be taken from the author's bytes. Newlines stay so line offsets hold too.
 */
function blankInert(css: string): string {
  const out = css.split("")
  const blank = (from: number, to: number) => {
    for (let k = from; k < to; k++) if (out[k] !== "\n") out[k] = " "
  }
  let i = 0
  while (i < css.length) {
    const c = css[i]
    if (c === "/" && css[i + 1] === "*") {
      const end = css.indexOf("*/", i + 2)
      const stop = end === -1 ? css.length : end + 2
      blank(i, stop)
      i = stop
      continue
    }
    // An unterminated string ends at the newline, the way a CSS parser recovers; that newline
    // is not part of the string. Of a url the brackets stay, for the readers below that count
    // them.
    const end = endOfSpelling(css, i)
    if (end !== i) {
      if (c === '"' || c === "'" || c === "\\") blank(i, end + 1)
      else blank(i + 4, css[end] === ")" ? end : end + 1)
      i = end + 1
      continue
    }
    i++
  }
  return out.join("")
}

/**
 * The last `;` outside parens, where a prelude's at-rules end.
 *
 * Always handed a slice of the blanked scan, so a `;` inside a quoted value or an unquoted
 * `url(…)` is already erased. Parens are still tracked for every other function
 * (`@import x supports(a; b)`).
 */
function statementCut(prelude: string): number {
  let paren = 0
  let cut = -1
  for (let i = 0; i < prelude.length; i++) {
    const c = prelude[i]
    if (c === "(") paren++
    else if (c === ")" && paren > 0) paren--
    else if (paren === 0 && c === ";") cut = i
  }
  return cut
}

/**
 * A `<style>` block in the text, read loosely: opened by any tag whose name
 * starts with `style`, closed by `</style>` as written. The preview validator's
 * `styleSheets` reads both tags as a browser does (`<style-guide>` opens no
 * sheet, `</style >` closes one); this does not, and need not: a block is used
 * only when its content is the dark sheet exactly (`unscopeDarkBlock`), so one
 * cut in the wrong place matches nothing. The cost is a refusal — a block that
 * runs on over the dark sheet's start, or past its end, leaves none to unscope
 * and the file is turned away as unreadable — never a wrong block.
 */
const STYLE_BLOCK = /<style[^>]*>([\s\S]*?)<\/style>/gi

/**
 * Rewrite the dark `<style>` block of a merged file in the text: the one block whose content is
 * the sheet the parser took as dark, so a `<style>` string inside a `<script>` or a comment
 * cannot stand in for it. The parser normalises CR LF to LF inside the sheet, so the raw text
 * is compared the same way.
 *
 * The match has to be unique: a regex does not know where a `<script>` or a comment begins, so
 * a second block with the same content cannot be told apart from the sheet itself.
 */
function unscopeDarkBlock(raw: string, darkCss: string): string {
  const matches = [...raw.matchAll(STYLE_BLOCK)].filter(
    (block) =>
      defined(block[1], "the body of a <style> block").replace(
        /\r\n?/g,
        "\n"
      ) === darkCss
  )
  if (matches.length > 1) {
    throw new UnreadablePreviewError(
      `${MERGED_PREVIEW_FILE}: the [data-theme="dark"] sheet appears ` +
        `${matches.length} times in the source text (a copy inside a <script> ` +
        `or a comment counts), so the block to unscope is ambiguous. Keep ` +
        `exactly one copy of the dark sheet, last in <head>.`
    )
  }
  const dark = matches.at(0)
  if (dark === undefined) {
    throw new UnreadablePreviewError(
      `${MERGED_PREVIEW_FILE}: the [data-theme="dark"] sheet the parser reads ` +
        `is not a <style> block in the source text, so it cannot be unscoped. ` +
        `Write the dark sheet as a plain <style> block, last in <head>.`
    )
  }
  const { index } = dark
  const [whole, bodyOfBlock] = dark
  const css = defined(bodyOfBlock, "the body of the dark <style> block")
  // A function replacement, so `$&`-style sequences in the CSS stay literal.
  const rewritten = whole.replace(css, () => unscopeDarkSheet(css))
  return raw.slice(0, index) + rewritten + raw.slice(index + whole.length)
}

/**
 * Rewrite only the scope prefixes, leaving every other byte where it was, so the other readers
 * see the selectors and declarations the author wrote. Keeping the bytes does not on its own
 * make the copy question answerable: a dark sheet that copies light can still differ from it in
 * spacing, which `normalizeStyle` in `preview-validator.ts` folds away; the two are a pair.
 */
export function unscopeDarkSheet(css: string): string {
  return unscopeScan(css, blankInert(css))
}

/**
 * `scan` is `css` passed through `blankInert`; it decides where things start and end, `css`
 * supplies the bytes that get emitted. The two are the same length.
 */
function unscopeScan(css: string, scan: string): string {
  const out: Array<string> = []
  let i = 0
  while (i < css.length) {
    const open = scan.indexOf("{", i)
    if (open === -1) {
      out.push(css.slice(i))
      break
    }
    let depth = 1
    let j = open + 1
    while (j < css.length && depth > 0) {
      if (scan[j] === "{") depth++
      else if (scan[j] === "}") depth--
      j++
    }
    const prelude = css.slice(i, open)
    const body = css.slice(open + 1, j - 1)
    // Statement at-rules can precede the selector in one prelude
    // (`@import url(x); .hero {`); only the part after the last `;` is one.
    const cut = statementCut(scan.slice(i, open))
    const head = cut === -1 ? "" : prelude.slice(0, cut + 1)
    const selector = cut === -1 ? prelude : prelude.slice(cut + 1)
    const selectorScan =
      cut === -1 ? scan.slice(i, open) : scan.slice(i + cut + 1, open)
    const trimmed = selectorScan.trim()

    if (trimmed.startsWith("@")) {
      const inner = NESTED_AT_RULE.test(trimmed)
        ? unscopeScan(body, scan.slice(open + 1, j - 1))
        : body
      out.push(`${head}${selector}{${inner}}`)
    } else {
      const rewritten = splitTopLevel(selector, selectorScan)
        .map(({ piece, scan: pieceScan }) => {
          // Measured on the blanked copy, so a comment ahead of the selector
          // counts as leading padding and is handed back untouched instead of
          // being fed to `unscopeSelector`, which would not see past it.
          const lead = (/^\s*/.exec(pieceScan)?.[0] ?? "").length
          const trail = (/\s*$/.exec(pieceScan)?.[0] ?? "").length
          const core = piece.slice(lead, piece.length - trail)
          return `${piece.slice(0, lead)}${unscopeSelector(core)}${piece.slice(piece.length - trail)}`
        })
        .join(",")
      out.push(`${head}${rewritten}{${body}}`)
    }
    i = j
  }
  return out.join("")
}

/**
 * `real.split(",")`, cut at the commas `scan` sees and only where a comma separates two
 * selectors. Parens are counted for the same reason `statementCut` counts them:
 * `:is(.a, .b) .x` is one selector. Cut in two, an arm that is itself a scope compound
 * (`:is(.x, [data-theme="dark"].y)`) would go through `unscopeSelector` on its own and reach
 * every pair rule as `:is(.x, :root.y)`, a selector no author wrote.
 */
function splitTopLevel(
  real: string,
  scan: string
): Array<{ piece: string; scan: string }> {
  const out: Array<{ piece: string; scan: string }> = []
  let start = 0
  let paren = 0
  for (let i = 0; i <= scan.length; i++) {
    if (i !== scan.length) {
      const c = scan[i]
      if (c === "(") {
        paren++
        continue
      }
      if (c === ")") {
        if (paren > 0) paren--
        continue
      }
      if (c !== "," || paren > 0) continue
    }
    out.push({ piece: real.slice(start, i), scan: scan.slice(start, i) })
    start = i + 1
  }
  return out
}

/**
 * Refuse a template layout no reader can resolve.
 *
 * First, a `<style>` inside any template, at any depth. The dark half keeps the last `<style>`
 * left standing after `applyDarkVariants` moves a variant template's content into the document,
 * so a sheet written there would be kept as the dark sheet and the real one dropped. A sheet in
 * a plain template stays inert but is refused anyway: "no `<style>` in a template" is a rule an
 * author can follow without knowing which templates get swapped in. Dark-only rules belong in
 * the trailing `[data-theme="dark"]` sheet.
 *
 * Then the swap shapes. A `swap` is defined by the node in front of it, so the two shapes below
 * carry no answer, and every other layer fails silently on them: the runtime and
 * `applyDarkVariants` each pick something plausible and the dark rendering keeps the light
 * prose.
 *
 * These throw rather than report an issue, like the `<style>`-count check: none is a judgement
 * about the design, only a file this layout cannot be dealt out of. A node in front that the
 * template was not written for is a judgement, so `readVariantAnchors` hands that pairing to
 * the validator, which blocks on it.
 */
function assertReadableVariants(doc: Document): void {
  const XHTML = "http://www.w3.org/1999/xhtml"
  // Inside `<svg>` (or MathML) a `<template>` tag parses as a foreign element with no
  // `content`. The attribute selector every reader uses still finds one that carries
  // `data-theme-variant`, and the runtime's `importNode` and `readVariantAnchors` both fail on
  // the missing `content`.
  for (const tpl of variantTemplates(doc)) {
    if (tpl.namespaceURI !== XHTML) {
      throw new UnreadablePreviewError(
        `${MERGED_PREVIEW_FILE}: a variant template inside <svg> parses as a ` +
          `foreign element with no content, so the dark variant cannot be ` +
          `swapped in. Put the template outside the <svg> and swap the whole ` +
          `icon.`
      )
    }
  }
  // The type selector matches those foreign `template` elements too, so only
  // HTML templates are walked for sheets.
  const htmlTemplates = (root: ParentNode): Array<HTMLTemplateElement> =>
    [...root.querySelectorAll<HTMLTemplateElement>("template")].filter(
      (el) => el.namespaceURI === XHTML
    )
  // Grows while it is walked: a template's content is a fragment of its own,
  // so a nested template is reachable only through its parent's `content`.
  const templates = htmlTemplates(doc)
  for (const tpl of templates) {
    // Namespace-blind on purpose: an `<svg><style>` swapped in from a variant
    // template is also a `style` element to the dark half's last-sheet step, so
    // it displaces the dark sheet just as an HTML one does.
    if (tpl.content.querySelector("style") !== null) {
      throw new UnreadablePreviewError(
        `${MERGED_PREVIEW_FILE}: a <template> holds a <style> block. The ` +
          `merged layout finds its [data-theme="dark"] sheet by position, and ` +
          `a sheet inside a template takes its place in the dark half. Put ` +
          `dark-only rules in the trailing [data-theme="dark"] sheet.`
      )
    }
    templates.push(...htmlTemplates(tpl.content))
  }
  for (const tpl of variantTemplates(doc)) {
    if (tpl.getAttribute("data-theme-op") === "insert") continue
    const light = previousContentSibling(tpl)
    if (light === null) {
      throw new UnreadablePreviewError(
        `${MERGED_PREVIEW_FILE}: a template[data-theme-variant="dark"] with no ` +
          `preceding node has nothing to swap. Content dark adds and light has ` +
          `no counterpart for takes data-theme-op="insert".`
      )
    }
    if (
      light.nodeType === 1 &&
      (light as Element).hasAttribute("data-theme-variant")
    ) {
      throw new UnreadablePreviewError(
        `${MERGED_PREVIEW_FILE}: a swap template follows another variant ` +
          `template, so the node it was written for is no longer in front of ` +
          `it. Put the swap first and the insert after it.`
      )
    }
  }
}

function variantTemplates(doc: Document): Array<HTMLTemplateElement> {
  return [
    ...doc.querySelectorAll<HTMLTemplateElement>(
      'template[data-theme-variant="dark"]'
    ),
  ]
}

/**
 * What each dark variant template swaps, as the parsed document says: the
 * content node in front of it and the first node it renders. This is the
 * pairing `applyDarkVariants` below and `_runtime/iframe.js` act on, read
 * before `removeDarkVariants` takes the templates out; `checkVariantAnchors`
 * in `preview-validator-variant-anchors.ts` judges it.
 *
 * `<template>`, `<script>` and `<style>` render nothing, so the dark side passes
 * over them: a template that opens with one still replaces the light node with
 * what follows, and one holding nothing else is as empty as whitespace. The
 * light side does not — a plain template in front IS what dark removes.
 */
function readVariantAnchors(doc: Document): Array<VariantAnchor> {
  return variantTemplates(doc).map((tpl): VariantAnchor => {
    const light = previousContentSibling(tpl)
    const dark = [...tpl.content.childNodes].find(
      (n) => !isFormatting(n) && !rendersNothing(n)
    )
    return {
      op: tpl.getAttribute("data-theme-op") === "insert" ? "insert" : "swap",
      light: light === null ? null : anchorSig(light),
      dark: dark === undefined ? null : anchorSig(dark),
    }
  })
}

function rendersNothing(node: Node): boolean {
  return (
    node.nodeType === 1 &&
    ["template", "script", "style"].includes((node as Element).localName)
  )
}

function anchorSig(node: Node): AnchorSig {
  if (node.nodeType !== 1) return { kind: "text" }
  const el = node as Element
  // `classList` is already an ordered set, so it needs sorting, not deduping.
  return {
    kind: "element",
    tag: el.localName,
    classes: [...el.classList].sort(),
  }
}

/** The light rendering: every dark variant stays unused and the anchor goes. */
export function removeDarkVariants(doc: Document): void {
  for (const tpl of variantTemplates(doc)) tpl.remove()
}

/**
 * Whitespace-only text and comments are formatting, not the node a `swap`
 * swaps. A hand-written file indents its markup, so `previousSibling` on an
 * indented template is the newline in front of it — removing that leaves the
 * light prose on screen and the dark prose unused. `_runtime/iframe.js` skips
 * the same two node types for the same reason.
 */
function previousContentSibling(node: Node): Node | null {
  let prev = node.previousSibling
  while (prev !== null && isFormatting(prev)) prev = prev.previousSibling
  return prev
}

/** Comments and whitespace-only text — what the runtime's `contentNode` skips. */
function isFormatting(node: Node): boolean {
  return (
    node.nodeType === 8 ||
    (node.nodeType === 3 && (node.textContent ?? "").trim() === "")
  )
}

/**
 * The dark rendering. `data-theme-op` names which of the two moves applies:
 * `insert` for content light has no counterpart for, `swap` otherwise — and a
 * swap with empty content means the light node is simply absent in dark.
 *
 * The template's whole child list moves, not `content.firstChild`: indentation
 * puts a text node first, and a template holding two nodes would otherwise give
 * up the second.
 */
export function applyDarkVariants(doc: Document): void {
  for (const tpl of variantTemplates(doc)) {
    const content = [...tpl.content.childNodes]
    if (tpl.getAttribute("data-theme-op") !== "insert") {
      const light = previousContentSibling(tpl)
      if (light !== null) light.parentNode?.removeChild(light)
    }
    for (const node of content) tpl.parentNode?.insertBefore(node, tpl)
    tpl.remove()
  }
}
