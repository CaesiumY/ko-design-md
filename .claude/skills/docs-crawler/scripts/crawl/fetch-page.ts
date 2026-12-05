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
    super(
      `Chromium is not installed or will not start. Install it with: ${BROWSER_INSTALL_COMMAND}`,
      { cause }
    )
    this.name = "BrowserMissingError"
  }
}

/**
 * Launch the installed Chromium and never install one. Other callers (the
 * board-prep screen collector, #790) use this so a missing browser stops them
 * with the install command instead of a silent ~150MB download.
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
        () =>
          document.body !== null && document.body.innerText.trim().length > 500,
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
    if (key !== "allow" && key !== "disallow") continue
    lastWasAgent = false
    if (!appliesToAll || !value) continue
    if (key === "allow") allow.push(value)
    else disallow.push(value)
  }
  return { allow, disallow }
}

/** A robots.txt path pattern: `*` is any run of characters, a trailing `$` the end. */
function robotsPattern(rule: string): RegExp {
  const anchored = rule.endsWith("$")
  const body = anchored ? rule.slice(0, -1) : rule
  const source = body
    .split("*")
    .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join(".*")
  return new RegExp(`^${source}${anchored ? "$" : ""}`)
}

/**
 * True when the robots rules do not block `url`. The rules are matched
 * against the path and query; the longest matching rule decides, and `Allow`
 * wins a tie. Percent-encoding is compared as written.
 */
export function isAllowed(url: string, rules: RobotsRules): boolean {
  let target: string
  try {
    const parsed = new URL(url)
    target = parsed.pathname + parsed.search
  } catch {
    return true
  }
  const longest = (patterns: Array<string>) =>
    patterns
      .filter((rule) => robotsPattern(rule).test(target))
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
