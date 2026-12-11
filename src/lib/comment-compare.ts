import ts from "typescript"

/** What a file's code is once comments are taken out, compared before and after. */
export type Comparison =
  | { kind: "same" }
  | { kind: "testNames"; changes: Array<TestNameChange> }
  | { kind: "parseError"; line: number; message: string }
  | {
      kind: "code"
      beforeLine: number
      afterLine: number
      before: string
      after: string
    }

export type TestNameChange = { line: number; before: string; after: string }

type Leaf = { text: string; line: number; testName: boolean }

/** The base ref of `pnpm comments:compare [--base <ref>]`, or null for bad arguments. */
export function parseCompareArgs(argv: ReadonlyArray<string>): string | null {
  if (argv.length === 0) return "origin/main"
  if (argv.length !== 2 || argv[0] !== "--base") return null
  const ref = argv[1]
  return ref === "" || ref.startsWith("-") ? null : ref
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
  const push = (node: ts.Node, text: string, testName: boolean) => {
    if (text !== "") out.push({ text, line: line(node), testName })
  }
  const visit = (node: ts.Node, inTestName: boolean): void => {
    if (isJsDoc(node)) return
    if (ts.isJsxExpression(node) && node.expression === undefined) return
    if (ts.isParenthesizedExpression(node) && reflowParentheses(node)) {
      visit(node.expression, inTestName)
      return
    }
    if (ts.isJsxText(node)) {
      push(node, jsxText(node.text), false)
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
      push(node, node.getText(source), inTestName && literalPart)
      return
    }
    children.forEach((child, i) => {
      // A trailing comma comes and goes with line breaks, except after an array hole.
      const trailingComma =
        node.kind === ts.SyntaxKind.SyntaxList &&
        child.kind === ts.SyntaxKind.CommaToken &&
        i === children.length - 1 &&
        children[i - 1]?.kind !== ts.SyntaxKind.OmittedExpression
      if (!trailingComma) visit(child, inTestName)
    })
  }
  visit(source, false)
  return out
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
const slot = (leaf: Leaf) => (leaf.testName ? TEST_NAME_SLOT : leaf.text)

/**
 * Compares two versions of one file with comments taken out. Formatting does not count.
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
  const a = leaves(parse(file, before))
  const b = leaves(afterSource)
  const length = Math.max(a.length, b.length)
  for (let i = 0; i < length; i++) {
    const left = a.at(i)
    const right = b.at(i)
    if (
      left === undefined ||
      right === undefined ||
      slot(left) !== slot(right)
    ) {
      return {
        kind: "code",
        beforeLine: left?.line ?? a.at(-1)?.line ?? 1,
        afterLine: right?.line ?? b.at(-1)?.line ?? 1,
        before: left?.text ?? "(end of file)",
        after: right?.text ?? "(end of file)",
      }
    }
  }
  // Past the loop both lists have the same length.
  const changes = a.flatMap((left, i) => {
    const right = b[i]
    return left.testName && left.text !== right.text
      ? [{ line: right.line, before: left.text, after: right.text }]
      : []
  })
  return changes.length === 0
    ? { kind: "same" }
    : { kind: "testNames", changes }
}
