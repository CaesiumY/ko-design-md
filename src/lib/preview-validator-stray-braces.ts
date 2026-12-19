import { blankCssComments, endOfSpelling } from "./selector-text"
import {
  blockOpen,
  dropStatementAtRules,
  styleSheets,
} from "./preview-validator-css"
import { block } from "./preview-validator-issue"
import type { ValidationIssue } from "./draft-validator"
import type { ServedDocument } from "./preview-validator-size"

// A closing brace with no block to close.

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
export function checkStrayBraces(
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
