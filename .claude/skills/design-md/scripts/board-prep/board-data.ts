// Board prep, reading copy: the data an artboard's logic holds. The logic is
// read, never run, so a value only some state shows is there too. What is left
// out is the comments, the class around the logic and the functions that only
// call setState, with no text or number written in them.

import ts from "typescript"

function some(node: ts.Node, test: (n: ts.Node) => boolean): boolean {
  return (
    test(node) ||
    (ts.forEachChild(node, (c) => some(c, test) || undefined) ?? false)
  )
}

const holdsData = (node: ts.Node) =>
  some(
    node,
    (n) =>
      ts.isStringLiteralLike(n) ||
      ts.isNumericLiteral(n) ||
      ts.isTemplateExpression(n) ||
      ts.isRegularExpressionLiteral(n)
  )

const isSetState = (node: ts.Node | undefined) =>
  node !== undefined &&
  ts.isCallExpression(node) &&
  ts.isPropertyAccessExpression(node.expression) &&
  node.expression.name.text === "setState"

/** Whether all a function does is one call that sets the state. */
function onlySetsState(node: ts.Node | undefined): boolean {
  if (node === undefined || !ts.isFunctionLike(node)) return false
  const { body } = node as ts.FunctionLikeDeclaration
  if (body === undefined || !ts.isBlock(body)) return isSetState(body)
  const [only, ...rest] = body.statements as ReadonlyArray<
    ts.Statement | undefined
  >
  return (
    only !== undefined &&
    rest.length === 0 &&
    ts.isExpressionStatement(only) &&
    isSetState(only.expression)
  )
}

/** A named function that only sets the state, to nothing written in it. */
function isHandler(node: ts.Node): boolean {
  const value =
    ts.isVariableDeclaration(node) ||
    ts.isPropertyDeclaration(node) ||
    ts.isPropertyAssignment(node)
      ? node.initializer
      : node
  return onlySetsState(value) && !holdsData(node)
}

/** The code of `node` on one line, without comments and handlers. */
function written(node: ts.Node, file: ts.SourceFile): string {
  if (ts.isStringLiteralLike(node)) return JSON.stringify(node.text)
  if (ts.isObjectLiteralExpression(node)) {
    const kept = node.properties
      .filter((property) => !isHandler(property))
      .map((property) => written(property, file))
    return kept.length === 0 ? "{}" : `{ ${kept.join(", ")} }`
  }
  const parts = node.getChildren(file).filter((child) => !ts.isJSDoc(child))
  if (parts.length === 0) return node.getText(file)
  let out = ""
  for (const part of parts) {
    const text = written(part, file)
    if (text === "") continue
    if (text === "]" || text === ")") out = out.replace(/,$/, "")
    const apart =
      part.getStart(file) > part.getFullStart() &&
      !/(^|[[(])$/.test(out) &&
      !/^[\]).,;]/.test(text)
    out += apart ? ` ${text}` : text
  }
  return out
}

// The two functions every logic is written in: what they hold is read as if
// it stood outside them.
const isFrame = (node: ts.Node): node is ts.FunctionLikeDeclaration =>
  ts.isConstructorDeclaration(node) ||
  (ts.isMethodDeclaration(node) &&
    ts.isIdentifier(node.name) &&
    node.name.text === "renderVals")

const isSuperCall = (node: ts.Node) =>
  ts.isExpressionStatement(node) &&
  ts.isCallExpression(node.expression) &&
  node.expression.expression.kind === ts.SyntaxKind.SuperKeyword

/** What a statement or a class member loads, a line for each name. */
function nodeLines(node: ts.Node, file: ts.SourceFile): Array<string> {
  const each = (nodes: ReadonlyArray<ts.Node>) =>
    nodes.flatMap((child) => nodeLines(child, file))
  if (isFrame(node))
    return each([
      ...node.parameters.filter(holdsData),
      ...((node.body as ts.Block | undefined)?.statements ?? []),
    ])
  if (isHandler(node) || (isSuperCall(node) && !holdsData(node))) return []
  if (ts.isClassDeclaration(node)) return each(node.members)
  if (ts.isVariableStatement(node))
    return each(node.declarationList.declarations)
  if (ts.isVariableDeclaration(node) || ts.isPropertyDeclaration(node))
    return node.initializer === undefined
      ? []
      : [`${written(node.name, file)} = ${written(node.initializer, file)}`]
  if (
    ts.isReturnStatement(node) &&
    node.expression &&
    ts.isObjectLiteralExpression(node.expression)
  )
    return each(node.expression.properties)
  return [written(node, file)]
}

/**
 * The data in an artboard's logic, a line for each name. Code that does not
 * parse is given back as it is, so nothing in it is lost.
 */
export function logicData(code: string): Array<string> {
  const { diagnostics } = ts.transpileModule(code, {
    reportDiagnostics: true,
    fileName: "logic.js",
  })
  if ((diagnostics ?? []).length > 0) return [code.trim()]
  const file = ts.createSourceFile(
    "logic.js",
    code,
    ts.ScriptTarget.Latest,
    true
  )
  return file.statements.flatMap((node) => nodeLines(node, file))
}
