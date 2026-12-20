// Board prep, screen collection: open a brand's public pages at each
// width and count their computed colours, type, fonts, radii, shadows,
// transitions and component styles into the entry cache.
//
// Usage:
//   tsx collect-screens.ts --cache <repo>/.claude/cache/design-md/{slug}
//                          --urls <url1,url2,...> [--widths 375,1440]
//
// Writes `{cache}/board-prep/collect/{name}-{width}.json` per page and width,
// then `{cache}/board-prep/collect/done.json` last. A page whose text asks for a
// security program shows the installer's prompt, not the brand: its record is
// not written, and done.json lists it under `set_aside` with the line, so it is
// neither read as the brand's nor opened again. Nothing else is written,
// and `--cache` must resolve to a folder directly under this repository's
// `.claude/cache/design-md` (the root is found from this file, not the cwd),
// so no file reaches `services/` or `public/`.
//
// Exit codes:
//   0  collected, or nothing owed (every page at every width is in done.json)
//   1  the collector itself failed
//   2  a bad call, or a page whose file name a page done.json already lists
//      under another address has
//   3  no browser: Chromium is not installed or will not start. Never installs
//      one; prints the install command and why the launch failed. Nothing is
//      written.
//   4  stopped: robots.txt disallows a page or the address a page redirected
//      to, or a page forbids automated access. done.json is not written for
//      the call.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import {
  BrowserMissingError,
  fetchRobots,
  launchInstalledBrowser,
} from "../../docs-crawler/scripts/crawl/fetch-page"
import { listFiles } from "./board-prep/inventory"
import { collectTarget } from "./board-prep/page"
import { robotsGate } from "./board-prep/robots"
import {
  DONE_FILE,
  UsageError,
  checkFinishedNames,
  collectDir,
  doneMarker,
  parseCollectArgs,
  pendingTargets,
  recordFile,
} from "./board-prep/plan"
import type { SetAside, Target } from "./board-prep/plan"

const USER_AGENT =
  "ko-design-md-board-prep/0.1 (+https://github.com/CaesiumY/ko-design-md)"

// This file sits in .claude/skills/design-md/scripts/.
const REPO_ROOT = fileURLToPath(new URL("../../../../", import.meta.url))

async function main(): Promise<number> {
  let args
  let dir
  let markerPath
  let markerText
  try {
    args = parseCollectArgs(process.argv.slice(2), REPO_ROOT)
    dir = collectDir(args.cacheDir, REPO_ROOT)
    markerPath = join(dir, DONE_FILE)
    markerText = existsSync(markerPath)
      ? readFileSync(markerPath, "utf8")
      : null
    checkFinishedNames(markerText, args.plan)
  } catch (error) {
    if (error instanceof UsageError) {
      console.error(`[collect] ${error.message}`)
      return 2
    }
    throw error
  }

  // Resuming is decided before anything else, so a finished collection is
  // skipped even on a machine without a browser.
  const pending = pendingTargets(markerText, args.plan)
  if (pending.length === 0) {
    console.log(`[collect] COLLECT_SKIPPED: every page is in ${markerPath}`)
    return 0
  }

  let browser
  try {
    browser = await launchInstalledBrowser()
  } catch (error) {
    if (error instanceof BrowserMissingError) {
      console.error(`[collect] NO_BROWSER: ${error.message}`)
      return 3
    }
    throw error
  }

  try {
    const disallowedBy = robotsGate((origin) => fetchRobots(origin, USER_AGENT))
    // Every address is asked about before any page is opened.
    for (const target of pending) {
      const robots = await disallowedBy(target.url)
      if (robots !== null) {
        console.error(`[collect] STOPPED: ${robots} disallows ${target.url}`)
        return 4
      }
    }

    mkdirSync(dir, { recursive: true })
    const finished: Array<Target> = []
    const setAside: Array<SetAside> = []
    for (const target of pending) {
      const { record, notice, install, landed } = await collectTarget(
        browser,
        target,
        USER_AGENT
      )
      // Where the page ended is asked about too: a redirect can lead to a
      // path or a host robots.txt closes. The record is not written.
      const robots = await disallowedBy(landed)
      if (robots !== null) {
        console.error(
          `[collect] STOPPED: ${target.url} led to ${landed}, which ${robots} disallows`
        )
        return 4
      }
      if (notice !== null) {
        console.error(
          `[collect] STOPPED: ${target.url} forbids automated access: ${notice}`
        )
        return 4
      }
      if (record.ok && install !== null) {
        setAside.push({ ...target, reason: install })
        console.log(
          `[collect] SET ASIDE ${target.name} @${target.width}: ${install}`
        )
        continue
      }
      writeFileSync(
        recordFile(args.cacheDir, REPO_ROOT, target),
        `${JSON.stringify(record, null, 2)}\n`
      )
      console.log(
        `[collect] ${record.ok ? "ok" : "NOT OPENED"} ${target.name} @${target.width}`
      )
      // A page that did not open is written but not marked done, so the next
      // call tries it again.
      if (record.ok) finished.push(target)
    }

    const marker = doneMarker(
      finished,
      listFiles(dir).filter((f) => f.path !== DONE_FILE),
      new Date().toISOString(),
      markerText,
      setAside
    )
    writeFileSync(markerPath, `${JSON.stringify(marker, null, 2)}\n`)
    const missed = pending.length - finished.length - setAside.length
    console.log(
      `[collect] COLLECT_DONE: ${finished.length} collected, ${setAside.length} set aside, ${missed} not opened`
    )
    return 0
  } finally {
    await browser.close()
  }
}

main().then(
  (code) => process.exit(code),
  (error) => {
    console.error("[collect] failed:", error)
    process.exit(1)
  }
)
