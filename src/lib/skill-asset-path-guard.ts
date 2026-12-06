import ts from "typescript"

// Tests that read `.claude/` assets must take the path from
// `skill-asset-paths.ts` (`.claude/rules/skill-wiring.md`). In PR 811 a new test
// under `.claude/skills/design-md/board-prep/` read its fixtures through
// `new URL(…, import.meta.url)` instead, and only a review bot noticed. This
// flags that shape and its close relatives deterministically.
//
// It walks the AST rather than the text so comments, relative code imports,
// and expected-text literals are never mistaken for reads.
//
// Shapes flagged:
//   claude-test-import-meta-url  any `import.meta.url` in a test under .claude/
//   claude-literal-new-url       `new URL(".../.claude/...", import.meta.url)`
//   claude-literal-path-call     a path or fs call (PATH_FUNCTIONS) given a
//                                direct literal starting with `.claude/`
//
// Known gaps, left to review: a path assembled from a registry directory
// constant plus a file-name literal (`join(SOME_DIR, "name.json")`), a literal
// first stored in a variable, a literal split into segments
// (`join(root, ".claude", "skills")`), and `__dirname` or `import.meta.dirname`.

export type Finding = {
  line: number
  rule: string
  message: string
}

const FIX =
  "Import the path constant from src/lib/skill-asset-paths.ts and resolve it against process.cwd(); if the file is not listed there yet, add it as a literal first (.claude/rules/skill-wiring.md)."

function isImportMetaUrl(node: ts.Node): boolean {
  return (
    ts.isPropertyAccessExpression(node) &&
    node.name.text === "url" &&
    ts.isMetaProperty(node.expression) &&
    node.expression.keywordToken === ts.SyntaxKind.ImportKeyword
  )
}

/** The text of a plain string or `template` literal, or null for anything else. */
function literalText(node: ts.Node): string | null {
  return ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)
    ? node.text
    : null
}

// Matched by the called name or, for `path.join` and `fs.readFileSync`, the
// property name, so an aliased import of the module is still caught.
const PATH_FUNCTIONS = new Set([
  "join",
  "resolve",
  "readFileSync",
  "existsSync",
  "readdirSync",
  "statSync",
  "readFile",
  "readdir",
  "stat",
  "access",
  "readRepoFile",
])

function calleeName(callee: ts.Expression): string | null {
  if (ts.isIdentifier(callee)) return callee.text
  if (ts.isPropertyAccessExpression(callee)) return callee.name.text
  return null
}

// `.claude/cache/` and `.claude/worktrees/` hold run output and checkouts, not
// skill assets; tests build those paths as fixtures (e.g. a fake cache root).
function isAssetLiteral(node: ts.Node): boolean {
  const text = literalText(node)
  return (
    text !== null &&
    text.startsWith(".claude/") &&
    !text.startsWith(".claude/cache/") &&
    !text.startsWith(".claude/worktrees/")
  )
}

export function findUnregisteredAssetReads(
  relPath: string,
  sourceText: string
): Array<Finding> {
  const source = ts.createSourceFile(
    relPath,
    sourceText,
    ts.ScriptTarget.Latest,
    true
  )
  const underClaude = relPath.startsWith(".claude/")
  const findings: Array<Finding> = []
  const report = (node: ts.Node, rule: string, why: string) => {
    const { line } = source.getLineAndCharacterOfPosition(node.getStart(source))
    findings.push({ line: line + 1, rule, message: `${why} ${FIX}` })
  }

  const visit = (node: ts.Node) => {
    if (underClaude && isImportMetaUrl(node)) {
      report(
        node,
        "claude-test-import-meta-url",
        "A test under .claude/ resolves a path relative to itself with import.meta.url, so it reads a .claude/ path the registry does not list."
      )
    }
    // Under .claude/ the import.meta.url inside already reported this call.
    if (
      !underClaude &&
      ts.isNewExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === "URL" &&
      node.arguments?.length === 2 &&
      isImportMetaUrl(node.arguments[1]) &&
      literalText(node.arguments[0])?.includes(".claude/")
    ) {
      report(
        node,
        "claude-literal-new-url",
        "new URL(…, import.meta.url) names a .claude/ path as a literal outside the registry."
      )
    }
    if (
      ts.isCallExpression(node) &&
      PATH_FUNCTIONS.has(calleeName(node.expression) ?? "") &&
      node.arguments.some((arg) => isAssetLiteral(arg))
    ) {
      report(
        node,
        "claude-literal-path-call",
        "A path or fs call is given a .claude/ path as a literal outside the registry."
      )
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  return findings
}
