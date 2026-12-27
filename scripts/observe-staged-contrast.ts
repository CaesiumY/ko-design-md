// Stage 9a3 of the onboarding skill: measure contrast and page and cell overflow
// on a STAGED preview — one still in `.claude/cache/design-md/{slug}/`, not yet
// under `public/` — read what each marked component was drawn with, photograph
// the page for the reviewer, and add what it finds to that iteration's machine
// report (ADR 0009).
//
// It is the CI contrast gate's observation harness pointed at a document the
// gate never sees. The document is served at the self-check's virtual path,
// on top of the real `public/` tree, so its absolute `/preview/_runtime/*`
// links resolve exactly as they will once it ships. Widths, themes, the hover
// pass and the browser context are the gate's own, but the numbers are this
// machine's: a reading here can disagree with CI's, whose numbers stay the
// baseline (.claude/rules/preview.md).
//
// Two outcomes, both exit 0, because the loop must go on to the reviewer
// either way:
//
// - observed → shortfalls and overflows go into the report as `warn` items;
// - skipped  → no browser (or the measurement broke), and the report says so
//   in a shape that cannot be mistaken for a clean run.
//
// Exit 2 is a bad invocation — the arguments, the staged file, the design.md,
// the report to join, the directory the report goes in and the picture folder
// — decided before
// Playwright is imported, so the contract can be tested where no browser is installed and a
// wrong path never costs a full measurement. A write that still fails after
// that check (a full disk, a lock) exits 2 as well.

import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs"
import { basename, dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { foldCellReadings } from "../src/lib/cell-overflow"
import {
  documentedComponents,
  foldComponentReadings,
} from "../src/lib/component-values"
import { BASELINE_WIDTHS } from "../src/lib/contrast-baseline"
import { dedupeFindings } from "../src/lib/contrast-report"
import { foldFontReadings, unusedFamilies } from "../src/lib/font-usage"
import {
  MAX_RENDER_ISSUES,
  mergeIntoMachineReport,
  observedRender,
  skippedRender,
} from "../src/lib/staged-contrast-report"
// The sweep module imports Playwright for its types only; the browser driver
// itself is loaded inside `observe`, after the arguments have been accepted.
import {
  hoverWidthOf,
  measureOne,
  newMeasuringContext,
  serveStatic,
} from "./audit-contrast-sweep"
import { clearPictures, takePictures } from "./staged-preview-pictures"
import type { StaticServer } from "./audit-contrast-sweep"
import type { Browser } from "playwright"
import type { FontReading } from "../src/lib/font-usage"
import type { Finding, State, Theme } from "../src/lib/contrast-report"
import type { ComponentScreen } from "../src/lib/component-values"
import type { CellScreen } from "../src/lib/cell-overflow"
import type { PicturesResult } from "../src/lib/preview-pictures"
import type { PageOverflow } from "../src/lib/page-overflow"
import type {
  MachineReport,
  RenderResult,
} from "../src/lib/staged-contrast-report"

const ROOT = fileURLToPath(new URL("..", import.meta.url))
const THEMES: Array<Theme> = ["light", "dark"]
// What the findings are labelled with. The staged file is not a catalogue
// entry yet, and its slug would only ever be echoed back.
const SLUG = "staged"

interface Args {
  staged?: string
  jsonOut?: string
  /** Where the pictures the reviewer reads go. None are taken without it. */
  pictures?: string
  /** The approved design.md, whose components the marks are held against. */
  designMd?: string
  iteration: number
  online: boolean
  verbose: boolean
}

function fail(message: string): never {
  console.error(message)
  process.exit(2)
}

type ParsedArgs = Args & Required<Pick<Args, "staged" | "jsonOut">>

function parseArgs(argv: Array<string>): ParsedArgs {
  const args: Args = { iteration: 1, online: false, verbose: false }
  const getValue = (flag: string, index: number): string => {
    const val = argv.at(index)
    if (val === undefined || val === "" || val.startsWith("--")) {
      fail(`Error: ${flag} requires a value`)
    }
    return val
  }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === "--staged") args.staged = getValue(a, ++i)
    else if (a === "--json-out") args.jsonOut = getValue(a, ++i)
    else if (a === "--design-md") args.designMd = getValue(a, ++i)
    else if (a === "--pictures") args.pictures = getValue(a, ++i)
    else if (a === "--iteration") {
      const raw = getValue(a, ++i)
      const n = Number(raw)
      if (!Number.isInteger(n) || n < 1) {
        fail(`Error: --iteration takes a positive integer; got "${raw}"`)
      }
      args.iteration = n
    } else if (a === "--online") args.online = true
    else if (a === "--verbose") args.verbose = true
    else fail(`Unknown argument: ${a}`)
  }
  if (args.staged === undefined)
    fail("Error: --staged <preview.html> is required")
  if (args.jsonOut === undefined)
    fail("Error: --json-out <report.json> is required")
  if (!existsSync(args.staged))
    fail(`Error: no staged preview at ${args.staged}`)
  // A directory passes `existsSync` and would only fail at the read, outside
  // the observation's catch — exit 1 with a stack trace instead of exit 2.
  if (!statSync(args.staged).isFile())
    fail(`Error: --staged ${args.staged} is not a file`)
  return args as ParsedArgs
}

/**
 * The report this run joins, or null when there is none yet.
 *
 * An existing file that is not a JSON object is refused rather than replaced:
 * it is most likely this iteration's 9a2 result, and overwriting it with a
 * fresh envelope would drop the gate's findings without a word.
 */
function readExisting(path: string): MachineReport | null {
  if (!existsSync(path)) return null
  let parsed: unknown
  try {
    parsed = JSON.parse(readFileSync(path, "utf8"))
  } catch (e) {
    fail(`Error: ${path} exists but is not JSON (${(e as Error).message})`)
  }
  // `machine: true` is the envelope's discriminator. A reviewer report
  // (preview-review-{M}.json) also has `issues` and `verdict`, and joining it
  // would overwrite the review with a half machine report.
  const report = parsed as Partial<MachineReport> | null
  if (
    report === null ||
    typeof report !== "object" ||
    report.machine !== true ||
    !Array.isArray(report.issues) ||
    !report.issues.every(isIssue) ||
    typeof report.verdict !== "string"
  ) {
    fail(
      `Error: ${path} exists but is not a machine report (needs machine: true, a list of issue objects and a verdict)`
    )
  }
  return report as MachineReport
}

// Each item is read for its `rule` and `severity` when the report is merged,
// so an item that is not an issue object would fail there — outside every
// catch, as an exit 1 the skill gives no meaning to.
function isIssue(item: unknown): boolean {
  if (item === null || typeof item !== "object") return false
  const i = item as Record<string, unknown>
  return (
    (i.severity === "block" || i.severity === "warn") &&
    typeof i.rule === "string" &&
    typeof i.section === "string" &&
    typeof i.fix === "string"
  )
}

// Playwright's launch error runs to a boxed install hint over many lines; the
// first line says what happened.
function reasonOf(e: unknown): string {
  const text = e instanceof Error ? e.message : String(e)
  const first = text.split("\n").find((line) => line.trim() !== "") ?? text
  return first.trim().slice(0, 300)
}

// Read before any browser work so an unreadable file is a bad invocation
// (exit 2), not an uncaught error with an exit code the skill never defines.
function readInput(flag: string, path: string): string {
  try {
    return readFileSync(path, "utf8")
  } catch (e) {
    fail(`Error: cannot read ${flag} ${path} (${(e as Error).message})`)
  }
}

// A picture that fails must not cost the measurement already taken, so it is
// caught here and not by the observation's own catch.
async function picturesOrReason(
  browser: Browser,
  url: string,
  dir: string
): Promise<PicturesResult> {
  try {
    return await takePictures(browser, url, dir)
  } catch (e) {
    const reason = reasonOf(e)
    try {
      clearPictures(dir)
    } catch {
      // The folder is what failed; `reason` already says so.
    }
    return { skipped: { reason } }
  }
}

async function observe(
  args: ParsedArgs,
  html: string,
  documented: Array<string> | null
): Promise<RenderResult> {
  const widths = [...BASELINE_WIDTHS]
  const hoverWidth = hoverWidthOf(widths)
  const findings: Array<Finding> = []
  const fonts: Array<FontReading> = []
  const overflow: Array<PageOverflow> = []
  const cells: Array<CellScreen> = []
  const components: Array<ComponentScreen> = []
  // The staged file sits in a folder named for its entry.
  const entry = basename(dirname(resolve(args.staged)))
  // Both handles are closed in one `finally`, each on its own, whichever of
  // them got opened. A browser left running keeps this process alive, and a
  // 9a3 that never exits stalls the loop it is meant never to stop.
  let server: StaticServer | undefined
  let browser: Browser | undefined
  let pictures: PicturesResult | undefined
  try {
    const { chromium } = await import("playwright")
    server = await serveStatic(join(ROOT, "public"))
    server.setOracle(html)
    browser = await chromium.launch()
    const url = `http://127.0.0.1:${server.port}/__oracle/preview.html`
    for (const width of widths) {
      const context = await newMeasuringContext(browser, {
        width,
        online: args.online,
      })
      const page = await context.newPage()
      for (const theme of THEMES) {
        const measured = await measureOne(context, page, url, {
          slug: SLUG,
          theme,
          width,
          withHover: width === hoverWidth,
        })
        findings.push(...measured.findings)
        fonts.push(measured.fonts)
        if (measured.overflow.overflowPx > 0) {
          overflow.push({ theme, width, ...measured.overflow })
        }
        cells.push({ slug: entry, theme, width, ...measured.cells })
        components.push({ theme, width, elements: measured.components })
        if (args.verbose) {
          console.log(
            `  ${theme} @${width} — ${measured.collected.text.length} text, ` +
              `${measured.collected.nonText.length} non-text, ` +
              `${measured.overflow.overflowPx}px overflow, ` +
              `${measured.cells.overflows.length} cell overflow(s), ` +
              `${measured.components.length} component element(s)`
          )
        }
      }
      await context.close()
    }
    if (args.pictures !== undefined) {
      pictures = await picturesOrReason(browser, url, resolve(args.pictures))
    }
  } catch (e) {
    return skippedRender(reasonOf(e))
  } finally {
    await browser?.close().catch(() => undefined)
    await server?.close().catch(() => undefined)
  }
  // `hoverWidthOf` picks one of `widths`, and a run that stops part way is
  // reported as skipped above, so a returned observation always measured hover.
  const states: Array<State> = ["default", "hover"]
  // The staged file has no register line to lean on, so every declared font
  // no text asked for is reported, and the warn says to use the font or delete
  // the declaration, never to add a register line.
  // The run is whole (every baseline width, both themes), so "unused" is a
  // verdict here and not a note (ADR 0021). A font still `loading` when
  // read is left out: it cannot be called unused.
  const unusedFonts = unusedFamilies(
    foldFontReadings(fonts, { widths, themes: THEMES }),
    SLUG
  )
  return observedRender(
    dedupeFindings(findings),
    { widths, themes: THEMES, states },
    MAX_RENDER_ISSUES,
    {
      unusedFonts,
      overflow,
      cellOverflow: foldCellReadings(cells),
      componentValues: foldComponentReadings(components, documented),
      pictures,
    }
  )
}

// Make sure the report's directory exists and takes a file before anything is
// measured, so an unwritable path fails in milliseconds instead of after every
// width and theme has been rendered and thrown away.
function checkWritable(path: string): void {
  const probe = join(dirname(path), `.observe-staged-${process.pid}.probe`)
  try {
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(probe, "")
    rmSync(probe)
  } catch (e) {
    fail(
      `Error: cannot write ${path}, checked before measuring (${(e as Error).message})`
    )
  }
}

// Written beside the target and renamed over it, so a run that dies half way
// leaves the 9a2 report as it was rather than a truncated file.
function writeAtomically(path: string, contents: string): void {
  mkdirSync(dirname(path), { recursive: true })
  const tmp = `${path}.${process.pid}.tmp`
  writeFileSync(tmp, contents)
  renameSync(tmp, path)
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2))
  const target = resolve(args.jsonOut)
  const existing = readExisting(target)
  // The report names its iteration, and this run was told which one it
  // observes. A mismatch is the wrong file, not something to merge quietly.
  if (existing !== null && existing.iteration !== args.iteration) {
    fail(
      `Error: ${args.jsonOut} is iteration ${existing.iteration}, but --iteration is ${args.iteration}`
    )
  }
  const html = readInput("--staged", args.staged)
  const documented =
    args.designMd === undefined
      ? null
      : documentedComponents(readInput("--design-md", args.designMd))
  checkWritable(target)
  // Before anything is rendered: a run that ends without pictures must not
  // leave the last draft's behind to be read as this one's.
  if (args.pictures !== undefined) {
    try {
      clearPictures(resolve(args.pictures))
    } catch (e) {
      fail(
        `Error: cannot use --pictures ${args.pictures} (${(e as Error).message})`
      )
    }
  }
  const result = await observe(args, html, documented)
  const report = mergeIntoMachineReport(existing, result, {
    iteration: args.iteration,
  })
  // A path that cannot be written is a bad invocation too — exit 2, the code
  // the skill tells the orchestrator to fix and rerun on.
  try {
    writeAtomically(target, `${JSON.stringify(report, null, 2)}\n`)
  } catch (e) {
    fail(`Error: cannot write ${args.jsonOut} (${(e as Error).message})`)
  }
  console.log(report.verdict)
  // On a line of its own: at the end of the verdict it reads as one more clause
  // of a run that measured something.
  if ("skipped" in result.render) {
    console.log(
      `NOT MEASURED: contrast and everything else read from the rendered page (${result.render.skipped.reason})`
    )
  }
  if (
    "observed" in result.render &&
    "skipped" in result.render.observed.pictures
  ) {
    console.log(
      `NO PICTURES: the reviewer cannot look at the screen (${result.render.observed.pictures.skipped.reason})`
    )
  }
  console.log(`machine report → ${args.jsonOut}`)
}

await main()
