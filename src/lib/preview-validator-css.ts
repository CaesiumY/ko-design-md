import { defined } from "./defined"
import { endOfSpelling, withoutStrings } from "./selector-text"

// CSS segmentation for the preview checks: comment-stripped, depth-tracked.

export interface CssRule {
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
export interface CssAtBlock {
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
export function atRulePreludeKey(prelude: string): string {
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

export function stripCssComments(css: string): string {
  return css.replace(CSS_COMMENT, " ")
}

// Block-less statement at-rules (`@import url(…);`, `@layer a, b;`) sit in
// front of the next rule's selector, because the rule walk (`walkCssRules`)
// reads everything up to the next "{" as the selector. Left there, they make
// the selector start with "@" and the real rule is skipped. Keep only what
// follows the last top-level ";". Quotes and parentheses are skipped because
// an @import URL carries its own semicolons (`wght@400;500;700`).
export function dropStatementAtRules(prelude: string): string {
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
export function blockOpen(css: string, from: number): number {
  for (let k = from; k < css.length; k++) {
    if (css[k] === "{") return k
    k = endOfSpelling(css, k)
  }
  return -1
}

export function parseCssRules(css: string): Array<CssRule> {
  const out: Array<CssRule> = []
  walkCssRules(css, false, { text: "", key: "" }, out, [])
  return out
}

/**
 * The walk behind `parseCssRules`. `atBlocks` collects the at-rule blocks the
 * walk does not descend into, for the one reader that asks whether a dark sheet
 * repeats them.
 */
export function walkCssRules(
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
export function styleSheets(
  html: string
): Array<{ css: string; start: number }> {
  return [...html.matchAll(STYLE_ELEMENT)].map((m) => ({
    css: defined(m[1], "the body of a <style> element"),
    start: m.index + m[0].indexOf(">") + 1,
  }))
}

export function styleContent(html: string): string {
  return styleSheets(html)
    .map((sheet) => sheet.css)
    .join("\n")
}

/** Every style rule and unopened at-rule block of a document's sheets. */
export function readSheets(html: string): {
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

/**
 * Does a rule body hold a block of its own — a rule or an at-rule nested in
 * it? The walk does not open one: it reaches the readers as part of a
 * declaration. A brace inside a string or a `url(…)` is not a block. A custom
 * property whose value is a brace block reads the same and is taken for one.
 */
export function holdsNestedBlock(body: string): boolean {
  let depth = 0
  for (const ch of withoutStrings(body)) {
    if (ch === "(") depth++
    else if (ch === ")" && depth > 0) depth--
    else if (ch === "{" && depth === 0) return true
  }
  return false
}
