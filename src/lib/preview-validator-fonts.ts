import { defined } from "./defined"
import { fontSrcStack, readFrontmatter } from "./frontmatter"
import { leavesSite, pageFontUrls } from "./preview-external-fonts"
import { TOKENS_CSS_HREF } from "./preview-marks"
import { stripCssComments } from "./preview-validator-css"
import { block, warn } from "./preview-validator-issue"
import { UnreadableStylesheetError } from "./oklch-drift"
import { UNLISTED_FONT_LOADS_FILE } from "./unlisted-font-loads"
import type { ValidationIssue } from "./draft-validator"
import type { PageFontLoads } from "./preview-external-fonts"
import type { PreviewValidationInput } from "./preview-validator"

// Fonts: a `font` shorthand the browser drops, and font addresses the
// design.md records against what the preview loads.

// A CSS-wide keyword is valid only as the *whole* value of a property. Mixed
// into the `font` shorthand (`font: 700 15px/1 inherit`) it makes the
// declaration invalid, and the browser drops it at parse time — silently, and
// while the same rule's `color` still applies, so the page looks nearly right.
// Unlike the grid warnings (`bare-1fr`, `no-mobile-collapse`) this is not a
// guess about layout: the declaration is invalid by the spec, so it blocks.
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

export function invalidFontDeclarations(declarations: string): Array<string> {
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
export function decodeQuoteEntities(value: string): string {
  return value
    .replace(/&quot;|&#0*34;|&#x0*22;/gi, '"')
    .replace(/&apos;|&#0*39;|&#x0*27;/gi, "'")
    .replace(/&amp;/gi, "&")
}

export function inlineInvalidFonts(html: string): Array<string> {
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
export function typographySection(raw: string): string {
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
export function checkFontSrcsLoaded(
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
export function readFontLoads(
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
export function checkFontLoadsRecorded(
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
