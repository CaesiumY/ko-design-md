// Board prep, value ledger: the list of values the board, the research digest
// and the colour table all read, one entry per value with its grade, layer,
// evidence ids and public address. Agents write it one layer each; this file
// merges their files and checks every entry against the evidence its ids name,
// so a value changed while copying it is caught.
//
// Evidence comes in two forms. Written straight from the screen collection,
// an id names one part of one record: `{record}/{part}`, the record being the
// collection file's stem (`{name}-{width}`) and the part one counted column
// (`color`, `bg`, `type`, ...), `body` (root size, body font and colours),
// `props` (custom properties) or `components.{role}`. Its text is that part's
// lines as the record has them. Written from the research's adopted table, an
// id is a cluster id and its text is the row's statement, value, evidence,
// original and the lenses' reasons. Only adopted rows count; a refuted or
// unverified row is no evidence.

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

/** The columns a screen record counts, each one evidence part. */
export const COUNTED_PARTS = [
  "color",
  "bg",
  "border",
  "type",
  "font",
  "radius",
  "shadow",
  "trans",
] as const

interface ScreenRecord {
  requested_url: string
  final_url?: string
  ok?: boolean
  collected?: Record<string, unknown> & {
    rootFontSize?: string
    bodyFont?: string
    bodyBg?: string
    bodyColor?: string
    props?: Record<string, string>
  }
  probe?: {
    components?: Record<
      string,
      Array<{ count: number; style: string; example: string; width?: number }>
    >
  }
}

const lines = (value: unknown): Array<string> =>
  Array.isArray(value) ? value.map(String) : []

/**
 * The evidence of screen records, one per part of each record. `file` is the
 * record's file stem. A record that did not open gives none.
 */
export function collectEvidence(
  records: Array<{ file: string; record: ScreenRecord }>
): Array<Evidence> {
  return records.flatMap(({ file, record }) => {
    const c = record.collected
    if (record.ok === false || c === undefined) return []
    const urls = [record.requested_url, record.final_url].filter(
      (u): u is string => typeof u === "string"
    )
    const part = (name: string, text: Array<string>): Evidence => ({
      id: `${file}/${name}`,
      kinds: ["관측"],
      text: text.join("\n"),
      urls,
    })
    const components = Object.entries(record.probe?.components ?? {}).map(
      ([role, groups]) =>
        part(
          `components.${role}`,
          groups.map((g) => `${g.count}\t${g.style}\t[${g.example}]`)
        )
    )
    return [
      ...COUNTED_PARTS.map((name) => part(name, lines(c[name]))),
      part("body", [
        `rootFontSize ${c.rootFontSize ?? ""}`,
        `bodyFont ${c.bodyFont ?? ""}`,
        `bodyBg ${c.bodyBg ?? ""}`,
        `bodyColor ${c.bodyColor ?? ""}`,
      ]),
      part(
        "props",
        Object.entries(c.props ?? {}).map(([k, v]) => `${k}: ${v}`)
      ),
      ...components,
    ]
  })
}

interface AdoptedRow {
  cluster_id: string
  status: string
  statement?: string
  value?: string
  kind?: string
  source_url?: string
  evidence?: string
  quote?: string
  original?: { statement?: string; value?: string; kind?: string }
  votes?: Record<string, { how_checked?: string; evidence?: string }>
}

/** The evidence of the research's adopted table: its adopted rows only. */
export function adoptedEvidence(table: {
  adopted: Array<AdoptedRow>
}): Array<Evidence> {
  return table.adopted
    .filter((row) => row.status === "채택" || row.status === "정정 채택")
    .map((row) => ({
      id: row.cluster_id,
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

const HEX = /#[0-9A-Fa-f]{6}(?![0-9A-Fa-f])/g
const SIZE = /(?<![\w.#-])-?\d+(?:\.\d+)?(?:px|rem|em|%)/g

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
      block(
        "ids",
        `${missing.join(", ")} name no evidence (a record part, or an adopted row)`
      )
    const named = ids.flatMap((id) => byId.get(id) ?? [])
    if (named.length === 0) continue

    const text = named.map((e) => e.text).join("\n")
    const upper = text.toUpperCase()
    for (const piece of carried(entry)) {
      for (const hex of piece.match(HEX) ?? [])
        if (!upper.includes(hex.toUpperCase()))
          block("color", `${hex} is not in the evidence of ${ids.join(", ")}`)
      for (const size of piece.match(SIZE) ?? [])
        if (!text.includes(size))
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
