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
//   claude-test-self-location  in a test under .claude/, any reference to
//                              `import.meta.url`, `import.meta.dirname`,
//                              `import.meta.filename`, `__dirname`, `__filename`
//   claude-literal-new-url     outside .claude/, `new URL(<literal containing
//                              ".claude/">, import.meta.url)`
//   claude-literal-path-call   a call to a PATH_FUNCTIONS name given, as a direct
//                              argument, a literal (or a template's head) that
//                              starts with `.claude/` after dropping a leading
//                              `./`, unless it is `.claude/cache` or
//                              `.claude/worktrees` or lies under either
//
// Known gaps — the only list of them; the table in the test pins a few as
// "(known gap)" rows. Review still owns:
//   - a registry directory constant plus a file-name literal
//     (`join(SOME_DIR, "name.json")`)
//   - a literal stored in a variable first, then passed
//   - a literal split into segments (`join(root, ".claude", "skills")`)
//   - string concatenation (`".claude/skills/" + name`) and templates whose
//     head is not the `.claude/` part (`${root}/.claude/skills/x`)
//   - importing a `.claude/` JSON or `?raw` module
//   - fs functions outside PATH_FUNCTIONS (`lstatSync`, `createReadStream`,
//     `globSync`, …) and `import.meta.resolve`
//   - wrapped forms: parenthesised, `as` or `satisfies` literals and callees,
//     element access (`fs["readFileSync"]`), `new globalThis.URL`
//   - backslash path literals (a Windows-style `.claude\skills\…`)
// And the opposite direction: it judges shape, not whether a read happens, so
// a test that builds a fake `.claude/skills/...` path with one of these calls
// (say, under a temp dir) is flagged too.

export type Finding = {
  line: number
  rule: string
  message: string
}

const FIX =
  "Import the path constant from src/lib/skill-asset-paths.ts and resolve it against process.cwd(); if the file is not listed there yet, add it as a literal first (.claude/rules/skill-wiring.md)."

const IMPORT_META_SELF = new Set(["url", "dirname", "filename"])
const CJS_SELF = new Set(["__dirname", "__filename"])

function importMetaProperty(node: ts.Node): string | null {
  return ts.isPropertyAccessExpression(node) &&
    ts.isMetaProperty(node.expression) &&
    node.expression.keywordToken === ts.SyntaxKind.ImportKeyword
    ? node.name.text
    : null
}

/** `__dirname` or `__filename` used as a value, not a key or a declared name. */
function isCjsSelfReference(node: ts.Node): boolean {
  if (!ts.isIdentifier(node) || !CJS_SELF.has(node.text)) return false
  const parent = node.parent
  if (ts.isShorthandPropertyAssignment(parent)) return true
  if (ts.isBindingElement(parent) && parent.propertyName === node) return false
  return (parent as { name?: ts.Node }).name !== node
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

// `.claude/cache` and `.claude/worktrees` hold run output and checkouts, not
// skill assets; tests build those paths as fixtures (e.g. a fake cache root).
const EXEMPT_DIRS = [".claude/cache", ".claude/worktrees"]

function isAssetPath(text: string): boolean {
  const path = text.replace(/^(\.\/)+/, "")
  return (
    path.startsWith(".claude/") &&
    !EXEMPT_DIRS.some((dir) => path === dir || path.startsWith(`${dir}/`))
  )
}

function isAssetArgument(node: ts.Node): boolean {
  const text = ts.isTemplateExpression(node)
    ? node.head.text
    : literalText(node)
  return text !== null && isAssetPath(text)
}

/**
 * `relPath` must be the repo-relative POSIX path of the test file (forward
 * slashes, no leading `./`): the self-location rule keys off it.
 */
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
    if (
      underClaude &&
      (IMPORT_META_SELF.has(importMetaProperty(node) ?? "") ||
        isCjsSelfReference(node))
    ) {
      report(
        node,
        "claude-test-self-location",
        "A test under .claude/ locates a path relative to itself, outside the registry."
      )
    }
    // Under .claude/ the import.meta.url inside already reported this call.
    if (
      !underClaude &&
      ts.isNewExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === "URL" &&
      node.arguments?.length === 2 &&
      importMetaProperty(node.arguments[1]) === "url" &&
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
      node.arguments.some(isAssetArgument)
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
