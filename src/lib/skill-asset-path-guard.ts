import ts from "typescript"

// Tests that read `.claude/` assets must take the path from
// `skill-asset-paths.ts` (`.claude/rules/skill-wiring.md`). This flags reads
// through `new URL(…, import.meta.url)` and their close relatives.
//
// It walks the AST rather than the text so comments, relative code imports,
// and expected-text literals are never mistaken for reads.
//
// It flags only these shapes, in the files the scan in the test file walks
// (the test files vitest runs; a helper module a test imports is not read):
//   claude-test-self-location  in a test under .claude/, any reference to
//                              `import.meta.url`, `import.meta.dirname`,
//                              `import.meta.filename`, `__dirname`,
//                              `__filename`, and `import.meta.glob` given a
//                              pattern that starts with `./` or `../`
//   claude-literal-new-url     outside .claude/, `new URL(<asset literal>,
//                              import.meta.url)`
//   claude-literal-path-call   a call to a PATH_FUNCTIONS name (which includes
//                              `glob`, so `import.meta.glob`) given an asset
//                              literal as a direct argument
// An asset literal is a string (or a template's head) that starts with
// `.claude/` once a leading `/` and any `./` or `../` hops are dropped, unless
// what remains is `.claude/cache` or `.claude/worktrees` or lies under either
// with no `..` segment. Both literal rules share that one test.
//
// Everything else passes, and review owns it. A syntactic check has no model
// of where a value came from, so the shapes it misses cannot be enumerated;
// the list below is the ones reviews have raised or a reader might assume are
// covered, not a complete one. The test table pins several as "(known gap)".
// In a test under .claude/ a form below that contains `import.meta.url` or
// another reference the self-location rule catches (a nested `new URL`, `new
// globalThis.URL(…, import.meta.url)`) is still flagged: that rule fires on
// the reference itself, whatever it is passed to.
//   - a registry directory constant plus a file-name literal
//     (`join(SOME_DIR, "name.json")`)
//   - a literal stored in a variable first, then passed
//   - a literal split into segments (`join(root, ".claude", "skills")`) and
//     the bare `.claude` directory (`join(here, "../../.claude")`): flagging
//     `.claude` alone would also flag a cache path built from segments
//   - string concatenation (`".claude/skills/" + name`) and templates whose
//     head is not the `.claude/` part (`${root}/.claude/skills/x`)
//   - importing a `.claude/` JSON or `?raw` module
//   - fs functions outside PATH_FUNCTIONS (`lstatSync`, `createReadStream`,
//     …) and a pattern inside an array (`import.meta.glob(["/.claude/…"])`)
//   - in a test under .claude/, a relative `import.meta.resolve("./x")`: the
//     self-location rule does not look at `resolve`. Given an asset literal it
//     is a call to a PATH_FUNCTIONS name like any other and is flagged.
//   - wrapped forms: parenthesised, `as` or `satisfies` literals and callees,
//     element access (`fs["readFileSync"]`, `import.meta["url"]`),
//     `new globalThis.URL`
//   - `new URL` whose base is anything but `import.meta.url` itself (a base URL
//     kept in a variable, a nested `new URL`), and `import.meta` destructured
//     (`const { url } = import.meta`)
//   - backslash path literals (a Windows-style `.claude\skills\…`)
//   - a literal where `.claude/` follows anything but those hops
//     (`"/repo/checkout/.claude/skills/x"`, `"sub/../.claude/x"`)
// And the opposite direction: it judges shape, not whether a read happens, so
// a test that builds a fake `.claude/skills/...` path with one of these calls
// (say, under a temp dir) is flagged too, and so is a test under .claude/
// that uses `__dirname` or `__filename` as a label, as the imported name in
// `import { __dirname as x }`, or as a `typeof` operand. A parameter or a
// local import alias with that name is a declaration and is not flagged, but
// every later use of it is.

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
  "glob",
  "globSync",
])

function calleeName(callee: ts.Expression): string | null {
  if (ts.isIdentifier(callee)) return callee.text
  if (ts.isPropertyAccessExpression(callee)) return callee.name.text
  return null
}

// `.claude/cache` and `.claude/worktrees` hold run output and checkouts, not
// skill assets; tests build those paths as fixtures (e.g. a fake cache root).
const EXEMPT_DIRS = [".claude/cache", ".claude/worktrees"]

// What may sit in front of `.claude/` in a literal that still points at it: a
// leading `/` and any run of `./` or `../` hops (`"../../.claude/…"` joined to
// the test's own directory, or handed to `new URL`).
const LEADING_HOPS = /^\/?(?:\.{1,2}\/)*/

function isAssetPath(text: string): boolean {
  const path = text.replace(LEADING_HOPS, "")
  if (!path.startsWith(".claude/")) return false
  // A `..` segment can climb back out of an exempt directory, so it forfeits
  // the exemption rather than being resolved.
  if (path.split("/").includes("..")) return true
  return !EXEMPT_DIRS.some((dir) => path === dir || path.startsWith(`${dir}/`))
}

/** A literal's text, or the part of a template before its first `${`. */
function leadingText(node: ts.Node): string | null {
  return ts.isTemplateExpression(node) ? node.head.text : literalText(node)
}

function isAssetArgument(node: ts.Node): boolean {
  const text = leadingText(node)
  return text !== null && isAssetPath(text)
}

// Vite resolves a `./` or `../` glob pattern against the importing file, so in
// a test under .claude/ it is one more way of locating files relative to
// itself. A `/`-rooted pattern is relative to the repository instead.
function isRelativeImportMetaGlob(node: ts.Node): boolean {
  if (!ts.isCallExpression(node)) return false
  if (importMetaProperty(node.expression) !== "glob") return false
  const pattern = node.arguments.at(0)
  return pattern !== undefined && /^\.{1,2}\//.test(leadingText(pattern) ?? "")
}

// `new URL(<asset path>, import.meta.url)`: exactly two arguments.
function isAssetUrlAgainstImportMeta(node: ts.NewExpression): boolean {
  const [path, base] = node.arguments ?? []
  return (
    node.arguments?.length === 2 &&
    path !== undefined &&
    base !== undefined &&
    importMetaProperty(base) === "url" &&
    isAssetArgument(path)
  )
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
        isCjsSelfReference(node) ||
        isRelativeImportMetaGlob(node))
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
      isAssetUrlAgainstImportMeta(node)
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
