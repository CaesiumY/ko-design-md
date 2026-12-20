import ts from "typescript"
import { commentLines } from "./comment-lint"
import { defined } from "./defined"

/** How many lines hold a comment, before and after. */
export type CommentLineCount = { before: number; after: number }

/** What a file's code is once comments are taken out, compared before and after. */
export type Comparison =
  | { kind: "same"; commentLines: CommentLineCount }
  | {
      kind: "testNames"
      changes: Array<TestNameChange>
      commentLines: CommentLineCount
    }
  | { kind: "parseError"; line: number; message: string }
  | {
      kind: "code"
      beforeLine: number
      afterLine: number
      before: string
      after: string
    }

/** A test name that changed, at its line in the new version. */
export type TestNameChange = { line: number; before: string; after: string }

type Leaf = {
  text: string
  line: number
  pos: number
  end: number
  testName: boolean
  jsxText: boolean
  // The kind of a node rather than a token.
  node: boolean
  // For a directive: where it sits among the code tokens, so moving it counts.
  anchor: string
}

const TEST_CALLS = new Set(["describe", "it", "test"])
const TEST_MODIFIERS = new Set([
  "concurrent",
  "each",
  "fails",
  "for",
  "only",
  "runIf",
  "sequential",
  "skip",
  "skipIf",
  "todo",
  // Playwright's test.describe(...) and test.step(...)
  "describe",
  "fail",
  "fixme",
  "parallel",
  "serial",
  "slow",
  "step",
])

function scriptKind(file: string): ts.ScriptKind {
  if (file.endsWith(".tsx")) return ts.ScriptKind.TSX
  if (file.endsWith(".ts")) return ts.ScriptKind.TS
  return ts.ScriptKind.JS
}

// `it`, `it.skip`, `it.each([...])`, `describe.skipIf(x).each([...])` and the like.
function isTestCallee(expression: ts.Expression): boolean {
  if (ts.isIdentifier(expression)) return TEST_CALLS.has(expression.text)
  if (ts.isPropertyAccessExpression(expression)) {
    return (
      TEST_MODIFIERS.has(expression.name.text) &&
      isTestCallee(expression.expression)
    )
  }
  if (ts.isCallExpression(expression))
    return isTestCallee(expression.expression)
  if (ts.isTaggedTemplateExpression(expression))
    return isTestCallee(expression.tag)
  return false
}

function isTestName(node: ts.Node): boolean {
  if (
    !ts.isStringLiteral(node) &&
    !ts.isNoSubstitutionTemplateLiteral(node) &&
    !ts.isTemplateExpression(node)
  ) {
    return false
  }
  const parent = node.parent
  return (
    ts.isCallExpression(parent) &&
    parent.arguments[0] === node &&
    isTestCallee(parent.expression)
  )
}

// getChildren() also returns JSDoc nodes, which are comments here.
function isJsDoc(node: ts.Node): boolean {
  return (
    node.kind >= ts.SyntaxKind.FirstJSDocNode &&
    node.kind <= ts.SyntaxKind.LastJSDocNode
  )
}

function isJsx(node: ts.Node): boolean {
  return (
    ts.isJsxElement(node) ||
    ts.isJsxSelfClosingElement(node) ||
    ts.isJsxFragment(node)
  )
}

// Prettier wraps JSX and a returned value in parentheses only when they span lines,
// and these parentheses never change what the code does.
function reflowParentheses(node: ts.ParenthesizedExpression): boolean {
  const parent = node.parent
  return (
    isJsx(node.expression) ||
    ((ts.isReturnStatement(parent) || ts.isThrowStatement(parent)) &&
      parent.expression === node)
  )
}

// The text JSX renders: whitespace around line breaks goes, other whitespace stays.
function jsxText(raw: string): string {
  const lines = raw.split(/\r\n|\n|\r/)
  return lines
    .map((line, i) => {
      let text = line
      if (i > 0) text = text.trimStart()
      if (i < lines.length - 1) text = text.trimEnd()
      return text
    })
    .filter((line) => line !== "")
    .join(" ")
}

/** The code tokens of a file, without comments, in source order. */
function leaves(source: ts.SourceFile): Array<Leaf> {
  const out: Array<Leaf> = []
  const line = (node: ts.Node) =>
    source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1
  const push = (
    node: ts.Node,
    text: string,
    testName: boolean,
    isNode = false
  ) => {
    if (text !== "")
      out.push({
        text,
        line: line(node),
        pos: node.getStart(source),
        end: node.getEnd(),
        testName,
        jsxText: false,
        node: isNode,
        anchor: "",
      })
  }
  // Adjacent JSX text joins, so `on{" "}` + line break reads like `on `.
  const pushJsxText = (node: ts.Node, text: string) => {
    if (text === "") return
    const last = out.at(-1)
    if (last?.jsxText) last.text += text
    else {
      out.push({
        text,
        line: line(node),
        pos: node.getStart(source),
        end: node.getEnd(),
        testName: false,
        jsxText: true,
        node: false,
        anchor: "",
      })
    }
  }
  const visit = (node: ts.Node, inTestName: boolean): void => {
    if (isJsDoc(node)) return
    if (ts.isJsxExpression(node) && node.expression === undefined) return
    if (ts.isParenthesizedExpression(node) && reflowParentheses(node)) {
      visit(node.expression, inTestName)
      return
    }
    if (ts.isJsxText(node)) {
      pushJsxText(node, jsxText(node.text))
      return
    }
    // Prettier writes a space at a JSX line break as {" "}.
    if (
      ts.isJsxExpression(node) &&
      node.expression !== undefined &&
      ts.isStringLiteral(node.expression) &&
      /^\s+$/.test(node.expression.text)
    ) {
      pushJsxText(node, node.expression.text)
      return
    }
    if (isTestName(node)) {
      if (!ts.isTemplateExpression(node)) {
        push(node, node.getText(source), true)
        return
      }
      // In `it(`case ${x}`)` the literal parts are the name and `x` stays code.
      inTestName = true
    }
    const children = node.getChildren(source)
    if (children.length === 0) {
      const literalPart =
        node.kind === ts.SyntaxKind.TemplateHead ||
        node.kind === ts.SyntaxKind.TemplateMiddle ||
        node.kind === ts.SyntaxKind.TemplateTail
      // TypeScript parses `a \n => a`, but JavaScript does not.
      const brokenArrow =
        node.kind === ts.SyntaxKind.EqualsGreaterThanToken &&
        /[\n\r\u2028\u2029]/.test(
          source.text.slice(node.getFullStart(), node.getStart(source))
        )
      const text = node.getText(source)
      push(
        node,
        brokenArrow ? `(line break) ${text}` : text,
        inTestName && literalPart
      )
      return
    }
    // A line break in a comment can change the tree without changing a token
    // (`return /*\n*/ 1`), so each node's kind counts too.
    if (node.kind !== ts.SyntaxKind.SyntaxList)
      push(node, `(${ts.SyntaxKind[node.kind]})`, false, true)
    children.forEach((child, i) => {
      if (!reflowToken(node, children, i)) visit(child, inTestName)
    })
  }
  visit(source, false)
  return out
}

// Tokens Prettier adds or drops with line breaks: a trailing comma (but not one that
// leaves an array hole) and the `|` or `&` before the first member of a type.
function reflowToken(
  list: ts.Node,
  children: ReadonlyArray<ts.Node>,
  i: number
): boolean {
  if (list.kind !== ts.SyntaxKind.SyntaxList) return false
  const child = defined(children[i], `child ${i}`)
  if (child.kind === ts.SyntaxKind.CommaToken) {
    return (
      i === children.length - 1 &&
      children[i - 1]?.kind !== ts.SyntaxKind.OmittedExpression
    )
  }
  const leadingOperator =
    i === 0 &&
    ((child.kind === ts.SyntaxKind.BarToken &&
      ts.isUnionTypeNode(list.parent)) ||
      (child.kind === ts.SyntaxKind.AmpersandToken &&
        ts.isIntersectionTypeNode(list.parent)))
  return leadingOperator
}

// Comments that change what a tool does, read from the start of the comment.
// Only the directive counts, not the reason after it.
const DIRECTIVE =
  /^(?:@ts-[\w-]+|eslint-[\w-]+(?:\s[\s\S]*?)?(?=\s--|$)|eslint\s+[\w@/-]+:[^\n]*|@vite-ignore|prettier-ignore|<reference\s[^>]*>|(?:istanbul|c8|v8) ignore \w+|@vitest-environment\s+\S+)/

function commentBody(comment: string): string {
  return comment
    .replace(/^\/\/\/?|^\/\*\*?|\*\/$/g, "")
    .replace(/^\s*\*?\s*/, "")
    .trimEnd()
}

function tokensBefore(code: ReadonlyArray<Leaf>, pos: number): number {
  let low = 0
  let high = code.length
  while (low < high) {
    const middle = (low + high) >> 1
    if (defined(code[middle], `token ${middle}`).pos < pos) low = middle + 1
    else high = middle
  }
  return low
}

// These act on one line, so which code sits on that line counts too.
const SAME_LINE = /^eslint-disable-line\b/
const NEXT_LINE = /^eslint-disable-next-line\b/
// TypeScript looks past blank lines and `//` lines for the line these act on.
const TS_LINE = /^@ts-(?:expect-error|ignore)\b/

function lineOf(source: ts.SourceFile, pos: number): number {
  return source.getLineAndCharacterOfPosition(pos).line + 1
}

function anchor(
  source: ts.SourceFile,
  code: ReadonlyArray<Leaf>,
  range: ts.CommentRange,
  directive: string
): string {
  const tokens = tokensBefore(code, range.pos)
  // The code tokens that start or end on a line, wherever the comment sits.
  const tokensOn = (line: number) =>
    code.filter(
      (leaf) =>
        !leaf.node && (leaf.line === line || lineOf(source, leaf.end) === line)
    ).length
  const lastLine = lineOf(source, range.end)
  if (SAME_LINE.test(directive)) {
    return `${tokens} line ${tokensOn(lineOf(source, range.pos))}`
  }
  if (NEXT_LINE.test(directive)) {
    return `${tokens} line ${tokensOn(lastLine + 1)}`
  }
  if (TS_LINE.test(directive)) {
    const lines = source.text.split(/\r?\n/)
    let target = lastLine + 1
    while (
      target <= lines.length &&
      /^\s*(?:\/\/.*)?$/.test(lines[target - 1] ?? "")
    )
      target++
    return `${tokens} line ${tokensOn(target)}`
  }
  return String(tokens)
}

/** The directives in a file's comments, in source order. */
function directives(
  source: ts.SourceFile,
  code: ReadonlyArray<Leaf>
): Array<Leaf> {
  const text = source.text
  const seen = new Set<number>()
  const out: Array<Leaf> = []
  const visit = (node: ts.Node): void => {
    const ranges = [
      ...(ts.getLeadingCommentRanges(text, node.getFullStart()) ?? []),
      ...(ts.getTrailingCommentRanges(text, node.getEnd()) ?? []),
    ]
    for (const range of ranges) {
      if (seen.has(range.pos)) continue
      seen.add(range.pos)
      const match = DIRECTIVE.exec(
        commentBody(text.slice(range.pos, range.end))
      )
      if (match) {
        const directive = match[0].replace(/\s+/g, " ").trim()
        out.push({
          text: directive,
          line: lineOf(source, range.pos),
          pos: range.pos,
          end: range.end,
          testName: false,
          jsxText: false,
          node: false,
          anchor: anchor(source, code, range, directive),
        })
      }
    }
    node.getChildren(source).forEach(visit)
  }
  visit(source)
  return out.sort((x, y) => x.pos - y.pos)
}

function parse(file: string, text: string): ts.SourceFile {
  return ts.createSourceFile(
    file,
    text,
    ts.ScriptTarget.Latest,
    true,
    scriptKind(file)
  )
}

// The parser recovers from syntax errors, so a broken file still yields a tree.
function firstSyntaxError(source: ts.SourceFile): ts.Diagnostic | undefined {
  const options: ts.CompilerOptions = {
    allowJs: true,
    noLib: true,
    noResolve: true,
  }
  const host: ts.CompilerHost = {
    ...ts.createCompilerHost(options),
    getSourceFile: (name) => (name === source.fileName ? source : undefined),
  }
  const program = ts.createProgram([source.fileName], options, host)
  return program.getSyntacticDiagnostics(source).at(0)
}

const TEST_NAME_SLOT = "\u0000test-name"
const slot = (leaf: Leaf) =>
  leaf.testName
    ? TEST_NAME_SLOT
    : `${leaf.jsxText ? "jsx" : ""}\u0000${leaf.text}\u0000${leaf.anchor}`

type CodeDifference = Extract<Comparison, { kind: "code" }>

function firstDifference(
  before: ReadonlyArray<Leaf>,
  after: ReadonlyArray<Leaf>
): CodeDifference | undefined {
  const length = Math.max(before.length, after.length)
  for (let i = 0; i < length; i++) {
    const left = before.at(i)
    const right = after.at(i)
    if (
      left === undefined ||
      right === undefined ||
      slot(left) !== slot(right)
    ) {
      return {
        kind: "code",
        beforeLine: left?.line ?? before.at(-1)?.line ?? 1,
        afterLine: right?.line ?? after.at(-1)?.line ?? 1,
        before: left?.text ?? "(end of file)",
        after:
          right === undefined
            ? "(end of file)"
            : right.text === left?.text
              ? `${right.text} (moved, or on other code)`
              : right.text,
      }
    }
  }
  return undefined
}

/**
 * Compares two versions of one file with comments taken out. Formatting does not count,
 * but directive comments (`@ts-expect-error`, `eslint-disable`, ...) do.
 * Test names (the first argument of describe/it/test) are reported apart from code.
 */
export function compareSources(
  file: string,
  before: string,
  after: string
): Comparison {
  const afterSource = parse(file, after)
  const error = firstSyntaxError(afterSource)
  if (error !== undefined) {
    return {
      kind: "parseError",
      line:
        afterSource.getLineAndCharacterOfPosition(error.start ?? 0).line + 1,
      message: ts.flattenDiagnosticMessageText(error.messageText, " "),
    }
  }
  const beforeSource = parse(file, before)
  const beforeLeaves = leaves(beforeSource)
  const afterLeaves = leaves(afterSource)
  const difference =
    firstDifference(beforeLeaves, afterLeaves) ??
    firstDifference(
      directives(beforeSource, beforeLeaves),
      directives(afterSource, afterLeaves)
    )
  if (difference !== undefined) return difference
  // Past firstDifference both lists have the same length.
  const changes = beforeLeaves.flatMap((left, i) => {
    const right = defined(afterLeaves[i], `token ${i}`)
    return left.testName && left.text !== right.text
      ? [{ line: right.line, before: left.text, after: right.text }]
      : []
  })
  const lines = {
    before: commentLines(file, before).size,
    after: commentLines(file, after).size,
  }
  return changes.length === 0
    ? { kind: "same", commentLines: lines }
    : { kind: "testNames", changes, commentLines: lines }
}
