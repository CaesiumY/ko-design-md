/**
 * A prose pointer to a definition: a path to a code file and a name in
 * backticks, written so a reader can open the file and find the name.
 */
export interface SymbolRef {
  line: number
  path: string
  symbol: string
}

// The files a pointer can name: code under the three code folders, and the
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

/** Every file-and-name pointer in `text`, in order, with its line. */
export function findSymbolRefs(text: string): Array<SymbolRef> {
  const found: Array<{ index: number; path: string; symbol: string }> = []
  for (const shape of SHAPES) {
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

// `SYMBOL` lets no other regex character into a name, so `$` is the only one
// to escape.
const escapeDollar = (s: string) => s.replace(/[$]/g, "\\$")
const IMPORT =
  /\bimport\s+(?:type\s+)?(?:[\w$]+\s*,?\s*)?(?:\*\s*as\s+[\w$]+|\{[^}]*\})?\s*from\s*["'][^"']*["']/g
// What declares nothing a reader would land on: block comments, whole-line
// comments, imports, and names passed on from another file.
const NOT_DECLARING = [
  /^[ \t]*\/\/.*$/gm,
  // Only a block that opens its line: `services/*.md` in a string opens none.
  /^[ \t]*\/\*[\s\S]*?\*\//gm,
  /^[ \t]*\*.*$/gm,
  IMPORT,
  /\bexport\s*(?:type\s*)?(?:\*|\{[^}]*\})(?:\s*as\s+[\w$]+)?\s*from\s*["'][^"']*["']/g,
]

/**
 * Whether `source` declares `symbol` at a place a reader would land on:
 * a function, class, interface, type, enum or variable of that name, a name
 * bound by destructuring, or one listed in an `export { … }`. A field or a
 * method of an object is counted only in a tool config (`config`), whose
 * settings are keys of the object it exports.
 */
export function declares(
  source: string,
  symbol: string,
  config = false
): boolean {
  const s = escapeDollar(symbol)
  const code = NOT_DECLARING.reduce((text, re) => text.replace(re, ""), source)
  // A name taken from another file and listed in `export { … }` is passed on,
  // not declared here.
  const imported = [...source.matchAll(IMPORT)].some((m) =>
    new RegExp(String.raw`(?<![\w$])${s}(?![\w$])`).test(
      m[0].replace(/from\s*\S+$/, "")
    )
  )
  const shapes = [
    ...(config ? [String.raw`(?<![\w$.])${s}\s*:`] : []),
    String.raw`\b(?:function\*?|class|interface|type|enum|namespace)\s+${s}(?![\w$])`,
    String.raw`\b(?:const|let|var)\s+${s}(?![\w$])`,
    ...(imported
      ? []
      : [
          String.raw`\bexport\s*(?:type\s*)?\{[^}]*(?<![\w$])${s}(?![\w$]|\s+as\b)[^}]*\}`,
        ]),
  ]
  return (
    shapes.some((shape) => new RegExp(shape).test(code)) ||
    destructuredNames(code).has(symbol)
  )
}

const OPEN = "{[("
const CLOSE = "}])"

/**
 * The names bound by `const { a, b: c = 1, ...d } = …` and `let [e, f] = …`:
 * every name in the pattern except keys that are renamed and default values.
 */
function destructuredNames(code: string): Set<string> {
  const names = new Set<string>()
  // Strings may hold brackets and commas; their text binds nothing.
  code = code.replace(/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/g, '""')
  for (const m of code.matchAll(/\b(?:const|let|var)\s*(?=[[{])/g)) {
    const start = m.index + m[0].length
    let depth = 0
    let end = start
    for (; end < code.length; end++) {
      if (OPEN.includes(code.charAt(end))) depth++
      else if (CLOSE.includes(code.charAt(end)) && --depth === 0) break
    }
    if (!/^\s*(?::[^=;]+)?=/.test(code.slice(end + 1))) continue
    // Drop default values: from `=` up to the next `,` or closing bracket at
    // the same depth.
    let pattern = ""
    let skipAt = -1
    depth = 0
    for (const ch of code.slice(start, end + 1)) {
      if (OPEN.includes(ch)) depth++
      if (CLOSE.includes(ch)) depth--
      if (skipAt >= 0) {
        if (depth < skipAt || (depth === skipAt && ch === ",")) skipAt = -1
        else continue
      }
      if (ch === "=") skipAt = depth
      else pattern += ch
    }
    const binding = /(?<![\w$.])[A-Za-z_$][\w$]*(?![\w$])(?!\s*:)/g
    // A computed key (`[key]: v`) reads `key`; it binds only `v`.
    const plain = pattern.replace(/\[[^\]]*\]\s*:/g, " ").replaceAll("...", " ")
    for (const name of plain.matchAll(binding)) names.add(name[0])
  }
  return names
}

/** Whether `path` names a tool config, whose keys `declares` also reads. */
export const isConfigPath = (path: string) => /\.config\.[a-z]+$/.test(path)
