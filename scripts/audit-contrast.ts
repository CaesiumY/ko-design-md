// Measure WCAG 2.x contrast across every published preview, in both themes, at
// the widths the catalogue validates at.
//
// Why a browser: a preview's colours are OKLCH, `color-mix()` and `var()`
// chains, and Chromium reports a resolved `color-mix(in oklab, ...)` as an
// `oklab()` string. `src/lib/oklch-convert.ts` paints a single token and parses
// none of those, and jsdom resolves neither the cascade nor `var()`. So the page
// is rendered and each computed colour is painted onto a canvas and read back as
// sRGB bytes. For the same reason this cannot live in
// `src/lib/preview-validator*.ts` (tests aside), which stay dependency-free so
// the gate cannot fail on a devDependency.
//
// A reading below threshold does not fail the run. `--check-baseline` holds the
// per-slug counts to the baseline table (ADR 0007), the measured text rows to
// `MIN_TEXT_ELEMENTS` (ADR 0013), and the preview's own unused `@font-face`
// families to `UNUSED_FONT_DECLARATIONS` (ADR 0021). Without the flag the font
// judgement is printed and blocks nothing. A preview wider than its viewport
// fails every run, with the flag or without (ADR 0024).
//
// Exit codes: 1 belongs to `--self-check` alone (the measurement is broken),
// 2 is an argument error, 3 is a page overflow or anything `--check-baseline`
// holds, a font still loading when read included. A broken measurement and a
// moved number send a reader to different files, so they never share a code, and
// each prints in a section of its own.

import { mkdirSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import {
  BASELINE_WIDTHS,
  CONTRAST_BASELINE,
  baselineArgConflicts,
  baselineHolds,
  compareToBaseline,
  renderBaselineFailure,
  renderBesideBaseline,
} from "../src/lib/contrast-baseline"
import {
  foldFontReadings,
  fontUsageHolds,
  judgeFontUsage,
  renderFontUsageFailure,
  renderFontUsageNotes,
  renderFontUsageSummary,
} from "../src/lib/font-usage"
import { renderPageOverflow, sweepExitCode } from "../src/lib/page-overflow"
import { UNUSED_FONT_DECLARATIONS } from "../src/lib/unused-font-declarations"
import { readPreviewSlugs, skippedNotices } from "./audit-contrast-slugs"
import type { GateJudgement } from "../src/lib/page-overflow"
import type { SweepArgs } from "./audit-contrast-sweep"

const ROOT = fileURLToPath(new URL("..", import.meta.url))
const PREVIEW_DIR = join(ROOT, "public", "preview")

// The widths .claude/rules/preview.md fixes for preview validation, taken from
// the baseline: a second literal could diverge, and the sweep would then report
// every row as drift. Copied rather than aliased, because `SweepArgs.widths` is
// a mutable array and an in-place sort downstream would edit the recorded
// constant that `baselineArgConflicts` compares against.
const DEFAULT_WIDTHS = [...BASELINE_WIDTHS]

type ThemeArg = "light" | "dark" | "both"

function fail(message: string): never {
  console.error(message)
  process.exit(2)
}

function parseArgs(argv: Array<string>): SweepArgs {
  const args: SweepArgs = {
    // A copy, for the reason `DEFAULT_WIDTHS` is one.
    widths: [...DEFAULT_WIDTHS],
    theme: "both",
    online: false,
    selfCheck: false,
    checkBaseline: false,
    verbose: false,
  }
  // A flag followed by another flag (or nothing) has to fail loudly rather than
  // swallow the next flag as its value: `--slug --verbose` would otherwise
  // sweep the whole catalogue while looking like it was told to sweep one.
  const getValue = (flag: string, index: number): string => {
    const val = argv.at(index)
    if (val === undefined || val.startsWith("--")) {
      fail(`Error: ${flag} requires a value`)
    }
    return val
  }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === "--slug") args.slug = getValue(a, ++i)
    else if (a === "--widths") args.widths = parseWidths(getValue(a, ++i))
    else if (a === "--theme") args.theme = parseTheme(getValue(a, ++i))
    else if (a === "--json-out") args.jsonOut = getValue(a, ++i)
    else if (a === "--report-out") args.reportOut = getValue(a, ++i)
    else if (a === "--online") args.online = true
    else if (a === "--self-check") args.selfCheck = true
    else if (a === "--check-baseline") args.checkBaseline = true
    else if (a === "--verbose") args.verbose = true
    else fail(`Unknown argument: ${a}`)
  }
  return args
}

function parseWidths(raw: string): Array<number> {
  const parts = raw.split(",").map((p) => p.trim())
  const widths = parts.map((p) => {
    const n = Number(p)
    // Number("") is 0 and Number("1e3") is 1000, so the guard is on the value
    // being a usable CSS pixel width, not on the string looking numeric.
    if (!Number.isFinite(n) || n <= 0 || p === "") {
      fail(`Error: --widths takes comma-separated pixel widths; got "${p}"`)
    }
    return Math.round(n)
  })
  if (widths.length === 0) fail("Error: --widths needs at least one width")
  return [...new Set(widths)].sort((x, y) => x - y)
}

function parseTheme(raw: string): ThemeArg {
  if (raw === "light" || raw === "dark" || raw === "both") return raw
  fail(`Error: --theme takes light, dark or both; got "${raw}"`)
}

/** Every slug with a readable preview, the way the other readers find them. */
function resolveSlugs(args: SweepArgs): Array<string> {
  const found = readPreviewSlugs(PREVIEW_DIR)
  // Printed, never swallowed. `resolvePreviewLayout` asks callers to treat an
  // unreadable slug as an error rather than as nothing to check, and a sweep
  // that calls itself exhaustive has to say when it was not.
  for (const notice of skippedNotices(found)) console.error(`Note: ${notice}`)
  const all = found.slugs
  if (args.slug === undefined) return all
  // Named before a browser starts: a typo should cost a second, not a sweep
  // that renders nothing and reports zero findings as though that were news.
  if (!all.includes(args.slug)) {
    fail(
      `Error: no preview for slug "${args.slug}". Known slugs: ${all.join(", ")}`
    )
  }
  return [args.slug]
}

function writeOut(path: string, contents: string): void {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, contents, "utf8")
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2))
  // Before the slugs are resolved, so `--check-baseline --slug toss` is
  // corrected as the argument mistake it is rather than accepted as a valid
  // slug and then compared against a table that describes the whole catalogue.
  if (args.checkBaseline) {
    const conflicts = baselineArgConflicts(args)
    if (conflicts.length > 0) {
      // Every conflict, not the first: a run invoked with two wrong flags
      // would otherwise be corrected twice.
      for (const conflict of conflicts) console.error(`Error: ${conflict}`)
      process.exit(2)
    }
  }
  const slugs = resolveSlugs(args)
  const themes: Array<"light" | "dark"> =
    args.theme === "both" ? ["light", "dark"] : [args.theme]

  // Deferred so the argument checks above run without a browser binary, which
  // is what lets `src/lib/audit-contrast-cli.test.ts` pin them in CI.
  if (args.selfCheck) {
    const { selfCheck } = await import("./audit-contrast-oracle")
    const result = await selfCheck(ROOT)
    for (const line of result.lines) console.log(line)
    if (!result.ok) process.exitCode = 1
    return
  }

  const { sweep } = await import("./audit-contrast-sweep")
  const { totals, fonts, overflows, screens } = await sweep({
    slugs,
    themes,
    args,
    root: ROOT,
    writeOut,
  })

  // Right after the totals table the sweep printed, and from the same totals.
  if (args.slug !== undefined) {
    const { slug } = args
    console.log("")
    for (const line of renderBesideBaseline(
      { ...args, slug },
      totals,
      CONTRAST_BASELINE
    )) {
      console.log(line)
    }
    console.log("")
  }

  // Judged from the readings the sweep took, never from a second render. Every
  // run prints it; only `--check-baseline` lets it decide the exit code, since
  // a run with a width or a theme left out cannot say a font is never used.
  const usages = foldFontReadings(fonts, {
    widths: args.widths,
    themes,
  })
  const fontJudgement = judgeFontUsage(usages, UNUSED_FONT_DECLARATIONS, {
    // The list names slugs of the whole catalogue, so a run of one slug has no
    // ground to call another slug's line stale.
    wholeCatalogue: args.slug === undefined,
  })
  console.log(renderFontUsageSummary(usages, fontJudgement))
  for (const line of renderFontUsageFailure(
    fontJudgement,
    args.checkBaseline ? "FAIL" : "note"
  )) {
    console.log(line)
  }
  for (const line of renderFontUsageNotes(fontJudgement)) console.log(line)
  for (const line of renderPageOverflow(overflows, screens)) console.log(line)

  let gate: GateJudgement | null = null
  if (args.checkBaseline) {
    // Compared against the totals the run already printed, not a second fold
    // of the same findings. Two folds could disagree, and then the table a
    // reader was shown would not be the table the gate judged.
    const comparison = compareToBaseline(totals, CONTRAST_BASELINE)
    for (const line of renderBaselineFailure(
      comparison,
      totals,
      CONTRAST_BASELINE
    )) {
      console.log(line)
    }
    gate = {
      baseline: baselineHolds(comparison),
      fonts: fontUsageHolds(fontJudgement),
    }
  }
  process.exitCode = sweepExitCode(overflows, gate)
}

await main()
