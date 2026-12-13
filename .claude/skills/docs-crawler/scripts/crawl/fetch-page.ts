// Page fetching: static fetch with retry, shared-browser Playwright fallback,
// robots.txt parsing.

import { spawnSync } from "node:child_process"
import type { Browser } from "playwright"

const FETCH_TIMEOUT_MS = 20_000
const RENDER_NAV_TIMEOUT_MS = 30_000
// After navigation, how long to wait for a client-rendered SPA to fill in.
const RENDER_SETTLE_MS = 15_000
const MAX_RETRIES = 2

export interface RobotsRules {
  /** `Allow` path patterns of the `*` user-agent group. */
  allow: Array<string>
  /** `Disallow` path patterns of the `*` user-agent group. */
  disallow: Array<string>
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/** Fetch a page over plain HTTP with bounded retries. Throws on final failure. */
export async function fetchStatic(
  url: string,
  userAgent: string
): Promise<string> {
  let lastError: unknown
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { "user-agent": userAgent },
        redirect: "follow",
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return await res.text()
    } catch (error) {
      lastError = error
      if (attempt < MAX_RETRIES) await delay(500 * (attempt + 1))
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new Error(`fetch failed: ${String(lastError)}`)
}

// One browser is shared across the whole crawl — launching Chromium per page
// would be far too slow for a site where every page needs rendering.
let browserPromise: Promise<Browser> | null = null

/** The command that installs the browser this file launches. */
export const BROWSER_INSTALL_COMMAND = "pnpm exec playwright install chromium"

/** Thrown by `launchInstalledBrowser` when Chromium will not start. */
export class BrowserMissingError extends Error {
  constructor(cause: unknown) {
    // The first line of what the launch said tells an installed browser that
    // will not start (a missing system library) from one that is not there.
    const reason = (cause instanceof Error ? cause.message : String(cause))
      .split(/\r?\n/)
      .map((line) => line.trim())
      .find((line) => line !== "")
    super(
      `Chromium is not installed or will not start${reason ? ` (${reason})` : ""}. Install it with: ${BROWSER_INSTALL_COMMAND}`,
      { cause }
    )
    this.name = "BrowserMissingError"
  }
}

/**
 * Launch the installed Chromium and never install one. Other callers (the
 * board-prep screen collector) use this so a missing browser stops them with
 * the install command instead of a silent ~150MB download.
 */
export async function launchInstalledBrowser(): Promise<Browser> {
  const { chromium } = await import("playwright")
  try {
    return await chromium.launch()
  } catch (error) {
    throw new BrowserMissingError(error)
  }
}

// The crawler alone installs on demand: try the installed browser first, and
// only when that fails run the one-time install.
async function launchBrowser(): Promise<Browser> {
  const { chromium } = await import("playwright")
  try {
    return await launchInstalledBrowser()
  } catch {
    console.log(
      "[crawl] Chromium not installed — running 'playwright install chromium' (one-time, ~150MB)..."
    )
    const result = spawnSync(
      "npx",
      ["--yes", "playwright", "install", "chromium"],
      { stdio: "inherit", shell: process.platform === "win32" }
    )
    if (result.status !== 0) {
      throw new Error(
        `Chromium install failed — run '${BROWSER_INSTALL_COMMAND}' manually`
      )
    }
    return await chromium.launch()
  }
}

function getBrowser(): Promise<Browser> {
  if (!browserPromise) browserPromise = launchBrowser()
  return browserPromise
}

/** Close the shared browser. Safe to call even if one was never launched. */
export async function closeBrowser(): Promise<void> {
  const pending = browserPromise
  browserPromise = null
  if (!pending) return
  const browser = await pending.catch(() => null)
  if (browser) await browser.close()
}

/**
 * Fetch a page through a headless browser so client-rendered content is
 * present.
 *
 * Navigation waits for `domcontentloaded` rather than `networkidle`: many
 * sites never go network-idle (analytics, polling, sockets), which would make
 * every page hit the timeout. Instead, after navigation we poll for the body
 * to actually fill with text — and if it never does, we still return whatever
 * rendered rather than failing the page.
 */
export async function fetchRendered(
  url: string,
  userAgent: string
): Promise<string> {
  const browser = await getBrowser()
  const context = await browser.newContext({ userAgent })
  try {
    const page = await context.newPage()
    await page.goto(url, {
      waitUntil: "domcontentloaded",
      timeout: RENDER_NAV_TIMEOUT_MS,
    })
    await page
      .waitForFunction(
        () => {
          // An XML or SVG page, or one the parser has not reached <body> in, has a null body.
          const body = document.body as HTMLElement | null
          return body !== null && body.innerText.trim().length > 500
        },
        { timeout: RENDER_SETTLE_MS }
      )
      .catch(() => {
        // Content never crossed the threshold — proceed with what rendered.
      })
    return await page.content()
  } finally {
    await context.close()
  }
}

/**
 * Parse robots.txt, collecting the `Allow` and `Disallow` rules of the groups
 * that name the `*` user-agent. Consecutive `User-agent` lines name one group.
 * Groups that name only other agents are not read, this crawler's own name
 * included, and neither is `Crawl-delay`.
 */
export function parseRobots(text: string): RobotsRules {
  const allow: Array<string> = []
  const disallow: Array<string> = []
  let appliesToAll = false
  let lastWasAgent = false
  for (const rawLine of text.split(/\r?\n/)) {
    // User-agent lines name one group only while nothing stands between
    // them: a blank line or any other record (Crawl-delay, Sitemap, a key not
    // known here) ends the run. A comment line does not.
    if (!rawLine.trim()) {
      lastWasAgent = false
      continue
    }
    const line = rawLine.replace(/#.*$/, "").trim()
    if (!line) continue
    const idx = line.indexOf(":")
    if (idx === -1) continue
    const key = line.slice(0, idx).trim().toLowerCase()
    const value = line.slice(idx + 1).trim()
    if (key === "user-agent") {
      appliesToAll = (lastWasAgent && appliesToAll) || value === "*"
      lastWasAgent = true
      continue
    }
    lastWasAgent = false
    if (key !== "allow" && key !== "disallow") continue
    if (!appliesToAll || !value) continue
    if (key === "allow") allow.push(value)
    else disallow.push(value)
  }
  return { allow, disallow }
}

const upperHex = (text: string) =>
  text.replace(/%[0-9a-f]{2}/gi, (hex) => hex.toUpperCase())

/** The bytes `text` stands for once its percent escapes are undone. */
const escapedBytes = (text: string) =>
  Buffer.from(text, "utf8")
    .toString("latin1")
    .replace(/%([0-9a-f]{2})/gi, (_, hex: string) =>
      String.fromCharCode(Number.parseInt(hex, 16))
    )

/**
 * A rule written the way an address comes out of `new URL`, so the two
 * compare equal however the rule's author wrote it: the same parser encodes
 * both (non-ASCII, the space, quotes and the like). The parser's form is
 * taken only when encoding is all it did, which is when the rule and the
 * result stand for the same bytes. A rule it would turn into another path
 * (a "." or ".." segment however spelled, a backslash, no leading slash, two
 * of them) is compared as written.
 */
function ruleForm(rule: string): string {
  try {
    const parsed = new URL(rule, "https://robots.invalid")
    // The parser drops a "?" with nothing after it; the rule meant it.
    const query =
      parsed.search === "" && rule.includes("?") ? "?" : parsed.search
    const encoded = parsed.pathname + query
    if (escapedBytes(encoded) === escapedBytes(rule)) return upperHex(encoded)
  } catch {
    // Not an address the parser reads: compared as written.
  }
  return upperHex(rule)
}

/**
 * True when a robots.txt path pattern matches the start of `target`: `*` is
 * any run of characters and a trailing `$` is the end. The pieces between
 * the stars are found in order, each at its first place; a pattern comes from
 * someone else's file, so it is not turned into a regular expression.
 */
function robotsMatch(rule: string, target: string): boolean {
  const anchored = rule.endsWith("$")
  const pieces = (anchored ? rule.slice(0, -1) : rule).split("*")
  // `split` always returns at least one piece.
  const [head, ...rest] = pieces
  if (head === undefined) throw new Error("a robots pattern split into nothing")
  if (!target.startsWith(head)) return false
  let at = head.length
  if (pieces.length === 1) return !anchored || at === target.length
  for (const piece of pieces.slice(1, -1)) {
    const found = target.indexOf(piece, at)
    if (found === -1) return false
    at = found + piece.length
  }
  const last = rest[rest.length - 1]
  if (last === undefined) throw new Error("a robots pattern has no last piece")
  return anchored
    ? target.length - last.length >= at && target.endsWith(last)
    : target.includes(last, at)
}

/**
 * True when the robots rules do not block `url`. The rules are matched
 * against the path and query; the longest matching rule decides, its length
 * counted in that encoded form, and `Allow` wins a tie.
 */
export function isAllowed(url: string, rules: RobotsRules): boolean {
  let target: string
  try {
    const parsed = new URL(url)
    target = upperHex(parsed.pathname + parsed.search)
  } catch {
    return true
  }
  const longest = (patterns: Array<string>) =>
    patterns
      .map(ruleForm)
      .filter((rule) => robotsMatch(rule, target))
      .reduce((length, rule) => Math.max(length, rule.length), -1)
  return longest(rules.allow) >= longest(rules.disallow)
}

/** Fetch and parse a site's robots.txt; missing/unreachable means no rules. */
export async function fetchRobots(
  origin: string,
  userAgent: string
): Promise<RobotsRules> {
  try {
    const res = await fetch(`${origin}/robots.txt`, {
      headers: { "user-agent": userAgent },
      signal: AbortSignal.timeout(10_000),
    })
    if (!res.ok) return { allow: [], disallow: [] }
    return parseRobots(await res.text())
  } catch {
    return { allow: [], disallow: [] }
  }
}
