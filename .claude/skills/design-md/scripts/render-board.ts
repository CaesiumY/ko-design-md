// Board prep, design board: draw artboards locally and say what is
// wrong with each: content past the root, clipped elements, overlapping text,
// broken pictures, unfilled holes and errors.
//
// Usage:
//   tsx render-board.ts --cache <repo>/.claude/cache/design-md/{slug}
//                       [--boards Main,Logos]
//
// Reads `{cache}/board-prep/board-src/project/{name}.dc.html` (every artboard
// there without --boards) and writes `{cache}/board-prep/board-render/out/
// {name}/render-report.json` and `{name}.png`. Prints one summary line per
// artboard. The runtime is a local stand-in (`board-prep/standin.ts`) and
// pictures at upload addresses are not served, so the report lists those apart.
//
// Exit codes:
//   0  every artboard drew clean
//   1  the renderer itself failed
//   2  a bad call, or a named artboard that is not there
//   3  no browser: Chromium is not installed or will not start. Never installs
//      one; prints the install command and why the launch failed. Nothing is
//      written.
//   4  drawn, and at least one artboard has something to look at

import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { fileURLToPath } from "node:url"
import {
  BrowserMissingError,
  launchInstalledBrowser,
} from "../../docs-crawler/scripts/crawl/fetch-page"
import { boardPaths, parseBoardArgs } from "./board-prep/board-files"
import { BOARD_SUFFIX, previewSize } from "./board-prep/canvas"
import { UsageError } from "./board-prep/plan"
import { renderArtboard } from "./board-prep/render-page"
import { isClean, judgeRender, summaryLine } from "./board-prep/render-report"
import type { RenderReport } from "./board-prep/render-report"

// This file sits in .claude/skills/design-md/scripts/.
const REPO_ROOT = fileURLToPath(new URL("../../../../", import.meta.url))

async function main(): Promise<number> {
  let paths
  let names
  try {
    const args = parseBoardArgs(process.argv.slice(2), REPO_ROOT, ["--boards"])
    paths = boardPaths(args.cacheDir)
    names =
      args.boards ??
      (existsSync(paths.src) ? readdirSync(paths.src) : [])
        .filter((file) => file.endsWith(BOARD_SUFFIX))
        .map((file) => file.slice(0, -BOARD_SUFFIX.length))
        .sort()
    if (names.length === 0) throw new UsageError(`no artboard in ${paths.src}`)
    for (const name of names)
      if (!existsSync(paths.board(name)))
        throw new UsageError(`no artboard ${paths.board(name)}`)
  } catch (error) {
    if (error instanceof UsageError) {
      console.error(`[render] ${error.message}`)
      return 2
    }
    throw error
  }

  let browser
  try {
    browser = await launchInstalledBrowser()
  } catch (error) {
    if (error instanceof BrowserMissingError) {
      console.error(`[render] NO_BROWSER: ${error.message}`)
      return 3
    }
    throw error
  }

  try {
    let clean = true
    for (const name of names) {
      const html = readFileSync(paths.board(name), "utf8")
      mkdirSync(paths.out(name), { recursive: true })
      let report: RenderReport
      try {
        // A picture from an earlier render would pass for this one's.
        rmSync(paths.png(name), { force: true })
        const declared = previewSize(html)
        report = judgeRender(
          await renderArtboard(browser, html, declared, paths.png(name))
        )
      } catch (error) {
        // An artboard that cannot be sized or drawn is reported like any
        // other finding, so the others still draw.
        report = {
          taller: 0,
          wider: 0,
          clipped: [],
          overlaps: [],
          brokenImg: [],
          unservedImg: [],
          holes: [],
          err: [`not drawn: ${(error as Error).message}`],
        }
      }
      writeFileSync(paths.report(name), `${JSON.stringify(report, null, 2)}\n`)
      const unserved = report.unservedImg.length
      console.log(
        summaryLine(name, report) +
          (unserved > 0 ? ` (unserved uploads: ${unserved})` : "")
      )
      if (!isClean(report)) clean = false
    }
    return clean ? 0 : 4
  } finally {
    await browser.close()
  }
}

main().then(
  (code) => process.exit(code),
  (error) => {
    console.error("[render] failed:", error)
    process.exit(1)
  }
)
