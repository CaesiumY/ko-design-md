// Which fonts a preview declares and never asks the browser for.
//
// A preview that declares `@font-face { font-family: "X" }` and then never
// sets `font-family: "X"` anywhere costs nothing visible: the browser fetches a
// face only when text needs it, so the declaration just sits there and nothing
// on the page shows it. The browser does tell: with every outside request
// blocked (the contrast job's setup, ADR 0007) a face the page used reads
// `error` — it went to fetch and was refused — and a face the page never used
// reads `unloaded`. This module is the judging of those readings; the browser
// side is `scripts/audit-contrast-fonts.ts`, and it reads the screens the
// contrast sweep already opens (ADR 0021).
//
// Everything here is pure, so the contract can be tested where no browser is
// installed.
//
// Judged by family name, not by face. A family with a 300 and a 700 weight is
// in use when either is, and counting faces would flag a weight kept as a
// choice (11st's 300, codeit's 100 and 300 — measured on the catalogue).

import { BASELINE_WIDTHS } from "./contrast-baseline"
import { UNUSED_FONT_DECLARATIONS_FILE } from "./unused-font-declarations"
import type { Theme } from "./contrast-report"

/** One screen's reading: the preview's own faces and their load status. */
export interface FontReading {
  slug: string
  width: number
  theme: Theme
  /** `status` is `FontFace.status` as the page reported it. */
  faces: Array<{ family: string; status: string }>
}

export type FamilyVerdict = "used" | "unused" | "unsettled"

export interface FamilyUsage {
  family: string
  verdict: FamilyVerdict
}

export interface SlugFontUsage {
  slug: string
  /**
   * Every baseline width and both themes were swept. Only then does "never
   * requested" mean "never requested at any size, in either theme", and only
   * then is a declaration missing from the readings really gone and not just
   * absent from the half that was looked at.
   */
  complete: boolean
  families: Array<FamilyUsage>
}

export interface SweptShape {
  widths: ReadonlyArray<number>
  themes: ReadonlyArray<Theme>
}

// A face the browser went to fetch, whether it came back or was refused.
const REQUESTED = new Set(["loaded", "error"])

/**
 * Fold the per-screen readings of a run into one verdict per family.
 *
 * - **used**: some face of the family was requested on some screen. Judged
 *   across every width, theme and state the run swept, not screen by screen.
 * - **unused**: every face stayed `unloaded` on every screen.
 * - **unsettled**: nothing proves a request, and a face was still `loading`
 *   (or reported a status this code does not know). The reading cannot be
 *   judged, so it is never counted as unused. A `loading` face on one screen
 *   does not matter when another screen shows the family requested: the
 *   answer is the same either way.
 */
export function foldFontReadings(
  readings: ReadonlyArray<FontReading>,
  swept: SweptShape
): Array<SlugFontUsage> {
  const complete =
    BASELINE_WIDTHS.every((w) => swept.widths.includes(w)) &&
    swept.themes.includes("light") &&
    swept.themes.includes("dark")

  // Keyed without regard to case: CSS matches a family name that way, so
  // "Foo" and "foo" are one font to the browser and one family here, named as
  // first written.
  const bySlug = new Map<
    string,
    Map<string, { family: string; statuses: Set<string> }>
  >()
  for (const reading of readings) {
    let families = bySlug.get(reading.slug)
    if (families === undefined) {
      families = new Map()
      bySlug.set(reading.slug, families)
    }
    for (const face of reading.faces) {
      const key = nameKey(face.family)
      const seen = families.get(key)
      if (seen === undefined) {
        families.set(key, {
          family: face.family,
          statuses: new Set([face.status]),
        })
      } else seen.statuses.add(face.status)
    }
  }

  return [...bySlug].map(([slug, families]) => ({
    slug,
    complete,
    families: [...families.values()].map(({ family, statuses }) => ({
      family,
      verdict: verdictOf(statuses),
    })),
  }))
}

/** How CSS compares family names, and so how this module does. */
const nameKey = (family: string): string => family.toLowerCase()

function verdictOf(statuses: ReadonlySet<string>): FamilyVerdict {
  if ([...statuses].some((s) => REQUESTED.has(s))) return "used"
  // Anything that is not plainly `unloaded` — `loading`, or a status a newer
  // browser invented — leaves the reading open.
  if ([...statuses].every((s) => s === "unloaded")) return "unused"
  return "unsettled"
}

/**
 * Declared on purpose and never used: `slug` → family names, exact as a set
 * and matched without regard to case.
 */
export type UnusedFontList = Readonly<Record<string, ReadonlyArray<string>>>

export interface FamilyRef {
  slug: string
  family: string
}

export interface StaleLine extends FamilyRef {
  /**
   * `used`: the family is requested now. `undeclared`: the preview no longer
   * declares it. `no-preview`: the slug has no preview at all. `duplicate`:
   * the same name is on the slug's line twice (names match without regard to
   * case), and the list is exact.
   */
  why: "used" | "undeclared" | "no-preview" | "duplicate"
}

export interface FontUsageJudgement {
  /** Unused, and the list does not name it: the gate blocks. */
  unlisted: Array<FamilyRef>
  /** A list line that no longer holds: the gate blocks. */
  stale: Array<StaleLine>
  /** The gate blocks: this run's reading did not settle (not a broken measurement). */
  unsettled: Array<FamilyRef>
  /**
   * Unused on what this run swept, but the run was narrower than the gate's
   * (a width, a theme), so it is a note and not a verdict.
   */
  provisional: Array<FamilyRef>
}

export function judgeFontUsage(
  usages: ReadonlyArray<SlugFontUsage>,
  list: UnusedFontList,
  opts: { wholeCatalogue?: boolean } = {}
): FontUsageJudgement {
  const wholeCatalogue = opts.wholeCatalogue ?? true
  const out: FontUsageJudgement = {
    unlisted: [],
    stale: [],
    unsettled: [],
    provisional: [],
  }

  for (const usage of usages) {
    const names = list[usage.slug] ?? []
    const listed = new Set(names.map(nameKey))
    // A name written twice is one line too many, even while it holds.
    const firstSpelling = new Map<string, string>()
    for (const family of names) {
      const key = nameKey(family)
      if (firstSpelling.has(key)) {
        out.stale.push({ slug: usage.slug, family, why: "duplicate" })
      } else firstSpelling.set(key, family)
    }
    const declared = new Set<string>()
    for (const { family, verdict } of usage.families) {
      declared.add(nameKey(family))
      const ref = { slug: usage.slug, family }
      if (verdict === "unsettled") out.unsettled.push(ref)
      else if (verdict === "used") {
        // "Used" only ever grows with more screens, so a narrow run can already
        // say that a listed family is used.
        if (listed.has(nameKey(family))) {
          out.stale.push({ ...ref, why: "used" })
        }
      } else if (!listed.has(nameKey(family))) {
        if (usage.complete) out.unlisted.push(ref)
        else out.provisional.push(ref)
      }
    }
    // Absence is a claim about every screen. On a narrow run a declaration may
    // simply sit in the half that was not opened (a @font-face inside a
    // width-conditioned @media, on a run that swept only some widths).
    if (usage.complete) {
      for (const family of firstSpelling.values()) {
        if (!declared.has(nameKey(family))) {
          out.stale.push({ slug: usage.slug, family, why: "undeclared" })
        }
      }
    }
  }

  if (wholeCatalogue) {
    const swept = new Set(usages.map((u) => u.slug))
    for (const [slug, families] of Object.entries(list)) {
      if (swept.has(slug)) continue
      for (const family of families) {
        out.stale.push({ slug, family, why: "no-preview" })
      }
    }
  }
  return out
}

/** Whether the gate lets the run through. `provisional` never blocks. */
export function fontUsageHolds(j: FontUsageJudgement): boolean {
  return (
    j.unlisted.length === 0 && j.stale.length === 0 && j.unsettled.length === 0
  )
}

/** The families one slug declares and never used, whatever any list says. */
export function unusedFamilies(
  usages: ReadonlyArray<SlugFontUsage>,
  slug: string
): Array<string> {
  return (usages.find((u) => u.slug === slug)?.families ?? [])
    .filter((f) => f.verdict === "unused")
    .map((f) => f.family)
}

const refLine = (r: FamilyRef): string => `    ${r.slug} | ${r.family}`

/**
 * What a failing gate prints. `prefix` is `FAIL` where the gate blocks and
 * something softer where the same judgement is only shown (a local run).
 *
 * One section per reason, as ADR 0013 does it: a log that spelled a moved
 * contrast number and an unused font the same way would send the reader to the
 * wrong file. A reading that did not settle gets its own section and does not point at
 * the list, because no list line clears it.
 */
export function renderFontUsageFailure(
  j: FontUsageJudgement,
  prefix = "FAIL"
): Array<string> {
  const out: Array<string> = []
  const name = refLine

  if (j.unlisted.length > 0) {
    out.push(
      `${prefix} font usage — ${j.unlisted.length} font family(ies) a preview declares and never asks the browser for.`,
      "  A face is fetched only when text needs it, so these declarations do nothing. Pick one:",
      "    - use it: a rule that sets `font-family` to the name, so text reaches it;",
      "    - delete the declaration (and its NOTICE line, if it has one);",
      `    - if it is declared on purpose and stays unused, or is used only in a state the sweep does not force (a \`:focus\` rule, a \`:hover\` descendant rule, a \`:hover\` rule that only applies at a width other than 976), add the exact name to the slug's line in UNUSED_FONT_DECLARATIONS (${UNUSED_FONT_DECLARATIONS_FILE}).`,
      ""
    )
    for (const r of j.unlisted) out.push(name(r))
    out.push("")
  }

  if (j.stale.length > 0) {
    out.push(
      `${prefix} font usage — ${j.stale.length} line(s) of UNUSED_FONT_DECLARATIONS that no longer hold.`,
      `  Delete these names from ${UNUSED_FONT_DECLARATIONS_FILE}:`,
      ""
    )
    for (const r of j.stale) {
      const why =
        r.why === "used"
          ? "is now used (text reaches it)"
          : r.why === "undeclared"
            ? "the preview no longer declares it"
            : r.why === "duplicate"
              ? "is already on this line (names match without regard to case)"
              : "the sweep found no usable preview for this slug"
      out.push(`${name(r)} — ${why}`)
    }
    out.push("")
  }

  if (j.unsettled.length > 0) {
    out.push(
      `${prefix} font usage — ${j.unsettled.length} font family(ies) still loading when read, so the run could not be judged.`,
      "  This reading did not settle in this run (not a broken measurement, which",
      "  is the self-check's exit 1): no change to the preview or to the list",
      "  clears it. Run the job again; if it keeps happening, the font request is",
      "  not settling in the sweep's browser and the reading cannot be trusted.",
      ""
    )
    for (const r of j.unsettled) out.push(name(r))
    out.push("")
  }
  return out
}

/**
 * One line a run always prints, so "no problem" is a statement and not the
 * absence of output: how much was read. A run that read no families at all
 * would print `0 font family(ies)`, which is not what a healthy catalogue says.
 */
export function renderFontUsageSummary(
  usages: ReadonlyArray<SlugFontUsage>,
  j: FontUsageJudgement
): string {
  const families = usages.flatMap((u) => u.families)
  const unused = families.filter((f) => f.verdict === "unused").length
  const listed = unused - j.unlisted.length - j.provisional.length
  return (
    `font usage — ${families.length} font family(ies) declared by ${usages.filter((u) => u.families.length > 0).length} preview(s): ` +
    `${unused} unused, ${listed} of them on UNUSED_FONT_DECLARATIONS.`
  )
}

/** The unused families a narrow run saw but may not judge. */
export function renderFontUsageNotes(j: FontUsageJudgement): Array<string> {
  if (j.provisional.length === 0) return []
  return [
    `note font usage — ${j.provisional.length} font family(ies) unused on what this run swept. Narrower than the gate (every baseline width, both themes), so not a verdict:`,
    ...j.provisional.map(refLine),
    "",
  ]
}
