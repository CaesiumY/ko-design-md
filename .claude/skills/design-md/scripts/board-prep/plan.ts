// Board prep, screen collection: what to collect, where it goes, and
// what has already finished. Pure, so resuming is testable without a browser.
//
// A collection is finished only through its marker (`done.json`), which the
// collector writes after every page of the call has been written. A run cut
// off part-way leaves the marker as the last finished call left it, so its
// pages are owed again. A later call that names a page or width the marker
// lacks (a follow-up round that needs a new address) owes only that.

import { createHash } from "node:crypto"
import { dirname, join, resolve } from "node:path"
import { defined } from "../../../../../src/lib/defined"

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

// The longest name kept whole. A record's file name is the name, a width and
// `.json`, and a file name may hold 255 bytes; a path in Korean passes that
// soon, since each letter is nine characters of the name.
const MAX_NAME = 80

/**
 * A short file-safe name for a page: host without `www.`, path and query, and
 * the fragment when it is a route (`#/card`, a screen of a single-page site)
 * rather than an anchor (`#loading`, a place on the same page). A name longer
 * than MAX_NAME is cut there and ends in a hash of the whole of it, so two
 * addresses that got one name before the cut still get one, and two that
 * differ only after it do not.
 */
export function pageName(url: string): string {
  const parsed = new URL(url)
  const host = parsed.hostname.toLowerCase().replace(/^www\./, "")
  const route = /^#!?\//.test(parsed.hash) ? parsed.hash : ""
  const whole = `${host}${parsed.pathname}${parsed.search}${route}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
  if (whole.length <= MAX_NAME) return whole
  const digest = createHash("sha256").update(whole).digest("hex").slice(0, 8)
  return `${whole.slice(0, MAX_NAME).replace(/-+$/, "")}-${digest}`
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

export interface SetAside extends Target {
  /** The page's line asking for a security program (`install.ts`). */
  reason: string
}

const isTarget = (t: unknown): t is Target =>
  typeof (t as Target | null)?.url === "string" &&
  typeof (t as Target | null)?.name === "string" &&
  typeof (t as Target | null)?.width === "number"

/** One list of a readable marker, unchecked; none for anything else. */
function rawListIn(
  markerText: string | null,
  key: "done" | "set_aside" | "files"
): Array<unknown> {
  if (markerText === null) return []
  try {
    const list = (JSON.parse(markerText) as Record<string, unknown>)[key]
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

const listIn = (markerText: string | null, key: "done" | "set_aside") =>
  rawListIn(markerText, key).filter(isTarget)

const finishedIn = (markerText: string | null): Array<Target> =>
  listIn(markerText, "done")

const setAsideIn = (markerText: string | null): Array<SetAside> =>
  listIn(markerText, "set_aside").filter(
    (t): t is SetAside => typeof (t as SetAside).reason === "string"
  )

/**
 * The pages at widths whose records are the brand's: the marker's `done`
 * list. A page set aside is not among them and has no record. Whatever reads
 * the records goes by this list, never by the files in the folder.
 */
export function doneTargets(markerText: string | null): Array<Target> {
  return finishedIn(markerText)
}

/** The pages at widths the marker set aside as install prompts. */
export function setAsideTargets(markerText: string | null): Array<SetAside> {
  return setAsideIn(markerText)
}

const captureName = (target: Pick<Target, "name" | "width">) =>
  `${target.name}-${target.width}.png`

/** Where one page at one width is captured, relative to the entry cache. */
export const captureFile = (target: Pick<Target, "name" | "width">): string =>
  `${COLLECT_DIR}/${captureName(target)}`

/**
 * The finished pages at widths whose capture the marker lists, in its order.
 * A collection made before captures were kept has none.
 */
function capturedIn(markerText: string | null): Array<Target> {
  const files = rawListIn(markerText, "files").map(
    (file) => (file as InventoryEntry | null)?.path
  )
  return finishedIn(markerText).filter((t) => files.includes(captureName(t)))
}

/** Every finished page's captures, relative to the entry cache. */
export const allCaptures = (markerText: string | null): Array<string> =>
  capturedIn(markerText).map(captureFile)

/** The captures of one finished page, relative to the entry cache. */
export const pageCaptures = (
  markerText: string | null,
  name: string
): Array<string> =>
  capturedIn(markerText)
    .filter((t) => t.name === name)
    .map(captureFile)

/**
 * The pages at widths this plan still owes, given the marker's text (or null):
 * neither finished nor set aside.
 */
export function pendingTargets(
  markerText: string | null,
  plan: CollectPlan
): Array<Target> {
  // A page set aside is not opened again: the prompt is the site's, and
  // opening it again would show the same prompt.
  const settled = [...finishedIn(markerText), ...setAsideIn(markerText)]
  return targetsOf(plan).filter(
    (target) => !settled.some((done) => sameTarget(done, target))
  )
}

/**
 * Refuses a plan page whose name a page the marker lists as finished already
 * has under another address: its records would overwrite that page's, while
 * the marker went on listing both as finished. The same rule as two pages of
 * one call (`planOf`), held across calls.
 */
export function checkFinishedNames(
  markerText: string | null,
  plan: CollectPlan
): void {
  const finished = finishedIn(markerText)
  for (const page of plan.pages) {
    const clash = finished.find(
      (done) => done.name === page.name && done.url !== page.url
    )
    if (clash)
      throw new UsageError(
        `${page.url} gets the name ${page.name}, which ${clash.url} already has in ${DONE_FILE}; collect one of them`
      )
  }
}

export interface InventoryEntry {
  path: string
  bytes: number
  sha256: string
}

/**
 * The marker to write once these targets are on disk, keeping what the
 * previous marker (its text, or null) already listed. `setAside` are the
 * pages that showed an install prompt; they are listed apart, with the line.
 */
export function doneMarker(
  finished: Array<Target>,
  files: Array<InventoryEntry>,
  finishedAt: string,
  previousMarkerText: string | null = null,
  setAside: Array<SetAside> = []
) {
  const earlier = finishedIn(previousMarkerText)
  const added = finished.filter(
    (target) => !earlier.some((done) => sameTarget(done, target))
  )
  const earlierAside = setAsideIn(previousMarkerText)
  const addedAside = setAside.filter(
    (target) => !earlierAside.some((done) => sameTarget(done, target))
  )
  return {
    finished_at: finishedAt,
    done: [...earlier, ...added],
    set_aside: [...earlierAside, ...addedAside],
    files,
  }
}

/** The repository's cache folder that holds one entry cache per slug. */
export const CACHE_ROOT = ".claude/cache/design-md"

// Windows paths compare without regard to case (drive letters above all).
const samePath = (a: string, b: string) =>
  process.platform === "win32" ? a.toLowerCase() === b.toLowerCase() : a === b

/**
 * The entry cache `cacheDir` names, resolved. `cacheDir` is resolved against
 * `cwd` first (`..` and relative parts included), and the result must be a
 * folder directly under `{repoRoot}/.claude/cache/design-md`. Anything else is
 * refused, so nothing reaches `services/` or `public/` before approval. The
 * CLIs pass the repository root they find from their own file, not the cwd.
 */
export function entryCache(
  cacheDir: string,
  repoRoot: string,
  cwd: string = process.cwd()
): string {
  const dir = resolve(cwd, cacheDir)
  if (!samePath(dirname(dir), resolve(repoRoot, CACHE_ROOT)))
    throw new Error(
      `--cache must be this repository's entry cache ${CACHE_ROOT}/{slug}, got ${cacheDir}`
    )
  return dir
}

/** The collection folder under an entry cache (see `entryCache`). */
export function collectDir(
  cacheDir: string,
  repoRoot: string,
  cwd: string = process.cwd()
): string {
  return join(entryCache(cacheDir, repoRoot, cwd), COLLECT_DIR)
}

/** Where one page at one width is written. */
export function recordFile(
  cacheDir: string,
  repoRoot: string,
  target: Pick<Target, "name" | "width">
): string {
  return join(
    collectDir(cacheDir, repoRoot),
    `${target.name}-${target.width}.json`
  )
}

export interface CollectArgs {
  /** The entry cache, resolved (see `entryCache`). */
  cacheDir: string
  plan: CollectPlan
}

/** Thrown for a call the collector cannot run; the CLI exits 2 on it. */
export class UsageError extends Error {}

/**
 * `--cache <entry cache> --urls <a,b> [--widths 375,1440]`. Every address must
 * be http(s), every width a positive integer. `repoRoot` is the repository
 * whose entry caches `--cache` may name.
 */
export function parseCollectArgs(
  argv: Array<string>,
  repoRoot: string
): CollectArgs {
  const values = new Map<string, string>()
  for (let i = 0; i < argv.length; i++) {
    const flag = defined(argv[i], `argument ${i}`)
    if (!["--cache", "--urls", "--widths"].includes(flag))
      throw new UsageError(`Unknown argument: ${flag}`)
    const value = argv.at(i + 1)
    if (value === undefined || value.startsWith("--"))
      throw new UsageError(`${flag} requires a value`)
    values.set(flag, value)
    i++
  }
  const given = values.get("--cache")
  const urls = values.get("--urls")
  if (given === undefined || urls === undefined)
    throw new UsageError("--cache and --urls are required")
  let cacheDir: string
  try {
    cacheDir = entryCache(given, repoRoot)
  } catch (error) {
    throw new UsageError((error as Error).message)
  }
  const list = urls
    .split(",")
    .map((url) => url.trim())
    .filter(Boolean)
  // Without this an empty list reads as "nothing left to collect" and exits 0.
  if (list.length === 0) throw new UsageError("--urls names no address")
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
  // Named twice, a width would open every page twice at it, and the marker
  // would list the same page at the same width twice.
  const twice = widths.find((w, i) => widths.indexOf(w) !== i)
  if (twice !== undefined) throw new UsageError(`--widths names ${twice} twice`)
  try {
    return { cacheDir, plan: planOf(list, widths) }
  } catch (error) {
    throw new UsageError((error as Error).message)
  }
}
