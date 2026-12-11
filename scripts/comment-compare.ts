import ts from "typescript"

/** What a file's code is once comments are taken out, compared before and after. */
export type Comparison =
  | { kind: "same" }
  | { kind: "testNames"; changes: Array<TestNameChange> }
  | {
      kind: "code"
      beforeLine: number
      afterLine: number
      before: string
      after: string
    }

export type TestNameChange = { line: number; before: string; after: string }

type Leaf = { text: string; line: number; testName: boolean }

const TEST_CALLS = new Set(["describe", "it", "test", "bench"])

function scriptKind(file: string): ts.ScriptKind {
  if (file.endsWith(".tsx")) return ts.ScriptKind.TSX
  if (file.endsWith(".ts")) return ts.ScriptKind.TS
  return ts.ScriptKind.JS
}

function calleeName(expression: ts.Expression): string | undefined {
  let current: ts.Expression = expression
  for (;;) {
    if (ts.isPropertyAccessExpression(current)) current = current.expression
    else if (ts.isCallExpression(current)) current = current.expression
    else if (ts.isTaggedTemplateExpression(current)) current = current.tag
    else break
  }
  return ts.isIdentifier(current) ? current.text : undefined
}

// The name argument of describe/it/test, including `it.each(...)("name")` and `it.skip("name")`.
function isTestName(node: ts.Node): boolean {
  if (
    !ts.isStringLiteral(node) &&
    !ts.isNoSubstitutionTemplateLiteral(node) &&
    !ts.isTemplateExpression(node)
  ) {
    return false
  }
  const parent = node.parent
  if (!ts.isCallExpression(parent) || parent.arguments[0] !== node) return false
  const name = calleeName(parent.expression)
  return name !== undefined && TEST_CALLS.has(name)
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

/** The code tokens of a file, without comments, in source order. */
function leaves(file: string, text: string): Array<Leaf> {
  const source = ts.createSourceFile(
    file,
    text,
    ts.ScriptTarget.Latest,
    true,
    scriptKind(file)
  )
  const out: Array<Leaf> = []
  const line = (node: ts.Node) =>
    source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1
  const visit = (node: ts.Node): void => {
    if (isJsDoc(node)) return
    if (ts.isJsxExpression(node) && node.expression === undefined) return
    if (ts.isParenthesizedExpression(node) && reflowParentheses(node)) {
      visit(node.expression)
      return
    }
    if (ts.isJsxText(node)) {
      // JSX collapses runs of whitespace, so reflowed text is the same text.
      const words = node.text.replace(/\s+/g, " ").trim()
      if (words !== "")
        out.push({ text: words, line: line(node), testName: false })
      return
    }
    if (isTestName(node)) {
      out.push({ text: node.getText(source), line: line(node), testName: true })
      return
    }
    const children = node.getChildren(source)
    if (children.length === 0) {
      const tokenText = node.getText(source)
      if (tokenText !== "")
        out.push({ text: tokenText, line: line(node), testName: false })
      return
    }
    children.forEach((child, i) => {
      // A trailing comma comes and goes with line breaks.
      const trailingComma =
        node.kind === ts.SyntaxKind.SyntaxList &&
        child.kind === ts.SyntaxKind.CommaToken &&
        i === children.length - 1
      if (!trailingComma) visit(child)
    })
  }
  visit(source)
  return out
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
  const a = leaves(file, before)
  const b = leaves(file, after)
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
