// Photographs one preview as it was at a commit and as it is in the working
// tree, side by side, and checks the new one:
//
//   pnpm compare:preview --slug toss
//   pnpm compare:preview --slug toss --base HEAD~1 --selector ".tab-bar"
//
// Without --base it is where this branch left origin/main. Each --selector is
// also photographed alone, at 2x.
//
// Everything goes to .claude/cache/compare-preview/<slug>/, emptied first:
//
// - sheet.png: every width and theme at half size, for a pull request.
// - <width>-<theme>.png: one screen, full size.
// - selector-<n>.png: the first visible match of the nth selector on each screen.
//   A row that scrolls sideways is scrolled to it; a box that scrolls down is not.
//
// Exit 1: the page now scrolls sideways, repeats an id, has a `<use>` that
// points at nothing or draws nothing at all; a selector matches nothing; or no
// whole comparison was made (no browser, no archive, a selector the browser
// cannot read). Exit 2: a bad call. Boxes newly cut off at widths other than
// the four are only printed, since a row that scrolls sideways on purpose reads
// the same; they are read in light alone.

import { execFileSync } from "node:child_process"
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs"
import { join, relative } from "node:path"
import { fileURLToPath } from "node:url"
import { BASELINE_WIDTHS } from "../src/lib/contrast-baseline"
import { describeCulprits } from "../src/lib/page-overflow"
import {
  COMPARE_USAGE,
  IN_BETWEEN_WIDTHS,
  clipsOnlyAfter,
  parseCompareArgs,
  readClips,
  readReferenceFaults,
  screenName,
} from "../src/lib/preview-compare"
import { pictureSlices } from "../src/lib/preview-pictures"
import { readPageOverflow } from "./audit-contrast-overflow"
import { applyTheme, serveStatic } from "./audit-contrast-sweep"
import {
  halfSizeRow,
  isBlank,
  joinPieces,
  nothingHere,
  sideBySide,
  smallFile,
  stack,
} from "./compare-preview-images"
import { gitOrNull } from "./git-range"
import { pictureOpener } from "./staged-preview-pictures"
import type { Browser, Page } from "playwright"
import type { Theme } from "../src/lib/contrast-report"
import type { ClipsAtWidth, CompareArgs } from "../src/lib/preview-compare"
import type { StaticServer } from "./audit-contrast-sweep"
import type { Picture } from "./compare-preview-images"
import type { OpenPage, PictureOpener } from "./staged-preview-pictures"

const ROOT = fileURLToPath(new URL("..", import.meta.url))
const THEMES: ReadonlyArray<Theme> = ["light", "dark"]
// Chromium repeats or drops what lies past 16384 device pixels in one picture,
// so a tall page is taken in pieces.
const PIECE = { height: 8000, overlap: 0 }
const SELECTOR_SCALE = 2
/** Of anything taller, every screen does not fit in one picture. */
const SELECTOR_MAX_HEIGHT = 2000
/** Page kept around a selector's match, so what it sits on is seen too. */
const SELECTOR_MARGIN = 16

function badCall(message: string): never {
  console.error(`Error: ${message}\n${COMPARE_USAGE}`)
  process.exit(2)
}

interface Target {
  args: CompareArgs
  commit: string
  /** Whether the commit already had this preview. */
  hadPreview: boolean
}

function readTarget(): Target {
  const args = parseCompareArgs(process.argv.slice(2))
  if ("error" in args) badCall(args.error)
  const file = `public/preview/${args.slug}/preview.html`
  if (!existsSync(join(ROOT, file))) badCall(`there is no ${file}`)
  const commit =
    args.base === null
      ? gitOrNull("merge-base", "origin/main", "HEAD")
      : gitOrNull(
          "rev-parse",
          "--verify",
          "--end-of-options",
          `${args.base}^{commit}`
        )
  if (commit === null) {
    badCall(
      args.base === null
        ? "cannot tell where this branch left origin/main; give --base <commit>"
        : `git does not know the commit ${args.base}`
    )
  }
  return {
    args,
    commit: commit.trim(),
    hadPreview:
      gitOrNull("cat-file", "-e", `${commit.trim()}:${file}`) !== null,
  }
}

/** The commit's `public/`, laid out under `dir` without touching the checkout. */
function unpackPublic(commit: string, dir: string): void {
  mkdirSync(dir, { recursive: true })
  const archive = join(dir, "public.tar")
  execFileSync(
    "git",
    ["archive", "--format=tar", "-o", archive, commit, "public"],
    { cwd: ROOT }
  )
  // By name, inside the folder: GNU tar reads the colon of a Windows path as a
  // remote host.
  execFileSync("tar", ["-xf", "public.tar"], { cwd: dir })
  rmSync(archive)
}

interface Sides<T> {
  before: T | null
  after: T
}

/** Both pages at one width, drawn with the same fonts. */
async function openSides(
  opener: PictureOpener,
  urls: Sides<string>,
  opts: { width: number; scale?: number }
): Promise<Sides<OpenPage>> {
  for (;;) {
    const online = opener.online()
    const after = await opener.open(urls.after, opts)
    const before =
      urls.before === null ? null : await opener.open(urls.before, opts)
    if (opener.online() === online) return { before, after }
    // Web fonts gave out between the two, so one has them and one may not.
    await closeSides({ before, after })
  }
}

async function closeSides({ before, after }: Sides<OpenPage>): Promise<void> {
  await before?.context.close()
  await after.context.close()
}

interface Box {
  x: number
  y: number
  width: number
  height: number
}

/** A part of the page, however tall. */
async function photograph(page: Page, box: Box): Promise<Picture> {
  const pieces: Array<Buffer> = []
  for (const { y, height } of pictureSlices(box.height, PIECE)) {
    pieces.push(
      await page.screenshot({
        fullPage: true,
        clip: { x: box.x, y: box.y + y, width: box.width, height },
      })
    )
  }
  return joinPieces(pieces)
}

async function fullPage(
  { page }: OpenPage,
  width: number,
  theme: Theme
): Promise<Picture> {
  await applyTheme(page, theme)
  const height = await page.evaluate(
    () => document.documentElement.scrollHeight
  )
  return photograph(page, { x: 0, y: 0, width, height })
}

/** What is wrong with the page as it is now, one line each. */
async function faultsOf(page: Page): Promise<Array<string>> {
  const { overflowPx, culprits } = await page.evaluate(readPageOverflow)
  const { duplicateIds, brokenUses } = await page.evaluate(readReferenceFaults)
  return [
    ...(overflowPx > 0
      ? [`scrolls sideways by ${overflowPx}px: ${describeCulprits(culprits)}`]
      : []),
    ...duplicateIds.map((id) => `id used more than once: ${id}`),
    ...brokenUses.map((href) => `<use> points at nothing: ${href}`),
  ]
}

/** Before and after next to each other; without a before, the after alone. */
function pairOf(
  name: string,
  { before, after }: Sides<Picture>
): Promise<Picture> {
  return sideBySide([
    ...(before === null ? [] : [{ label: `before ${name}`, picture: before }]),
    { label: `after ${name}`, picture: after },
  ])
}

async function compareScreens(
  opener: PictureOpener,
  urls: Sides<string>,
  out: string
): Promise<Array<string>> {
  const faults: Array<string> = []
  const rows = new Map<Theme, Array<Picture>>(THEMES.map((t) => [t, []]))
  for (const width of BASELINE_WIDTHS) {
    const pages = await openSides(opener, urls, { width })
    for (const theme of THEMES) {
      const name = screenName(width, theme)
      const [before, after] = await Promise.all([
        pages.before === null ? null : fullPage(pages.before, width, theme),
        fullPage(pages.after, width, theme),
      ])
      const found = await faultsOf(pages.after.page)
      if (await isBlank(after)) found.push("the page is blank")
      faults.push(...found.map((fault) => `${name}: ${fault}`))
      const pair = await pairOf(name, { before, after })
      writeFileSync(join(out, `${name}.png`), pair.png)
      rows.get(theme)?.push(pair)
    }
    await closeSides(pages)
  }
  const halves = await Promise.all([...rows.values()].map(halfSizeRow))
  writeFileSync(join(out, "sheet.png"), await smallFile(await stack(halves)))
  return faults
}

interface Match {
  box: Box
  pageHeight: number
  /** How far each ancestor was scrolled sideways, nearest first. */
  scrolled: Array<number>
}

/**
 * Runs inside the page, so it closes over nothing. Scrolls each row the match
 * is in to it, but only a row a reader can scroll.
 */
function bringIntoRow(el: Element): Match {
  const scrolled: Array<number> = []
  for (let row = el.parentElement; row !== null; row = row.parentElement) {
    scrolled.push(row.scrollLeft)
    if (!/auto|scroll/.test(getComputedStyle(row).overflowX)) continue
    const at = el.getBoundingClientRect()
    const shown = row.getBoundingClientRect()
    if (at.left >= shown.left && at.right <= shown.right) continue
    row.scrollBy({ left: at.left - shown.left, behavior: "instant" })
  }
  const { x, y, width, height } = el.getBoundingClientRect()
  return {
    box: { x: x + scrollX, y: y + scrollY, width, height },
    pageHeight: document.documentElement.scrollHeight,
    scrolled,
  }
}

/** Runs inside the page: puts the rows back, for the next selector. */
function putRowsBack(el: Element, scrolled: ReadonlyArray<number>): void {
  let row = el.parentElement
  for (const left of scrolled) {
    row?.scrollTo({ left, behavior: "instant" })
    row = row?.parentElement ?? null
  }
}

/**
 * The first visible match with a little of the page around it. A selector whose
 * match is too tall to picture whole goes into `cut`.
 */
async function crop(
  page: Page,
  selector: string,
  width: number,
  cut: Set<string>
): Promise<Picture | null> {
  const match = page
    .locator(`css=${selector}`)
    .filter({ visible: true })
    .first()
  if ((await match.count()) === 0) return null
  const { box, pageHeight, scrolled } = await match.evaluate(bringIntoRow)
  try {
    const x = Math.max(0, box.x - SELECTOR_MARGIN)
    const y = Math.max(0, box.y - SELECTOR_MARGIN)
    const right = Math.min(width, box.x + box.width + SELECTOR_MARGIN)
    const bottom = Math.min(pageHeight, box.y + box.height + SELECTOR_MARGIN)
    const height = bottom - y
    // Outside the page, where no picture reaches.
    if (right <= x || height <= 0) return null
    if (height > SELECTOR_MAX_HEIGHT) cut.add(selector)
    return await photograph(page, {
      x,
      y,
      width: right - x,
      height: Math.min(height, SELECTOR_MAX_HEIGHT),
    })
  } finally {
    await match.evaluate(putRowsBack, scrolled)
  }
}

async function compareSelectors(
  opener: PictureOpener,
  urls: Sides<string>,
  selectors: ReadonlyArray<string>,
  out: string
): Promise<Array<string>> {
  const rows = selectors.map((): Array<Picture> => [])
  const cut = new Set<string>()
  for (const width of BASELINE_WIDTHS) {
    const pages = await openSides(opener, urls, {
      width,
      scale: SELECTOR_SCALE,
    })
    for (const theme of THEMES) {
      if (pages.before !== null) await applyTheme(pages.before.page, theme)
      await applyTheme(pages.after.page, theme)
      for (const [i, selector] of selectors.entries()) {
        const [before, after] = await Promise.all([
          pages.before === null
            ? null
            : crop(pages.before.page, selector, width, cut),
          crop(pages.after.page, selector, width, cut),
        ])
        const shown = after ?? before
        if (shown === null) continue
        const blank = await nothingHere(shown.width)
        const pair = await pairOf(screenName(width, theme), {
          before: pages.before === null ? null : (before ?? blank),
          after: after ?? blank,
        })
        rows[i]?.push(pair)
      }
    }
    await closeSides(pages)
  }
  const faults: Array<string> = []
  for (const [i, selector] of selectors.entries()) {
    const pairs = rows[i] ?? []
    if (pairs.length === 0) {
      faults.push(
        `--selector ${selector} matches nothing that can be pictured on any screen`
      )
      continue
    }
    const file = `selector-${i + 1}.png`
    writeFileSync(join(out, file), (await stack(pairs)).png)
    const note = cut.has(selector)
      ? ` (only the first ${SELECTOR_MAX_HEIGHT}px of the taller ones)`
      : ""
    console.log(`  ${file}: ${selector}${note}`)
  }
  return faults
}

async function newClips(
  opener: PictureOpener,
  urls: Sides<string>
): Promise<Array<string>> {
  const [first = 320] = IN_BETWEEN_WIDTHS
  const { before, after } = await openSides(opener, urls, { width: first })
  if (before === null) return []
  const readAt = async (page: Page, width: number) => {
    await page.setViewportSize({ width, height: 800 })
    await applyTheme(page, "light")
    return page.evaluate(readClips)
  }
  const readings: Array<ClipsAtWidth> = []
  for (const width of IN_BETWEEN_WIDTHS) {
    readings.push({
      width,
      before: await readAt(before.page, width),
      after: await readAt(after.page, width),
    })
  }
  await closeSides({ before, after })
  return clipsOnlyAfter(readings)
}

async function compare(
  browser: Browser,
  { args, commit, hadPreview }: Target
): Promise<Array<string>> {
  const out = join(ROOT, ".claude/cache/compare-preview", args.slug)
  const base = join(out, "base")
  const servers: Array<StaticServer> = []
  const urlOf = async (publicDir: string): Promise<string> => {
    const server = await serveStatic(publicDir)
    servers.push(server)
    return `http://127.0.0.1:${server.port}/preview/${args.slug}/preview.html`
  }
  try {
    rmSync(out, { recursive: true, force: true })
    mkdirSync(out, { recursive: true })
    if (hadPreview) unpackPublic(commit, base)
    else {
      console.log(
        `${args.slug} has no preview at ${commit.slice(0, 8)}, so there is only an after.`
      )
    }
    const urls = {
      before: hadPreview ? await urlOf(join(base, "public")) : null,
      after: await urlOf(join(ROOT, "public")),
    }
    const opener = pictureOpener(browser)
    console.log(
      `${args.slug}, ${hadPreview ? `${commit.slice(0, 8)} and ` : ""}the working tree → ${relative(ROOT, out)}`
    )
    const faults =
      args.selectors.length === 0
        ? []
        : await compareSelectors(opener, urls, args.selectors, out)
    faults.push(...(await compareScreens(opener, urls, out)))
    console.log("  sheet.png: every width and theme")
    const clips = await newClips(opener, urls)
    if (clips.length > 0) {
      console.log(
        `\nCut off now and not before, at other widths (look, this does not fail):\n${clips.map((line) => `  ${line}`).join("\n")}`
      )
    }
    const missing = opener.notLoaded()
    if (missing.length > 0) {
      console.log(
        `\nNot loaded: ${missing.join(", ")}. Text may be drawn in a fallback font, so line breaks can differ from the site's.`
      )
    }
    return faults
  } finally {
    // First, since a server waits for the connections of pages still open.
    await browser.close()
    await Promise.all(servers.map((server) => server.close()))
    rmSync(base, { recursive: true, force: true })
  }
}

async function main(): Promise<number> {
  const target = readTarget()
  // Loaded here so that a bad call is answered on a machine without Playwright.
  const { chromium } = await import("playwright")
  let browser: Browser
  try {
    browser = await chromium.launch()
  } catch (e) {
    const [reason] = (e instanceof Error ? e.message : String(e)).split("\n")
    console.error(
      `FAIL no comparison was made: the browser did not start (${reason}). If it is not installed: pnpm exec playwright install chromium`
    )
    return 1
  }
  try {
    const faults = await compare(browser, target)
    if (faults.length === 0) return 0
    console.error(
      `\nFAIL ${target.args.slug} as it is now:\n${faults.map((line) => `  ${line}`).join("\n")}`
    )
    return 1
  } catch (e) {
    console.error(
      `FAIL no whole comparison was made: ${e instanceof Error ? e.message : String(e)}`
    )
    return 1
  }
}

process.exitCode = await main()
