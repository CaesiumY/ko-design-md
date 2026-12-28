// Stage 9a3's pictures of a staged preview: the whole page in both themes, at
// the widths `PICTURE_SIZES` names, cut into pieces the reviewer can read.
//
// Unlike the measurement beside it, this loads the web fonts. Whether a word
// breaks or a row fits depends on the real font's widths, and a reader judges
// that by eye here. `scripts/compare-preview.ts` opens its pages the same way.

import { mkdirSync, readdirSync, rmSync } from "node:fs"
import { join } from "node:path"
import {
  PICTURE_SIZES,
  isPictureFile,
  pictureFile,
  pictureSlices,
} from "../src/lib/preview-pictures"
import {
  NO_TRANSITION,
  applyTheme,
  newMeasuringContext,
} from "./audit-contrast-sweep"
import type { Browser, BrowserContext, Page, Request } from "playwright"
import type { Theme } from "../src/lib/contrast-report"
import type { PicturesResult } from "../src/lib/preview-pictures"

const THEMES: ReadonlyArray<Theme> = ["light", "dark"]
/** A font host that never answers must not hold the onboarding loop. */
const LOAD_TIMEOUT = 20_000

/** Makes the folder and empties it of an earlier run's pictures, nothing else. */
export function clearPictures(dir: string): void {
  mkdirSync(dir, { recursive: true })
  for (const name of readdirSync(dir)) {
    if (isPictureFile(name)) rmSync(join(dir, name))
  }
}

export async function takePictures(
  browser: Browser,
  url: string,
  dir: string
): Promise<PicturesResult> {
  const taken = new Map<Theme, Array<string>>(THEMES.map((t) => [t, []]))
  const opener = pictureOpener(browser)
  for (const [width, size] of PICTURE_SIZES) {
    const { context, page } = await opener.open(url, { width })
    for (const theme of THEMES) {
      await applyTheme(page, theme)
      const pageHeight = await page.evaluate(
        () => document.documentElement.scrollHeight
      )
      const slices = pictureSlices(pageHeight, size)
      for (const [i, { y, height }] of slices.entries()) {
        const path = join(dir, pictureFile(theme, width, i + 1))
        await page.screenshot({
          path,
          fullPage: true,
          clip: { x: 0, y, width, height },
        })
        taken.get(theme)?.push(path)
      }
    }
    await context.close()
  }
  return {
    files: [...taken.values()].flat(),
    notLoaded: opener.notLoaded(),
  }
}

export interface OpenPage {
  context: BrowserContext
  page: Page
}

export interface PictureOpener {
  /** The page with its fonts in, ready to photograph in either theme. */
  open: (
    url: string,
    opts: { width: number; scale?: number }
  ) => Promise<OpenPage>
  /** False from the first page that had to be opened without web fonts. */
  online: () => boolean
  /** Hosts a font or other file did not come from. */
  notLoaded: () => Array<string>
}

export function pictureOpener(browser: Browser): PictureOpener {
  const notLoaded = new Set<string>()
  // Web fonts first. When they do not arrive in time, the page without them
  // still shows everything but the exact line breaks, at every width left.
  let online = true
  return {
    open: async (url, opts) => {
      let opened = await open(browser, url, { ...opts, online }, notLoaded)
      if (opened === null && online) {
        online = false
        opened = await open(browser, url, { ...opts, online }, notLoaded)
      }
      if (opened === null) {
        throw new Error("the preview did not finish loading without web fonts")
      }
      return opened
    },
    online: () => online,
    notLoaded: () => [...notLoaded].sort(),
  }
}

/** The page ready to photograph in either theme, or null when it ran out of time. */
async function open(
  browser: Browser,
  url: string,
  opts: { width: number; online: boolean; scale?: number },
  notLoaded: Set<string>
): Promise<OpenPage | null> {
  const context = await newMeasuringContext(browser, opts)
  const page = await context.newPage()
  const waiting = new Set<Request>()
  const missed = (request: Request): void => {
    const { hostname } = new URL(request.url())
    if (hostname !== "127.0.0.1") notLoaded.add(hostname)
  }
  page.on("request", (request) => waiting.add(request))
  page.on("requestfinished", (request) => waiting.delete(request))
  page.on("requestfailed", (request) => {
    waiting.delete(request)
    missed(request)
  })
  page.on("response", (response) => {
    if (response.status() >= 400) missed(response.request())
  })
  try {
    await page.goto(url, { waitUntil: "load", timeout: LOAD_TIMEOUT })
    await page.addStyleTag({ content: NO_TRANSITION })
    // Each theme can draw a font the other does not, and a screenshot fails on
    // a page still waiting for one.
    for (const theme of THEMES) {
      await applyTheme(page, theme)
      await page.waitForFunction(
        () => document.fonts.status === "loaded",
        undefined,
        { timeout: LOAD_TIMEOUT }
      )
    }
    return { context, page }
  } catch (e) {
    waiting.forEach(missed)
    await context.close()
    // Loaded here and not at the top, so that a machine without Playwright
    // still gets the CLI's own answer: exit 2 for a bad call, else a skip.
    const { errors } = await import("playwright")
    if (e instanceof errors.TimeoutError) return null
    throw e
  }
}
