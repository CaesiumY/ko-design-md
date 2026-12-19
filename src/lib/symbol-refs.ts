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
const GAP = String.raw`[ \t]*(?:\n[ \t]*(?:\/\/|\*|#)?[ \t]*)?`

// The three shapes the repository writes. Each one captures the path and
// the name under the same group names.
const SHAPES: Array<RegExp> = [
  // `src/lib/x.ts` 의 `name`
  new RegExp(
    String.raw`\x60(?<path>${PATH})\x60${GAP}의${GAP}\x60(?<symbol>${SYMBOL})\x60`,
    "g"
  ),
  // `name` (`src/lib/x.ts`)
  new RegExp(
    String.raw`\x60(?<symbol>${SYMBOL})\x60${GAP}\(\x60(?<path>${PATH})\x60\)`,
    "g"
  ),
  // `name` in `src/lib/x.ts`, `name()` from src/lib/x.ts
  new RegExp(
    String.raw`\x60(?<symbol>${SYMBOL})(?:\(\))?\x60${GAP}(?:in|from)${GAP}\x60?(?<path>${PATH})(?!\.?[\w/$-])`,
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
  return found.map(({ index, path, symbol }) => ({
    line: text.slice(0, index).split("\n").length,
    path,
    symbol,
  }))
}

const escape = (s: string) => s.replace(/[$]/g, "\\$")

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
  const s = escape(symbol)
  const shapes = [
    ...(config ? [String.raw`(?<![\w$.])${s}\s*:`] : []),
    String.raw`\b(?:function\*?|class|interface|type|enum|namespace)\s+${s}(?![\w$])`,
    String.raw`\b(?:const|let|var)\s+${s}(?![\w$])`,
    String.raw`\b(?:const|let|var)\s*[[{][^=;]*?(?<![\w$.])${s}(?![\w$])[^=;]*?[\]}]\s*(?::[^=;]+)?=`,
    String.raw`\bexport\s*(?:type\s*)?\{[^}]*(?<![\w$])${s}(?![\w$])[^}]*\}`,
  ]
  return shapes.some((shape) => new RegExp(shape).test(source))
}

/** Whether `path` names a tool config, whose keys `declares` also reads. */
export const isConfigPath = (path: string) => /\.config\.[a-z]+$/.test(path)
