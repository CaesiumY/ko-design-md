import { entriesOf, readFrontmatter, tokenText } from "./frontmatter"
import { splitFrontmatter } from "./frontmatter-fence"
import { defined } from "./defined"
import type { FrontmatterKey } from "./frontmatter"

// Propagating a corrected OKLCH primitive into the places that copied it —
// semantic aliases, gradients, prose, preview CSS. Lives here, not in `scripts/`,
// so the substitution can be tested (see `syncOklchLiterals` for what can go wrong).

/** The token names the colour readers consider. Lowercase-first, so a numeric
 *  step key (`500:`) or a capitalised label is not a colour definition. */
export const TOKEN_NAME = /^[a-z][\w-]*$/

/** The `oklch(…)` literal a value starts with: a gradient's first stop is
 *  still a colour, and it is the span `audit:oklch --fix` replaces. */
export const LEADING_OKLCH = /^oklch\([^)]*\)/

/**
 * A row's value as a colour definition: its `tokenText` when that opens with
 * `oklch(` and the row's name is a token name, else undefined. The one
 * selection every colour reader shares — `oklchEntries` below (the drift
 * check, `audit:oklch`) and the contrast palette (`paletteOf`) — so a value the
 * sidecar publishes as a colour is one each of them places.
 */
export function oklchValue(row: FrontmatterKey): string | undefined {
  const value = tokenText(row)
  return value !== undefined &&
    value.startsWith("oklch(") &&
    TOKEN_NAME.test(row.key)
    ? value
    : undefined
}

/**
 * Every frontmatter row whose value is written as an `oklch(…)` literal, at
 * any depth of map nesting, in document order — as `readFrontmatter` read it
 * (docs/adr/0011). Shared by the drift gate and `audit:oklch`, so the two
 * cannot disagree about which rows are colour definitions.
 *
 * Only maps are walked. A list item is not a named token, and the text of a
 * block scalar is one string value, not rows.
 *
 * `value` is the row's `tokenText` — the text the sidecar publishes — so a
 * value the sidecar carries as a colour (`"  oklch(…)"`, a block scalar that
 * opens on a blank line) is a value these readers judge.
 */
export function oklchEntries(
  keys: ReadonlyArray<FrontmatterKey>
): Array<FrontmatterKey & { value: string }> {
  const out: Array<FrontmatterKey & { value: string }> = []
  const walk = (rows: ReadonlyArray<FrontmatterKey>): void => {
    for (const row of rows) {
      const value = oklchValue(row)
      if (value !== undefined) out.push({ ...row, value })
      if (row.rows) walk(entriesOf(row))
    }
  }
  walk(keys)
  return out
}

/**
 * `token: oklch(L C H[ / a])  # …#hex` — a definition whose trailing comment
 * annotates the source colour unambiguously. This is the only shape the audit
 * JUDGES. It is deliberately not the predicate the sync pass skips on; see
 * `OKLCH_ANNOTATED_DEFINITION` below for why those must differ.
 *
 * The comment prose between the `#` marker and the hex is free-form: the
 * catalog writes `# #FAFAFA`, `# ≈ #58CF04`, and `# core Wanted Blue (#0066FF)`
 * interchangeably, and a pattern that wants the hex right after the marker
 * silently stops judging the latter two.
 *
 * Unambiguity is enforced two ways: `[^#\n]*` cannot step over an earlier `#`,
 * so the captured hex is always the FIRST one in the comment, and the trailing
 * lookahead rejects the line outright when a SECOND hex follows. A comment like
 * `# ≈ #F553DA (gradient mid는 #FF53C0)` names two colours, so it is skipped
 * rather than paired with whichever one the pattern happened to reach.
 *
 * The guard is length-based, so a `#` followed by three digits reads as a second
 * hex (it IS a valid CSS shorthand) and skips the line too. That is accepted: the
 * failure direction is safe — an unjudged line keeps its value instead of taking
 * someone else's.
 *
 * Read it through `matchDefinition` rather than by capture index.
 */
export const OKLCH_DEFINITION =
  /^\s*(?<token>[a-z][\w-]*):\s+oklch\(\s*(?<L>[\d.]+)(?<sepLC>\s+)(?<C>[\d.]+)(?<sepCH>\s+)(?<H>[\d.]+)(?<tail>[^)]*)\)\s*#[^#\n]*(?<hex>#[0-9a-fA-F]{3,8})\b(?![^\n]*#[0-9a-fA-F]{3,8}\b)/

/**
 * A judged definition line, with every part named, so nothing downstream counts
 * capture positions: renumbering a group (including the whitespace `--fix`
 * replays) is a compile error rather than a silent misread.
 */
export interface DefinitionMatch {
  token: string
  L: string
  sepLC: string
  C: string
  sepCH: string
  H: string
  /** Remainder inside the parens — carries ` / alpha` when present. */
  tail: string
  hex: string
}

/**
 * A frontmatter row as YAML read it, in the one line shape the OKLCH↔hex rule
 * judges: `key: value #comment` (`comment` as the reader gives it, `#` and
 * surrounding space removed). The draft validator and `audit:oklch` both build
 * the line here, so they judge the same text.
 */
export function definitionRow(
  key: string,
  value: string,
  comment: string | undefined
): string {
  return `${key}: ${value}` + (comment === undefined ? "" : ` #${comment}`)
}

/** Parse one line as a judgeable definition, or `null` when it is not one. */
export function matchDefinition(line: string): DefinitionMatch | null {
  const m = line.match(OKLCH_DEFINITION)
  const g = m?.groups
  if (!m || !g) return null
  const group = (name: string) =>
    defined(g[name], `the ${name} group of an OKLCH definition`)
  return {
    token: group("token"),
    L: group("L"),
    sepLC: group("sepLC"),
    C: group("C"),
    sepCH: group("sepCH"),
    H: group("H"),
    tail: group("tail"),
    hex: group("hex"),
  }
}

/**
 * Any `token: oklch(…)` line whose trailing comment carries a hex — judgeable
 * or not. This is deliberately WIDER than `OKLCH_DEFINITION`.
 *
 * `OKLCH_DEFINITION` answers "can the audit decide what colour this line should
 * be?" and says no to a two-hex comment. The sync skip asks "does this line own
 * its value?", and an ambiguous definition still does. With the strict pattern
 * for both, a line the audit declined to judge would be rewritten by some OTHER
 * token's correction, changing a value nobody evaluated.
 */
export const OKLCH_ANNOTATED_DEFINITION =
  /^\s*[a-z][\w-]*:\s+oklch\(\s*[\d.]+\s+[\d.]+\s+[\d.]+[^)]*\)\s*#[^\n]*#[0-9a-fA-F]{3,8}\b/

/** A frontmatter colour definition that owns its value, with its row as YAML
 *  read it in the one line shape the OKLCH↔hex rules read. */
export interface AnnotatedDefinition {
  entry: FrontmatterKey & { value: string }
  row: string
}

/**
 * Every frontmatter colour definition whose comment carries a hex, judgeable
 * or not — the `OKLCH_ANNOTATED_DEFINITION` question, asked of each row as
 * YAML read it. The one answer both `audit:oklch` (its `annotated` count, and
 * the rows it judges) and `--sync` (the lines it protects, `definitionLines`)
 * use, so the two cannot disagree about which rows are definitions.
 */
export function annotatedDefinitions(
  keys: ReadonlyArray<FrontmatterKey>
): Array<AnnotatedDefinition> {
  return oklchEntries(keys).flatMap((entry) => {
    const row = definitionRow(entry.key, entry.value, entry.comment)
    return OKLCH_ANNOTATED_DEFINITION.test(row) ? [{ entry, row }] : []
  })
}

/**
 * The file lines of every annotated frontmatter definition (`annotatedDefinitions`)
 * — its key line and every line its value spans — so `syncOklchLiterals` leaves
 * them alone however they are written: quoted, below the key, as a block
 * scalar. The pattern alone knows only the bare `key: oklch(…)  # #hex` line and
 * would sweep a quoted definition as a copy. Empty for a frontmatter YAML cannot
 * read.
 */
export function definitionLines(markdown: string): Set<number> {
  const out = new Set<number>()
  const read = readFrontmatter(markdown)
  if (!read.ok) return out
  for (const { entry } of annotatedDefinitions(read.keys)) {
    out.add(entry.line)
    const [first, last] = entry.sourceLines ?? [entry.line, entry.line]
    for (let line = first; line <= last; line++) out.add(line)
  }
  return out
}

/** Any oklch literal, whatever follows the triple (`)`, ` / 30%)`). */
const OKLCH_LITERAL = /(oklch\(\s*)([\d.]+)(\s+)([\d.]+)(\s+)([\d.]+)(\s*[/)])/g

/** `"0.65 0 0"` → the replacement triple. */
export type OklchCorrections = Map<string, [string, string, string]>

export interface Correction {
  old: [string, string, string]
  neu: [string, string, string]
}

/** Two tokens that shared an old value but want different new ones. */
export interface CorrectionConflict {
  old: string
  candidates: Array<string>
}

/**
 * Index corrections by their old triple, reporting any that disagree.
 *
 * Distinct tokens sharing one value is normal (krds annotates `primary-80` and
 * `secondary-70` with the same `#052B57`). When they correct to different values,
 * a plain `new Map()` keeps whichever came last and silently propagates it to every
 * alias and preview literal of the shared old value. Definition lines are fixed
 * per line and stay right; only the derived copies rot.
 */
export function indexCorrections(corrections: Array<Correction>): {
  byOld: OklchCorrections
  conflicts: Array<CorrectionConflict>
} {
  const byOld: OklchCorrections = new Map()
  const seen = new Map<string, Set<string>>()

  for (const { old, neu } of corrections) {
    const key = old.join(" ")
    const value = neu.join(" ")
    const values = seen.get(key) ?? new Set<string>()
    values.add(value)
    seen.set(key, values)
    byOld.set(key, neu)
  }

  const conflicts: Array<CorrectionConflict> = []
  for (const [old, values] of seen) {
    if (values.size > 1) conflicts.push({ old, candidates: [...values] })
  }
  return { byOld, conflicts }
}

/**
 * Rewrite every oklch literal whose triple appears in `corrections`, in ONE pass.
 *
 * Sequential `replace`s would let one correction's NEW value be re-matched by a
 * later correction's OLD pattern (gray-06 0.65→0.67 then gray-07 0.67→0.68 leaves
 * gray-06 holding gray-07's colour); sorting by length does not help. One
 * `String.replace` scans the original and never re-examines what it emitted.
 */
export function syncOklchLiterals(
  text: string,
  corrections: OklchCorrections,
  ownLines: ReadonlySet<number> = new Set()
): { text: string; count: number } {
  let count = 0
  // The first line after the frontmatter block; 1 when there is none (a
  // preview), so the whole text is body.
  const split = splitFrontmatter(text)
  const bodyFrom = split ? split.frontmatter.split(/\r?\n/).length + 3 : 1
  const out = text
    .split(/\r?\n/)
    .map((line, i) => {
      // A definition line already carries its new value, which may be another
      // token's old one, so it must not be rewritten. In the frontmatter those
      // are `ownLines`; in the body, the pattern keeps the bare
      // `key: oklch(…)  # #hex` rows a `text` fence restates.
      if (ownLines.has(i + 1)) return line
      if (i + 1 >= bodyFrom && OKLCH_ANNOTATED_DEFINITION.test(line))
        return line
      return line.replace(
        OKLCH_LITERAL,
        (whole, open, L, s1, C, s2, H, close: string) => {
          const neu = corrections.get(`${L} ${C} ${H}`)
          if (!neu) return whole
          count++
          return `${open}${neu[0]}${s1}${neu[1]}${s2}${neu[2]}${close}`
        }
      )
    })
    .join("\n")
  return { text: out, count }
}
