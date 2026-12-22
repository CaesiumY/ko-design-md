// Board prep, the check after research: once the value ledger is written and
// before any board is drawn, four facts that would make the board misleading
// are looked for. Any of them is shown to the user with one question,
// continue or stop; none of them, and the run goes on without asking.
//
// Pure, so the rules run on the reference inputs without a cache; the command
// that reads the cache and keeps the answer is `../after-research.ts`.

import { MAX_FOLLOW_UPS } from "./rounds"
import type { LedgerEntry } from "./ledger"

/** How many of the most counted colours on the screens count as the top. */
export const TOP_COLOURS = 10
/** Fewer opened pages than this is a fact to show. */
export const MIN_PAGES = 2

export interface Surprise {
  rule: "published-colour" | "few-pages" | "no-publication" | "gaps-left"
  message: string
}

/** A screen record as the collector writes it; any field may be missing. */
export interface CheckedRecord {
  requested_url?: string
  ok?: boolean
  collected?: Record<string, unknown>
}

// The counted columns that hold colours. A line is `{count}\t{value}\t[{example}]`
// and a border's value is `{colour} {width}`.
const COLOUR_PARTS = ["color", "bg", "border"] as const
const HEX = /^#[0-9A-Fa-f]{6}/
// A colour drawn with no opacity (`#000000@0`) is not seen on the screen.
const INVISIBLE = /@0(?:\.0+)?(?![.\d])/

/** Every opened record's colours, summed across records, most counted first. */
export function countedColours(
  records: Array<CheckedRecord>
): Array<{ hex: string; count: number }> {
  const totals = new Map<string, number>()
  for (const record of records) {
    if (record.ok === false || record.collected === undefined) continue
    for (const part of COLOUR_PARTS) {
      const lines = record.collected[part]
      if (!Array.isArray(lines)) continue
      for (const line of lines) {
        const [count, value = ""] = String(line).split("\t")
        const hex = HEX.exec(value)?.[0]?.toUpperCase()
        if (hex === undefined || INVISIBLE.test(value)) continue
        totals.set(hex, (totals.get(hex) ?? 0) + (Number(count) || 0))
      }
    }
  }
  return [...totals]
    .map(([hex, count]) => ({ hex, count }))
    .sort((a, b) => b.count - a.count || (a.hex < b.hex ? -1 : 1))
}

// A role is a name the brand gives its main colour; the ledger keeps the
// brand's own words in the label and usage.
const MAIN =
  /primary|brand|main|대표\s*색|주\s*색|브랜드\s*색|메인\s*컬러|메인\s*색/i

/**
 * The brand's representative published colour: the published colour entry
 * the brand names as its main one, else the first published colour entry.
 */
function representative(
  entries: Array<Partial<LedgerEntry>>
): { entry: Partial<LedgerEntry>; hex: string } | undefined {
  const published = entries.flatMap((entry) => {
    const hex = HEX.exec(entry.value ?? "")?.[0]?.toUpperCase()
    return entry.grade === "발행" && entry.section === "color" && hex
      ? [{ entry, hex }]
      : []
  })
  return (
    published.find(({ entry }) =>
      MAIN.test(`${entry.label ?? ""} ${entry.usage ?? ""}`)
    ) ?? published[0]
  )
}

/** The facts to show before the board, in a fixed order; none to go on. */
export function findSurprises(input: {
  entries: Array<Partial<LedgerEntry>>
  records: Array<CheckedRecord>
  /** Tasks the gap check named after the last follow-up round allowed. */
  left?: Array<{ id?: string; focus?: string }>
}): Array<Surprise> {
  const found: Array<Surprise> = []
  const opened = input.records.filter(
    (r) => r.ok !== false && r.collected !== undefined
  )
  const main = representative(input.entries)
  if (main !== undefined && opened.length > 0) {
    const counted = countedColours(opened)
    const top = counted.slice(0, TOP_COLOURS)
    if (!top.some((c) => c.hex === main.hex)) {
      const rank = counted.findIndex((c) => c.hex === main.hex)
      const seen = counted[rank]
      const where =
        seen === undefined
          ? "화면에서 한 번도 세지 않았다"
          : `화면에서 센 색 가운데 ${rank + 1}번째(${seen.count}회)다`
      found.push({
        rule: "published-colour",
        message: `브랜드가 발행한 대표색 ${main.hex}(${main.entry.label ?? main.entry.key ?? ""})는 ${where}. 위쪽 ${TOP_COLOURS}색 안에 없다.`,
      })
    }
  }
  const pages = new Set(opened.map((r) => r.requested_url ?? ""))
  if (pages.size < MIN_PAGES)
    found.push({
      rule: "few-pages",
      message: `열린 화면이 ${pages.size}개로 ${MIN_PAGES}개 미만이다. 화면에서 센 값이 그만큼의 화면에서만 나왔다.`,
    })
  if (!input.entries.some((e) => e.grade === "발행"))
    found.push({
      rule: "no-publication",
      message:
        "값 정본에 발행 등급의 값이 하나도 없다. 보드의 값은 모두 화면에서 잰 것이다.",
    })
  const left = input.left ?? []
  if (left.length > 0)
    found.push({
      rule: "gaps-left",
      message: `후속 라운드를 한도(${MAX_FOLLOW_UPS}회)까지 돌고도 빈 곳 점검이 일감 ${left.length}개를 남겼다: ${left
        .map((t) => `${t.id ?? ""}(${t.focus ?? ""})`)
        .join(", ")}.`,
    })
  return found
}

export const ANSWERS = ["계속", "그만"] as const
export type Answer = (typeof ANSWERS)[number]

/** What the cache keeps: the facts found once, and the user's answer. */
export interface KeptQuestion {
  surprises: Array<Surprise>
  answer: Answer | null
}

function read(text: string | null): KeptQuestion | null {
  if (text === null) return null
  try {
    const kept = JSON.parse(text) as Partial<KeptQuestion>
    if (!Array.isArray(kept.surprises)) return null
    const answer = ANSWERS.find((a) => a === kept.answer) ?? null
    return { surprises: kept.surprises, answer }
  } catch {
    return null
  }
}

/**
 * What a call does with the kept file's text (or null). The facts are found
 * once and kept, so a call after 그만 asks the same question, not one found
 * again from a cache that may have changed since.
 */
export function nextStep(
  text: string | null
):
  | { step: "find" }
  | { step: "go-on" }
  | { step: "ask"; surprises: Array<Surprise> } {
  const kept = read(text)
  if (kept === null) return { step: "find" }
  if (kept.surprises.length === 0 || kept.answer === "계속")
    return { step: "go-on" }
  return { step: "ask", surprises: kept.surprises }
}

/** The kept file's text with the user's answer written in. */
export function withAnswer(text: string | null, answer: string): string {
  const kept = read(text)
  if (kept === null) throw new Error("no question is kept; run the check first")
  const given = ANSWERS.find((a) => a === answer)
  if (given === undefined)
    throw new Error(`the answer is 계속 or 그만, not ${answer}`)
  return `${JSON.stringify({ ...kept, answer: given }, null, 2)}\n`
}
