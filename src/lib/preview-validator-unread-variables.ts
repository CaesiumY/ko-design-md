import { defined } from "./defined"
import { FRAME_CSS_HREF, TOKENS_CSS_HREF } from "./preview-marks"
import { stripCssComments, styleSheets } from "./preview-validator-css"
import { warn } from "./preview-validator-issue"
import { withoutStrings } from "./selector-text"
import type { ValidationIssue } from "./draft-validator"
import type { ServedDocument } from "./preview-validator-size"

// A custom property a preview declares and nothing reads: the preview shows a
// token only through the components that use it (ADR 0017), so such a
// declaration is code a reader has to check for nothing.

// The value runs to the end of the declaration. Read off text whose strings
// are blanked, so a semicolon or a brace in one does not end it early.
const DECLARATION = /(?<=^|[{};])\s*(--[^\s:;{}()]+)\s*:([^;{}]*)/g
const VAR = /\bvar\(\s*(--[^\s,()]+)/gi
// A container style query reads every property it names, in whatever nesting of
// conditions, up to the block it opens.
const STYLE_QUERY = /\bstyle\([^{;]*/gi
const NAME = /--[^\s:,()]+/g

const readsIn = (text: string): Array<string> => [
  ...[...text.matchAll(VAR)].map((m) => defined(m[1], "a var() name")),
  ...[...text.matchAll(STYLE_QUERY)].flatMap((m) => m[0].match(NAME) ?? []),
]

interface Declaration {
  name: string
  reads: Array<string>
  start: number
  end: number
}

function declarationsIn(css: string): Array<Declaration> {
  return [...withoutStrings(css).matchAll(DECLARATION)].map((m) => ({
    name: defined(m[1], "a custom property name"),
    reads: readsIn(defined(m[2], "a custom property value")),
    start: m.index,
    end: m.index + m[0].length,
  }))
}

function withoutSpans(css: string, spans: ReadonlyArray<Declaration>): string {
  let out = ""
  let at = 0
  for (const { start, end } of spans) {
    out += css.slice(at, start)
    at = end
  }
  return out + css.slice(at)
}

/** The document in two parts: its sheets, comments out, and everything else. */
function splitSheetsFromMarkup(html: string): {
  sheets: Array<string>
  markup: string
} {
  const sheets: Array<string> = []
  let markup = ""
  let at = 0
  for (const { css, start } of styleSheets(html)) {
    markup += html.slice(at, start)
    at = start + css.length
    sheets.push(stripCssComments(css))
  }
  return { sheets, markup: markup + html.slice(at) }
}

/**
 * The custom properties a document reads, and the ones its sheets declare.
 *
 * A property is read by a `var()` in an ordinary declaration of a sheet or by a
 * container style query there, by a `var()` anywhere in the markup (a `style`
 * or `fill` attribute), by the shared sheets every preview links, or by the
 * value of another property that is itself read.
 * An alias nothing reads therefore does not keep the token behind it.
 *
 * Read by name alone, so it errs towards quiet: a property declared in two
 * scopes and read in one is read, and so is one read only by a rule that
 * selects nothing (`standard-unused-rule` names that rule), by a shared rule
 * for a class this document does not carry, or in a comment or text of the
 * markup. A property an element's own `style` declares is not judged.
 *
 * Two spellings are misread the other way, and a property in use is named: one
 * written with a CSS escape in one place and plainly in another, and one read
 * only between a comment opener inside a string (`content: "/*"`) and the end
 * of the next comment.
 */
function variablesOf(
  html: string,
  sharedReads: ReadonlyArray<string>
): { declared: Set<string>; read: Set<string> } {
  const { sheets, markup } = splitSheetsFromMarkup(html)
  const behind = new Map<string, Array<string>>()
  const queue = [...sharedReads, ...readsIn(markup)]
  for (const css of sheets) {
    const declarations = declarationsIn(css)
    for (const { name, reads } of declarations)
      behind.set(name, [...(behind.get(name) ?? []), ...reads])
    queue.push(...readsIn(withoutStrings(withoutSpans(css, declarations))))
  }
  const read = new Set<string>()
  for (let name = queue.pop(); name !== undefined; name = queue.pop()) {
    if (read.has(name)) continue
    read.add(name)
    queue.push(...(behind.get(name) ?? []))
  }
  return { declared: new Set(behind.keys()), read }
}

/**
 * Warns on the custom properties a download declares and nothing reads, and
 * returns every one the preview does read, for the coverage metric.
 *
 * Without the shared sheets' text what they read is unknown, and a warning
 * would tell an author to take out a variable the frame draws with. So nothing
 * is judged then, and the answer is undefined.
 */
export function checkUnreadVariables(
  served: ReadonlyArray<ServedDocument>,
  readSheet: ((path: string) => string | undefined) | undefined,
  issues: Array<ValidationIssue>
): ReadonlySet<string> | undefined {
  const tokens = readSheet?.(TOKENS_CSS_HREF)
  const frame = readSheet?.(FRAME_CSS_HREF)
  if (tokens === undefined || frame === undefined) return undefined
  const sharedReads = readsIn(stripCssComments(`${tokens}\n${frame}`))
  const readAnywhere = new Set<string>()
  for (const { name, html } of served) {
    const { declared, read } = variablesOf(html, sharedReads)
    read.forEach((variable) => readAnywhere.add(variable))
    const unread = [...declared].filter((variable) => !read.has(variable))
    if (unread.length === 0) continue
    issues.push(
      warn(
        "unused-custom-property",
        name,
        `${name} declares ${unread.length} custom properties that no component, no shared sheet and no property in use reads: ${unread.map((variable) => `\`${variable}\``).join(", ")}. Take the declarations out of every sheet, dark one included — a preview declares only the tokens it draws with. If the design.md gives one to a component the preview draws, use it there instead.`
      )
    )
  }
  return readAnywhere
}

/**
 * The document with the declarations of properties outside `read` taken out of
 * its sheets, and the sheets' comments with them: what is left is the values
 * the preview can draw. For searching, not for rendering: the sheets come
 * after the markup.
 */
export function withoutUnreadVariables(
  html: string,
  read: ReadonlySet<string>
): string {
  const { sheets, markup } = splitSheetsFromMarkup(html)
  return [
    markup,
    ...sheets.map((css) =>
      withoutSpans(
        css,
        declarationsIn(css).filter(({ name }) => !read.has(name))
      )
    ),
  ].join("\n")
}
