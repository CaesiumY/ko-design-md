// Deterministic preview HTML gate — used three ways:
//
//   pnpm validate:previews
//     Bulk CI mode: every public/preview/{slug}/ pair (skips _runtime) is
//     checked against its services/{slug}.md.
//
//   pnpm validate:previews --slug toss [--verbose]
//     Single published slug.
//
//   pnpm validate:previews (--preview <p> | --light <p> --dark <p>) --design-md <p>
//                          --expected-logo-src </logos/x.png>
//                          [--expected-wordmark-src <...|none>]
//                          [--iteration M] [--json-out <path>]
//     Staging mode: the /design-md skill runs this between the preview author
//     and reviewer dispatches (Stage 9a2).
//
// Exits 1 when any blocking issue is found. Warn-level heuristics (bare 1fr,
// missing @media collapse, chromatic hex) never gate CI — legacy previews
// legitimately carry some of them.

import {
  existsSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import {
  UnreadablePreviewError,
  readPreviewHalves,
  splitLayoutHalves,
  splitMergedPreview,
} from "../src/lib/preview-halves"
import { standardSeverity } from "../src/lib/preview-standard-backlog"
import { validatePreviewPair } from "../src/lib/preview-validator"
import { WALKED_SHEET } from "../src/lib/preview-external-fonts"
import {
  DARK_PREVIEW_FILE,
  LIGHT_PREVIEW_FILE,
  MERGED_PREVIEW_FILE,
  resolvePreviewLayout,
} from "../src/lib/preview-layout"
import type { PreviewHalves } from "../src/lib/preview-halves"
import type { PreviewValidationResult } from "../src/lib/preview-validator"
import type { ValidationIssue } from "../src/lib/draft-validator"

const PREVIEW_DIR = fileURLToPath(new URL("../public/preview", import.meta.url))
const SERVICES_DIR = fileURLToPath(new URL("../services", import.meta.url))
const PUBLIC_DIR = fileURLToPath(new URL("../public", import.meta.url))

/**
 * A style sheet under public/preview/ by its path from the site root, for the
 * font source check to count what a preview's linked sheet (the shared base
 * sheet) loads in turn. Nothing outside public/preview/ is read, and only the
 * paths the check itself walks (`WALKED_SHEET`, no percent-encoding).
 */
function readSheet(path: string): string | undefined {
  if (!WALKED_SHEET.test(path) || path.includes("..")) return undefined
  const file = join(PUBLIC_DIR, path)
  return existsSync(file) ? readFileSync(file, "utf8") : undefined
}

interface CliArgs {
  slug?: string
  light?: string
  dark?: string
  preview?: string
  designMd?: string
  expectedLogoSrc?: string
  expectedWordmarkSrc?: string
  iteration: number
  jsonOut?: string
  verbose: boolean
}

function parseArgs(argv: Array<string>): CliArgs {
  const args: CliArgs = { iteration: 1, verbose: false }
  // A flag followed by another flag (or nothing) must fail loudly instead of
  // silently consuming the next flag as its value.
  const getValue = (flag: string, index: number): string => {
    // .at() (vs [index]) keeps the honest `string | undefined` type when the
    // flag sits at the end of argv.
    const val = argv.at(index)
    if (val === undefined || val.startsWith("--")) {
      console.error(`Error: ${flag} requires a value`)
      process.exit(2)
    }
    return val
  }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === "--slug") args.slug = getValue(a, ++i)
    else if (a === "--preview") args.preview = getValue(a, ++i)
    else if (a === "--light") args.light = getValue(a, ++i)
    else if (a === "--dark") args.dark = getValue(a, ++i)
    else if (a === "--design-md") args.designMd = getValue(a, ++i)
    else if (a === "--expected-logo-src") {
      // The symbol is required (`missing-logo`); only the wordmark may be none.
      const src = getValue(a, ++i)
      if (src.trim() === "" || src === "none") {
        console.error(
          "Error: --expected-logo-src cannot be none or empty — every entry needs a logo. Pass its site-relative /logos/... path."
        )
        process.exit(2)
      }
      args.expectedLogoSrc = src
    } else if (a === "--expected-wordmark-src")
      args.expectedWordmarkSrc = getValue(a, ++i)
    else if (a === "--iteration") args.iteration = Number(getValue(a, ++i)) || 1
    else if (a === "--json-out") args.jsonOut = getValue(a, ++i)
    else if (a === "--verbose") args.verbose = true
    else {
      console.error(`Unknown argument: ${a}`)
      process.exit(2)
    }
  }
  return args
}

function noneToUndefined(v: string | undefined): string | undefined {
  return v && v !== "none" ? v : undefined
}

// Git Bash (MSYS) on Windows rewrites a bare leading-slash argument into the
// Git install path (`/logos/x.png` → `C:/Program Files/Git/logos/x.png`).
// Legal values here are always site-relative `/logos/...`, so recover the
// tail when the shell has prefixed it.
function normalizeLogoSrc(v: string | undefined): string | undefined {
  const value = noneToUndefined(v)
  if (!value) return undefined
  const idx = value.indexOf("/logos/")
  if (idx > 0) return value.slice(idx)
  return value
}

/** A result that fails on `issues` alone, with nothing measured. */
function failed(issues: Array<ValidationIssue>): PreviewValidationResult {
  return {
    issues,
    passed: false,
    metrics: {
      light: { matched: 0, total: 0 },
      dark: { matched: 0, total: 0 },
    },
  }
}

/**
 * A merged preview the halves reader refuses to deal out — no trailing dark
 * sheet, a `<style>` outside `<head>`, a last `<style>` that is not the
 * `[data-theme="dark"]` sheet, a `<style>` inside a template, a variant template
 * inside `<svg>`, a swap with nothing in front of it, a swap behind another
 * variant template — reported as one block for that file.
 * Uncaught, the refusal would abort the bulk run with a stack trace that names
 * no slug, leaving every later slug unchecked, and staging would write no
 * machine report for the author to fix against.
 */
function unreadable(
  section: string,
  e: UnreadablePreviewError
): PreviewValidationResult {
  return failed([
    {
      severity: "block",
      rule: "unreadable-merged-preview",
      section,
      fix: e.message,
    },
  ])
}

function validateSlugDir(
  slug: string,
  expectedLogoSrc?: string,
  expectedWordmarkSrc?: string
): PreviewValidationResult {
  const dir = join(PREVIEW_DIR, slug)
  const layout = resolvePreviewLayout((file) => existsSync(join(dir, file)))
  const mdPath = join(SERVICES_DIR, `${slug}.md`)

  const issues: Array<ValidationIssue> = []
  if (layout === null) {
    issues.push({
      severity: "block",
      rule: "missing-preview-file",
      section: "preview",
      fix: `public/preview/${slug}/ has no usable preview — it needs ${MERGED_PREVIEW_FILE}, one file carrying both themes. (A ${LIGHT_PREVIEW_FILE} and ${DARK_PREVIEW_FILE} pair would be read here, but \`pnpm test\` refuses a preview shipped as two files.)`,
    })
  }
  if (!existsSync(mdPath)) {
    issues.push({
      severity: "block",
      rule: "missing-md-pair",
      section: "design.md",
      fix: `public/preview/${slug}/ exists but services/${slug}.md does not — previews must pair with a catalog entry.`,
    })
  }
  // `layout === null` is already one of the issues above; naming it again here
  // is what lets the compiler see that `readHalves` never gets a null.
  if (issues.length > 0 || layout === null) return failed(issues)

  let halves: PreviewHalves | null
  try {
    halves = readPreviewHalves(dir)
  } catch (e) {
    // Only the reader's own refusals are the author's to fix. A failed read or
    // a bug in the reader should still stop the run, with its stack.
    if (!(e instanceof UnreadablePreviewError)) throw e
    return unreadable(`public/preview/${slug}/${MERGED_PREVIEW_FILE}`, e)
  }
  if (halves === null)
    throw new Error(`${slug}: layout vanished between checks`)
  return validatePreviewPair({
    slug,
    lightRaw: halves.light,
    darkRaw: halves.dark,
    lightBytes: halves.lightBytes,
    darkBytes: halves.darkBytes,
    served: halves.served,
    variantAnchors: halves.variantAnchors,
    designMdRaw: readFileSync(mdPath, "utf8"),
    expectedLogoSrc,
    expectedWordmarkSrc,
    readSheet,
    standard: standardSeverity(slug),
  })
}

function printIssues(issues: Array<ValidationIssue>, warns: boolean): void {
  for (const i of issues.filter((x) => x.severity === "block")) {
    console.log(`       BLOCK [${i.rule}] (${i.section}) ${i.fix}`)
  }
  if (warns) {
    for (const i of issues.filter((x) => x.severity === "warn")) {
      console.log(`       warn  [${i.rule}] (${i.section}) ${i.fix}`)
    }
  }
}

function report(
  label: string,
  result: PreviewValidationResult,
  verbose: boolean
): { blocks: number; warns: number } {
  const blocks = result.issues.filter((i) => i.severity === "block").length
  const warns = result.issues.filter((i) => i.severity === "warn").length
  const cov = `oklch ${result.metrics.light.matched}/${result.metrics.light.total}L ${result.metrics.dark.matched}/${result.metrics.dark.total}D`
  if (blocks)
    console.log(`FAIL ${label}  (${blocks} block, ${warns} warn, ${cov})`)
  else if (warns) console.log(`warn ${label}  (${warns} warn, ${cov})`)
  else console.log(`ok   ${label}  (${cov})`)
  printIssues(result.issues, verbose)
  return { blocks, warns }
}

function finish(blockCount: number, scope: string): void {
  if (blockCount > 0) {
    console.error(
      `\nFAILED: ${blockCount} blocking preview issue(s) above must be fixed.`
    )
    process.exit(1)
  }
  console.log(`\nPASSED: no blocking preview issues (${scope}).`)
}

function runStaging(args: CliArgs): void {
  if (!args.designMd || (!args.preview && !(args.light && args.dark))) {
    console.error(
      "Staging mode needs --design-md plus either --preview (merged) or both --light and --dark, plus --expected-logo-src (and optionally --expected-wordmark-src)."
    )
    process.exit(2)
  }
  // Every entry carries a logo, so a staged preview always states it. The
  // hero check compares against the wordmark when one is passed and against
  // this symbol path otherwise. (The soft `logo-img-missing` warn only applies
  // to the CI bulk mode, which reads the logo from each entry's frontmatter.)
  if (!args.expectedLogoSrc) {
    console.error(
      "Error: staging mode needs --expected-logo-src </logos/...> — every entry carries a logo, and it is the hero comparison whenever no --expected-wordmark-src is given."
    )
    process.exit(2)
  }
  // The author writes one merged file (--preview); --light/--dark take a pair.
  // Both arrive at the validator as two documents.
  // A file the reader refuses still gets a result and a machine report: Stage
  // 9a2 hands that JSON back to the author, and a stack trace gives it nothing
  // to fix.
  let halves: PreviewHalves
  if (args.preview) {
    // Read outside the try: a wrong path is the caller's to fix, not the
    // author's, so it stops the run instead of landing in the report.
    const raw = readFileSync(args.preview, "utf8")
    const bytes = statSync(args.preview).size
    try {
      halves = splitMergedPreview(raw, bytes)
    } catch (e) {
      if (!(e instanceof UnreadablePreviewError)) throw e
      reportStaging(args, unreadable(args.preview, e))
      return
    }
  } else {
    halves = splitLayoutHalves(
      readFileSync(args.light!, "utf8"),
      readFileSync(args.dark!, "utf8"),
      statSync(args.light!).size,
      statSync(args.dark!).size
    )
  }
  reportStaging(
    args,
    validatePreviewPair({
      slug: "staging",
      lightRaw: halves.light,
      darkRaw: halves.dark,
      lightBytes: halves.lightBytes,
      darkBytes: halves.darkBytes,
      served: halves.served,
      variantAnchors: halves.variantAnchors,
      designMdRaw: readFileSync(args.designMd, "utf8"),
      expectedLogoSrc: normalizeLogoSrc(args.expectedLogoSrc),
      expectedWordmarkSrc: normalizeLogoSrc(args.expectedWordmarkSrc),
      readSheet,
      // A staged preview is a new entry and belongs to no backlog, so the
      // standard is its to follow, and the same file is blocked once it is
      // placed under public/preview/. It only warns here: the author's prompt
      // does not teach the frame yet, so the skeleton the author is handed
      // does not pass the standard itself, and a block here would send the
      // retry loop against the author's own prompt. Make it "block" once the
      // skeleton passes.
      standard: "warn",
    })
  )
}

function reportStaging(args: CliArgs, result: PreviewValidationResult): void {
  const { blocks, warns } = report("staging pair", result, true)

  if (args.jsonOut) {
    const machineReport = {
      machine: true,
      tool: "validate-preview",
      schema: 1,
      iteration: args.iteration,
      passed: result.passed,
      metrics: result.metrics,
      issues: result.issues,
      verdict: `${blocks} block / ${warns} warn — deterministic preview checks ${result.passed ? "passed" : "failed"}`,
    }
    writeFileSync(args.jsonOut, JSON.stringify(machineReport, null, 2) + "\n")
    console.log(`\nmachine report → ${args.jsonOut}`)
  }
  finish(blocks, "staging")
}

function runPublished(args: CliArgs): void {
  const slugs = args.slug
    ? [args.slug]
    : readdirSync(PREVIEW_DIR, { withFileTypes: true })
        .filter((d) => d.isDirectory() && !d.name.startsWith("_"))
        .map((d) => d.name)
        .sort()

  let blockCount = 0
  let warnCount = 0
  for (const slug of slugs) {
    const result = validateSlugDir(slug)
    const { blocks, warns } = report(
      slug,
      result,
      args.verbose || Boolean(args.slug)
    )
    blockCount += blocks
    warnCount += warns
  }
  console.log(
    `\n${slugs.length} slug(s) — ${blockCount} blocking, ${warnCount} warning issue(s).`
  )
  finish(blockCount, args.slug ?? "all previews")
}

const args = parseArgs(process.argv.slice(2))
if (args.light || args.dark || args.designMd) runStaging(args)
else runPublished(args)
