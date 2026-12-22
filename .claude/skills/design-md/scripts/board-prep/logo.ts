// Board prep, logo candidates: when the user answered 후보 찾기, the logo is
// picked with the other decisions at board approval and placed only after
// it. The collection saves the files a page offers as its icon or logo under
// the entry cache, the logo angle reads them, and the built board's decision
// table carries a `logo` decision whose options name those files.

import { createHash } from "node:crypto"
import type { Choice } from "./approval"

/** The folder of collected logo candidates, under the entry cache. */
export const LOGO_DIR = "board-prep/logo"
/** Every collected candidate, with the address it came from. */
export const LOGO_INDEX = `${LOGO_DIR}/index.json`
/** Present when the logo is picked at approval instead of at Stage 4a. */
export const LOGO_DEFERRED = `${LOGO_DIR}/deferred.json`
/** The id of the logo decision in `board-brief/decisions.json`. */
export const LOGO_DECISION = "logo"

export interface LogoCandidate {
  /** Cache-relative, forward-slash path under `LOGO_DIR`. */
  file: string
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v)

/**
 * What keeps the decision candidates' text from carrying the logo pick: no
 * `logo` decision, or an option that names no collected candidate. One line
 * each; empty when the table can carry it.
 */
export function checkLogoDecision(
  decisionsText: string,
  candidates: Array<LogoCandidate>
): Array<string> {
  let json: unknown
  try {
    json = JSON.parse(decisionsText)
  } catch {
    return ["decisions.json is not JSON"]
  }
  const list =
    isRecord(json) && Array.isArray(json.decisions) ? json.decisions : []
  const logo = list.find((d) => isRecord(d) && d.id === LOGO_DECISION)
  if (!isRecord(logo))
    return [
      `the logo is picked at approval, but decisions.json has no "${LOGO_DECISION}" decision`,
    ]
  const files = new Set(candidates.map((c) => c.file))
  const out: Array<string> = []
  const options = Array.isArray(logo.options) ? logo.options : []
  for (const o of options.filter(isRecord))
    if (typeof o.file !== "string" || !files.has(o.file))
      out.push(
        `logo option ${String(o.key)}: file "${String(o.file)}" is not a collected candidate (${LOGO_INDEX})`
      )
  return out
}

/**
 * The cache-relative file of the logo option the approval chose, or null when
 * the decision table carries no logo decision (the logo was given at intake).
 */
export function pickedLogoFile(
  decisionsText: string,
  choices: Array<Choice>
): string | null {
  const json: unknown = JSON.parse(decisionsText)
  const list =
    isRecord(json) && Array.isArray(json.decisions) ? json.decisions : []
  const logo = list.find((d) => isRecord(d) && d.id === LOGO_DECISION)
  const key = choices.find((c) => c.id === LOGO_DECISION)?.key
  if (!isRecord(logo) || key === undefined) return null
  const options = Array.isArray(logo.options) ? logo.options : []
  const chosen = options.find((o) => isRecord(o) && o.key === key)
  return isRecord(chosen) && typeof chosen.file === "string"
    ? chosen.file
    : null
}

/** What the browser reads off a page for logo candidates, unresolved. */
export interface PageLogos {
  /** Every `<link>` whose rel names an icon, as written. */
  links: Array<{ rel: string; href: string }>
  /** The web app manifest's href, if the page links one. */
  manifest: string | null
  /** `<img>` sources the page marks as its logo. */
  images: Array<string>
}

export type LogoKind =
  | "icon"
  | "apple-touch-icon"
  | "mask-icon"
  | "manifest"
  | "manifest-icon"
  | "page-logo"

export interface LogoAddress {
  kind: LogoKind
  url: string
}

function resolved(href: string, base: string): string | null {
  try {
    const url = new URL(href, base)
    return url.protocol === "https:" || url.protocol === "http:"
      ? url.href
      : null
  } catch {
    return null
  }
}

function linkKind(rel: string): LogoKind | null {
  const words = rel.toLowerCase().split(/\s+/)
  if (words.includes("apple-touch-icon")) return "apple-touch-icon"
  if (words.includes("mask-icon")) return "mask-icon"
  if (words.includes("icon")) return "icon"
  return null
}

/**
 * The addresses to fetch for one page's logo candidates, resolved against the
 * page, web addresses only, each once in the page's order.
 */
export function logoAddresses(
  read: PageLogos,
  pageUrl: string
): Array<LogoAddress> {
  const out: Array<LogoAddress> = []
  const add = (kind: LogoKind | null, href: string) => {
    const url = kind === null ? null : resolved(href, pageUrl)
    if (kind !== null && url !== null && !out.some((a) => a.url === url))
      out.push({ kind, url })
  }
  for (const link of read.links) add(linkKind(link.rel), link.href)
  if (read.manifest !== null) add("manifest", read.manifest)
  for (const src of read.images) add("page-logo", src)
  return out
}

/** The icons a web app manifest lists, against the manifest's address. */
export function manifestAddresses(
  text: string,
  manifestUrl: string
): Array<LogoAddress> {
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    return []
  }
  const icons = isRecord(json) && Array.isArray(json.icons) ? json.icons : []
  return icons.flatMap((icon) => {
    const url =
      isRecord(icon) && typeof icon.src === "string"
        ? resolved(icon.src, manifestUrl)
        : null
    return url === null ? [] : [{ kind: "manifest-icon" as const, url }]
  })
}

const startsWith = (bytes: Uint8Array, at: number, ...want: Array<number>) =>
  want.every((b, i) => bytes[at + i] === b)

// The formats kept: the catalog's own (svg, webp, avif) and the two it takes
// by a container change with pixels unchanged (png, and an ico's largest
// frame). A jpeg or gif would need re-encoding, so it is not a candidate.
function formatOf(bytes: Uint8Array): string | null {
  if (startsWith(bytes, 0, 0x89, 0x50, 0x4e, 0x47)) return "png"
  if (startsWith(bytes, 0, 0, 0, 1, 0)) return "ico"
  if (
    startsWith(bytes, 0, 0x52, 0x49, 0x46, 0x46) &&
    startsWith(bytes, 8, 0x57, 0x45, 0x42, 0x50)
  )
    return "webp"
  if (startsWith(bytes, 4, 0x66, 0x74, 0x79, 0x70, 0x61, 0x76, 0x69, 0x66))
    return "avif"
  const head = new TextDecoder().decode(bytes.slice(0, 1024)).trimStart()
  if (/^(?:<\?xml[^>]*>\s*)?(?:<!--[\s\S]*?-->\s*)*<svg[\s>]/i.test(head))
    return "svg"
  return null
}

/**
 * The cache-relative file a fetched candidate is saved as, named by its kind
 * and its bytes, or null when its format is not kept.
 */
export function candidateFile(
  kind: LogoKind,
  bytes: Uint8Array
): string | null {
  const ext = formatOf(bytes)
  if (ext === null) return null
  const hash = createHash("sha256").update(bytes).digest("hex").slice(0, 12)
  return `${LOGO_DIR}/${kind}-${hash}.${ext}`
}

export interface LogoIndexRow extends LogoCandidate {
  kind: LogoKind
  /** The address the file was fetched from. */
  url: string
  /** The collected page that offered it. */
  page: string
}

/** The candidates an index's text lists; none when it is missing or broken. */
export function readLogoIndex(text: string | null): Array<LogoIndexRow> {
  if (text === null) return []
  try {
    const json: unknown = JSON.parse(text)
    return isRecord(json) && Array.isArray(json.candidates)
      ? (json.candidates as Array<LogoIndexRow>)
      : []
  } catch {
    return []
  }
}

/** The index's text with new rows added, one row per file. */
export function addToIndex(
  text: string | null,
  rows: Array<LogoIndexRow>
): string {
  const candidates = readLogoIndex(text)
  for (const row of rows)
    if (!candidates.some((c) => c.file === row.file)) candidates.push(row)
  return `${JSON.stringify({ candidates }, null, 2)}\n`
}
