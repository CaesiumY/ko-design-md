import ts from "typescript"

/** A comment line that breaks `.claude/rules/code-comments.md`. */
export type CommentProblem = { line: number; reason: string }

function scriptKind(file: string): ts.ScriptKind {
  if (file.endsWith(".tsx")) return ts.ScriptKind.TSX
  if (file.endsWith(".ts")) return ts.ScriptKind.TS
  return ts.ScriptKind.JS
}

// Every comment once, read from the trivia around each token. A scan of the raw
// text would also take `//` inside strings, regexes and JSX text for comments.
function commentRanges(source: ts.SourceFile): Array<ts.CommentRange> {
  const text = source.text
  const found = new Map<number, ts.CommentRange>()
  const visit = (node: ts.Node) => {
    const ranges = [
      ...(ts.getLeadingCommentRanges(text, node.getFullStart()) ?? []),
      ...(ts.getTrailingCommentRanges(text, node.getEnd()) ?? []),
    ]
    for (const range of ranges) found.set(range.pos, range)
    if (node.kind === ts.SyntaxKind.JsxText) return
    for (const child of node.getChildren(source)) visit(child)
  }
  visit(source)
  return [...found.values()].sort((a, b) => a.pos - b.pos)
}

// `#` and digits, or a word that names an issue or a PR before a number. A
// leading `&` is an HTML character reference (`&#106;`), not a number.
const ISSUE_NUMBER = /(?<![&\w])(?:(?:PRs?|[Ii]ssues?|이슈)\s*#?\d+|#\d+)\b/g
// Code spans: what sits between backticks is an example, a selector or a value.
const CODE_SPAN = /`[^`]*`/g

// A hex colour can be all digits (`#808080`). Issue numbers stay under five
// digits, so six or eight digits are a colour; three or four are one only
// right after a CSS property's colon (`color: #222`).
function isColour(body: string, index: number, match: string): boolean {
  if (!match.startsWith("#")) return false
  const digits = match.length - 1
  if (digits === 6 || digits === 8) return true
  return (digits === 3 || digits === 4) && /:\s*$/.test(body.slice(0, index))
}

// The one list of phrases that put a past state in a comment. `used to` after a
// form of "be" is the passive (`is used to build`), which tells no story.
const PAST_TENSE =
  /(?<!\b(?:is|are|be|been|being|was|were|get|gets|got)\s+)\bused to\b|\b(?:no longer|previously|formerly|anymore|any more)\b|이전에는|예전에는/gi

// The comment with its code spans blanked, so indexes still line up.
function prose(body: string): string {
  return body.replace(CODE_SPAN, (span) => " ".repeat(span.length))
}

function issueNumbers(body: string): Array<string> {
  const text = prose(body)
  return [...text.matchAll(ISSUE_NUMBER)]
    .filter((match) => !isColour(text, match.index, match[0]))
    .map((match) => match[0])
}

// Comments that tools read. What follows them is theirs to judge, length too.
const DIRECTIVE =
  /^(?:\/\/|\/\*)\s*(?:eslint[- ]|@ts-|prettier-ignore|@vite-ignore|@vitest-environment|istanbul |c8 |\/\s*<reference)/

const MAX_LINE = 100

/** The comment lines of one code file that break the comment rules. */
export function lintComments(
  file: string,
  text: string
): Array<CommentProblem> {
  const source = ts.createSourceFile(
    file,
    text,
    ts.ScriptTarget.Latest,
    true,
    scriptKind(file)
  )
  const lines = text.split("\n")
  const problems: Array<CommentProblem> = []
  const commentLines = new Set<number>()
  for (const range of commentRanges(source)) {
    const comment = text.slice(range.pos, range.end)
    if (DIRECTIVE.test(comment)) continue
    const first = source.getLineAndCharacterOfPosition(range.pos).line
    comment.split("\n").forEach((body, i) => {
      const line = first + i + 1
      commentLines.add(line)
      for (const number of issueNumbers(body)) {
        problems.push({ line, reason: `issue or PR number: ${number}` })
      }
      for (const match of prose(body).matchAll(PAST_TENSE)) {
        problems.push({ line, reason: `past-tense phrase: ${match[0]}` })
      }
    })
  }
  for (const line of commentLines) {
    const length = [...lines[line - 1].replace(/\r$/, "")].length
    if (length > MAX_LINE) {
      problems.push({
        line,
        reason: `comment line over ${MAX_LINE} characters: ${length}`,
      })
    }
  }
  return problems.sort((a, b) => a.line - b.line)
}
