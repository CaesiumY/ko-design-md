// What `pnpm compare:preview` decides without a browser: its arguments, which
// cut-off boxes are new, and the reference faults of a page.
// `scripts/compare-preview.ts` drives it.

import type { Theme } from "./contrast-report"

export const COMPARE_USAGE =
  "usage: pnpm compare:preview --slug <slug> [--base <commit>] [--selector <css>]..."

/**
 * Widths the four checked ones leave out, where a menu or a tab row can be cut
 * off while it fits at all four.
 */
export const IN_BETWEEN_WIDTHS: ReadonlyArray<number> = [
  320, 360, 390, 412, 430, 470, 500, 540, 600, 641, 680, 721, 800, 835, 901,
  1025, 1100, 1201,
]

export interface CompareArgs {
  slug: string
  /** Null: the commit this branch left `origin/main` at. */
  base: string | null
  selectors: Array<string>
}

export function parseCompareArgs(
  argv: ReadonlyArray<string>
): CompareArgs | { error: string } {
  const given: Record<string, Array<string>> = {
    "--slug": [],
    "--base": [],
    "--selector": [],
  }
  for (let i = 0; i < argv.length; i += 2) {
    const flag = argv[i] ?? ""
    const value = argv[i + 1]
    if (!Object.hasOwn(given, flag)) {
      return { error: `unknown argument: ${flag}` }
    }
    if (value === undefined || value.trim() === "" || value.startsWith("--")) {
      return { error: `${flag} requires a value` }
    }
    given[flag]?.push(value)
  }
  const [slug, ...otherSlugs] = given["--slug"] ?? []
  const [base = null, ...otherBases] = given["--base"] ?? []
  if (slug === undefined) return { error: "--slug is required" }
  if (otherSlugs.length > 0) return { error: "--slug takes one preview" }
  if (otherBases.length > 0) return { error: "--base takes one commit" }
  if (!/^[a-z0-9-]+$/.test(slug)) {
    return { error: `--slug ${slug} is not a slug` }
  }
  return { slug, base, selectors: [...new Set(given["--selector"])] }
}

/** A box that shows less than it holds, sideways. */
export interface Clip {
  /** The zone, the element and the start of its text. */
  key: string
  /** Its width, and the width its content needs. */
  shown: number
  needed: number
}

export interface ClipsAtWidth {
  width: number
  before: ReadonlyArray<Clip>
  after: ReadonlyArray<Clip>
}

/** The boxes cut off after and not before, one line each with its widths. */
export function clipsOnlyAfter(
  readings: ReadonlyArray<ClipsAtWidth>
): Array<string> {
  const found = new Map<string, Array<string>>()
  for (const { width, before, after } of readings) {
    const known = new Map<string, number>()
    for (const { key } of before) known.set(key, (known.get(key) ?? 0) + 1)
    for (const { key, shown, needed } of after) {
      const left = known.get(key) ?? 0
      if (left > 0) {
        known.set(key, left - 1)
        continue
      }
      const at = found.get(key) ?? []
      at.push(`${width}px (${needed} in ${shown})`)
      found.set(key, at)
    }
  }
  return [...found].map(([key, at]) => `${key} | ${at.join(", ")}`)
}

/** Runs inside the page, so it closes over nothing. */
export function readClips(): Array<Clip> {
  return Array.from(document.querySelectorAll("main *"))
    .filter(
      (el) =>
        // A box one pixel wide is text kept for screen readers only.
        el.clientWidth > 1 &&
        el.scrollWidth > el.clientWidth + 1 &&
        getComputedStyle(el).overflowX !== "visible"
    )
    .map((el) => {
      const zone = el.closest("[data-pv-zone]")?.getAttribute("data-pv-zone")
      const classes = (el.getAttribute("class") ?? "").trim().split(/\s+/)
      const text = el.textContent.trim().replace(/\s+/g, " ")
      return {
        key: `${zone || "outside the zones"} ${[el.tagName.toLowerCase(), ...classes].filter(Boolean).join(".")} "${text.slice(0, 18)}"`,
        shown: el.clientWidth,
        needed: el.scrollWidth,
      }
    })
}

export interface ReferenceFaults {
  duplicateIds: Array<string>
  /** Each `<use>` that draws nothing: its `href` and its zone. */
  brokenUses: Array<string>
}

/**
 * Runs inside the page, so it closes over nothing. A `<use>` that points into
 * another file is not judged.
 */
export function readReferenceFaults(): ReferenceFaults {
  const seen = new Set<string>()
  const repeated = new Set<string>()
  for (const { id } of Array.from(document.querySelectorAll("[id]"))) {
    if (id !== "" && seen.has(id)) repeated.add(id)
    seen.add(id)
  }
  const resolves = (href: string): boolean => {
    if (!href.startsWith("#")) return true
    const id = href.slice(1)
    if (seen.has(id)) return true
    try {
      return seen.has(decodeURIComponent(id))
    } catch {
      return false
    }
  }
  const brokenUses: Array<string> = []
  for (const use of Array.from(document.querySelectorAll("use"))) {
    const href = use.getAttribute("href") ?? use.getAttribute("xlink:href")
    if (href && resolves(href)) continue
    const zone = use.closest("[data-pv-zone]")?.getAttribute("data-pv-zone")
    brokenUses.push(`${href || "(no href)"} (${zone || "outside the zones"})`)
  }
  return { duplicateIds: [...repeated], brokenUses }
}

/** One screen of the comparison, as its picture and its messages name it. */
export function screenName(width: number, theme: Theme): string {
  return `${width}-${theme}`
}
