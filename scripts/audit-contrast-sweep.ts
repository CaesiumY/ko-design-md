// Driving the collector: a static server, a browser, and the loop over slugs,
// themes and widths.
//
// Split from `audit-contrast.ts` so that argument handling runs without
// importing Playwright. That is what lets `src/lib/audit-contrast-cli.test.ts`
// pin the CLI's contract in CI, where no browser is installed.

import { existsSync, readFileSync, statSync } from "node:fs"
import { createServer } from "node:http"
import { extname, join, normalize, resolve, sep } from "node:path"
import {
  blockerTally,
  dedupeFindings,
  renderFindingsTable,
  renderTotalsTable,
  totalsBySlug,
} from "../src/lib/contrast-report"
import {
  controlTextSample,
  evaluateNonText,
  evaluateText,
  isEmojiOnly,
} from "../src/lib/contrast"
import { evaluateWithClipRules } from "../src/lib/clip-rules"
import { defined } from "../src/lib/defined"
import { openOnAllowedPort } from "../src/lib/restricted-ports"
import { COMPONENT_ATTRIBUTE, OUTER_PART } from "../src/lib/component-values"
import {
  collectContrast,
  collectHoverSelectors,
} from "./audit-contrast-collector"
import { readOwnFontFaces } from "./audit-contrast-fonts"
import { readCellOverflow } from "./audit-contrast-cell-overflow"
import {
  numberElements,
  readComponentValues,
} from "./audit-contrast-component-values"
import { readPageOverflow } from "./audit-contrast-overflow"
import type { Collected } from "./audit-contrast-collector"
import type { OverflowReading } from "./audit-contrast-overflow"
import type { FontReading } from "../src/lib/font-usage"
import type { ComponentElement } from "../src/lib/component-values"
import type { CellReading } from "../src/lib/cell-overflow"
import type { PreviewOverflow } from "../src/lib/page-overflow"
import type {
  DedupedFinding,
  Finding,
  Judgement,
  SlugTotals,
  Theme,
} from "../src/lib/contrast-report"
import type { IncomingMessage, Server, ServerResponse } from "node:http"
// Type-only: erased at runtime, so the deferred `import("playwright")` in
// `sweep` is still what actually loads the browser driver.
import type { Browser, BrowserContext, Page } from "playwright"

export interface SweepArgs {
  slug?: string
  widths: Array<number>
  theme: "light" | "dark" | "both"
  jsonOut?: string
  reportOut?: string
  online: boolean
  selfCheck: boolean
  /** Compare the sweep's totals against the recorded baseline. */
  checkBaseline: boolean
  verbose: boolean
}

export interface SweepOptions {
  slugs: Array<string>
  themes: Array<Theme>
  args: SweepArgs
  root: string
  writeOut: (path: string, contents: string) => void
}

// The viewport height is fixed rather than grown to fit each document. Growing
// it would make `vh` units and `@media (min-height)` resolve differently and
// measure a rendering nobody is served; the collector scrolls instead.
const VIEWPORT_HEIGHT = 800

// Switching `data-theme` starts every colour transition the preview declares,
// and `getComputedStyle` reports the INTERPOLATED value while one runs. Read a
// frame after the switch, a transitioned button still reports its light
// colours, so a dark sweep would read light values. Waiting out the transitions
// instead would cost a wait per page and still guess at the longest one.
export const NO_TRANSITION =
  "*, *::before, *::after { transition: none !important; }"

// How much of a run the report shows. Applied after the emoji judgement (see
// `toFindings`).
const SAMPLE_LIMIT = 60

const HTML_TYPE = "text/html; charset=utf-8"
const CSS_TYPE = "text/css; charset=utf-8"

const MIME: Record<string, string> = {
  ".html": HTML_TYPE,
  ".css": CSS_TYPE,
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".otf": "font/otf",
  ".ttf": "font/ttf",
}

export interface StaticServer {
  port: number
  close: () => Promise<void>
  /**
   * Serve one extra document at `/__oracle/preview.html`, and optionally
   * stylesheets it can `@import` or link, each at `/__oracle/<name>` for the
   * names given (`{ "fonts.css": "…" }`).
   */
  setOracle: (
    html: string | null,
    sheets?: Readonly<Record<string, string>> | null
  ) => void
}

/**
 * Serve `public/` over loopback.
 *
 * A server rather than `file://` because the previews reference
 * `/preview/_runtime/tokens.css` and `/logos/...` as absolute paths, and
 * rather than `page.route` fulfilment because the hover pass reads
 * `document.styleSheets[].cssRules`, which needs the sheets to be same-origin.
 *
 * The oracle fixture is served from a virtual path instead of a temporary
 * directory for the same absolute-path reason, and instead of a directory under
 * `public/` because anything there ships with `pnpm build`.
 *
 * The port is whatever the operating system hands out, drawn again while it is
 * a restricted one (`openOnAllowedPort`).
 */
export async function serveStatic(publicDir: string): Promise<StaticServer> {
  let oracle: string | null = null
  let oracleSheets: Readonly<Record<string, string>> | null = null
  const root = resolve(publicDir)
  function respond(req: IncomingMessage, res: ServerResponse): void {
    // Everything below runs inside a request handler, where a throw is an
    // uncaught exception that ends the process. That would end the sweep with
    // no report and no JSON, and with an error naming a URL rather than the
    // slug being measured — so nothing here is allowed to escape.
    try {
      handle(req.url ?? "/", res)
    } catch (error) {
      res.statusCode = 500
      res.end(`server error: ${String(error)}`)
    }
  }

  function handle(rawUrl: string, res: ServerResponse): void {
    const url = defined(rawUrl.split("?")[0], "the path before the query")
    if (url === "/__oracle/preview.html") {
      if (oracle === null) {
        res.statusCode = 404
        res.end("no oracle loaded")
        return
      }
      res.setHeader("content-type", HTML_TYPE)
      res.end(oracle)
      return
    }
    const sheetName = url.startsWith("/__oracle/")
      ? url.slice("/__oracle/".length)
      : null
    if (sheetName !== null && sheetName !== "preview.html") {
      const sheet = oracleSheets?.[sheetName]
      if (sheet === undefined) {
        res.statusCode = 404
        res.end("no oracle sheet loaded")
        return
      }
      res.setHeader("content-type", CSS_TYPE)
      res.end(sheet)
      return
    }
    // A malformed percent escape — `/logos/100%.png` is enough — makes
    // `decodeURIComponent` throw. It is a request that cannot name a file, so
    // it is refused rather than guessed at.
    let decoded: string
    try {
      decoded = decodeURIComponent(url)
    } catch {
      res.statusCode = 400
      res.end("malformed request path")
      return
    }
    const target = resolve(join(root, normalize(decoded)))
    // Refuse a path that climbed out of `public/`. Nothing here should be able
    // to reach the repository, and the check is cheap.
    if (target !== root && !target.startsWith(root + sep)) {
      res.statusCode = 403
      res.end("outside public")
      return
    }
    if (!existsSync(target) || !statSync(target).isFile()) {
      res.statusCode = 404
      res.end("not found")
      return
    }
    res.setHeader(
      "content-type",
      MIME[extname(target)] ?? "application/octet-stream"
    )
    res.end(readFileSync(target))
  }

  async function openServer(): Promise<StaticServer> {
    const server: Server = createServer(respond)
    await new Promise<void>((done) =>
      // eslint-disable-next-line no-restricted-syntax -- openOnAllowedPort redraws refused ports.
      server.listen(0, "127.0.0.1", () => done())
    )
    const address = server.address()
    if (address === null || typeof address === "string") {
      throw new Error("static server did not bind a port")
    }
    return {
      port: address.port,
      setOracle: (html, sheets = null) => {
        oracle = html
        oracleSheets = sheets
      },
      close: () =>
        new Promise<void>((done) => {
          server.close(() => done())
        }),
    }
  }

  return openOnAllowedPort(openServer)
}

/**
 * Findings the hover pass produced that the default pass did not already have.
 *
 * Forcing `:hover` re-measures the whole page, and almost every element is
 * unaffected. Keeping only what changed is what stops the report from carrying
 * a second copy of itself — and it doubles as the check that the forcing
 * worked at all: `CSS.forcePseudoState` does nothing, silently, when it is
 * handed a node id that does not match the document.
 */
export function hoverDelta(
  defaults: Array<Finding>,
  hovered: Array<Finding>
): Array<Finding> {
  // The key carries the verdict and its blockers, not just the ratio. Hover
  // can change what a reading MEANS without moving its number: toss hovers
  // every button with `filter: brightness(0.96)`, and a filter transforms the
  // painted pixels but not `color` or `background-color`, so the collector
  // reads the same ratio and flags the reading instead; a ratio-only key would
  // drop that row as unchanged.
  //
  // It is NOT `contrast-report.ts`'s `keyOf`: that one carries the slug, theme
  // and state, and state is exactly what differs here — sharing it would call
  // every hover row new. What the two must agree on is which FIELDS make a
  // reading a different reading. `threshold` is one: a `:hover` rule that
  // enlarges text past 18pt moves the bar from 4.5:1 to 3:1 while the ratio
  // can land the same. `opacityApprox` is another: `:hover` rules in the
  // catalogue fade their element, and when the faded ratio lands the same that
  // flag is all that says the reading now rests on an approximation.
  const keyOf = (f: Finding): string =>
    [
      f.path,
      f.kind,
      f.ratio.toFixed(3),
      f.threshold,
      f.verdict,
      [...f.blockers].sort().join("+"),
      f.opacityApprox ? "approx" : "",
      f.source ?? "",
    ].join("|")
  const seen = new Set(defaults.map(keyOf))
  return hovered.filter((f) => !seen.has(keyOf(f)))
}

/** Turn one page's raw collection into findings, with the judging done here. */
export function toFindings(
  collected: Collected,
  context: {
    slug: string
    theme: Theme
    width: number
    state: "default" | "hover"
  }
): Array<Finding> {
  const out: Array<Finding> = []
  for (const t of collected.text) {
    // Judged here, not in the collector: the collector cannot import, so a
    // test could never reach a predicate written inside it.
    //
    // On the WHOLE run, before truncation. Judging the truncated sample would
    // drop a run whose opening is a long enough stretch of emoji, which is the
    // same defect in a different place.
    if (isEmojiOnly(t.text)) continue
    const m = evaluateText({
      fontSizePx: t.fontSizePx,
      fontWeight: t.fontWeight,
      fg: t.fg,
      lines: t.lines,
      blockers: t.blockers,
    })
    out.push({
      ...context,
      kind: "text",
      path: t.path,
      sample: t.text.slice(0, SAMPLE_LIMIT),
      ratio: m.ratio,
      threshold: m.threshold,
      verdict: m.verdict,
      blockers: m.blockers,
      opacityApprox: m.opacityApprox,
      fg: m.fg,
      bg: m.bg,
    })
  }
  // A form control's text — placeholder, value, or a closed select's option.
  // Which of them is on screen, and in which style, is decided by
  // `controlTextSample` for the same reason the emoji test is made here: the
  // collector only reads. The rows are `text` rows, judged by the same bar as
  // any other text; `source` keeps them apart from a text node on the same
  // path.
  for (const c of collected.controls ?? []) {
    const shown = controlTextSample(c)
    if (shown === null) continue
    const m = evaluateText(shown.sample)
    out.push({
      ...context,
      kind: "text",
      path: c.path,
      sample: shown.text.slice(0, SAMPLE_LIMIT),
      source: shown.source,
      ratio: m.ratio,
      threshold: m.threshold,
      verdict: m.verdict,
      blockers: m.blockers,
      opacityApprox: m.opacityApprox,
      fg: m.fg,
      bg: m.bg,
    })
  }
  for (const n of collected.nonText) {
    // The surface as collected, whole: a field picked out here one by one
    // would be dropped the day the judge reads a new one.
    const m = evaluateNonText(n)
    if (m === null) continue
    out.push({
      ...context,
      kind: "non-text",
      path: n.path,
      sample: null,
      ratio: m.ratio,
      threshold: m.threshold,
      verdict: m.verdict,
      blockers: m.blockers,
      opacityApprox: m.opacityApprox,
      basis: m.basis,
      fg: m.fg,
      bg: m.bg,
    })
  }
  return out
}

/**
 * Force `:hover` on every element a hover rule targets. Returns how many.
 *
 * Playwright can hover one element at a time, which would mean a render per
 * hoverable element; CDP forces the state on many and leaves it forced, so one
 * re-collection sees all of them. The node ids come from a fresh
 * `DOM.getDocument` because the theme swap has already moved nodes around and
 * a stale id is accepted and then ignored.
 */
async function forceHover(
  context: BrowserContext,
  page: Page
): Promise<{ forced: number; release: () => Promise<void> }> {
  const noop = { forced: 0, release: async (): Promise<void> => {} }
  const selectors = await page.evaluate(collectHoverSelectors)
  if (selectors.length === 0) return noop
  const cdp = await context.newCDPSession(page)
  let forced = 0
  try {
    await cdp.send("DOM.enable")
    await cdp.send("CSS.enable")
    const { root } = await cdp.send("DOM.getDocument", { depth: -1 })
    for (const selector of selectors) {
      let nodeIds: Array<number> = []
      try {
        ;({ nodeIds } = await cdp.send("DOM.querySelectorAll", {
          nodeId: root.nodeId,
          selector,
        }))
      } catch {
        // A selector CDP will not parse, such as `:has()` on some protocol
        // builds. Skipping one loses that element's hover state, not the pass.
        continue
      }
      for (const nodeId of nodeIds) {
        await cdp.send("CSS.forcePseudoState", {
          nodeId,
          forcedPseudoClasses: ["hover"],
        })
        forced += 1
      }
    }
  } catch (error) {
    await cdp.detach()
    throw error
  }
  // The session is deliberately left attached. Detaching drops every forced
  // pseudo-state with it, so closing here would put the page back to rest
  // before it could be re-measured, and the hover pass would collect the
  // resting values.
  return {
    forced,
    release: async () => {
      await cdp.detach()
    },
  }
}

/**
 * Measure one document in one theme, optionally with hover forced as well.
 *
 * Shared with `--self-check`, because a separate copy for the oracle would be
 * a check that the copy works, not that the sweep does.
 */
export async function measureOne(
  context: BrowserContext,
  page: Page,
  url: string,
  context_: {
    slug: string
    theme: Theme
    width: number
    withHover: boolean
    /**
     * A stylesheet added after `NO_TRANSITION`, the same way. The sweep never
     * passes one; the self-check does, to measure a document as if it had
     * declared something the catalogue does not, without editing its fixture.
     */
    extraStyle?: string
  }
): Promise<{
  findings: Array<Finding>
  collected: Collected
  forced: number
  /** The preview's own font faces and their status, read last. */
  fonts: FontReading
  /** Whether the page is wider than the viewport, at rest. */
  overflow: OverflowReading
  /** The parts that leave their cell, at rest. The CI sweep does not use it. */
  cells: CellReading
  /** What was drawn for each marked component, at rest. Nor this one. */
  components: Array<ComponentElement>
}> {
  await page.goto(url, { waitUntil: "load" })
  await page.addStyleTag({ content: NO_TRANSITION })
  if (context_.extraStyle !== undefined) {
    await page.addStyleTag({ content: context_.extraStyle })
  }
  await page.evaluate(numberElements, COMPONENT_ATTRIBUTE)
  await applyTheme(page, context_.theme)
  // Ahead of the collection, which scrolls the page: the culprits are found by
  // how far they reach past the viewport's right edge.
  const overflow = await page.evaluate(readPageOverflow)
  const cells = await evaluateWithClipRules(page, readCellOverflow)
  const components = await page.evaluate(readComponentValues, {
    attribute: COMPONENT_ATTRIBUTE,
    outer: OUTER_PART,
  })
  const collected = await evaluateWithClipRules(page, collectContrast)
  const { slug, theme, width } = context_
  const defaults = toFindings(collected, {
    slug,
    theme,
    width,
    state: "default",
  })
  const findings = [...defaults]
  let forced = 0
  // Read after every collection, hover's included: a `:hover` rule can set a
  // `font-family` that nothing else uses, and the face is asked for only once
  // the style is applied. Read while the forced state is still on for the same
  // reason, and without touching anything, so the numbers above are the
  // numbers they were before the fonts were looked at.
  let faces: FontReading["faces"] = []
  if (context_.withHover) {
    const hover = await forceHover(context, page)
    forced = hover.forced
    try {
      if (forced > 0) {
        const after = await evaluateWithClipRules(page, collectContrast)
        findings.push(
          ...hoverDelta(
            defaults,
            toFindings(after, { slug, theme, width, state: "hover" })
          )
        )
      }
      faces = await page.evaluate(readOwnFontFaces)
    } finally {
      await hover.release()
    }
  } else {
    faces = await page.evaluate(readOwnFontFaces)
  }
  return {
    findings,
    collected,
    forced,
    fonts: { slug, width, theme, faces },
    overflow,
    cells,
    components,
  }
}

/**
 * The one width a sweep also measures hover at.
 *
 * Hover is swept at one width only. It costs a second full collection per
 * page, and a hover rule that changes colour only at some widths would be a
 * `@media` block wrapping a `:hover` rule — which no preview has. 976 is the
 * detail page's embed width, so it is the one to keep if it is being swept.
 */
export function hoverWidthOf(widths: Array<number>): number {
  return widths.includes(976) ? 976 : defined(widths[0], "at least one width")
}

/**
 * A browser context set up the way every measurement needs it.
 *
 * The sweep, the self-check and the onboarding loop's staged observation all
 * open their contexts here, so a reading taken in one is a reading the others
 * would take too — another copy of this setup is how they would drift apart.
 */
export async function newMeasuringContext(
  browser: Browser,
  opts: { width: number; online: boolean; scale?: number }
): Promise<BrowserContext> {
  const context = await browser.newContext({
    viewport: { width: opts.width, height: VIEWPORT_HEIGHT },
    deviceScaleFactor: opts.scale ?? 1,
    // Deterministic where a preview asks to be: a `prefers-reduced-motion`
    // branch pins animated demos to a fixed frame. Every preview with CSS
    // motion carries the global reset that does it, which
    // `preview-reduced-motion-corpus.test.ts` holds.
    //
    // The animations are deliberately not paused here. Pinning them would
    // make every run agree on one frame forever, and a frame that happens to
    // pass would hide a defect for good. The reset instead measures each
    // element's own declared style — the frame a reduced-motion reader sees —
    // a document saying what it renders, as the collector honours `:disabled`
    // and `[aria-disabled="true"]`.
    reducedMotion: "reduce",
  })
  // Fonts come from jsDelivr, so an offline or slow run would otherwise
  // measure a half-loaded page. Blocking is the default because colour,
  // font-size and weight all come from CSS and are unaffected; only line
  // breaking changes, which moves sample points but not the values. The page
  // overflow is the exception: it is read at the fallback font's text widths.
  if (!opts.online) {
    await context.route("**/*", (route) => {
      const host = new URL(route.request().url()).hostname
      return host === "127.0.0.1" ? route.continue() : route.abort()
    })
  }
  // tsx transpiles with esbuild's `keepNames`, which wraps every function
  // declaration in a `__name(fn, "...")` call. `page.evaluate` ships the
  // collector to the browser as source text, and that helper does not go
  // with it — without this the first call dies with `__name is not
  // defined` inside the page. An identity function is all the helper does
  // that matters here.
  await context.addInitScript(() => {
    const g = globalThis as unknown as Record<string, unknown>
    if (g.__name === undefined) g.__name = (fn: unknown) => fn
  })
  return context
}

/** What the sweep read, screen by screen, before anything is folded. */
export interface ScreenReadings {
  findings: Array<Finding>
  /**
   * One reading per screen, kept apart from `findings` on purpose: the JSON
   * the sweep writes and the baseline totals are made from findings alone, so
   * the font check cannot move a contrast number.
   */
  fonts: Array<FontReading>
  /** Every screen wider than its viewport, apart from `findings` likewise. */
  overflows: Array<PreviewOverflow>
  /** How many screens were read. */
  screens: number
}

/** What the sweep measured, folded once so every reader sees one answer. */
export interface SweepResult extends ScreenReadings {
  deduped: Array<DedupedFinding>
  totals: Array<SlugTotals>
}

/**
 * Open each of `slugs` under `root` at each width and theme and read it. Apart
 * from `sweep` so the self-check can run this same loop on a fixture root.
 */
export async function readScreens(opts: {
  slugs: Array<string>
  themes: Array<Theme>
  widths: Array<number>
  root: string
  online: boolean
  verbose: boolean
}): Promise<ScreenReadings> {
  const { chromium } = await import("playwright")
  const server = await serveStatic(join(opts.root, "public"))
  const browser = await chromium.launch()
  const findings: Array<Finding> = []
  const fonts: Array<FontReading> = []
  const overflows: Array<PreviewOverflow> = []
  let screens = 0
  const hoverWidth = hoverWidthOf(opts.widths)

  try {
    for (const width of opts.widths) {
      const context = await newMeasuringContext(browser, {
        width,
        online: opts.online,
      })
      const page = await context.newPage()
      for (const slug of opts.slugs) {
        for (const theme of opts.themes) {
          const measured = await measureOne(
            context,
            page,
            `http://127.0.0.1:${server.port}/preview/${slug}/preview.html`,
            { slug, theme, width, withHover: width === hoverWidth }
          )
          findings.push(...measured.findings)
          fonts.push(measured.fonts)
          screens += 1
          if (measured.overflow.overflowPx > 0) {
            overflows.push({ slug, theme, width, ...measured.overflow })
          }

          if (opts.verbose) {
            const hovered = measured.findings.filter(
              (f) => f.state === "hover"
            ).length
            console.log(
              `  ${slug} ${theme} @${width} — ${measured.collected.text.length} text, ` +
                `${measured.collected.nonText.length} non-text, ` +
                `${hovered} hover-changed, ` +
                `${measured.collected.overlayCandidates} overlay candidate(s)`
            )
          }
        }
      }
      await context.close()
    }
  } finally {
    await browser.close()
    await server.close()
  }

  return { findings, fonts, overflows, screens }
}

export async function sweep(opts: SweepOptions): Promise<SweepResult> {
  const readings = await readScreens({
    slugs: opts.slugs,
    themes: opts.themes,
    widths: opts.args.widths,
    root: opts.root,
    online: opts.args.online,
    verbose: opts.args.verbose,
  })
  const { findings } = readings
  const deduped = dedupeFindings(findings)
  // Told what was swept, so a slug and theme that produced no non-text reading
  // still gets a zero row. Without it that shape could never be recorded: the
  // baseline wants every row of a slug, and a hand-written zero row would be
  // reported as a recorded row the sweep produced nothing for, every run.
  const totals = totalsBySlug(deduped, {
    slugs: opts.slugs,
    themes: opts.themes,
  })
  report(findings, deduped, totals, opts)
  return { ...readings, deduped, totals }
}

/**
 * Switch the document to a theme the way the runtime does.
 *
 * `public/preview/_runtime/iframe.js` watches `data-theme` with a
 * MutationObserver and swaps the `<template data-theme-variant="dark">` markup
 * when it changes, so setting the attribute is the whole switch. The observer
 * runs as a microtask, so the collector must not read the page in the same
 * evaluate that writes the attribute — the swap would not have happened yet.
 */
export async function applyTheme(
  page: { evaluate: <T>(fn: (arg: T) => unknown, arg: T) => Promise<unknown> },
  theme: Theme
): Promise<void> {
  await page.evaluate((value: string) => {
    document.documentElement.setAttribute("data-theme", value)
  }, theme)
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(done)),
    undefined
  )
}

// The folding happens once, in `sweep`, and both the printed table and the
// baseline comparison are made from that one result. Folding again here would
// let the table a reader is shown and the table the gate judges disagree.
function report(
  findings: Array<Finding>,
  deduped: Array<DedupedFinding>,
  totals: Array<SlugTotals>,
  opts: SweepOptions
): void {
  const tally = blockerTally(deduped)
  const notable = deduped.filter((f) => f.verdict !== "pass")

  console.log(`\n${renderTotalsTable(totals)}\n`)
  const countOf = (verdict: Judgement): number =>
    deduped.filter((f) => f.verdict === verdict).length
  console.log(
    `${deduped.length} measured row(s) — ` +
      `${countOf("fail")} fail, ${countOf("borderline")} borderline, ` +
      `${countOf("indeterminate")} held, ${countOf("pass")} pass`
  )
  if (tally.length > 0) {
    console.log(
      `held for: ${tally.map((t) => `${t.blocker} ${t.count}`).join(", ")}`
    )
  }

  if (opts.args.reportOut !== undefined) {
    opts.writeOut(
      opts.args.reportOut,
      [
        renderTotalsTable(totals),
        "",
        renderFindingsTable(notable, opts.args.widths),
        "",
      ].join("\n")
    )
  }
  if (opts.args.jsonOut !== undefined) {
    opts.writeOut(opts.args.jsonOut, JSON.stringify(findings, null, 2))
  }
}
