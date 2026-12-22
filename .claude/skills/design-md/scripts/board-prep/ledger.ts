// Board prep, value ledger: the list of values the board, the research digest
// and the colour table all read, one entry per value with its grade, layer,
// evidence ids and public address. Agents write it one layer each; this file
// merges their files and checks every entry against the evidence its ids name,
// so a value changed while copying it is caught.
//
// The evidence is the research's adoption tables: an id is a cluster id (with
// `round-{n}/` in front from the second round on, since each round numbers its
// clusters afresh) and its text is the row's statement, value, evidence,
// original and the lenses' reasons. Only adopted rows count; a refuted or
// unverified row is no evidence.

import { tableCarries } from "../oklch-table/table"
import { roundFolder } from "./research"

/** The four grades a value carries, fixed by the spec. */
export const GRADES = ["발행", "관측", "스크린샷 판독", "미확인"] as const
export type Grade = (typeof GRADES)[number]

export interface LedgerEntry {
  key: string
  section: string
  label: string
  value: string
  props?: Record<string, string>
  detail?: string
  grade: string
  layer: string
  usage: string
  count?: string
  ids: Array<string>
  source_url: string
}

export interface Evidence {
  id: string
  /** The grades the evidence can give: what kind of reading it is. */
  kinds: Array<string>
  text: string
  /** The public addresses the evidence was read from. */
  urls: Array<string>
}

/**
 * An entry as an agent wrote it: read from JSON, so any field may be missing.
 * The check says which.
 */
export type WrittenEntry = Partial<LedgerEntry>

export interface Finding {
  key: string
  rule: "key" | "grade" | "source_url" | "ids" | "color" | "size" | "label"
  message: string
}

interface AdoptedRow {
  cluster_id: string
  status: string
  layer?: string
  statement?: string
  value?: string
  kind?: string
  source_url?: string
  evidence?: string
  quote?: string
  original?: { statement?: string; value?: string; kind?: string }
  votes?: Record<string, { how_checked?: string; evidence?: string }>
}

const adoptedRows = (table: { adopted: Array<AdoptedRow> }) =>
  table.adopted.filter(
    (row) => row.status === "채택" || row.status === "정정 채택"
  )

/**
 * A layer name made file-safe: one layer agent writes `layer-{name}.json`.
 * Letters and digits of any script stay, so 웹 and 앱 are two names.
 */
export const layerName = (layer: string) =>
  layer
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "") || "layer"

/**
 * What the layer agents may cite: the adopted rows of every round's table,
 * and the ids of each layer, in the order the layers first appear.
 */
export function ledgerSources(
  tables: Array<{ round: number; table: { adopted: Array<AdoptedRow> } }>
): {
  evidence: Array<Evidence>
  layers: Array<{ name: string; ids: Array<string> }>
} {
  const evidence: Array<Evidence> = []
  const layers = new Map<string, Array<string>>()
  // Two layers whose file names would be one (Web and web) get two names.
  const names = new Map<string, string>()
  const nameOf = (layer: string) => {
    const known = names.get(layer)
    if (known !== undefined) return known
    const base = layerName(layer)
    let name = base
    for (let n = 2; [...names.values()].includes(name); n++)
      name = `${base}-${n}`
    names.set(layer, name)
    return name
  }
  for (const { round, table } of tables) {
    const prefix = round > 1 ? `${roundFolder(round)}/` : ""
    const found = adoptedEvidence(table, prefix)
    adoptedRows(table).forEach((row, i) => {
      const name = nameOf(row.layer ?? "")
      const id = found[i]?.id ?? ""
      layers.set(name, [...(layers.get(name) ?? []), id])
    })
    evidence.push(...found)
  }
  return {
    evidence,
    layers: [...layers].map(([name, ids]) => ({ name, ids })),
  }
}

/** The evidence of one adoption table: its adopted rows only. */
export function adoptedEvidence(
  table: { adopted: Array<AdoptedRow> },
  prefix = ""
): Array<Evidence> {
  return adoptedRows(table).map((row) => ({
    id: `${prefix}${row.cluster_id}`,
    kinds: [row.kind, row.original?.kind].filter(
      (k): k is string => typeof k === "string"
    ),
    text: [
      row.statement,
      row.value,
      row.evidence,
      row.quote,
      row.original?.statement,
      row.original?.value,
      ...Object.values(row.votes ?? {}).flatMap((v) => [
        v.how_checked,
        v.evidence,
      ]),
    ]
      .filter((t): t is string => typeof t === "string")
      .join("\n"),
    urls: row.source_url ? [row.source_url] : [],
  }))
}

/** A six-digit hex colour, not the start of a longer one. */
export const HEX = /#[0-9A-Fa-f]{6}(?![0-9A-Fa-f])/g
/** A length in px, rem, em or %, not the tail of a longer word. */
export const SIZE = /(?<![\w.#-])-?\d+(?:\.\d+)?(?:px|rem|em|%)/g

// The colour forms the check reads. A hex is `#rgb`, `#rgba`, `#rrggbb` or
// `#rrggbbaa` standing on its own (not in a word, a character reference such
// as `&#123;` or a name such as `#add-to-cart`), with the research files'
// opacity tail `@0.5` or `@50%` when one follows.
const HEX_FORM =
  /(?<![0-9A-Za-z_&])#([0-9A-Fa-f]{8}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{4}|[0-9A-Fa-f]{3})(?![0-9A-Za-z_]|-[0-9A-Za-z_])(?:@((?:\d*\.)?\d+%?)(?![0-9A-Za-z%]|\.\d))?/g
// A `#` and a run of hex digits standing as a hex would, of a length no colour
// has: a digit dropped or added while copying. One or two decimal digits are
// left alone, as they number things (`단계 #1`).
const HEX_RUN =
  /(?<![0-9A-Za-z_&])#([0-9A-Fa-f]+)(?![0-9A-Za-z_]|-[0-9A-Za-z_])/g
const isMisshapenHex = (digits: string) =>
  ![3, 4, 6, 8].includes(digits.length) && !/^\d{1,2}$/.test(digits)
const READABLE_CALLS = "rgba?|hsla?|hwb|lab|lch|oklab|oklch|color"
// A colour function with plain arguments: no var(), calc() or other call.
const COLOUR_CALL = new RegExp(
  String.raw`\b(?:${READABLE_CALLS})\([^()]*\)`,
  "gi"
)
// Any colour function, read or not: what is left after the readable calls
// mixes, picks or computes a colour, so its value is not in its text.
const ANY_COLOUR_CALL = new RegExp(
  String.raw`\b(?:${READABLE_CALLS}|color-mix|light-dark|device-cmyk|contrast-color)\(`,
  "gi"
)
// A web address is removed first: its fragment (`#add`) is also a hex.
const ADDRESS = /https?:\/\/[^\s<>()[\]"'`|]+/g

// A hex in one spelling: short forms written out, upper case, the opacity
// tail as a number (`50%` and `.5` are both `0.5`).
function hexSpelling(digits: string, tail: string | undefined): string {
  const long = digits.length <= 4 ? digits.replace(/./g, "$&$&") : digits
  const hex = `#${long.toUpperCase()}`
  if (tail === undefined) return hex
  const alpha = tail.endsWith("%")
    ? Number(tail.slice(0, -1)) / 100
    : Number(tail)
  return `${hex}@${alpha}`
}

// A colour function in one spelling: lower case, one space between
// arguments, none around brackets, commas and the alpha slash.
const callSpelling = (call: string) =>
  call
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/\s*([(),/])\s*/g, "$1")

// The call that starts at `start`, up to its closing bracket (or the end).
function callAt(text: string, start: number): string {
  let depth = 0
  for (let i = text.indexOf("(", start); i < text.length; i++) {
    if (text[i] === "(") depth++
    else if (text[i] === ")" && --depth === 0) return text.slice(start, i + 1)
  }
  return text.slice(start)
}

/**
 * The colours a text writes, each as written and in one spelling, the colour
 * functions whose value cannot be read from their text, and the hexes whose
 * digit count no colour has.
 */
export function colourForms(text: string): {
  colours: Array<{ written: string; spelling: string }>
  unreadable: Array<string>
  misshapen: Array<string>
} {
  const clean = text.replace(ADDRESS, " ")
  const colours: Array<{ written: string; spelling: string }> = []
  const unreadable: Array<string> = []
  const misshapen = [...clean.matchAll(HEX_RUN)]
    .filter((m) => isMisshapenHex(m[1] ?? ""))
    .map((m) => m[0])
  for (const m of clean.matchAll(HEX_FORM))
    colours.push({ written: m[0], spelling: hexSpelling(m[1] ?? "", m[2]) })
  for (const [call] of clean.matchAll(COLOUR_CALL)) {
    // Relative colour syntax computes from another colour.
    if (/\bfrom\b/i.test(call)) unreadable.push(call)
    else colours.push({ written: call, spelling: callSpelling(call) })
  }
  const rest = clean.replace(COLOUR_CALL, (call) => " ".repeat(call.length))
  for (const m of rest.matchAll(ANY_COLOUR_CALL))
    unreadable.push(callAt(clean, m.index))
  return { colours, unreadable, misshapen }
}

// A role is something the brand names; an observed value has only the place
// it was seen (a class, a screen), so a role on it is a guess.
const ROLE =
  /primary|secondary|accent|brand|대표\s*색|강조\s*색|주\s*색|브랜드\s*색|메인\s*컬러|포인트\s*컬러/i

// Not a public address: not http(s), or a host on this machine or network.
function isPublic(url: string): boolean {
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return false
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return false
  const host = parsed.hostname.toLowerCase()
  return !(
    host === "localhost" ||
    host.endsWith(".local") ||
    host.endsWith(".localhost") ||
    /^(?:127\.|10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.|0\.)/.test(host) ||
    host === "[::1]" ||
    !host.includes(".")
  )
}

const carried = (entry: WrittenEntry) =>
  [entry.value, entry.detail, ...Object.values(entry.props ?? {})].filter(
    (t): t is string => typeof t === "string"
  )

/**
 * Checks merged entries against the evidence. A block keeps the ledger from
 * being written; a warning is reported and kept.
 */
export function checkLedger(
  entries: Array<WrittenEntry>,
  evidence: Array<Evidence>
): { blocks: Array<Finding>; warns: Array<Finding> } {
  const blocks: Array<Finding> = []
  const warns: Array<Finding> = []
  const byId = new Map(evidence.map((e) => [e.id, e]))
  const seen = new Set<string>()
  for (const entry of entries) {
    const key = entry.key ?? ""
    const block = (rule: Finding["rule"], message: string) =>
      blocks.push({ key, rule, message })
    const warn = (rule: Finding["rule"], message: string) =>
      warns.push({ key, rule, message })

    if (key.trim() === "") block("key", "an entry has no key")
    else if (seen.has(key)) block("key", `${key} is used twice`)
    seen.add(key)
    if (!GRADES.some((grade) => grade === entry.grade))
      block("grade", `grade ${entry.grade} is not one of ${GRADES.join(", ")}`)
    if (!isPublic(entry.source_url ?? ""))
      block("source_url", `${entry.source_url} is not a public address`)
    const ids = entry.ids ?? []
    if (ids.length === 0) block("ids", "no evidence id")
    const missing = ids.filter((id) => !byId.has(id))
    if (missing.length > 0)
      block("ids", `${missing.join(", ")} name no adopted row of the research`)
    const named = ids.flatMap((id) => byId.get(id) ?? [])
    if (named.length === 0) continue

    const text = named.map((e) => e.text).join("\n")
    const known = new Set(colourForms(text).colours.map((c) => c.spelling))
    const knownSizes = new Set(text.match(SIZE) ?? [])
    for (const piece of carried(entry)) {
      const { colours, unreadable, misshapen } = colourForms(piece)
      for (const hex of misshapen)
        block(
          "color",
          `${hex} has ${hex.length - 1} hex digits, and a hex colour has 3, 4, 6 ` +
            "or 8; copy the colour from the evidence again"
        )
      for (const { written, spelling } of colours)
        if (!tableCarries(written))
          block(
            "color",
            `${written}: the colour table cannot carry this colour form, so the ` +
              "draft could not use it; write the colour as the evidence writes it " +
              "in a form the table carries: a hex, rgb(), hsl(), oklab(), oklch() " +
              "or color(srgb …) of plain numbers in range"
          )
        else if (!known.has(spelling))
          block(
            "color",
            `${written} is not in the evidence of ${ids.join(", ")}`
          )
      for (const call of unreadable)
        block(
          "color",
          `${call}: the check cannot check this colour form against the evidence; ` +
            "write the colour as the evidence writes it, as a hex or a colour " +
            "function of plain numbers"
        )
      for (const size of piece.match(SIZE) ?? [])
        if (!knownSizes.has(size))
          warn("size", `${size} is not in the evidence of ${ids.join(", ")}`)
    }

    const kinds = named.flatMap((e) => e.kinds)
    if (entry.grade === "발행" && !kinds.includes("발행"))
      warn("grade", "graded 발행, but no evidence it names is published")
    else if (
      entry.grade !== "발행" &&
      entry.grade !== "미확인" &&
      kinds.length > 0 &&
      kinds.every((k) => k === "발행")
    )
      warn("grade", `graded ${entry.grade}, but all its evidence is published`)
    if (entry.grade === "관측" && ROLE.test(entry.label ?? ""))
      warn("label", `an observed value is labelled with a role: ${entry.label}`)
  }
  return { blocks, warns }
}

const countBy = (values: Array<string>) => {
  const counts: Record<string, number> = {}
  for (const v of values) counts[v] = (counts[v] ?? 0) + 1
  return counts
}

/** The layer files merged into one ledger, each entry tagged with its file. */
export function mergeLedger(
  files: Array<{ file: string; entries: Array<WrittenEntry> }>
) {
  const entries = files.flatMap(({ file, entries: written }) =>
    written.map((e) => ({ ...e, file }))
  )
  const hex = new Set(
    entries.flatMap((e) =>
      carried(e).flatMap((t) =>
        (t.match(HEX) ?? []).map((h) => h.toUpperCase())
      )
    )
  )
  return {
    totals: {
      entries: entries.length,
      by_file: countBy(entries.map((e) => e.file)),
      by_grade: countBy(entries.map((e) => e.grade ?? "")),
      by_section: countBy(entries.map((e) => e.section ?? "")),
    },
    all_hex: [...hex].sort(),
    entries,
  }
}
