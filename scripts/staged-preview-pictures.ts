// Stage 9a3's pictures of a staged preview: the whole page in both themes, at
// the widths `PICTURE_SIZES` names, cut into pieces the reviewer can read.
//
// Unlike the measurement beside it, this loads the web fonts. Whether a word
// breaks or a row fits depends on the real font's widths, and a reader judges
// that by eye here.

import { mkdirSync, readdirSync, rmSync } from "node:fs"
import { join } from "node:path"
import {
  PICTURE_SIZES,
  isPictureFile,
  pictureFile,
  pictureSlices,
} from "../src/lib/preview-pictures"
import { applyTheme, newMeasuringContext } from "./audit-contrast-sweep"
import type { Browser, BrowserContext, Page } from "playwright"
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
  const notLoaded = new Set<string>()
  const taken = new Map<Theme, Array<string>>(THEMES.map((t) => [t, []]))
  for (const [width, size] of PICTURE_SIZES) {
    const { context, page } = await open(browser, url, width, notLoaded)
    for (const theme of THEMES) {
      await applyTheme(page, theme)
      await settle(page)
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
    notLoaded: [...notLoaded].sort(),
  }
}

// With the web fonts first. When the page does not finish loading in time, the
// same page without them still shows everything but the exact line breaks.
async function open(
  browser: Browser,
  url: string,
  width: number,
  notLoaded: Set<string>
): Promise<{ context: BrowserContext; page: Page }> {
  for (const online of [true, false]) {
    const context = await newMeasuringContext(browser, { width, online })
    const page = await context.newPage()
    const missed = (address: string): void => {
      const { hostname } = new URL(address)
      if (hostname !== "127.0.0.1") notLoaded.add(hostname)
    }
    page.on("requestfailed", (request) => missed(request.url()))
    page.on("response", (response) => {
      if (response.status() >= 400) missed(response.url())
    })
    try {
      await page.goto(url, { waitUntil: "load", timeout: LOAD_TIMEOUT })
      return { context, page }
    } catch (e) {
      await context.close()
      if (!online) throw e
    }
  }
  throw new Error("unreachable: the offline attempt returns or throws")
}

// The dark theme can draw text and pictures light does not, so fonts are waited
// for after each switch. A wait that runs out is no failure: the picture then
// shows the fallback font.
async function settle(page: Page): Promise<void> {
  await page.evaluate(
    (limit) =>
      Promise.race([
        document.fonts.ready.then(() => undefined),
        new Promise<void>((done) => setTimeout(done, limit)),
      ]),
    LOAD_TIMEOUT
  )
}
