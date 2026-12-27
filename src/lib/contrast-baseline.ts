// The recorded contrast baseline, and what counts as the sweep having moved
// away from it.
//
// Pure, and separate from `scripts/audit-contrast.ts` for the reason
// `contrast.ts` and `contrast-report.ts` are: the sweep needs a browser, so
// nothing it owns can be covered by `pnpm test`. The comparison IS the gate, so
// it lives where the gate's own tests can reach it.

import { defined } from "./defined"
import { parseTotalsTable, renderTotalsTable } from "./contrast-report"
import type { CountField, SlugTotals, Theme } from "./contrast-report"

/** A count this comparison can speak about. */
export type BaselineField = CountField

export interface BaselineDiff {
  slug: string
  theme: Theme
  kind: "text" | "non-text"
  field: BaselineField
  recorded: number
  measured: number
}

export interface BaselineComparison {
  /** Differences that fail CI. */
  blocking: Array<BaselineDiff>
  /** Differences that are printed and allowed. */
  warnings: Array<BaselineDiff>
  /** Slugs the sweep measured that the baseline has no row for. */
  unrecorded: Array<SlugTotals>
  /** Baseline rows the sweep produced nothing for. */
  missing: Array<Pick<SlugTotals, "slug" | "theme" | "kind">>
  /** Measured text rows under `MIN_TEXT_ELEMENTS`, recorded or not. */
  thin: Array<SlugTotals>
}

/**
 * The fewest text elements a preview may show per theme.
 *
 * A floor on how much a preview shows, not on contrast: ADR 0007's rule against
 * absolute contrast floors is about the verdict counts, which this leaves to
 * the ratchet above.
 *
 * `elements` is the closest number the sweep has to that, and a crude one: it
 * counts every copy, so repeating a card raises it — the reason it stays out of
 * EXACT_FIELDS. It catches a preview that shows little, not one that pads
 * itself. It is also the text the contrast collector READS, not all the text
 * on screen: disabled (`:disabled`, `[aria-disabled="true"]`), hidden,
 * opacity-0, clipped-to-a-pixel and covered text is skipped. So declaring a demo
 * disabled — the path ADR 0007 gives for a disabled state drawn by a class —
 * lowers the count, and adding disabled states cannot raise it. A preview
 * that lands under the floor that way is answered the same way as any other:
 * show more that is read.
 *
 * `measured` folds the copies but cannot separate the cases: samsung-one-ui's
 * 52 distinct rows were kept, and chzzk's 48 were too thin.
 *
 * The floor sits between the previews judged too thin, at 79 (chzzk) and 51
 * (laftel) elements, and the thinnest kept on its own merits, yeogi at 94.
 * All of these are the numbers the floor was chosen against, not a record of
 * the table: see ADR 0013.
 * Fixed rather than a share of the median: the median climbs as thicker
 * entries land, and a moving floor would start failing entries nobody touched.
 *
 * Read from the MEASURED rows in `compareToBaseline`, so the CI `contrast` job
 * holds it, and from the recorded table in the corpus test, so pasting a thin
 * row fails `pnpm test` too. The recorded check alone would trust whoever
 * pasted the numbers: `elements` is the one count the exact comparison leaves
 * out, so a hand-raised value would pass it. The onboarding loop's render
 * observation (`staged-contrast-report.ts`) reads it as well, to warn about a
 * staged preview before CI does — so moving the floor moves that warning and
 * its tests too.
 */
export const MIN_TEXT_ELEMENTS = 80

/**
 * What to tell an author whose preview sits under `MIN_TEXT_ELEMENTS`: what
 * raises the count, and which text it does not count.
 *
 * Said in places that must not drift apart — the CI gate's failure output
 * here, the onboarding loop's render observation
 * (`staged-contrast-report.ts`), which warns about the same floor before the
 * PR exists, and the corpus test that fails on a thin row pasted into the
 * table. A second wording of "not counted" would be the one that forgets a
 * case and sends an author to add disabled states.
 *
 * Kept as the lines the CI output prints; the other two join them into one
 * run of sentences. What is about the recorded table is not in here, and each
 * place that has a table says it in its own words: a staged preview has no row
 * to rewrite.
 */
export const THIN_PREVIEW_ADVICE: ReadonlyArray<string> = Object.freeze([
  "Add the non-disabled component states and screen mockups the md describes",
  "(.claude/skills/design-md/references/rubric-preview.md). A copied card",
  "raises this count without showing more, so it is not the fix.",
  "Disabled, hidden, opacity-0, clipped-to-a-pixel and covered text is not counted —",
  "the contrast collector skips it — so a disabled state does not raise it.",
])

const keyOf = (t: Pick<SlugTotals, "slug" | "theme" | "kind">): string =>
  `${t.slug}|${t.theme}|${t.kind}`

/** A `keyOf` key as the reports print it, in the table's own spacing. */
const nameOf = (key: string): string => key.split("|").join(" | ")

/**
 * The counts a text row must reproduce exactly, in both directions.
 *
 * Exact rather than a ceiling because a count that FALLS is as much a claim as
 * one that rises: it means either a preview got better — and the recorded table
 * should say so — or the collector stopped reaching something. A ceiling passes
 * both.
 *
 * Exactness is affordable because the text half does not move WITHIN a machine.
 * It does move BETWEEN machines: blocking the font CDN makes the system
 * fallback the font being measured, and a run that wraps at different points
 * puts a different line in front of the judgement. So CI is the reference
 * frame and a local number is diagnostic only (the measurements are in
 * `docs/preview-contrast-baseline.md` 「재현성」).
 *
 * It is NOT applied to non-text, which is a floor; see below.
 *
 * `elements` is deliberately absent. A showcase grid repeating one component
 * behind one CSS rule folds into one row, so another copy of a card raises
 * `elements` without making the preview worse — the row is the unit a fix
 * touches, which is why it is the unit that is ratcheted.
 */
const EXACT_FIELDS: Array<BaselineField> = [
  "measured",
  "fail",
  "borderline",
  "indeterminate",
]

/**
 * Why non-text is a floor rather than an exact ratchet, and why the floor has
 * no give.
 *
 * A floor, because a count that RISES is not a claim about anything: whether a
 * painted surface is a component at all under SC 1.4.11 is a judgement left to
 * a reader, and the gate does not pretend to make it. What it asks is whether
 * the sweep still REACHES these surfaces, which only a fall can answer.
 *
 * No give, because the non-text rows repeat exactly from run to run once a
 * preview renders under `prefers-reduced-motion` (an animation that does not
 * is what made them wobble — `docs/preview-contrast-baseline.md`
 * 「흔들림 하나를 없앤 방법」). So a row that falls is a coverage loss, and the
 * only thing a slack could buy is the chance to miss one.
 *
 * There is deliberately no constant to raise. A knob here reads as an
 * invitation to widen it when CI goes red; without one, the only available
 * response to a falling count is to find out what stopped being reached.
 */
export function compareToBaseline(
  measured: Array<SlugTotals>,
  baseline: Array<SlugTotals>
): BaselineComparison {
  const recorded = new Map(baseline.map((b) => [keyOf(b), b]))
  const seen = new Set<string>()
  const blocking: Array<BaselineDiff> = []
  const warnings: Array<BaselineDiff> = []
  const unrecorded: Array<SlugTotals> = []
  const thin: Array<SlugTotals> = []

  for (const m of measured) {
    const key = keyOf(m)
    seen.add(key)
    // Before the pairing, so a new slug's rows are held to it too: that is the
    // case the floor exists for, and an unrecorded row is skipped below.
    if (m.kind === "text" && m.elements < MIN_TEXT_ELEMENTS) thin.push(m)
    const b = recorded.get(key)
    if (b === undefined) {
      unrecorded.push(m)
      continue
    }
    const diff = (field: BaselineField): BaselineDiff => ({
      slug: m.slug,
      theme: m.theme,
      kind: m.kind,
      field,
      recorded: b[field],
      measured: m[field],
    })
    if (m.kind === "text") {
      for (const field of EXACT_FIELDS) {
        if (m[field] !== b[field]) blocking.push(diff(field))
      }
    } else {
      const belowFloor = m.measured < b.measured
      if (belowFloor) blocking.push(diff("measured"))
      for (const field of EXACT_FIELDS) {
        // A count that already blocks is not also warned about. The same
        // number appearing under both headings reads as two findings and
        // invites a fix for the one that does not need it.
        if (belowFloor && field === "measured") continue
        if (m[field] !== b[field]) warnings.push(diff(field))
      }
    }
    if (m.elements !== b.elements) warnings.push(diff("elements"))
  }

  const missing = baseline
    .filter((b) => !seen.has(keyOf(b)))
    .map((b) => ({ slug: b.slug, theme: b.theme, kind: b.kind }))

  return { blocking, warnings, unrecorded, missing, thin }
}

/**
 * Does the sweep still stand behind the recorded table?
 *
 * Warnings do not enter into it — they exist to be read, not to stop a branch.
 * The four that do are gathered here rather than at the call site so a caller
 * cannot check `blocking` alone and let a new slug through unrecorded.
 */
export function baselineHolds(c: BaselineComparison): boolean {
  return (
    c.blocking.length === 0 &&
    c.unrecorded.length === 0 &&
    c.missing.length === 0 &&
    c.thin.length === 0
  )
}

// Taken from the writer rather than spelled again here: the line is printed to
// be pasted into the table, and a second spelling would be free to drift from
// the one the parser accepts.
const lineFor = (t: SlugTotals): string =>
  defined(renderTotalsTable([t]).split("\n")[2], "the row of the totals table")

const groupBy = <T>(
  items: Array<T>,
  key: (t: T) => string
): Array<[string, Array<T>]> => {
  const out = new Map<string, Array<T>>()
  for (const item of items) {
    const k = key(item)
    const got = out.get(k)
    if (got === undefined) out.set(k, [item])
    else got.push(item)
  }
  return [...out.entries()]
}

/**
 * The report a failing gate prints.
 *
 * Every blocking row carries both of its lines, because the numbers alone do
 * not say what to do with them: `was:` is what the table holds today and `now:`
 * is the line that replaces it once the change has been understood. A message
 * that only named the counts would send the reader to re-derive a table by
 * hand (`BASELINE_TABLE` says what that hides).
 *
 * Warnings print their `now:` line too. They never block, so without it the
 * counts they cover could only be refreshed by someone who already knew how to
 * regenerate the table, and would go quietly stale.
 */
export function renderBaselineFailure(
  c: BaselineComparison,
  measured: Array<SlugTotals>,
  baseline: Array<SlugTotals>
): Array<string> {
  const measuredBy = new Map(measured.map((m) => [keyOf(m), m]))
  const recordedBy = new Map(baseline.map((b) => [keyOf(b), b]))
  const out: Array<string> = []
  // A new entry under the floor is unrecorded AND thin. Its rows are held back
  // from the ones to paste — all four, or the four-rows-per-slug check in the
  // corpus test refuses the half that was pasted — because the corpus test
  // refuses a thin row in the table too. It still fails through `thin`, whose
  // section says what to do first.
  const thinSlugs = new Set(c.thin.map((m) => m.slug))
  const toPaste = c.unrecorded.filter((m) => !thinSlugs.has(m.slug))

  const movement = (d: BaselineDiff): string =>
    `    ${d.field} ${d.recorded} → ${d.measured}`

  if (c.blocking.length > 0) {
    out.push(
      `FAIL contrast baseline — ${c.blocking.length} count(s) moved away from the recorded table.`,
      ""
    )
    for (const [key, diffs] of groupBy(c.blocking, keyOf)) {
      out.push(`  ${nameOf(key)}`)
      for (const d of diffs) out.push(movement(d))
      const was = recordedBy.get(key)
      const now = measuredBy.get(key)
      if (was !== undefined) out.push(`    was: ${lineFor(was)}`)
      if (now !== undefined) out.push(`    now: ${lineFor(now)}`)
      out.push("")
    }
  }

  if (toPaste.length > 0) {
    out.push(
      `FAIL contrast baseline — ${toPaste.length} row(s) the table does not record.`,
      "  A preview the sweep can read needs its rows in the table. These are them:",
      ""
    )
    for (const m of toPaste) out.push(`    ${lineFor(m)}`)
    out.push("")
  }

  if (c.missing.length > 0) {
    out.push(
      `FAIL contrast baseline — ${c.missing.length} recorded row(s) the sweep produced nothing for.`,
      "  Delete these lines in the same change that removed the preview:",
      ""
    )
    for (const m of c.missing) {
      // The line itself, as the other two sections print theirs: what this
      // reader has to do is find these exact lines in two files and remove
      // them, and a name is harder to search for than the line.
      const was = recordedBy.get(keyOf(m))
      out.push(`    ${was === undefined ? keyOf(m) : lineFor(was)}`)
    }
    out.push("")
  }

  if (c.thin.length > 0) {
    out.push(
      `FAIL contrast baseline — ${c.thin.length} text row(s) under ${MIN_TEXT_ELEMENTS} elements, thinner than any preview the catalogue kept.`,
      ...THIN_PREVIEW_ADVICE.map((line) => `  ${line}`),
      "  Rewriting the table does not clear it: the floor reads the measured count.",
      "  A new entry adds its rows to the table only after the preview clears the floor:",
      "  the next CI run then fails on the rows the table lacks and prints them to paste.",
      ""
    )
    for (const m of c.thin) {
      out.push(`    ${nameOf(keyOf(m))} — elements ${m.elements}`)
    }
    out.push("")
  }

  if (c.warnings.length > 0) {
    out.push("warn — reported, not blocking:")
    for (const [key, diffs] of groupBy(c.warnings, keyOf)) {
      out.push(
        `  ${nameOf(key)} — ${diffs.map((d) => `${d.field} ${d.recorded} → ${d.measured}`).join(", ")}`
      )
      const now = measuredBy.get(key)
      if (now !== undefined) out.push(`    now: ${lineFor(now)}`)
    }
    out.push("")
  }

  // Only when a count moved or a row is unpaired: this paragraph is about
  // pasting CI's numbers into the table, and a thin preview is not cleared by
  // any rewrite of it — sent here, its reader would paste and stay red.
  const tableMoved =
    c.blocking.length > 0 ||
    toPaste.length > 0 ||
    c.missing.length > 0 ||
    c.warnings.length > 0
  if (tableMoved) {
    out.push(
      "Before editing a number to match, find out what moved it. A fail count that",
      "rose is a shortfall this branch introduced; a measured count that fell is a",
      "surface the collector stopped reaching. The same line belongs in",
      "src/lib/contrast-baseline.ts and in docs/preview-contrast-baseline.md;",
      "`pnpm audit:contrast:rebaseline <run id>` writes a CI run's lines into",
      "both, with the tables the document ties to them; use the run of a push made",
      "after merging the newest main (docs/preview-contrast-baseline.md, 슬러그별 총계).",
      "",
      // Said here and not only in the document, because this is the moment
      // someone is about to paste a number, and a local run on another OS can
      // be red for the font fallback alone (`EXACT_FIELDS`).
      "Take the replacement lines from CI, not from a local run: the recorded",
      "table is what the `contrast` job measures on ubuntu, and a local sweep on",
      "another OS wraps text differently and reports different counts."
    )
    // The closing paragraph can stand beside a thin slug — a healthy new slug
    // or a moved count elsewhere prints it — and the rebaseline it names writes
    // every slug the run measured, the thin one too, which the corpus test then
    // refuses. A partial paste by hand is no way round it either: a moved
    // count of a classified slug is tied to the pair and hold-reason tables,
    // which only a whole-run rebaseline rewrites. So the order is the answer.
    if (thinSlugs.size > 0) {
      const names = [...thinSlugs].join(", ")
      out.push(
        "",
        `Not yet: ${names} ${thinSlugs.size === 1 ? "is" : "are"} under the floor, and rebaseline writes every`,
        "measured slug, which the corpus test then refuses. Clear the floor first,",
        "then take the lines from the CI run that passes it, as above."
      )
    }
  }
  return out
}

/**
 * The widths the recorded table was measured at.
 *
 * The CLI takes its default from here rather than holding its own copy. Two
 * literals would be free to diverge, and the failure that produces is not a
 * loud one: the sweep would measure a set of widths the table does not describe
 * and report every difference as drift.
 *
 * Frozen, and handed out as a `ReadonlyArray`, because sharing it is the whole
 * point and sharing a mutable array is how the check below would end up
 * comparing the constant to itself.
 */
export const BASELINE_WIDTHS: ReadonlyArray<number> = Object.freeze([
  375, 768, 976, 1440,
])

/**
 * What the sweep was asked to do, in the terms the gate cares about.
 *
 * The fields with a `?` are the ones a baseline run may also carry — writing
 * the report or the JSON out, and saying more while it works, change nothing
 * about what is measured.
 */
export interface BaselineRunArgs {
  slug?: string
  widths: Array<number>
  theme: "light" | "dark" | "both"
  online: boolean
  selfCheck: boolean
  jsonOut?: string
  reportOut?: string
  verbose?: boolean
}

/**
 * How this run was measured differently from the recorded table. Which slugs it
 * covers is not in here: one slug's rows can be compared on their own.
 */
function conditionMismatches(args: BaselineRunArgs): Array<string> {
  const out: Array<string> = []
  const widths = [...args.widths].sort((a, b) => a - b).join(",")
  if (widths !== [...BASELINE_WIDTHS].sort((a, b) => a - b).join(",")) {
    out.push(
      `the table was recorded at the widths ${BASELINE_WIDTHS.join(",")}; this run asked for ${widths}.`
    )
  }
  if (args.theme !== "both") {
    out.push(
      `the table was recorded in both themes; this run asked for ${args.theme} only.`
    )
  }
  if (args.online) {
    // Not a matter of taste: the verdict rests on the weakest LINE of a wrapped
    // run, so a different font wraps the run differently and can put a
    // different line in front of the judgement.
    out.push(
      "the table was recorded with the font CDN blocked and this run used --online; a different font breaks lines differently, which changes which line a verdict rests on."
    )
  }
  return out
}

/**
 * Why this run cannot be compared against the recorded table.
 *
 * The table describes ONE sweep: every slug, both themes, the four widths,
 * fonts blocked. Compared against a narrower run it does not report a narrower
 * result — it reports every row the run did not reach as a recorded row the
 * sweep produced nothing for, which is an argument mistake wearing the costume
 * of a catalogue-wide regression.
 *
 * Every conflict is returned, not the first. A run invoked with two wrong flags
 * would otherwise be corrected twice.
 */
export function baselineArgConflicts(args: BaselineRunArgs): Array<string> {
  const out: Array<string> = []
  if (args.selfCheck) {
    out.push(
      "--check-baseline and --self-check ask different questions: one is whether the measurement still works, the other whether its answers moved. Run them separately."
    )
  }
  if (args.slug !== undefined) {
    out.push(
      `--check-baseline compares the whole catalogue; --slug ${args.slug} measures one. Drop --slug, or use a plain sweep to look at one preview.`
    )
  }
  for (const reason of conditionMismatches(args)) {
    out.push(`--check-baseline cannot judge this run: ${reason}`)
  }
  return out
}

const LOCAL_NUMBERS =
  "Local numbers, for reference: CI's are the ones the table holds, and another font can change them."

/**
 * One slug's recorded rows beside what this run measured, for a reader about to
 * push a preview change. For reading only, so it returns lines and no verdict.
 */
export function renderBesideBaseline(
  args: BaselineRunArgs & { slug: string },
  measured: Array<SlugTotals>,
  baseline: Array<SlugTotals>
): Array<string> {
  const { slug } = args
  const mismatches = conditionMismatches(args)
  if (mismatches.length > 0) {
    return [
      ...mismatches.map(
        (reason) => `Not compared with the recorded baseline: ${reason}`
      ),
      LOCAL_NUMBERS,
    ]
  }
  const recorded = baseline.filter((b) => b.slug === slug)
  if (recorded.length === 0) {
    return [`The recorded baseline has no row for ${slug}.`, LOCAL_NUMBERS]
  }
  const c = compareToBaseline(measured, recorded)
  const moved = new Map(
    [...c.blocking, ...c.warnings].map((d) => [`${keyOf(d)}|${d.field}`, d])
  )
  const table = renderTotalsTable(recorded, (b, field) => {
    const d = moved.get(`${keyOf(b)}|${field}`)
    return d === undefined ? String(b[field]) : `${d.recorded} → ${d.measured}`
  })
  const unpaired = [
    ...c.missing.map((m) => `  not measured in this run: ${nameOf(keyOf(m))}`),
    ...c.unrecorded.map((m) => `  not in the baseline: ${nameOf(keyOf(m))}`),
  ]
  const same = moved.size === 0 && unpaired.length === 0
  return [
    `Recorded baseline for ${slug} (a cell that differs reads recorded → this run):`,
    "",
    ...table.split("\n"),
    "",
    ...unpaired,
    ...(same ? ["Every count matches the recorded baseline."] : []),
    LOCAL_NUMBERS,
  ]
}

/**
 * The recorded table, byte for byte as `docs/preview-contrast-baseline.md`
 * publishes it.
 *
 * Held as the markdown rather than as objects so one line is paste-able into
 * two files. A `SlugTotals` literal has eight fields, which prettier spreads
 * over nine lines, so the failure message could not hand anyone "the line to
 * paste". Inside a template literal prettier changes nothing, so what the gate
 * prints goes into this constant AND into the document unchanged, and the
 * parity test in `contrast-baseline-corpus.test.ts` holds the two together.
 *
 * PER SLUG, NOT A CATALOGUE TOTAL. Two catalogue PRs open at once
 * must not break each other, which a summed row would guarantee: whichever
 * merged second would fail and its author would re-derive the total, and a
 * number that lands because it makes the gate pass is where a drop elsewhere
 * hides.
 *
 * WHEN A NUMBER MOVES, DO NOT EDIT IT TO MATCH until you know what moved it.
 * The gate prints both lines for every row it blocks.
 */
export const BASELINE_TABLE = `\
| slug | theme | kind | measured | elements | fail | borderline | indeterminate |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 11st | dark | text | 80 | 166 | 13 | 0 | 3 |
| 11st | dark | non-text | 18 | 26 | 4 | 0 | 2 |
| 11st | light | text | 80 | 166 | 29 | 14 | 3 |
| 11st | light | non-text | 19 | 28 | 6 | 0 | 2 |
| baemin | dark | text | 88 | 159 | 9 | 0 | 2 |
| baemin | dark | non-text | 3 | 14 | 2 | 0 | 0 |
| baemin | light | text | 88 | 159 | 18 | 5 | 2 |
| baemin | light | non-text | 3 | 14 | 2 | 0 | 0 |
| banksalad | dark | text | 152 | 350 | 18 | 0 | 1 |
| banksalad | dark | non-text | 18 | 28 | 16 | 0 | 1 |
| banksalad | light | text | 151 | 350 | 53 | 4 | 1 |
| banksalad | light | non-text | 18 | 28 | 16 | 0 | 1 |
| bezier | dark | text | 164 | 331 | 67 | 5 | 7 |
| bezier | dark | non-text | 46 | 49 | 11 | 2 | 1 |
| bezier | light | text | 164 | 331 | 52 | 10 | 7 |
| bezier | light | non-text | 45 | 48 | 20 | 11 | 1 |
| chzzk | dark | text | 148 | 313 | 11 | 1 | 0 |
| chzzk | dark | non-text | 5 | 5 | 1 | 0 | 0 |
| chzzk | light | text | 148 | 313 | 24 | 0 | 0 |
| chzzk | light | non-text | 5 | 5 | 2 | 0 | 0 |
| class101 | dark | text | 98 | 166 | 23 | 0 | 6 |
| class101 | dark | non-text | 16 | 18 | 11 | 1 | 0 |
| class101 | light | text | 98 | 166 | 33 | 2 | 6 |
| class101 | light | non-text | 15 | 18 | 7 | 3 | 0 |
| codeit | dark | text | 149 | 239 | 1 | 1 | 0 |
| codeit | dark | non-text | 35 | 47 | 19 | 5 | 0 |
| codeit | light | text | 149 | 239 | 43 | 1 | 0 |
| codeit | light | non-text | 35 | 47 | 20 | 1 | 0 |
| gmarket | dark | text | 122 | 206 | 6 | 0 | 4 |
| gmarket | dark | non-text | 20 | 25 | 8 | 0 | 2 |
| gmarket | light | text | 122 | 206 | 46 | 0 | 2 |
| gmarket | light | non-text | 20 | 25 | 14 | 0 | 3 |
| greeting | dark | text | 175 | 381 | 22 | 13 | 0 |
| greeting | dark | non-text | 90 | 131 | 52 | 0 | 0 |
| greeting | light | text | 175 | 381 | 40 | 9 | 0 |
| greeting | light | non-text | 90 | 131 | 67 | 4 | 0 |
| gs-retail | dark | text | 77 | 150 | 2 | 0 | 0 |
| gs-retail | dark | non-text | 16 | 32 | 7 | 0 | 0 |
| gs-retail | light | text | 77 | 150 | 2 | 0 | 0 |
| gs-retail | light | non-text | 16 | 32 | 14 | 0 | 0 |
| gs-shop | dark | text | 122 | 225 | 0 | 0 | 3 |
| gs-shop | dark | non-text | 30 | 44 | 7 | 0 | 2 |
| gs-shop | light | text | 122 | 225 | 35 | 3 | 7 |
| gs-shop | light | non-text | 30 | 44 | 7 | 0 | 6 |
| kbstar | dark | text | 160 | 334 | 11 | 1 | 1 |
| kbstar | dark | non-text | 8 | 10 | 3 | 0 | 0 |
| kbstar | light | text | 160 | 334 | 11 | 1 | 1 |
| kbstar | light | non-text | 8 | 10 | 3 | 0 | 0 |
| korail | dark | text | 243 | 536 | 0 | 0 | 1 |
| korail | dark | non-text | 24 | 31 | 2 | 5 | 7 |
| korail | light | text | 243 | 536 | 35 | 20 | 1 |
| korail | light | non-text | 24 | 31 | 8 | 0 | 7 |
| krds | dark | text | 147 | 305 | 2 | 0 | 0 |
| krds | dark | non-text | 24 | 31 | 10 | 0 | 1 |
| krds | light | text | 145 | 297 | 7 | 31 | 0 |
| krds | light | non-text | 23 | 27 | 7 | 0 | 1 |
| kyobobook | dark | text | 97 | 168 | 0 | 0 | 2 |
| kyobobook | dark | non-text | 13 | 13 | 6 | 0 | 0 |
| kyobobook | light | text | 97 | 168 | 23 | 0 | 3 |
| kyobobook | light | non-text | 13 | 13 | 5 | 3 | 0 |
| laftel | dark | text | 104 | 290 | 21 | 0 | 0 |
| laftel | dark | non-text | 5 | 17 | 1 | 3 | 0 |
| laftel | light | text | 104 | 290 | 26 | 0 | 0 |
| laftel | light | non-text | 5 | 17 | 2 | 3 | 0 |
| lg-electronics | dark | text | 243 | 519 | 12 | 9 | 4 |
| lg-electronics | dark | non-text | 37 | 64 | 17 | 1 | 1 |
| lg-electronics | light | text | 239 | 517 | 16 | 24 | 4 |
| lg-electronics | light | non-text | 37 | 64 | 21 | 0 | 1 |
| likelion | dark | text | 93 | 213 | 0 | 0 | 0 |
| likelion | dark | non-text | 23 | 25 | 15 | 0 | 0 |
| likelion | light | text | 93 | 213 | 35 | 1 | 0 |
| likelion | light | non-text | 23 | 25 | 15 | 8 | 0 |
| line-design-system | dark | text | 117 | 219 | 25 | 0 | 9 |
| line-design-system | dark | non-text | 44 | 62 | 18 | 0 | 4 |
| line-design-system | light | text | 117 | 219 | 61 | 9 | 9 |
| line-design-system | light | non-text | 45 | 63 | 37 | 0 | 3 |
| nol | dark | text | 191 | 368 | 0 | 0 | 8 |
| nol | dark | non-text | 22 | 43 | 6 | 0 | 2 |
| nol | light | text | 191 | 368 | 9 | 6 | 8 |
| nol | light | non-text | 18 | 39 | 11 | 0 | 2 |
| remember | dark | text | 97 | 189 | 7 | 1 | 3 |
| remember | dark | non-text | 3 | 8 | 1 | 0 | 0 |
| remember | light | text | 97 | 189 | 39 | 0 | 3 |
| remember | light | non-text | 3 | 8 | 2 | 0 | 0 |
| ridi | dark | text | 152 | 464 | 63 | 0 | 10 |
| ridi | dark | non-text | 22 | 41 | 16 | 0 | 6 |
| ridi | light | text | 152 | 464 | 39 | 28 | 10 |
| ridi | light | non-text | 21 | 40 | 11 | 0 | 6 |
| samsung-one-ui | dark | text | 61 | 149 | 0 | 0 | 1 |
| samsung-one-ui | dark | non-text | 33 | 39 | 9 | 6 | 3 |
| samsung-one-ui | light | text | 61 | 149 | 0 | 2 | 1 |
| samsung-one-ui | light | non-text | 33 | 39 | 20 | 2 | 3 |
| seed-design | dark | text | 104 | 183 | 2 | 1 | 1 |
| seed-design | dark | non-text | 24 | 34 | 12 | 1 | 0 |
| seed-design | light | text | 104 | 183 | 59 | 0 | 1 |
| seed-design | light | non-text | 24 | 34 | 18 | 6 | 0 |
| socar | dark | text | 120 | 219 | 46 | 0 | 5 |
| socar | dark | non-text | 37 | 48 | 20 | 0 | 0 |
| socar | light | text | 120 | 219 | 47 | 0 | 5 |
| socar | light | non-text | 35 | 46 | 20 | 0 | 0 |
| teamsparta | dark | text | 104 | 220 | 7 | 2 | 1 |
| teamsparta | dark | non-text | 26 | 30 | 9 | 0 | 3 |
| teamsparta | light | text | 104 | 220 | 11 | 0 | 1 |
| teamsparta | light | non-text | 26 | 30 | 9 | 0 | 3 |
| toss | dark | text | 170 | 349 | 18 | 0 | 14 |
| toss | dark | non-text | 29 | 41 | 11 | 4 | 0 |
| toss | light | text | 170 | 349 | 38 | 1 | 14 |
| toss | light | non-text | 29 | 41 | 13 | 5 | 0 |
| vapor-ui | dark | text | 130 | 260 | 17 | 0 | 5 |
| vapor-ui | dark | non-text | 24 | 35 | 17 | 0 | 0 |
| vapor-ui | light | text | 131 | 263 | 2 | 13 | 5 |
| vapor-ui | light | non-text | 24 | 35 | 11 | 1 | 0 |
| wanted | dark | text | 148 | 278 | 14 | 0 | 8 |
| wanted | dark | non-text | 38 | 40 | 10 | 0 | 3 |
| wanted | light | text | 148 | 278 | 43 | 0 | 8 |
| wanted | light | non-text | 38 | 40 | 18 | 0 | 3 |
| yeogi | dark | text | 61 | 83 | 5 | 5 | 0 |
| yeogi | dark | non-text | 14 | 14 | 9 | 0 | 0 |
| yeogi | light | text | 61 | 83 | 33 | 1 | 0 |
| yeogi | light | non-text | 13 | 13 | 8 | 0 | 0 |
| zigbang | dark | text | 219 | 368 | 40 | 0 | 4 |
| zigbang | dark | non-text | 33 | 39 | 11 | 0 | 2 |
| zigbang | light | text | 219 | 368 | 89 | 0 | 4 |
| zigbang | light | non-text | 33 | 39 | 22 | 1 | 2 |`

/** The recorded table as rows, parsed once. */
export const CONTRAST_BASELINE: Array<SlugTotals> =
  parseTotalsTable(BASELINE_TABLE)
