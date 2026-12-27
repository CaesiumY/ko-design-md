import ts from "typescript"
import { defined } from "./defined"

/** A comment line that breaks `.claude/rules/code-comments.md`. */
export type CommentProblem = { line: number; reason: string }

function scriptKind(file: string): ts.ScriptKind {
  if (file.endsWith(".tsx")) return ts.ScriptKind.TSX
  if (file.endsWith(".ts")) return ts.ScriptKind.TS
  return ts.ScriptKind.JS
}

/** A code file parsed by its extension, each node knowing its parent. */
export function parseCode(file: string, text: string): ts.SourceFile {
  return ts.createSourceFile(
    file,
    text,
    ts.ScriptTarget.Latest,
    true,
    scriptKind(file)
  )
}

// Every comment once, read from the trivia around each token. A scan of the raw
// text would also take `//` inside strings, regexes and JSX text for comments,
// and the trivia scan does the same with JSX text, so ranges inside it go.
// JSDoc nodes are walked too, so a `//` inside a doc comment comes back as a
// range of its own; a range that starts inside an earlier one goes.
export function commentRanges(source: ts.SourceFile): Array<ts.CommentRange> {
  const text = source.text
  const found = new Map<number, ts.CommentRange>()
  const jsxText: Array<ts.Node> = []
  const visit = (node: ts.Node) => {
    const ranges = [
      ...(ts.getLeadingCommentRanges(text, node.getFullStart()) ?? []),
      ...(ts.getTrailingCommentRanges(text, node.getEnd()) ?? []),
    ]
    for (const range of ranges) found.set(range.pos, range)
    if (node.kind === ts.SyntaxKind.JsxText) {
      jsxText.push(node)
      return
    }
    for (const child of node.getChildren(source)) visit(child)
  }
  visit(source)
  const sorted = [...found.values()]
    .filter(({ pos }) => !jsxText.some((n) => pos >= n.pos && pos < n.end))
    .sort((a, b) => a.pos - b.pos)
  let end = -1
  return sorted.filter((range) => {
    if (range.pos < end) return false
    end = range.end
    return true
  })
}

// `#` and digits, a word that names an issue or a PR before a number, or the
// number in an issue or pull request address. A leading `&` is an HTML
// character reference (`&#106;`), not a number.
const ISSUE_NUMBER =
  /(?<![&\w])(?:(?:pr|prs|issues?|이슈)\s*#?\d+|#\d+)\b|\/(?:pull|issues)\/\d+\b/gi
// Code spans: what sits between backticks is an example, a selector or a value.
const CODE_SPAN = /`[^`]*`/g
// A CSS declaration in lower case, as a stylesheet writes it, up to the hex:
// `color: #222`, `--brand: #333`, `border: 1px solid #333`.
const COLOUR_PROPERTY =
  /(?:^|[\s;{,(])(?:--[a-z0-9-]+|color|background|fill|stroke|border(?:-[a-z-]+)?|outline|[a-z-]+-color)\s*:\s*(?:(?:\d+(?:\.\d+)?(?:px|em|rem|%)|solid|dashed|dotted|double|inset)\s+)*$/

// A hex colour can be all digits (`#808080`). Issue numbers stay under five
// digits, so six or eight digits are a colour, and so is black (`#000`), which
// no issue has. Other three or four digits are one only as a CSS colour
// property's value (`color: #222`); in prose they go in backticks.
function isColour(prose: string, index: number, match: string): boolean {
  if (!match.startsWith("#")) return false
  const digits = match.length - 1
  if (digits === 6 || digits === 8) return true
  if (match === "#000") return true
  return (
    (digits === 3 || digits === 4) &&
    COLOUR_PROPERTY.test(prose.slice(0, index))
  )
}

// The one list of phrases that put a past state in a comment. A present passive tells
// no story, so `used to` passes within two words after exactly these: `is`, `are`,
// `isn't`, `aren't`, `be`, `being`, `get`, `gets`, `has been`, `have been`. It also
// passes right after `'s` or `'re`. `was used to` tells one and is reported.
// The two words may not be `was`, `were` or a subject pronoun, so `is what we used to`
// is reported. Any other words pass, a past story among them, and review reads those:
// `is what used to happen`, `is what users used to do`.
// `'s` gets no two-word slot, since `the app's old loader used to` is a possessive.
// `was being used to` passes too, since `being` is on the list.
// Each comment line is read alone, so a phrase split over two lines passes too.
// `anymore` and 「더 이상」 are not on the list, since a present limit uses them as well.
// Outside backticks, any other present-tense form is still reported, and a rewording
// clears it. Such as:
// - a question with a subject pronoun: `why is it used to build`, `are you used to it`
// - a form of "be" or "get" the pattern does not list, contracted or not: `i am used to`,
//   `it has got used to`, `they've been used to`
// - a word after `'s` or `'re`, or inside a present perfect: `it's often used to`,
//   `it has also been used to`
// - punctuation or a third word before `used to`: `it is, however, used to`
// - a passive split between "be" and `used to`: `the length is` on one line, `used to` on the next
// - `used to` as a participle with no "be": `the tool used to build`
// - `previously` in its present sense: `the previously focused element`
// - a noun before 이전 + 에는: `렌더 이전에는`, which reads as `렌더 전에는`
const PAST_TENSE =
  /(?<!\b(?:is|are|be|being|get|gets|is[’']?n[’']?t|are[’']?n[’']?t|(?:has|have)\s+been)\s+(?:(?!(?:was|were|i|we|you|they|he|she|it)\b)\w+\s+){0,2}|[’'](?:s|re)\s+)\bused to\b|\b(?:no longer|previously|formerly)\b|이전에는|이전엔|예전에는|예전엔|기존에는|원래는/gi

// A path with a code file or document extension and a line number after it.
// Lines move with every edit to the file named, and nothing reruns the
// reference, so it goes stale without a test failing. Read in code spans as
// well as prose.
const FILE_LINE_REFERENCE =
  /[\w./-]+\.(?:mdx?|[cm]?[jt]sx?|json|html|css|ya?ml)(?::L?\d+(?::\d+)?|#L\d+)\b/g

const MAX_LINE = 100

const TEST_FILE = /\.(?:test\.tsx?|spec\.ts)$/

const HELPER_DOC =
  "doc comment on a private test helper: delete what repeats the code and " +
  "keep a reason as `//` (.claude/rules/code-comments.md 「테스트 파일」)"

// Whether the words are a summary or a reason is not decidable here, so a reason
// in this form is reported too.
function helperDocs(source: ts.SourceFile): Array<number> {
  const found: Array<number> = []
  const visit = (node: ts.Node) => {
    if (
      (ts.isFunctionDeclaration(node) || ts.isVariableStatement(node)) &&
      !node.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)
    ) {
      const docs = ts.getJSDocCommentsAndTags(node).filter(ts.isJSDoc)
      found.push(...docs.map((doc) => doc.pos))
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  return found
}

/** The comment lines of one code file that break the comment rules. */
export function lintComments(
  file: string,
  text: string
): Array<CommentProblem> {
  const source = parseCode(file, text)
  // Line numbers count line feeds only, as editors and `git grep` do; the
  // compiler also breaks lines at U+2028.
  const lines = text.split("\n")
  const lineOf = (pos: number) => text.slice(0, pos).split("\n").length
  const problems: Array<CommentProblem> = []
  const measured = new Set<number>()
  for (const range of commentRanges(source)) {
    const comment = text.slice(range.pos, range.end)
    const first = lineOf(range.pos)
    comment.split("\n").forEach((body, i) => {
      const line = first + i
      measured.add(line)
      const prose = body.replace(CODE_SPAN, (span) => " ".repeat(span.length))
      for (const match of prose.matchAll(ISSUE_NUMBER)) {
        if (isColour(prose, match.index, match[0])) continue
        problems.push({ line, reason: `issue or PR number: ${match[0]}` })
      }
      for (const match of prose.matchAll(PAST_TENSE)) {
        problems.push({ line, reason: `past-tense phrase: ${match[0]}` })
      }
      for (const match of body.matchAll(FILE_LINE_REFERENCE)) {
        problems.push({ line, reason: `file and line reference: ${match[0]}` })
      }
    })
  }
  if (TEST_FILE.test(file)) {
    for (const pos of helperDocs(source)) {
      problems.push({ line: lineOf(pos), reason: HELPER_DOC })
    }
  }
  for (const line of measured) {
    const row = defined(lines[line - 1], `comment line ${line}`)
    const length = [...row.replace(/\r$/, "")].length
    if (length > MAX_LINE) {
      problems.push({
        line,
        reason: `comment line over ${MAX_LINE} characters: ${length}`,
      })
    }
  }
  return problems.sort((a, b) => a.line - b.line)
}
