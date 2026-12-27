// Turning per-width contrast readings into the report a reader and the next
// session both use.
//
// Pure, and separate from `scripts/audit-contrast.ts` for the same reason
// `contrast.ts` is: the script needs a browser, so anything it owns cannot be
// covered by `pnpm test`.

import { BLOCKERS, isBlocker } from "./contrast"
import { defined } from "./defined"
import type { Blocker, ControlTextSource, Verdict } from "./contrast"

/** The themes and element kinds a totals table can hold, in the order it writes them. */
const THEMES = ["light", "dark"] as const
const KINDS = ["text", "non-text"] as const
export type Theme = (typeof THEMES)[number]
type Kind = (typeof KINDS)[number]
export type State = "default" | "hover"
export type Judgement = Verdict | "indeterminate"

/** One element measured at one width, in one theme and state. */
export interface Finding {
  slug: string
  theme: Theme
  state: State
  width: number
  kind: Kind
  /** Where the element sits, as a chain of tag and class names. */
  path: string
  /** The first of the text, or null for a non-text surface. */
  sample: string | null
  ratio: number
  threshold: number
  verdict: Judgement
  blockers: Array<Blocker>
  opacityApprox: boolean
  /** Which boundary carries a non-text ratio. */
  basis?: "fill" | "border"
  /**
   * Where a text reading's text came from when the collector read it from a
   * form control rather than the text pass: its placeholder, its value, or a
   * closed select's option. Absent for an ordinary text node.
   */
  source?: ControlTextSource
  /** The composed pair this ratio was taken between; see `Measurement`. */
  fg: string
  bg: string
}

// Every field the fold (`keyOf`, `dedupeFindings`' sort) and the pair
// classifier read, with the type the sweep writes. A missing one folds rows
// differently from the sweep that produced them (an `undefined` threshold, a
// truthy non-boolean `opacityApprox`) and yields a wrong table without an
// error, so a file that lacks one is the wrong input.
// eslint-disable-next-line no-restricted-syntax -- One field of parsed JSON, untyped input.
const optionalString = (v: unknown): boolean =>
  v === undefined || typeof v === "string"

// eslint-disable-next-line no-restricted-syntax -- One item of parsed JSON, untyped input.
const isFinding = (item: unknown): boolean => {
  if (typeof item !== "object" || item === null) return false
  // eslint-disable-next-line no-restricted-syntax -- Fields of the item above, still unchecked.
  const f = item as Record<string, unknown>
  return (
    typeof f.slug === "string" &&
    typeof f.theme === "string" &&
    typeof f.state === "string" &&
    typeof f.kind === "string" &&
    typeof f.path === "string" &&
    typeof f.verdict === "string" &&
    typeof f.ratio === "number" &&
    typeof f.threshold === "number" &&
    typeof f.width === "number" &&
    Array.isArray(f.blockers) &&
    f.blockers.every((b) => typeof b === "string") &&
    typeof f.opacityApprox === "boolean" &&
    optionalString(f.basis) &&
    optionalString(f.source) &&
    typeof f.fg === "string" &&
    typeof f.bg === "string"
  )
}

/**
 * Why a parsed `contrast-findings.json` is not findings this module can fold,
 * or null when it is. For the commands that read CI's artifact
 * (`classify-contrast-pairs.ts`, `rebaseline-contrast.ts`), which refuse it
 * rather than print a table from it.
 */
// eslint-disable-next-line no-restricted-syntax -- A parsed JSON file is untyped external input.
export function findingsProblem(parsed: unknown): string | null {
  if (!Array.isArray(parsed)) return "is not a findings array"
  const bad = parsed.findIndex((item) => !isFinding(item))
  return bad === -1
    ? null
    : `item ${bad} is not a finding (slug, theme, state, kind, path, verdict, ratio, threshold, width, blockers, opacityApprox, basis?, source?, fg, bg) — is it a contrast-findings.json from a run that reports colour pairs?`
}

/**
 * Every slug the findings name, sorted and once each: the slugs a run
 * measured, as `src/lib/contrast-classified-run.json` records them.
 */
export const measuredSlugs = (
  findings: ReadonlyArray<Pick<Finding, "slug">>
): Array<string> => [...new Set(findings.map((f) => f.slug))].sort()

/** The same element folded across the widths it was seen at. */
export interface DedupedFinding extends Omit<Finding, "width"> {
  widths: Array<number>
  /**
   * How many elements this row stands for, at the width that saw the most.
   *
   * A showcase grid repeats one component behind one CSS rule, so every copy
   * reads identically and folds into a single row. The ROW is the right unit
   * for a ratchet — adding a fifth copy of a card does not make a preview
   * worse, and one rule is what a fix would touch — but the row alone hides
   * how much of the screen the finding covers.
   *
   * Counted per width rather than across them, because the same element seen
   * at four widths is still one element.
   */
  occurrences: number
}

export interface SlugTotals {
  slug: string
  theme: Theme
  /**
   * Text and non-text are counted apart because they answer different success
   * criteria — 1.4.3 and 1.4.11 — and a non-text reading still needs a human to
   * say whether the surface is a component at all. One combined number could
   * not be ratcheted for one without ratcheting it for the other.
   */
  kind: Kind
  /**
   * Rows — distinct (element shape x ratio) readings. The colour pair is not
   * part of the fold; see the comment on `keyOf`.
   */
  measured: number
  /** Elements those rows stand for; see `DedupedFinding.occurrences`. */
  elements: number
  fail: number
  borderline: number
  indeterminate: number
}

/** The columns of `SlugTotals` that are counts. */
export type CountField = Exclude<keyof SlugTotals, "slug" | "theme" | "kind">

// Contrast barely moves with viewport width, so most rows repeat four times
// across the sweep. What is NOT in the key is as deliberate as what is:
//
// - the ratio is, so a media query that changes a colour at one width shows up
//   as its own row rather than being folded into the others. It also stands in
//   for the foreground and background colours; two different colour pairs
//   reaching the same ratio on the same element is the same reading.
// - the threshold is, because `clamp()` and `vw` type can cross 18pt between
//   widths. Without it, one of the two thresholds would be reported for both.
// - everything the row DISPLAYS is in the key, so two widths only fold when
//   the folded row would say the same thing about both. Without the verdict
//   and its qualifiers, a width where a gradient appears behind the same
//   element without moving the ratio folds into the judged width, and the
//   table claims a reading for a width that could not be judged.
// - the colour pair is NOT, despite being displayed, and that is the one
//   exception the rule above admits. The ratio already stands in for it, so
//   adding it can only split rows that agree about contrast — and the counts
//   those rows make up are a recorded baseline a gate compares against
//   (`contrast-baseline.ts`), which would then move for a reason that is not
//   about contrast. Held by the "reported colour pair" tests next door, and by
//   the matching assertion on `hoverDelta`, whose own key has to agree.
//
// Exported for `contrast-pairs.ts`, which classifies a folded row by its colour
// pair and so has to know when the widths a row folds read different pairs.
export const keyOf = (f: Finding | DedupedFinding): string =>
  [
    f.slug,
    f.theme,
    f.state,
    f.kind,
    f.path,
    f.threshold,
    f.ratio.toFixed(3),
    f.verdict,
    [...f.blockers].sort().join("+"),
    f.opacityApprox ? "approx" : "",
    f.basis ?? "",
    f.source ?? "",
  ].join("|")

// Worst first. A reader opening the report wants the failures, and the next
// session wants to see how far short they fall.
const SEVERITY: Record<Judgement, number> = {
  fail: 0,
  borderline: 1,
  indeterminate: 2,
  pass: 3,
}

export function dedupeFindings(
  findings: Array<Finding>
): Array<DedupedFinding> {
  const byKey = new Map<
    string,
    { row: DedupedFinding; perWidth: Map<number, number> }
  >()
  for (const f of findings) {
    const key = keyOf(f)
    let entry = byKey.get(key)
    if (entry === undefined) {
      const { width, ...rest } = f
      entry = {
        row: { ...rest, widths: [width], occurrences: 0 },
        perWidth: new Map(),
      }
      byKey.set(key, entry)
    } else if (!entry.row.widths.includes(f.width)) {
      entry.row.widths.push(f.width)
    }
    entry.perWidth.set(f.width, (entry.perWidth.get(f.width) ?? 0) + 1)
  }
  const out: Array<DedupedFinding> = []
  for (const { row, perWidth } of byKey.values()) {
    row.widths.sort((a, b) => a - b)
    row.occurrences = Math.max(...perWidth.values())
    out.push(row)
  }
  return out.sort(
    (a, b) =>
      SEVERITY[a.verdict] - SEVERITY[b.verdict] ||
      a.ratio - b.ratio ||
      a.slug.localeCompare(b.slug) ||
      a.path.localeCompare(b.path)
  )
}

/**
 * The per-slug, per-theme counts the gate compares against.
 *
 * `contrast-baseline.ts` holds a recorded copy of this table and
 * `--check-baseline` blocks when the two disagree.
 *
 * Takes rows that are ALREADY folded, so a caller that also wants the rows
 * folds once.
 *
 * Counted from folded rows rather than raw findings: a per-width count would
 * rise and fall with how many widths the sweep happened to visit, which is not
 * a property of the preview.
 */
export function totalsBySlug(
  findings: Array<DedupedFinding>,
  swept?: { slugs: Array<string>; themes: Array<Theme> }
): Array<SlugTotals> {
  const byKey = new Map<string, SlugTotals>()
  const blank = (slug: string, theme: Theme, kind: Kind): SlugTotals => ({
    slug,
    theme,
    kind,
    measured: 0,
    elements: 0,
    fail: 0,
    borderline: 0,
    indeterminate: 0,
  })
  // Seeded before the findings are counted, when the caller knows what the
  // sweep covered. A row is otherwise born only when a finding arrives, so a
  // preview with no measurable non-text surface — every painted thing owning
  // its own label — would report text rows and nothing else. That shape has no
  // way into the recorded table: leaving the row out breaks the
  // four-rows-per-slug invariant, and writing a zero row in by hand makes
  // `compareToBaseline` report a recorded row the sweep produced nothing for,
  // every run, with no edit that fixes it.
  if (swept !== undefined) {
    for (const slug of swept.slugs) {
      for (const theme of swept.themes) {
        for (const kind of KINDS) {
          byKey.set(`${slug}|${theme}|${kind}`, blank(slug, theme, kind))
        }
      }
    }
  }
  for (const f of findings) {
    const key = `${f.slug}|${f.theme}|${f.kind}`
    const row = byKey.get(key) ?? blank(f.slug, f.theme, f.kind)
    row.measured += 1
    row.elements += f.occurrences
    if (f.verdict !== "pass") row[f.verdict] += 1
    byKey.set(key, row)
  }
  // Text first within a slug and theme: it is the criterion with the clearer
  // verdict, so it is what a reader should meet first.
  const kindOrder = { text: 0, "non-text": 1 }
  return [...byKey.values()].sort(
    (a, b) =>
      a.slug.localeCompare(b.slug) ||
      a.theme.localeCompare(b.theme) ||
      kindOrder[a.kind] - kindOrder[b.kind]
  )
}

const row = (cells: Array<string>): string => `| ${cells.join(" | ")} |`
const rule = (n: number): string => row(Array<string>(n).fill("---"))

// A pipe inside a cell ends the cell. Escaping it as a backslash pair works in
// most renderers but changes how many pipes the line has, which quietly breaks
// anything counting columns; the entity keeps the column count exact and still
// displays as a pipe.
const cell = (text: string): string => text.replace(/\|/g, "&#124;")

const TOTALS_COLUMNS = [
  "slug",
  "theme",
  "kind",
  "measured",
  "elements",
  "fail",
  "borderline",
  "indeterminate",
]

/**
 * The per-slug counts, in the shape the next session lifts a ratchet row from.
 *
 * Rendered even when empty: a header with no rows says the sweep ran and found
 * nothing, where an absent table says nothing at all.
 *
 * `count` writes one count cell, for a caller that shows two readings in it.
 */
export function renderTotalsTable(
  totals: Array<SlugTotals>,
  count: (t: SlugTotals, field: CountField) => string = (t, field) =>
    String(t[field])
): string {
  return [
    row(TOTALS_COLUMNS),
    rule(TOTALS_COLUMNS.length),
    ...totals.map((t) =>
      row([
        t.slug,
        t.theme,
        t.kind,
        count(t, "measured"),
        count(t, "elements"),
        count(t, "fail"),
        count(t, "borderline"),
        count(t, "indeterminate"),
      ])
    ),
  ].join("\n")
}

/**
 * The counts back out of a table `renderTotalsTable` wrote.
 *
 * The inverse lives beside the original so the two cannot drift apart
 * unnoticed: a column added to one shows up in the same diff as the other.
 * It exists because the recorded baseline is stored AS that table — in
 * `contrast-baseline.ts` and in `docs/preview-contrast-baseline.md` — so one
 * pasted line lands in both files and a reader and the gate read the same
 * bytes.
 */
export function parseTotalsTable(table: string): Array<SlugTotals> {
  const lines = table
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.startsWith("|"))
  const cellsOf = (line: string): Array<string> =>
    line
      .slice(1, line.endsWith("|") ? -1 : undefined)
      .split("|")
      .map((c) => c.trim())
  // The header is checked rather than skipped. Reading by position past an
  // unverified header is how a renamed column becomes a silently wrong number:
  // swap `measured` and `elements` in the writer and every count still parses,
  // just into the wrong field. Refusing is the only outcome that cannot be
  // mistaken for agreement.
  const header = cellsOf(lines[0] ?? "")
  if (header.join("|") !== TOTALS_COLUMNS.join("|")) {
    throw new Error(
      `totals table header is ${JSON.stringify(header)}, expected ${JSON.stringify(TOTALS_COLUMNS)}`
    )
  }
  return lines.slice(2).map((line) => {
    const c = cellsOf(line)
    // `Number("ninety")` is NaN, and NaN compares unequal to everything — a
    // baseline row holding one would report drift against itself forever while
    // naming no cause. Counting rows is the whole content of this table, so a
    // cell that is not a count is a broken table, not a zero.
    const count = (i: number, field: string): number => {
      const n = Number(c[i])
      if (!Number.isInteger(n) || n < 0) {
        throw new Error(
          `totals table row for ${c[0]} ${c[1]} ${c[2]} has ${field} = ${JSON.stringify(c[i])}, expected a whole number`
        )
      }
      return n
    }
    const oneOf = <T extends string>(
      i: number,
      field: string,
      allowed: ReadonlyArray<T>
    ): T => {
      const found = allowed.find((value) => value === c[i])
      if (found === undefined) {
        throw new Error(
          `totals table row for ${c[0]} ${c[1]} ${c[2]} has ${field} = ${JSON.stringify(c[i])}, expected one of ${allowed.join(", ")}`
        )
      }
      return found
    }
    return {
      slug: defined(c[0], "the slug cell"),
      theme: oneOf(1, "theme", THEMES),
      kind: oneOf(2, "kind", KINDS),
      measured: count(3, "measured"),
      elements: count(4, "elements"),
      fail: count(5, "fail"),
      borderline: count(6, "borderline"),
      indeterminate: count(7, "indeterminate"),
    }
  })
}
const FINDING_COLUMNS = [
  "slug",
  "theme",
  "state",
  "kind",
  "요소",
  "개수",
  "텍스트",
  // Beside the ratio rather than only in the JSON. The pair is what says
  // whether a reading sits between two values the entry publishes — the
  // question a `borderline` raises — and a reader who has to go to a separate
  // file for it will not ask it.
  "색",
  "측정 / 임계",
  "판정",
  "폭",
]

const SAMPLE_LIMIT = 40

const widthsCell = (
  widths: Array<number>,
  swept: Array<number> | undefined
): string =>
  swept !== undefined && swept.every((w) => widths.includes(w))
    ? "all"
    : widths.join("·")

// The verdict column carries what qualifies it, because a reader scanning for
// failures needs to know in the same glance whether a number rests on an
// approximation or why a reading was held.
const verdictCell = (f: DedupedFinding): string => {
  const notes: Array<string> = [...f.blockers]
  if (f.opacityApprox) notes.push("opacity-approx")
  const suffix = notes.length > 0 ? ` (${notes.join(", ")})` : ""
  return `${f.verdict}${suffix}`
}

export function renderFindingsTable(
  findings: Array<DedupedFinding>,
  sweptWidths?: Array<number>
): string {
  return [
    row(FINDING_COLUMNS),
    rule(FINDING_COLUMNS.length),
    ...findings.map((f) =>
      row([
        f.slug,
        f.theme,
        f.state,
        // A non-text row names its basis and a form control's text row its
        // source, so a reader sees why two rows on one path are two rows.
        `${f.kind}${f.basis === undefined ? "" : `:${f.basis}`}${f.source === undefined ? "" : `:${f.source}`}`,
        cell(f.path),
        String(f.occurrences),
        f.sample === null ? "—" : cell(f.sample.slice(0, SAMPLE_LIMIT)),
        `${f.fg} → ${f.bg}`,
        `${f.ratio.toFixed(2)} / ${f.threshold}`,
        verdictCell(f),
        widthsCell(f.widths, sweptWidths),
      ])
    ),
  ].join("\n")
}

/**
 * How often each reason held a reading.
 *
 * Only rows that actually went unjudged are counted. A blocker recorded on a
 * row that still got a verdict would mean the two disagree, and counting it
 * would overstate how much of the sweep went unread.
 */
export function blockerTally(
  findings: Array<DedupedFinding>
): Array<{ blocker: Blocker; count: number }> {
  const counts = new Map<Blocker, number>()
  for (const f of findings) {
    if (f.verdict !== "indeterminate") continue
    for (const b of f.blockers) counts.set(b, (counts.get(b) ?? 0) + 1)
  }
  return [...counts.entries()]
    .map(([blocker, count]) => ({ blocker, count }))
    .sort((a, b) => b.count - a.count || a.blocker.localeCompare(b.blocker))
}

/**
 * The hold-reason table `docs/preview-contrast-baseline.md` publishes, and the
 * run it was read from.
 *
 * `held` is the number of held rows, not the sum of `tally`: a row held for two
 * reasons is counted once here and once under each reason there. It is the
 * number the corpus test ties to the recorded totals' `indeterminate` column,
 * which the per-reason counts cannot be tied to without the artifact.
 */
export interface HeldReasons {
  tally: Array<{ blocker: Blocker; count: number }>
  held: number
  run: string
}

/**
 * The tally and held-row count of rows already folded by `dedupeFindings` —
 * the same fold and the same `blockerTally` the sweep's `held for:` line is
 * made from, so the log and the document cannot count differently. A reason
 * that held nothing has no row, as it has no entry on that line.
 */
export function heldReasons(
  findings: Array<DedupedFinding>
): Omit<HeldReasons, "run"> {
  return {
    tally: blockerTally(findings),
    held: findings.filter((f) => f.verdict === "indeterminate").length,
  }
}

const HELD_REASON_COLUMNS = ["사유", "건수"]

const heldRowsLine = (held: number, run: string): string =>
  `보류 행 수: ${held} (run \`${run}\`)`

/**
 * The table and the held-row line under it, as one block to paste over the
 * one in the document's 「유보 사유」 section.
 */
export function renderHeldReasons(r: HeldReasons): string {
  return [
    `| ${HELD_REASON_COLUMNS.join(" | ")} |`,
    `| ${HELD_REASON_COLUMNS.map(() => "---").join(" | ")} |`,
    ...r.tally.map((t) => `| ${t.blocker} | ${t.count} |`),
    "",
    heldRowsLine(r.held, r.run),
  ].join("\n")
}

/**
 * What a CI run id looks like, as a regular-expression source to build the
 * patterns that find one in text: the number GitHub gives a workflow run. The
 * commands' `<run id>` placeholder is not one.
 */
export const RUN_ID = String.raw`\d+`

/** Whether `run` is a CI run number, not a placeholder or a typo. */
export const isRunId = (run: string): boolean =>
  new RegExp(`^${RUN_ID}$`).test(run)

const HELD_ROWS_LINE = new RegExp(
  String.raw`^보류 행 수: (\d+) \(run \`(${RUN_ID})\`\)$`
)

/**
 * A block `renderHeldReasons` wrote, read back from text that holds it — the
 * document section, or the block alone. The header is checked, every row must
 * have a reason and a whole count, no reason may appear twice, and the
 * held-row line must be there exactly once with a run id, not the command's
 * placeholder. A hand edit is an error here rather than a number the corpus
 * test compares in good faith.
 */
export function parseHeldReasons(text: string): HeldReasons {
  const lines = text.split("\n").map((l) => l.trim())
  const cellsOf = (l: string): Array<string> =>
    l
      .slice(1, -1)
      .split("|")
      .map((c) => c.trim())
  const start = lines.findIndex((l) => l.startsWith("|"))
  const header =
    start === -1 ? [] : cellsOf(defined(lines[start], "the header row"))
  if (header.join("|") !== HELD_REASON_COLUMNS.join("|")) {
    throw new Error(
      `hold-reason table header is ${JSON.stringify(header)}, expected ${JSON.stringify(HELD_REASON_COLUMNS)}`
    )
  }
  let end = start
  while (
    end + 1 < lines.length &&
    defined(lines[end + 1], "a table row").startsWith("|")
  )
    end += 1
  const seen = new Set<string>()
  const tally = lines.slice(start + 2, end + 1).map((l) => {
    const cells = cellsOf(l)
    const [blocker, count] = cells
    if (
      blocker === undefined ||
      count === undefined ||
      !/^[a-z-]+$/.test(blocker) ||
      !/^\d+$/.test(count) ||
      cells.length !== 2
    ) {
      throw new Error(
        `hold-reason table row ${JSON.stringify(l)} is not a reason and a whole count`
      )
    }
    if (!isBlocker(blocker)) {
      throw new Error(
        `hold-reason table row ${JSON.stringify(l)}: ${blocker} is not a hold reason (${BLOCKERS.join(", ")})`
      )
    }
    if (seen.has(blocker)) {
      throw new Error(`hold-reason table row for ${blocker} is written twice`)
    }
    seen.add(blocker)
    return { blocker, count: Number(count) }
  })
  const held = lines
    .map((l) => HELD_ROWS_LINE.exec(l))
    .filter((m) => m !== null)
  const [heldRow] = held
  if (held.length !== 1 || heldRow === undefined) {
    throw new Error(
      `expected one line "${heldRowsLine(0, "<run id>").replace("0", "<n>")}" with a run id, found ${held.length}`
    )
  }
  return {
    tally,
    held: Number(defined(heldRow[1], "the held-row count")),
    run: defined(heldRow[2], "the run id"),
  }
}
