// Deterministic design.md draft gate — used two ways:
//
//   pnpm validate:draft <file.md> [--slug X] [--expected-logo <url>]
//                       [--lang ko] [--iteration N] [--json-out <path>]
//     Single-file mode. The /design-md skill runs this between the author and
//     reviewer dispatches (Stage 6a2); `--json-out` writes a review-shaped
//     report the author consumes as `prior_review_path` on retry.
//
//   pnpm validate:catalog   (= tsx scripts/validate-draft.ts --services)
//     Bulk CI mode over every services/*.md and the file names in
//     public/logos. A strict superset of the citation-only
//     `pnpm validate:sources` gate.
//
// Exits 1 when any blocking issue is found.

import { readFileSync, readdirSync, writeFileSync } from "node:fs"
import { basename, join } from "node:path"
import { fileURLToPath } from "node:url"
import { defined } from "../src/lib/defined"
import { logoFolderIssues, validateDraft } from "../src/lib/draft-validator"
import { taglineReport } from "../src/lib/tagline-lint"
import type {
  DraftValidationOptions,
  ValidationIssue,
} from "../src/lib/draft-validator"

const SERVICES_DIR = fileURLToPath(new URL("../services", import.meta.url))
const LOGOS_DIR = fileURLToPath(new URL("../public/logos", import.meta.url))

interface CliArgs {
  file?: string
  services: boolean
  slug?: string
  expectedLogo?: string
  iteration: number
  jsonOut?: string
}

function parseArgs(argv: Array<string>): CliArgs {
  const args: CliArgs = { services: false, iteration: 1 }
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
    const a = defined(argv[i], `argument ${i}`)
    if (a === "--services") args.services = true
    else if (a === "--slug") args.slug = getValue(a, ++i)
    else if (a === "--expected-logo") {
      // Every entry carries a logo (`missing-logo`), so there is no "none"
      // to expect: a caller passing it expects the logo to be optional.
      const logo = getValue(a, ++i)
      if (logo.trim() === "" || logo === "none") {
        console.error(
          "Error: --expected-logo cannot be none or empty — every entry needs a logo. Pass its https://getdesign.kr/logos/... URL, or omit the flag."
        )
        process.exit(2)
      }
      args.expectedLogo = logo
    } else if (a === "--lang") {
      // Entries are Korean-only (docs/adr/0001-korean-design-md-only.md), and
      // the `bad-lang` rule checks the frontmatter itself. The flag is still
      // accepted so a `--lang ko` invocation keeps working; anything else is
      // a caller asking for an entry that cannot exist.
      const lang = getValue(a, ++i)
      if (lang !== "ko") {
        console.error(`Error: --lang must be ko (got ${lang})`)
        process.exit(2)
      }
    } else if (a === "--iteration")
      args.iteration = Number(getValue(a, ++i)) || 1
    else if (a === "--json-out") args.jsonOut = getValue(a, ++i)
    else if (!a.startsWith("--") && !args.file) args.file = a
    else {
      console.error(`Unknown argument: ${a}`)
      process.exit(2)
    }
  }
  return args
}

function printIssues(issues: Array<ValidationIssue>): void {
  for (const i of issues.filter((x) => x.severity === "block")) {
    console.log(`       BLOCK [${i.rule}] (${i.section}) ${i.fix}`)
  }
  for (const i of issues.filter((x) => x.severity === "warn")) {
    console.log(`       warn  [${i.rule}] (${i.section}) ${i.fix}`)
  }
}

function statusLine(
  label: string,
  issues: Array<ValidationIssue>
): { blocks: number; warns: number } {
  const blocks = issues.filter((i) => i.severity === "block").length
  const warns = issues.filter((i) => i.severity === "warn").length
  if (blocks) console.log(`FAIL ${label}  (${blocks} block, ${warns} warn)`)
  else if (warns) console.log(`warn ${label}  (${warns} warn)`)
  else console.log(`ok   ${label}`)
  return { blocks, warns }
}

function runSingle(args: CliArgs): void {
  const file = args.file
  if (!file) {
    console.error(
      "Usage: validate-draft <file.md> [--slug X] [--expected-logo <url>] [--lang ko] [--iteration N] [--json-out <path>]"
    )
    process.exit(2)
  }
  const raw = readFileSync(file, "utf8")
  const opts: DraftValidationOptions = {
    filePath: file.replace(/\\/g, "/"),
    expectedSlug: args.slug,
    expectedLogoUrl: args.expectedLogo,
  }
  const result = validateDraft(raw, opts)
  const { blocks, warns } = statusLine(basename(file), result.issues)
  printIssues(result.issues)
  // The Stage 7 checkpoint shows this line instead of counting by eye.
  if (result.tagline) console.log(`\n${taglineReport(result.tagline)}`)

  if (args.jsonOut) {
    const report = {
      machine: true,
      tool: "validate-draft",
      schema: 1,
      iteration: args.iteration,
      passed: result.passed,
      tagline: result.tagline,
      issues: result.issues,
      verdict: `${blocks} block / ${warns} warn — deterministic draft checks ${result.passed ? "passed" : "failed"}`,
    }
    writeFileSync(args.jsonOut, JSON.stringify(report, null, 2) + "\n")
    console.log(`\nmachine report → ${args.jsonOut}`)
  }

  if (!result.passed) {
    console.error(`\nFAILED: ${blocks} blocking issue(s) above must be fixed.`)
    process.exit(1)
  }
  console.log("\nPASSED: no blocking draft issues.")
}

function runBulk(): void {
  const files = readdirSync(SERVICES_DIR)
    // Every entry file, `_`-prefixed ones included: the site publishes those
    // too, so `underscore-entry-file` blocks them instead of skipping them.
    // Token sidecars are `.json` and drop out on the extension.
    .filter((f) => f.endsWith(".md"))
    .sort()

  let blockCount = 0
  let warnCount = 0

  for (const file of files) {
    const raw = readFileSync(join(SERVICES_DIR, file), "utf8")
    // No `.en.md` companion exists: a `toss.en.md` gets stem `toss.en`, which
    // no valid slug can equal, so the slug check blocks it.
    const stem = file.replace(/\.md$/, "")
    const result = validateDraft(raw, {
      filePath: `/services/${file}`,
      expectedSlug: stem,
    })
    const { blocks, warns } = statusLine(file, result.issues)
    blockCount += blocks
    warnCount += warns
    if (blocks) printIssues(result.issues.filter((i) => i.severity === "block"))
  }

  // The logo files the entries point at are part of the catalog too.
  const logoIssues = logoFolderIssues(readdirSync(LOGOS_DIR).sort())
  const logoCounts = statusLine("public/logos", logoIssues)
  blockCount += logoCounts.blocks
  warnCount += logoCounts.warns
  printIssues(logoIssues)

  console.log(
    `\n${files.length} files — ${blockCount} blocking, ${warnCount} warning issue(s).`
  )
  if (blockCount > 0) {
    console.error(
      `\nFAILED: ${blockCount} blocking catalog issue(s) above must be fixed.`
    )
    process.exit(1)
  }
  console.log("\nPASSED: no blocking catalog issues.")
}

const args = parseArgs(process.argv.slice(2))
if (args.services) runBulk()
else runSingle(args)
