// Board prep, screen collection: open a brand's public pages at each
// width and count their computed colours, type, fonts, radii, shadows,
// transitions and component styles into the entry cache.
//
// Usage:
//   tsx collect-screens.ts --cache <repo>/.claude/cache/design-md/{slug}
//                          --urls <url1,url2,...> [--widths 375,1440]
//
// Writes `{cache}/board-prep/collect/{name}-{width}.json` and the page's
// capture beside it (`.png`), as far as the document scrolls, per page and
// width, then
// `{cache}/board-prep/collect/done.json` last. A page that shows no text and no
// picture, or could not be captured, is a failure: it is printed with its
// address and the reason, and left out of done.json. A page whose text asks for a
// security program shows the installer's prompt, not the brand: its record is
// not written, and done.json lists it under `set_aside` with the line, so it is
// neither read as the brand's nor opened again. The files a collected page
// offers as its icon or logo (icon links, manifest icons, images marked as
// its logo) are saved under `{cache}/board-prep/logo/` with an index, for the
// logo angle and the logo pick at approval. The stylesheets the finished pages
// received are written whole to `{cache}/board-prep/styles/` just before
// done.json, equal ones once; each page's record names its own under
// `stylesheets`, or says why one could not be read. Nothing else is written,
// and `--cache` must resolve to a folder directly under this repository's
// `.claude/cache/design-md` (the root is found from this file, not the cwd),
// so no file reaches `services/` or `public/`.
//
// Exit codes, in full under 「화면 수집」 in
// `.claude/skills/design-md/references/board-prep-research.md`:
//   0  collected, or nothing owed
//   1  the collector itself failed
//   2  a bad call
//   3  no browser, and nothing written
//   4  stopped, and done.json not written
//   5  usage terms not settled or forbidding collection, and no page opened

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import {
  BrowserMissingError,
  fetchRobots,
  launchInstalledBrowser,
} from "../../docs-crawler/scripts/crawl/fetch-page"
import { COLLECTOR_USER_AGENT } from "../../docs-crawler/scripts/crawl/user-agent"
import { parseCollectArgs } from "./board-prep/args"
import { listFiles } from "./board-prep/inventory"
import {
  LOGO_DIR,
  LOGO_INDEX,
  addToIndex,
  candidateFile,
  logoAddresses,
  manifestAddresses,
} from "./board-prep/logo"
import { collectTarget } from "./board-prep/page"
import { robotsGate } from "./board-prep/robots"
import { saveSheets } from "./board-prep/sheets"
import { outcomeLine } from "./board-prep/tally"
import {
  DONE_FILE,
  UsageError,
  checkFinishedNames,
  collectDir,
  doneMarker,
  pendingTargets,
  recordFile,
} from "./board-prep/plan"
import { TERMS_FILE, readTerms, termsStop } from "./board-prep/usage-terms"
import type { SetAside, Target } from "./board-prep/plan"
import type { LogoAddress, LogoIndexRow, PageLogos } from "./board-prep/logo"
import type { SheetFile } from "./board-prep/sheets"

// This file sits in .claude/skills/design-md/scripts/.
const REPO_ROOT = fileURLToPath(new URL("../../../../", import.meta.url))

// A logo candidate larger than this is not a logo file; it is not saved.
const MAX_LOGO_BYTES = 1_000_000
const LOGO_TIMEOUT_MS = 15_000

async function fetchBytes(url: string): Promise<Uint8Array | null> {
  try {
    const response = await fetch(url, {
      headers: { "user-agent": COLLECTOR_USER_AGENT },
      signal: AbortSignal.timeout(LOGO_TIMEOUT_MS),
    })
    if (!response.ok) return null
    const bytes = new Uint8Array(await response.arrayBuffer())
    return bytes.length > MAX_LOGO_BYTES ? null : bytes
  } catch {
    return null
  }
}

/**
 * Saves one page's logo candidates under the entry cache and adds them to the
 * index. An address robots.txt disallows is skipped, not a reason to stop:
 * the page itself was allowed. `seen` keeps an address from being fetched
 * twice across pages and widths.
 */
async function saveLogos(
  cacheDir: string,
  page: string,
  logos: PageLogos,
  disallowedBy: (url: string) => Promise<string | null>,
  seen: Set<string>
): Promise<number> {
  const queue: Array<LogoAddress> = logoAddresses(logos, page)
  const rows: Array<LogoIndexRow> = []
  while (queue.length > 0) {
    const address = queue.shift()!
    if (seen.has(address.url)) continue
    seen.add(address.url)
    if ((await disallowedBy(address.url)) !== null) continue
    const bytes = await fetchBytes(address.url)
    if (bytes === null) continue
    if (address.kind === "manifest") {
      queue.push(
        ...manifestAddresses(new TextDecoder().decode(bytes), address.url)
      )
      continue
    }
    const file = candidateFile(address.kind, bytes)
    if (file === null) continue
    mkdirSync(join(cacheDir, LOGO_DIR), { recursive: true })
    writeFileSync(join(cacheDir, file), bytes)
    rows.push({ file, kind: address.kind, url: address.url, page })
  }
  if (rows.length > 0) {
    const index = join(cacheDir, LOGO_INDEX)
    const kept = existsSync(index) ? readFileSync(index, "utf8") : null
    writeFileSync(index, addToIndex(kept, rows))
  }
  return rows.length
}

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

  const termsPath = join(args.cacheDir, TERMS_FILE)
  const stop = termsStop(
    readTerms(existsSync(termsPath) ? readFileSync(termsPath, "utf8") : null)
  )
  if (stop !== null) {
    console.error(`[collect] TERMS_NOT_SETTLED: ${stop}`)
    return 5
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
    const disallowedBy = robotsGate((origin) =>
      fetchRobots(origin, COLLECTOR_USER_AGENT)
    )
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
    const seenLogos = new Set<string>()
    const sheets: Array<SheetFile> = []
    for (const target of pending) {
      const {
        record,
        notice,
        install,
        landed,
        logos,
        sheets: ofPage,
      } = await collectTarget(browser, target, {
        userAgent: COLLECTOR_USER_AGENT,
        cacheDir: args.cacheDir,
        mayKeep: async (url) => (await disallowedBy(url)) === null,
      })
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
      console.log(`[collect] ${outcomeLine(record)}`)
      // A page that did not open, answered with an error, showed nothing or
      // could not be captured is written but not marked done, so the next
      // call tries it again.
      if (record.ok) {
        finished.push(target)
        sheets.push(...ofPage)
        const saved = await saveLogos(
          join(dir, "..", ".."),
          landed,
          logos,
          disallowedBy,
          seenLogos
        )
        if (saved > 0)
          console.log(`[collect] logo candidates ${target.name}: ${saved}`)
      }
    }

    // Held until here, so a call that stops part-way leaves no stylesheet.
    saveSheets(args.cacheDir, sheets)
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
      `[collect] COLLECT_DONE: ${finished.length} collected, ${setAside.length} set aside, ${missed} not collected`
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
