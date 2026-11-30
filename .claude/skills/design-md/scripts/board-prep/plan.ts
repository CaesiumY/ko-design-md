// Board prep, screen collection (#790): what to collect, where it goes, and
// what has already finished. Pure, so resuming is testable without a browser.
//
// A collection is finished only through its marker (`done.json`), which the
// collector writes after every page of the call has been written. A run cut
// off part-way leaves the marker as the last finished call left it, so its
// pages are owed again. A later call that names a page or width the marker
// lacks (a follow-up round that needs a new address) owes only that.

import { posix } from "node:path"

export const COLLECT_DIR = "board-prep/collect"
export const DONE_FILE = "done.json"
/** The widths collected when the call names none. */
export const DEFAULT_WIDTHS = [375, 1440] as const

export interface PlannedPage {
  name: string
  url: string
}
export interface CollectPlan {
  pages: Array<PlannedPage>
  widths: Array<number>
}
export interface Target extends PlannedPage {
  width: number
}

/** A short file-safe name for a page: host without `www.`, path and query. */
export function pageName(url: string): string {
  const parsed = new URL(url)
  const host = parsed.hostname.toLowerCase().replace(/^www\./, "")
  return `${host}${parsed.pathname}${parsed.search}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

/** The plan for these addresses at these widths. Two pages may not share a name. */
export function planOf(
  urls: Array<string>,
  widths: Array<number>
): CollectPlan {
  const pages: Array<PlannedPage> = []
  for (const url of urls) {
    const name = pageName(url)
    const clash = pages.find((page) => page.name === name)
    if (clash)
      throw new Error(
        `${url} and ${clash.url} get the same name (${name}); collect one of them`
      )
    pages.push({ name, url })
  }
  return { pages, widths: [...widths] }
}

const targetsOf = (plan: CollectPlan): Array<Target> =>
  plan.pages.flatMap((page) => plan.widths.map((width) => ({ ...page, width })))

const sameTarget = (a: Target, b: Target) =>
  a.url === b.url && a.width === b.width

/** The targets a readable marker lists as finished; none for anything else. */
function finishedIn(markerText: string | null): Array<Target> {
  if (markerText === null) return []
  try {
    const marker = JSON.parse(markerText) as { done?: unknown }
    if (!Array.isArray(marker.done)) return []
    return marker.done.filter(
      (t): t is Target =>
        typeof t?.url === "string" &&
        typeof t?.name === "string" &&
        typeof t?.width === "number"
    )
  } catch {
    return []
  }
}

/** The pages at widths this plan still owes, given the marker's text (or null). */
export function pendingTargets(
  markerText: string | null,
  plan: CollectPlan
): Array<Target> {
  const finished = finishedIn(markerText)
  return targetsOf(plan).filter(
    (target) => !finished.some((done) => sameTarget(done, target))
  )
}

export interface InventoryEntry {
  path: string
  bytes: number
  sha256: string
}

/**
 * The marker to write once these targets are on disk, keeping what the
 * previous marker (its text, or null) already listed.
 */
export function doneMarker(
  finished: Array<Target>,
  files: Array<InventoryEntry>,
  finishedAt: string,
  previousMarkerText: string | null = null
) {
  const earlier = finishedIn(previousMarkerText)
  const added = finished.filter(
    (target) => !earlier.some((done) => sameTarget(done, target))
  )
  return { finished_at: finishedAt, done: [...earlier, ...added], files }
}

/**
 * The collection folder under an entry cache. Refuses any directory that is
 * not `.claude/cache/design-md/{slug}`, so nothing reaches `services/` or
 * `public/` before approval.
 */
export function collectDir(cacheDir: string): string {
  const dir = cacheDir.replace(/\\/g, "/").replace(/\/+$/, "")
  if (!/\/\.claude\/cache\/design-md\/[^/]+$/.test(dir))
    throw new Error(
      `--cache must be the entry cache .claude/cache/design-md/{slug}, got ${cacheDir}`
    )
  return posix.join(dir, COLLECT_DIR)
}

/** Where one page at one width is written. */
export function recordFile(
  cacheDir: string,
  target: Pick<Target, "name" | "width">
): string {
  return posix.join(collectDir(cacheDir), `${target.name}-${target.width}.json`)
}

export interface CollectArgs {
  cacheDir: string
  plan: CollectPlan
}

/** Thrown for a call the collector cannot run; the CLI exits 2 on it. */
export class UsageError extends Error {}

/**
 * `--cache <entry cache> --urls <a,b> [--widths 375,1440]`. Every address must
 * be http(s), every width a positive integer.
 */
export function parseCollectArgs(argv: Array<string>): CollectArgs {
  const values = new Map<string, string>()
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i]
    if (!["--cache", "--urls", "--widths"].includes(flag))
      throw new UsageError(`Unknown argument: ${flag}`)
    const value = argv[i + 1]
    if (value === undefined || value.startsWith("--"))
      throw new UsageError(`${flag} requires a value`)
    values.set(flag, value)
    i++
  }
  const cacheDir = values.get("--cache")
  const urls = values.get("--urls")
  if (cacheDir === undefined || urls === undefined)
    throw new UsageError("--cache and --urls are required")
  try {
    collectDir(cacheDir)
  } catch (error) {
    throw new UsageError((error as Error).message)
  }
  const list = urls
    .split(",")
    .map((url) => url.trim())
    .filter(Boolean)
  for (const url of list) {
    let protocol = ""
    try {
      protocol = new URL(url).protocol
    } catch {
      // reported below
    }
    if (protocol !== "http:" && protocol !== "https:")
      throw new UsageError(`--urls: not an http(s) address: ${url}`)
  }
  const widthText = values.get("--widths")
  const widths =
    widthText === undefined
      ? [...DEFAULT_WIDTHS]
      : widthText.split(",").map((w) => Number(w.trim()))
  if (widths.length === 0 || widths.some((w) => !Number.isInteger(w) || w <= 0))
    throw new UsageError(
      `--widths must list positive integers, got ${widthText}`
    )
  try {
    return { cacheDir, plan: planOf(list, widths) }
  } catch (error) {
    throw new UsageError((error as Error).message)
  }
}
