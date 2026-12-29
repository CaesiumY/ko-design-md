// Rewrite the recorded contrast baseline from one CI run.
//
// The inner half of `pnpm audit:contrast:rebaseline`: pure, so `pnpm test`
// covers it. It takes the record's current text, the run's findings and the
// run id, and returns the record's new text. With `merge` it takes only the
// entries a branch changed from the run and every other entry from the record
// of the ref the branch merged. The outer half (`scripts/rebaseline-contrast.ts`)
// downloads the artifact and reads and writes the files.

import {
  CLASSIFIED_VERDICTS,
  PALETTE_FINGERPRINT,
  PUBLISHED_PAIR_TOLERANCE,
  WIDER_TOLERANCE,
  noEntryReason,
  paletteFingerprint,
  paletteLookup,
  parsePairTable,
  readArtifactPalettes,
  renderPairTable,
  renderReadings,
  sumPairTally,
  tallyPairs,
  toleranceBand,
} from "./contrast-pairs"
import { BLOCKERS } from "./contrast"
import {
  dedupeFindings,
  heldReasons,
  isRunId,
  measuredSlugs,
  parseTotalsTable,
  renderHeldReasons,
  renderTotalsTable,
  sortHeld,
  totalsBySlug,
} from "./contrast-report"
import { defined } from "./defined"
import type { Blocker } from "./contrast"
import type { ClassifiedVerdict, PairTally, Palette } from "./contrast-pairs"
import type { Finding, HeldReasons, SlugTotals } from "./contrast-report"

/** The files the record lives in, as text. */
export interface RecordFiles {
  /** `docs/preview-contrast-baseline.md` */
  doc: string
  /** `src/lib/contrast-baseline.ts` */
  baseline: string
  /** `src/lib/contrast-classified-run.json` */
  classifiedRun: string
}

export interface RebaselineInput {
  /** The CI run the findings came from. */
  run: string
  /** That run's `contrast-findings.json`. */
  findings: Array<Finding>
  /** The slugs the sweep can read in this checkout (`readPreviewSlugs`). */
  previewSlugs: Array<string>
  /** `services/{slug}.md` by slug, for every entry this checkout has. */
  entries: Readonly<Record<string, string>>
  files: RecordFiles
  /**
   * The day the run was created (`createdAt`, so a re-run keeps its first
   * day), `YYYY-MM-DD` in KST, read from the run itself (the artifact carries
   * no date). Printed, not recorded.
   */
  measuredOn?: string
  /** The base's `src/lib/contrast-baseline.ts`, to print the rows a PR moves. */
  baseBaseline?: string
  /** `measuringFingerprint` of the code the run measured with. */
  measurer: string
  /** Take only `slugs` from the run, and the rest from `kept`. */
  merge?: {
    /** The entries this branch changed, which the run has to have measured. */
    slugs: ReadonlyArray<string>
    /** The ref the branch merged, as messages name it. */
    ref: string
    /** That ref's record. */
    kept: RecordFiles
  }
}

export type RebaselineResult =
  | {
      ok: true
      files: RecordFiles
      /** The ratchet rows that moved, as lines to print. */
      moved: Array<string>
      /**
       * The ratchet rows that differ from the base's record, as lines to
       * print: what the PR body's evidence lists. Empty without a base.
       */
      movedFromBase: Array<string>
      /**
       * The judgement prose left for a person; empty when neither the
       * document nor the constant changed.
       */
      remaining: Array<string>
      /**
       * The day the run was created and what each table's tolerance bands
       * held, as lines to print: what the document's tolerance prose is
       * checked against.
       */
      evidence: Array<string>
      /**
       * Tokens a palette left out because their form cannot be read, as the
       * lines the classification command prints for them.
       */
      notes: Array<string>
    }
  | { ok: false; reasons: Array<string> }

const BASELINE_OPENING = "export const BASELINE_TABLE = `\\\n"

// The sections of the document this writes into, by the start of their
// heading: the published-pair ones carry their recount dates after the title.
const TOTALS_SECTION = "## 슬러그별 총계"
const BORDERLINE_SECTION = "## 발행색끼리의 경계선"
const FAIL_SECTION = "## 미달의 발행색 분류"

const HELD_SECTION = "## 유보 사유"

const PAIR_TABLE_START = "| slug | kind |"
const HELD_TABLE_START = "| 사유 | 건수 |"
const HELD_ROWS_LINE_START = "보류 행 수: "

/**
 * What the record keeps of one entry beside its table rows, in
 * `src/lib/contrast-classified-run.json`. Each entry names its own run, so two
 * PRs that measured different entries can both be right in one record.
 */
export interface ClassifiedEntry {
  /** The CI run its rows were measured and classified from. */
  run: string
  /** `measuringFingerprint` of the code that run measured with. */
  measurer: string
  /**
   * How many of its rows each reason held, most first: the document's table
   * adds these up, and nothing else in the record can give them back.
   */
  held: Partial<Record<Blocker, number>>
  /** `paletteFingerprint` of its palette; absent without a classified row. */
  palette?: string
}

/**
 * The classified-run record's text: as `JSON.stringify` writes it, in slug
 * order, so the same record is the same bytes and two entries changed on two
 * branches are two hunks.
 */
export function renderClassifiedRun(
  entries: ReadonlyMap<string, ClassifiedEntry>
): string {
  const sorted = Object.fromEntries(
    [...entries]
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([slug, { run, measurer, held, palette }]) => [
        slug,
        { run, measurer, held, ...(palette === undefined ? {} : { palette }) },
      ])
  )
  return `${JSON.stringify(sorted, null, 2)}\n`
}

const MEASURER_FINGERPRINT = /^[0-9a-f]{16}$/

/**
 * A text `renderClassifiedRun` wrote, read back; throws on anything else, a
 * hand edit or the older shape with one run for the whole record among them.
 */
export function parseClassifiedRun(text: string): Map<string, ClassifiedEntry> {
  // eslint-disable-next-line no-restricted-syntax -- JSON is untyped until checked below.
  const record = (v: unknown): v is Record<string, unknown> =>
    typeof v === "object" && v !== null && !Array.isArray(v)
  // eslint-disable-next-line no-restricted-syntax -- One field of the JSON, still unchecked.
  const isHeld = (v: unknown): v is ClassifiedEntry["held"] =>
    record(v) &&
    Object.entries(v).every(
      ([reason, count]) =>
        BLOCKERS.some((b) => b === reason) &&
        Number.isInteger(count) &&
        Number(count) > 0
    )
  const refuse = (why: string): never => {
    throw new Error(
      `the classified-run record ${why}; \`pnpm audit:contrast:rebaseline <run id>\` writes it, so run that rather than editing it`
    )
  }
  const parsed: ReturnType<typeof JSON.parse> = JSON.parse(text)
  if (!record(parsed)) return refuse("is not an object of entries")
  const out = new Map<string, ClassifiedEntry>()
  for (const [slug, entry] of Object.entries(parsed)) {
    if (!record(entry)) return refuse(`has no entry under "${slug}"`)
    const { run, measurer, held, palette } = entry
    if (typeof run !== "string" || !isRunId(run))
      return refuse(`names no CI run for ${slug}`)
    if (typeof measurer !== "string" || !MEASURER_FINGERPRINT.test(measurer))
      return refuse(`has no measuring-code fingerprint for ${slug}`)
    if (!isHeld(held)) return refuse(`has no hold reasons for ${slug}`)
    if (palette === undefined) out.set(slug, { run, measurer, held })
    else if (typeof palette === "string" && PALETTE_FINGERPRINT.test(palette))
      out.set(slug, { run, measurer, held, palette })
    else return refuse(`has a palette fingerprint it cannot read for ${slug}`)
  }
  if (renderClassifiedRun(out) !== text)
    return refuse("is not in the order or the form the command writes")
  return out
}

/**
 * The document as lines, edited one anchored place at a time. Each anchor must
 * be found exactly once; one that is missing or doubled is recorded as a
 * reason and the edit is skipped, so the caller can refuse the whole rewrite
 * rather than write half of it.
 */
class DocEditor {
  lines: Array<string>
  reasons: Array<string> = []

  constructor(text: string) {
    this.lines = text.split("\n")
  }

  /** The line at `i`, which the callers keep inside the document. */
  private line(i: number): string {
    return defined(this.lines[i], `line ${i} of the document`)
  }

  /** The line range of the section whose heading starts with `heading`. */
  section(heading: string): [number, number] | null {
    const at = this.lines.flatMap((l, i) => (l.startsWith(heading) ? [i] : []))
    const [first] = at
    if (at.length !== 1 || first === undefined) {
      this.reasons.push(
        `the document has ${at.length} sections headed "${heading}", expected one`
      )
      return null
    }
    let end = first + 1
    while (end < this.lines.length && !this.line(end).startsWith("## ")) {
      end += 1
    }
    return [first, end]
  }

  /**
   * Replace the `|` block whose first line starts with `start`, inside
   * `range`, with `block`.
   */
  table(range: [number, number] | null, start: string, block: string): void {
    const at = this.tableAt(range, start)
    if (at === null) return
    const [first, end] = at
    this.lines.splice(first, end - first + 1, ...block.split("\n"))
  }

  /** The `|` block `table` would replace, or null with the reason recorded. */
  readTable(range: [number, number] | null, start: string): string | null {
    const at = this.tableAt(range, start)
    return at === null ? null : this.lines.slice(at[0], at[1] + 1).join("\n")
  }

  private tableAt(
    range: [number, number] | null,
    start: string
  ): [number, number] | null {
    if (range === null) return null
    const at: Array<number> = []
    for (let i = range[0]; i < range[1]; i++) {
      if (this.line(i).startsWith(start)) at.push(i)
    }
    const [first] = at
    if (at.length !== 1 || first === undefined) {
      this.reasons.push(
        `found ${at.length} tables starting "${start}" under "${this.line(range[0])}", expected one`
      )
      return null
    }
    let end = first
    while (end + 1 < this.lines.length && this.line(end + 1).startsWith("|")) {
      end += 1
    }
    return [first, end]
  }

  /**
   * Replace the lines from the one starting with `start` through the first
   * one after it starting with `last`, inside `range`, with `block`.
   */
  block(
    range: [number, number] | null,
    start: string,
    last: string,
    block: string
  ): void {
    if (range === null) return
    const inRange = (prefix: string, from: number): Array<number> => {
      const at: Array<number> = []
      for (let i = from; i < range[1]; i++) {
        if (this.line(i).startsWith(prefix)) at.push(i)
      }
      return at
    }
    const first = inRange(start, range[0])
    const [firstAt] = first
    const end =
      firstAt !== undefined && first.length === 1 ? inRange(last, firstAt) : []
    const [endAt] = end
    if (
      firstAt === undefined ||
      endAt === undefined ||
      first.length !== 1 ||
      end.length !== 1
    ) {
      this.reasons.push(
        `found ${first.length} blocks from "${start}" with ${end.length} "${last}" lines under "${this.line(range[0])}", expected one of each`
      )
      return
    }
    this.lines.splice(firstAt, endAt - firstAt + 1, ...block.split("\n"))
  }

  /**
   * Replace the one match of `pattern` inside `range` with `replacement`.
   * `pattern` must be global, so that a second match is seen and refused.
   */
  phrase(
    range: [number, number] | null,
    pattern: RegExp,
    replacement: string
  ): void {
    if (range === null) return
    const text = this.lines.slice(range[0], range[1]).join("\n")
    const found = text.match(pattern)?.length ?? 0
    if (found !== 1) {
      this.reasons.push(
        `found ${found} matches of ${pattern} under "${this.line(range[0])}", expected one`
      )
      return
    }
    this.lines.splice(
      range[0],
      range[1] - range[0],
      ...text.replace(pattern, replacement).split("\n")
    )
  }

  text(): string {
    return this.lines.join("\n")
  }
}

/**
 * The constant's file with the body of its template literal replaced, and
 * every byte before the opening and from the closing backtick on kept, so the
 * literal stays closed. Null when the literal is not there, or does not hold a
 * totals table.
 */
function replaceBaselineTable(source: string, table: string): string | null {
  const at = baselineBody(source)
  return at === null
    ? null
    : source.slice(0, at.body) + table + source.slice(at.closing)
}

/**
 * `src/lib/contrast-baseline.ts` without its table: the part that is code, some
 * of which the sweep reads. Throws when the table is not where it is written.
 */
export function withoutBaselineTable(source: string): string {
  const without = replaceBaselineTable(source, "")
  if (without === null) {
    throw new Error("cannot find the table in src/lib/contrast-baseline.ts")
  }
  return without
}

function baselineBody(
  source: string
): { body: number; closing: number } | null {
  const opening = source.indexOf(BASELINE_OPENING)
  if (opening === -1 || source.indexOf(BASELINE_OPENING, opening + 1) !== -1) {
    return null
  }
  const body = opening + BASELINE_OPENING.length
  const closing = source.indexOf("`", body)
  if (closing === -1 || !source.startsWith(`${TOTALS_HEADER}\n`, body)) {
    return null
  }
  return { body, closing }
}

const TOTALS_HEADER = defined(
  renderTotalsTable([]).split("\n")[0],
  "the header of the totals table"
)

const FIELDS = [
  "measured",
  "elements",
  "fail",
  "borderline",
  "indeterminate",
] as const

const lineOf = (t: SlugTotals): string =>
  defined(renderTotalsTable([t]).split("\n")[2], "the row of the totals table")

/**
 * The ratchet rows the rewrite moved, with both lines of each as the gate's
 * failure prints them, and the slugs they belong to — what a PR body explains.
 */
function movedRows(before: Array<SlugTotals>, after: Array<SlugTotals>) {
  const key = (t: SlugTotals) => `${t.slug} | ${t.theme} | ${t.kind}`
  const was = new Map(before.map((t) => [key(t), t]))
  const now = new Map(after.map((t) => [key(t), t]))
  const out: Array<string> = []
  const slugs = new Set<string>()
  let count = 0
  const gone = [...was.keys()].filter((k) => !now.has(k))
  for (const k of [...now.keys(), ...gone]) {
    const a = was.get(k)
    const b = now.get(k)
    const moved = FIELDS.filter((f) => a?.[f] !== b?.[f]).map(
      (f) => `${f} ${a?.[f] ?? "-"} → ${b?.[f] ?? "-"}`
    )
    if (moved.length === 0) continue
    count += 1
    slugs.add((a ?? b)?.slug ?? k)
    out.push(`  ${k} — ${moved.join(", ")}`)
    if (a !== undefined) out.push(`    was: ${lineOf(a)}`)
    if (b !== undefined) out.push(`    now: ${lineOf(b)}`)
  }
  return count === 0
    ? ["ratchet rows moved: none"]
    : [`ratchet rows moved: ${count}, in ${[...slugs].join(", ")}`, ...out]
}

type Band = { inBand: number; compositeInBand: number }

/**
 * Whether the run's tolerance bands keep the shape the document's tolerance
 * prose states: the borderline readings leave both bands empty, the fail
 * readings fill both. The prose allows one composite reading, toss's dark
 * screen background; this does not know it, so a run holding that reading is
 * flagged and the reader compares it with the prose. `fail` is null when the run speaks for a few entries
 * only: theirs may well leave the bands empty, while one borderline reading
 * inside them is news from any entry.
 */
export const bandsHoldStatedShape = (
  borderline: Band,
  fail: Band | null
): boolean =>
  borderline.inBand === 0 &&
  borderline.compositeInBand === 0 &&
  (fail === null || (fail.inBand > 0 && fail.compositeInBand > 0))

/** What the rewrite leaves for a person: each item names where it is. */
const remainingWork = (w: {
  run: string
  bandsHeld: boolean
  baseRead: boolean
}): Array<string> => [
  ...(w.bandsHeld
    ? []
    : [
        "「발행색끼리의 경계선」 and 「미달의 발행색 분류」, the tolerance paragraphs: the bands in the `readings …` lines above do not hold the shape those paragraphs state, so look at the tolerance again and rewrite them",
      ]),
  `the PR body: the run it names is \`${w.run}\`, and ${w.baseRead ? 'its list of moved rows is the "against the base" lines above' : "its list of moved rows has to be read against the base by hand, since the base's record could not be read"}`,
]

/**
 * Why this artifact cannot be written into this checkout's record, or, when
 * it can, the palettes its classified rows are read against and the notes on
 * tokens those palettes left out. The palette reading and its refusals are the
 * classification command's own (`readArtifactPalettes`); a whole-table
 * rewrite adds a measured slug this checkout cannot sweep, and a preview the
 * run did not measure, whose recorded rows the rewrite would drop.
 */
function validateArtifactAndReadPalettes(input: RebaselineInput): {
  reasons: Array<string>
  palettes: Map<string, Palette>
  notes: Array<string>
} {
  const reasons: Array<string> = []
  if (!isRunId(input.run)) {
    reasons.push(`run id "${input.run}" is not a CI run number`)
  }
  if (input.findings.length === 0) {
    reasons.push("the artifact has no findings")
    return { reasons, palettes: new Map(), notes: [] }
  }

  const measured = measuredSlugs(input.findings)
  const previews = new Set(input.previewSlugs)
  for (const slug of measured) {
    if (!previews.has(slug)) {
      reasons.push(
        `the artifact measured ${slug}, which has no preview in this checkout`
      )
    }
    // Every measured slug, not only the classified ones `readArtifactPalettes`
    // refuses, and in its words; the repeat it gives is dropped below.
    if (!(slug in input.entries)) reasons.push(noEntryReason(slug))
  }
  for (const slug of input.previewSlugs) {
    if (!measured.includes(slug)) {
      reasons.push(
        `this checkout has a preview for ${slug}, which the artifact did not measure — the run predates it; use a run of this checkout`
      )
    }
  }

  const read = readArtifactPalettes(input.findings, input.entries)
  if (read.split.length > 0) {
    reasons.push(
      `${read.split.length} classified row(s) read different colour pairs at different widths, so there is no one pair to classify: ${read.split.join(", ")}`
    )
  }
  reasons.push(...read.problems.filter((p) => !reasons.includes(p)))
  return { reasons, palettes: read.palettes, notes: read.notes }
}

/** One entry set's rows, as the tables of the record hold them. */
interface RecordRows {
  totals: Array<SlugTotals>
  pairs: Record<ClassifiedVerdict, Array<PairTally>>
  entries: Map<string, ClassifiedEntry>
}

const PAIR_SECTIONS = {
  borderline: BORDERLINE_SECTION,
  fail: FAIL_SECTION,
} as const

/**
 * The document and the constant's file with `rows` written into every anchored
 * place, and the anchors that were missing or doubled; any reason means neither
 * text is to be written. Every number stated for the whole record is added up
 * here from the rows, so it holds whichever runs they came from. Exported so a
 * test can hold the anchors to the real record, not only to the stand-in the
 * tests write.
 */
export function rewriteRecord(
  files: Pick<RecordFiles, "doc" | "baseline">,
  rows: RecordRows
): { doc: string; baseline: string; reasons: Array<string> } {
  const reasons: Array<string> = []
  const totals = renderTotalsTable(rows.totals)
  const baseline = replaceBaselineTable(files.baseline, totals)
  if (baseline === null) {
    reasons.push(
      `src/lib/contrast-baseline.ts has no \`${BASELINE_OPENING.trimEnd()}\` followed by a totals table`
    )
  }

  const doc = new DocEditor(files.doc)
  doc.table(doc.section(TOTALS_SECTION), TOTALS_HEADER, totals)
  doc.phrase(
    doc.section(BORDERLINE_SECTION),
    /분류한 `borderline` \d+행을/g,
    `분류한 \`borderline\` ${sumPairTally(rows.pairs.borderline).total}행을`
  )
  for (const verdict of CLASSIFIED_VERDICTS) {
    const heading = PAIR_SECTIONS[verdict]
    const tally = rows.pairs[verdict]
    const sum = sumPairTally(tally)
    doc.table(doc.section(heading), PAIR_TABLE_START, renderPairTable(tally))
    doc.phrase(
      doc.section(heading),
      new RegExp(`\`${verdict}\` \\d+행 중 \\d+행이 두 색 모두 발행 토큰`, "g"),
      `\`${verdict}\` ${sum.total}행 중 ${sum.bothPublished}행이 두 색 모두 발행 토큰`
    )
  }

  // The held-row line is the end of the block, so the reason table and the
  // line under it are written as the one block `renderHeldReasons` makes.
  doc.block(
    doc.section(HELD_SECTION),
    HELD_TABLE_START,
    HELD_ROWS_LINE_START,
    renderHeldReasons(heldInRecord(rows))
  )

  reasons.push(...doc.reasons)
  return { doc: doc.text(), baseline: baseline ?? files.baseline, reasons }
}

/**
 * The hold reasons of every classified entry added up, and their held rows. An
 * entry added since the last rebaseline has totals rows and no hold reasons
 * recorded, so neither number counts it.
 */
export function heldInRecord(
  rows: Pick<RecordRows, "totals" | "entries">
): HeldReasons {
  const counts = new Map<Blocker, number>()
  for (const { held } of rows.entries.values()) {
    for (const blocker of BLOCKERS) {
      const count = held[blocker]
      if (count !== undefined)
        counts.set(blocker, (counts.get(blocker) ?? 0) + count)
    }
  }
  return {
    tally: sortHeld(
      [...counts].map(([blocker, count]) => ({ blocker, count }))
    ),
    held: rows.totals
      .filter((t) => rows.entries.has(t.slug))
      .reduce((n, t) => n + t.indeterminate, 0),
  }
}

/** The rows a record's files hold; throws when one cannot be read. */
function readRecordRows(files: RecordFiles): RecordRows {
  const doc = new DocEditor(files.doc)
  const pairs = (verdict: ClassifiedVerdict): Array<PairTally> => {
    const table = doc.readTable(
      doc.section(PAIR_SECTIONS[verdict]),
      PAIR_TABLE_START
    )
    if (table === null) throw new Error(doc.reasons.join("; "))
    return parsePairTable(table)
  }
  const at = baselineBody(files.baseline)
  if (at === null) throw new Error("its constant holds no totals table")
  return {
    totals: parseTotalsTable(files.baseline.slice(at.body, at.closing)),
    pairs: { borderline: pairs("borderline"), fail: pairs("fail") },
    entries: parseClassifiedRun(files.classifiedRun),
  }
}

/**
 * The kept record's rows for every entry the branch left alone, or why they
 * cannot stand beside the run's.
 */
function keptRows(
  merge: NonNullable<RebaselineInput["merge"]>,
  previewSlugs: Array<string>,
  measurer: string
): { rows: RecordRows } | { reasons: Array<string> } {
  let read: RecordRows
  try {
    read = readRecordRows(merge.kept)
  } catch (e) {
    return {
      reasons: [
        `the record of ${merge.ref} cannot be read: ${(e as Error).message}`,
      ],
    }
  }
  const keep = new Set(previewSlugs.filter((s) => !merge.slugs.includes(s)))
  const kept = <T extends { slug: string }>(rows: Array<T>): Array<T> =>
    rows.filter((r) => keep.has(r.slug))
  const rows: RecordRows = {
    totals: kept(read.totals),
    pairs: {
      borderline: kept(read.pairs.borderline),
      fail: kept(read.pairs.fail),
    },
    entries: new Map([...read.entries].filter(([slug]) => keep.has(slug))),
  }
  const reasons: Array<string> = []
  const recorded = new Set(rows.totals.map((t) => t.slug))
  const absent = [...keep].filter((slug) => !recorded.has(slug))
  if (absent.length > 0) {
    reasons.push(
      `the record of ${merge.ref} has no rows for ${absent.join(", ")}`
    )
  }
  const other = new Map<string, Array<string>>()
  for (const [slug, entry] of rows.entries) {
    if (entry.measurer === measurer) continue
    other.set(entry.run, [...(other.get(entry.run) ?? []), slug])
  }
  for (const [run, slugs] of other) {
    reasons.push(
      `${merge.ref} measured ${slugs.join(", ")} in run ${run} with other measuring code than this run's, so their rows cannot stand side by side`
    )
  }
  return reasons.length > 0 ? { reasons } : { rows }
}

export function rebaseline(given: RebaselineInput): RebaselineResult {
  const { merge } = given
  // With `merge` the run speaks only for the entries the branch changed: what
  // it measured of the others may be older than what the ref records.
  const input: RebaselineInput =
    merge === undefined
      ? given
      : {
          ...given,
          findings: given.findings.filter((f) => merge.slugs.includes(f.slug)),
          previewSlugs: given.previewSlugs.filter((s) =>
            merge.slugs.includes(s)
          ),
        }
  const { reasons, palettes, notes } = validateArtifactAndReadPalettes(input)
  const kept =
    merge === undefined
      ? null
      : keptRows(merge, given.previewSlugs, input.measurer)
  if (kept !== null && "reasons" in kept) reasons.push(...kept.reasons)
  if (reasons.length > 0) return { ok: false, reasons }

  // The same fold and the same seeding as the sweep, so the table written here
  // is the table the gate prints and compares (`audit-contrast-sweep.ts`).
  const rows = dedupeFindings(input.findings)
  const paletteFor = paletteLookup(palettes)
  const entries = new Map(
    measuredSlugs(input.findings).map((slug): [string, ClassifiedEntry] => {
      const { tally } = heldReasons(rows.filter((r) => r.slug === slug))
      const palette = palettes.get(slug)
      return [
        slug,
        {
          run: input.run,
          measurer: input.measurer,
          held: Object.fromEntries(tally.map((t) => [t.blocker, t.count])),
          ...(palette === undefined
            ? {}
            : { palette: paletteFingerprint(palette) }),
        },
      ]
    })
  )
  const own: RecordRows = {
    totals: totalsBySlug(rows, {
      slugs: input.previewSlugs,
      themes: ["light", "dark"],
    }),
    pairs: {
      borderline: tallyPairs(rows, paletteFor, "borderline"),
      fail: tallyPairs(rows, paletteFor, "fail"),
    },
    entries,
  }
  const record =
    kept === null || "reasons" in kept ? own : joinRows(own, kept.rows)
  const written = rewriteRecord(input.files, record)
  if (written.reasons.length > 0) {
    return { ok: false, reasons: written.reasons }
  }

  const recordedTotals = (source: string): Array<SlugTotals> => {
    const at = baselineBody(source)
    return at === null
      ? []
      : parseTotalsTable(source.slice(at.body, at.closing))
  }
  const files: RecordFiles = {
    baseline: written.baseline,
    doc: written.doc,
    classifiedRun: renderClassifiedRun(record.entries),
  }
  const band = (verdict: ClassifiedVerdict) =>
    toleranceBand(rows, paletteFor, verdict, [
      PUBLISHED_PAIR_TOLERANCE,
      WIDER_TOLERANCE,
    ])
  // A record already holding what this wrote leaves nothing to say in a PR.
  const unchanged =
    files.doc === input.files.doc &&
    files.baseline === input.files.baseline &&
    files.classifiedRun === input.files.classifiedRun
  return {
    ok: true,
    files,
    moved: movedRows(recordedTotals(input.files.baseline), record.totals),
    movedFromBase:
      input.baseBaseline === undefined
        ? []
        : movedRows(recordedTotals(input.baseBaseline), record.totals),
    remaining: unchanged
      ? []
      : remainingWork({
          run: input.run,
          bandsHeld: bandsHoldStatedShape(
            band("borderline"),
            merge === undefined ? band("fail") : null
          ),
          baseRead: input.baseBaseline !== undefined,
        }),
    evidence: [
      `run ${input.run} was created on ${input.measuredOn === undefined ? "an unknown day (gh could not say)" : `${input.measuredOn} (KST)`}`,
      ...(merge === undefined
        ? []
        : [
            `taken from it: ${merge.slugs.join(", ")}; every other entry is as ${merge.ref} records it`,
          ]),
      ...CLASSIFIED_VERDICTS.map(
        (verdict) => `${verdict}: ${renderReadings(rows, paletteFor, verdict)}`
      ),
    ],
    notes,
  }
}

/** Both sets of rows in the order the tables are written in. */
function joinRows(a: RecordRows, b: RecordRows): RecordRows {
  // Each side is already in order within a slug, and the sort is stable.
  const join = <T extends { slug: string }>(
    x: Array<T>,
    y: Array<T>
  ): Array<T> => [...x, ...y].sort((p, q) => p.slug.localeCompare(q.slug))
  return {
    totals: join(a.totals, b.totals),
    pairs: {
      borderline: join(a.pairs.borderline, b.pairs.borderline),
      fail: join(a.pairs.fail, b.pairs.fail),
    },
    entries: new Map([...a.entries, ...b.entries]),
  }
}
