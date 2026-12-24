import { posix } from "node:path"
import ts from "typescript"

/**
 * A prose pointer to a definition: a path to a code file and a name declared
 * there, written so a reader can open the file and find the name.
 */
export interface SymbolRef {
  line: number
  path: string
  symbol: string
}

// The files the three backticked shapes can name: code under the three code folders, and the
// tool configs at the root.
const PATH = String.raw`(?:(?:src|scripts|e2e)/[\w./$-]+|[\w-]+\.config)\.(?:ts|tsx|mts|mjs|js)`
// One name, no member access: `doc.tokens` points at a field, not a
// declaration, and is left alone.
const SYMBOL = String.raw`[A-Za-z_$][\w$]*`
// Prose wraps, so the two halves may sit on two lines, the second one behind
// a comment marker in code.
const GAP = String.raw`[ \t]*(?:\r?\n[ \t]*(?:\/\/|\*|#)?[ \t]*)?`
// A backtick, or one escaped inside a template literal message.
const BT = String.raw`\\?\x60`
// What may follow a name inside its backticks: a call, with or without
// arguments (`defined(value, what)`).
const CALL = String.raw`(?:\([^)\x60]*\))?`

// The three shapes the repository writes. Each one captures the path and
// the name under the same group names.
const SHAPES: Array<RegExp> = [
  // `src/lib/x.ts` 의 `name`
  new RegExp(
    String.raw`${BT}(?<path>${PATH})${BT}${GAP}의${GAP}${BT}(?<symbol>${SYMBOL})${CALL}${BT}`,
    "g"
  ),
  // `name` (`src/lib/x.ts`), `name` (src/lib/x.ts, docs/a.md)
  new RegExp(
    String.raw`${BT}(?<symbol>${SYMBOL})${CALL}${BT}${GAP}\(${BT}?(?<path>${PATH})${BT}?(?=[,)])`,
    "g"
  ),
  // `name` in `src/lib/x.ts`, `name()` from src/lib/x.ts
  new RegExp(
    String.raw`${BT}(?<symbol>${SYMBOL})${CALL}${BT}${GAP}(?:in|from)${GAP}${BT}?(?<path>${PATH})(?!\.?[\w/$-])`,
    "g"
  ),
]

// A name that reads as code without backticks: a capital after a lowercase
// letter or `$` (digits may stand between), or an underscore inside. One
// capitalized word and an all-capital acronym are left out, since prose has those
// too ("Constants in a.ts", "the E2E in a.ts").
const CODE_NAME = String.raw`(?=[\w$]*(?:[a-z$]\d*[A-Z]|\w_\w))${SYMBOL}`
const CODE_FILE = String.raw`(?:[\w.$-]+\/)*[\w$-][\w.$-]*\.(?:ts|tsx|mts|mjs|js)`

// What code comments also write, where backticks may be missing and the file
// may go by its bare name: SOME_NAME in file.ts, `Name` in `file.ts`. Right
// after a backtick, a name of one capitalized word counts too.
const CODE_SHAPE = new RegExp(
  String.raw`(?<![\w$./-])(?:${BT})?(?<symbol>${CODE_NAME}|(?<=\x60)[A-Z][A-Za-z\d]*)(?![\w$])${CALL}(?:${BT})?${GAP}\bin\b${GAP}(?:${BT})?(?<path>${CODE_FILE})(?!\.?[\w/$-])`,
  "g"
)
const CODE_FILE_NAME = /\.(?:ts|tsx|mts|mjs|js)$/

/**
 * Every file-and-name pointer in `text`, the text of `file`, in order, with
 * its line. Code files are also read for the looser shape their comments use.
 */
export function findSymbolRefs(text: string, file: string): Array<SymbolRef> {
  const found: Array<{ index: number; path: string; symbol: string }> = []
  const shapes = CODE_FILE_NAME.test(file) ? [...SHAPES, CODE_SHAPE] : SHAPES
  for (const shape of shapes) {
    for (const m of text.matchAll(shape)) {
      const { path, symbol } = m.groups as { path: string; symbol: string }
      found.push({ index: m.index, path, symbol })
    }
  }
  found.sort((a, b) => a.index - b.index)
  const seen = new Set<string>()
  return found
    .filter(({ index, path, symbol }) => {
      const key = `${index} ${path} ${symbol}`
      return seen.has(key) ? false : (seen.add(key), true)
    })
    .map(({ index, path, symbol }) => ({
      line: text.slice(0, index).split("\n").length,
      path,
      symbol,
    }))
}

/**
 * The files among `files` a pointer's `path` can mean, written in the file
 * `from`. A path that starts with `./` or `../` is read from the folder of
 * `from`. Any other path is the file at that path from the root, or, when it
 * does not start at a code folder, every file whose path ends in it, since
 * comments often write only the file's name. So a stale `a.ts` still passes
 * when another file of that name declares the symbol.
 */
export function filesNamed(
  path: string,
  files: Array<string>,
  from: string
): Array<string> {
  const target = /^\.\.?\//.test(path)
    ? posix.join(posix.dirname(from), path)
    : path
  if (files.includes(target)) return [target]
  if (target !== path || /^(?:src|scripts|e2e)\//.test(path)) return []
  return files.filter((file) => file.endsWith(`/${path}`))
}

/** Whether `path` names a tool config, whose settings are object keys. */
const isConfigPath = (path: string) => /\.config\.[a-z]+$/.test(path)

const bindingNames = (name: ts.BindingName): Array<string> =>
  ts.isIdentifier(name)
    ? [name.text]
    : name.elements.flatMap((element) =>
        ts.isBindingElement(element) ? bindingNames(element.name) : []
      )

/**
 * Whether `source`, the text of the file at `path`, declares `symbol` at a
 * place a reader would land on: a function, class, interface, type, enum,
 * namespace or variable of that name, or one listed in an `export { … }`. In a
 * tool config, a `key: value` in any object counts too, since its settings are
 * written that way. A method of an object never counts.
 */
export function declares(
  source: string,
  symbol: string,
  path: string
): boolean {
  // Without parents: only the kinds and names are read.
  const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest)
  const config = isConfigPath(path)
  const imported = new Set<string>()
  const declared = new Set<string>()
  const passedOn: Array<string> = []
  const visit = (node: ts.Node): void => {
    if (ts.isImportClause(node) || ts.isNamespaceImport(node)) {
      if (node.name) imported.add(node.name.text)
    } else if (ts.isImportSpecifier(node)) {
      imported.add(node.name.text)
    } else if (ts.isExportDeclaration(node)) {
      // `export … from` declares nothing here.
      if (node.moduleSpecifier) return
    } else if (ts.isExportSpecifier(node)) {
      if (node.propertyName) declared.add(node.name.text)
      else passedOn.push(node.name.text)
    } else if (ts.isVariableDeclarationList(node)) {
      for (const { name } of node.declarations)
        for (const bound of bindingNames(name)) declared.add(bound)
    } else if (
      ts.isFunctionDeclaration(node) ||
      ts.isFunctionExpression(node) ||
      ts.isClassLike(node) ||
      ts.isInterfaceDeclaration(node) ||
      ts.isTypeAliasDeclaration(node) ||
      ts.isEnumDeclaration(node) ||
      ts.isModuleDeclaration(node) ||
      (config && ts.isPropertyAssignment(node))
    ) {
      if (node.name && ts.isIdentifier(node.name)) declared.add(node.name.text)
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  // A name taken from another file and listed in `export { … }` is passed on,
  // not declared here.
  return (
    declared.has(symbol) || (passedOn.includes(symbol) && !imported.has(symbol))
  )
}
