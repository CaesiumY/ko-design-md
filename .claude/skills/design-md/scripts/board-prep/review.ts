// Board prep, board review: what the review workflow takes in. The work splits
// by the board in hand, not by a list written into the workflow: the source
// axis one agent per layer of the value ledger, the value and screen axes a
// few boards per agent, the policy axis one agent. What the review came to is
// counted here too, never by an agent.

import { JSDOM } from "jsdom"
import { screenCaptures } from "./board-list"
import type { BoardList } from "./board-list"

/** Boards one value or screen agent reads: two is what one agent reads well. */
export const REVIEW_GROUP_SIZE = 2

// The kinds the policy axis reads closely: the decisions and the logo, the
// two places a choice the user makes can break catalog policy.
const POLICY_KINDS = ["decisions", "logo"]
// The kinds that carry counts and the decision list the value axis recounts.
const SUMMARY_KINDS = ["main", "decisions"]

export interface SourcePart {
  /** The ledger layer this agent re-reads at its sources. */
  k: string
  keys: Array<string>
  /** The entries' public addresses, each once, in ledger order. */
  sources: Array<string>
}

export interface ReviewShards {
  source_parts: Array<SourcePart>
  value_groups: Array<Array<string>>
  visual_groups: Array<Array<string>>
  policy_boards: Array<string>
  summary_boards: Array<string>
  screen_boards: Array<string>
  /** Each screen board's page, captured; relative to the entry cache. */
  screen_captures: Record<string, Array<string>>
  interactive_boards: Array<string>
  /** Whether the policy agent runs. */
  policy: boolean
  /** Agents the round runs, the merging agent left out. */
  agents: number
}

interface LedgerLike {
  entries: Array<{ key: string; layer: string; source_url?: string }>
}

/**
 * The findings left from before that an agent of this round confirms as fixed
 * or leaves, by the agent's axis and what it looks at.
 */
export interface RecheckLists {
  /** By ledger layer. */
  source: Record<string, Array<string>>
  /** By artboard, as are the visual ones. */
  value: Record<string, Array<string>>
  policy: Array<string>
  visual: Record<string, Array<string>>
  /** Blocking ones on no artboard that none of these agents looks at. */
  rest: Array<string>
}

/**
 * What a review after a round of fixes looks at: what the fixes touched, and
 * what an agent of the review before failed on.
 */
export interface ReviewScope {
  /** The artboards just fixed and those a failed agent had. */
  boards: Array<string>
  /**
   * The ledger keys that changed, those the fixed boards show and those on a
   * layer a failed agent had.
   */
  keys: Array<string>
  /**
   * The decisions changed, one is missing, a policy finding blocks or the policy
   * agent failed.
   */
  policy: boolean
}

/**
 * The review workflow's work lists, from the board list, the ledger and the
 * collection marker's text (null when there is none). Without a scope the
 * review looks at everything, as the first round does.
 */
export function reviewShards(
  list: BoardList,
  ledger: LedgerLike,
  markerText: string | null,
  scope: ReviewScope | null = null
): ReviewShards {
  const parts = new Map<string, SourcePart>()
  for (const entry of ledger.entries) {
    if (scope !== null && !scope.keys.includes(entry.key)) continue
    const part = parts.get(entry.layer) ?? {
      k: entry.layer,
      keys: [],
      sources: [],
    }
    part.keys.push(entry.key)
    if (entry.source_url && !part.sources.includes(entry.source_url))
      part.sources.push(entry.source_url)
    parts.set(entry.layer, part)
  }
  const every = list.rows.flatMap((row) => row.boards).sort((a, b) => a.n - b.n)
  const boards = every.filter((b) => scope?.boards.includes(b.name) ?? true)
  const names = boards.map((board) => board.name)
  const groups: Array<Array<string>> = []
  for (let i = 0; i < names.length; i += REVIEW_GROUP_SIZE)
    groups.push(names.slice(i, i + REVIEW_GROUP_SIZE))
  const ofKind = (kinds: Array<string>) =>
    boards.filter((board) => kinds.includes(board.kind)).map((b) => b.name)
  const source_parts = [...parts.values()]
  const policy = scope?.policy ?? true
  return {
    source_parts,
    value_groups: groups,
    visual_groups: groups.map((group) => [...group]),
    // The policy agent reads the decisions and the logo, fixed or not.
    policy_boards: every
      .filter((board) => POLICY_KINDS.includes(board.kind))
      .map((board) => board.name),
    summary_boards: ofKind(SUMMARY_KINDS),
    screen_boards: ofKind(["screen"]),
    screen_captures: Object.fromEntries(
      boards.flatMap((board) => {
        const captures = screenCaptures(board, markerText)
        return captures ? [[board.name, captures]] : []
      })
    ),
    interactive_boards: boards
      .filter((b) => b.kind === "components" || b.is_interactive === true)
      .map((b) => b.name),
    policy,
    agents: source_parts.length + groups.length * 2 + (policy ? 1 : 0),
  }
}

type Severity = "block" | "warn" | "note"

/** What one agent of the review answered, before findings are grouped. */
export interface ReviewPart {
  axis: number
  /** The layer, the boards or `policy`: what this agent took. */
  part: string
  /** The agent gave no answer, so nothing below is there. */
  failed: boolean
  checked?: number
  confirmed?: number
  not_measured?: Array<string>
  findings?: Array<{ id: string; severity: Severity }> | null
  /** How many choices the policy agent ruled on; no other part has it. */
  rulings?: number
  /** Findings left from before that this agent saw fixed, by id. */
  settled?: Array<string>
}

export interface AxisCount {
  axis: number
  name: string
  pass: boolean
  checked: number
  confirmed: number
  blocks: number
  warns: number
  notes: number
  not_measured: Array<string>
}

export interface RoundCounts {
  totals: { findings: number; block: number; warn: number; note: number }
  /**
   * The axes the round ran. Left out when the file has no `parts`, as in a
   * user's round.
   */
  axes?: Array<AxisCount>
}

/** An agent of the review by what it took, as the work list names it. */
export type PartName = Pick<ReviewPart, "axis" | "part">

interface CountedRound {
  by_board: Record<string, Array<{ severity: Severity }>>
  other_owners: Array<{ severity: Severity }>
  policy_decisions?: Array<{ same_as_decisions_json: boolean }>
  parts?: Array<ReviewPart> | null
}

const POLICY_AXIS = 3
const AXIS_NAMES = new Map([
  [1, "원자료 대조"],
  [2, "값 정본 대조"],
  [POLICY_AXIS, "정책 대조"],
  [4, "화면 품질"],
])

/**
 * The totals of a round's grouped findings and the outcome of each axis. An
 * axis counts what its own agents found, so a finding two axes made is one in
 * the totals and one in each axis. What was not measured does not pass: the
 * parts are a copy the merging agent made, so a `listed` one that is missing
 * and one without its findings count as failed. An axis `listed` leaves out
 * did not run. The policy axis fails when the file does not hold as many
 * rulings as its agent made. A finding left out of a part, or a severity, a
 * ruling or a number copied wrong, can go unseen.
 */
export function countRound(
  round: CountedRound,
  listed: Array<PartName> | null = null
): RoundCounts {
  const count = (list: Array<{ severity: Severity }>, severity: Severity) =>
    list.filter((f) => f.severity === severity).length
  const grouped = [
    ...Object.values(round.by_board).flat(),
    ...round.other_owners,
  ]
  const totals = {
    findings: grouped.length,
    block: count(grouped, "block"),
    warn: count(grouped, "warn"),
    note: count(grouped, "note"),
  }
  if (!Array.isArray(round.parts)) return { totals }
  const parts = answeredParts(round.parts, listed ?? [])
  const rulings = round.policy_decisions ?? []
  const sum = (numbers: Array<number | undefined>) =>
    numbers.reduce<number>((total, n) => total + (n ?? 0), 0)
  const axes = [...AXIS_NAMES].flatMap(([axis, name]): Array<AxisCount> => {
    const own = parts.filter((part) => part.axis === axis)
    if (listed !== null && own.length === 0) return []
    const findings = own.flatMap((part) => part.findings ?? [])
    const blocks = count(findings, "block")
    const measured = own.length > 0 && own.every((part) => !part.failed)
    const agreed =
      axis !== POLICY_AXIS ||
      (own.every((part) => part.rulings === rulings.length) &&
        rulings.every((d) => d.same_as_decisions_json))
    return [
      {
        axis,
        name,
        pass: blocks === 0 && measured && agreed,
        checked: sum(own.map((part) => part.checked)),
        confirmed: sum(own.map((part) => part.confirmed)),
        blocks,
        warns: count(findings, "warn"),
        notes: count(findings, "note"),
        not_measured:
          own.length === 0
            ? ["갈래 결과 없음"]
            : own.flatMap((part) =>
                part.failed
                  ? [`${part.part}: 갈래 실패`]
                  : (part.not_measured ?? [])
              ),
      },
    ]
  })
  return { totals, axes }
}

// The parts with one that lost its findings, or that `listed` has and the
// file lacks, as failed.
function answeredParts(
  given: Array<ReviewPart>,
  listed: Array<PartName>
): Array<ReviewPart> {
  const parts = given.map((part) =>
    Array.isArray(part.findings) ? part : { ...part, failed: true }
  )
  for (const { axis, part } of listed)
    if (!parts.some((p) => p.axis === axis && p.part === part))
      parts.push({ axis, part, failed: true })
  return parts
}

/** The agents of a round that gave no answer; none when it has no `parts`. */
export const failedParts = (
  round: { parts?: Array<ReviewPart> },
  listed: Array<PartName>
): Array<PartName> =>
  Array.isArray(round.parts)
    ? answeredParts(round.parts, listed)
        .filter((part) => part.failed)
        .map(({ axis, part }) => ({ axis, part }))
    : []

/** Every agent a round's work lists name. */
export const listedParts = (
  shards: Pick<
    ReviewShards,
    "source_parts" | "value_groups" | "visual_groups" | "policy"
  >
): Array<PartName> => [
  ...shards.source_parts.map(({ k }) => ({ axis: 1, part: k })),
  ...shards.value_groups.map((g) => ({ axis: 2, part: g.join("+") })),
  ...(shards.policy !== false ? [{ axis: POLICY_AXIS, part: "policy" }] : []),
  ...shards.visual_groups.map((g) => ({ axis: 4, part: g.join("+") })),
]

// A hex colour: three or six digits, not part of a longer word.
const HEX = /#(?:[0-9a-f]{6}|[0-9a-f]{3})(?![0-9a-z])/gi
// The boxes the artboard format draws one value in. A value's marker pill
// ((가정)) sits in the same box, so the box decides whether it is marked.
const CARD = "article, li, tr, figure, [data-card]"
const MARK = "(가정)"
// Where the board's own styles, its runtime and its logic live: no value
// shown to the reader is written there, save the logic's computed styles.
export const SKIP = new Set(["HELMET", "STYLE", "SCRIPT", "TEMPLATE"])

/** `#abc` and `#AABBCC` as `#AABBCC`. */
export function normalHex(hex: string): string {
  const digits = hex.slice(1).toUpperCase()
  return `#${digits.length === 3 ? [...digits].map((d) => d + d).join("") : digits}`
}

export interface LooseValue {
  value: string
  /** The card's heading, or `renderVals` for the board's logic. */
  where: string
  /** The card carries the (가정) pill, so the value is drawn on purpose. */
  marked: boolean
}

interface LedgerValues {
  entries: Array<{ key: string; value: string; props?: Record<string, string> }>
}

/**
 * The ledger keys an artboard names and the colours on it the ledger does
 * not hold, its decoration colours left out. Each colour is listed once per
 * card, in board order.
 */
export function boardValues(
  html: string,
  ledger: LedgerValues,
  decoration: Array<string>
): { keys: Array<string>; not_in_ledger: Array<LooseValue> } {
  const known = new Set(decoration.map(normalHex))
  for (const entry of ledger.entries)
    for (const text of [entry.value, ...Object.values(entry.props ?? {})])
      for (const m of text.matchAll(HEX)) known.add(normalHex(m[0]))
  const { document, NodeFilter } = new JSDOM(html).window
  const found: Array<LooseValue> = []
  const add = (text: string, where: string, marked: boolean) => {
    for (const m of text.matchAll(HEX)) {
      const value = normalHex(m[0])
      if (known.has(value)) continue
      if (found.some((f) => f.value === value && f.where === where)) continue
      found.push({ value, where, marked })
    }
  }
  const skipped = (el: Element | null): boolean => {
    for (let at = el; at; at = at.parentElement)
      if (SKIP.has(at.tagName.toUpperCase())) return true
    return false
  }
  const cardOf = (el: Element) => {
    const card = el.closest(CARD)
    if (card === null) return { where: "", marked: false }
    const heading = card.querySelector("h1, h2, h3, h4, h5, h6")
    const where = (heading ?? card).textContent.trim().slice(0, 80)
    return { where, marked: card.textContent.includes(MARK) }
  }
  let boardText = ""
  const walker = document.createTreeWalker(
    document.body,
    NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT
  )
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.nodeType === node.TEXT_NODE) {
      const parent = node.parentElement
      if (parent === null || skipped(parent)) continue
      const text = node.textContent ?? ""
      boardText += ` ${text}`
      const { where, marked } = cardOf(parent)
      add(text, where, marked)
    } else {
      const el = node as Element
      if (skipped(el)) continue
      const style = el.getAttribute("style")
      if (style !== null) {
        const { where, marked } = cardOf(el)
        add(style, where, marked)
      }
    }
  }
  // The board's data (renderVals) carries values and keys the markup shows
  // through `{{ … }}`.
  for (const script of document.querySelectorAll('script[type="text/x-dc"]')) {
    add(script.textContent, "renderVals", false)
    boardText += ` ${script.textContent}`
  }
  const ledgerKeys = new Set(ledger.entries.map((entry) => entry.key))
  // A key can hold Korean. A word that is no key is tried without the marks it
  // ends in (the full stop of a sentence), then as the ASCII names in it, since
  // a Korean particle can follow a key with no space between.
  const words = (boardText.match(/[\p{L}\p{N}_.-]+/gu) ?? []).flatMap((word) =>
    ledgerKeys.has(word)
      ? [word]
      : [word.replace(/[.-]+$/, ""), ...(word.match(/[\w.-]+/g) ?? [])]
  )
  const keys = [...new Set(words.filter((word) => ledgerKeys.has(word)))]
  return { keys, not_in_ledger: found }
}

/**
 * The board's decoration colours: every hex in the brief's section (3), from
 * the heading that names "(3)" to the next heading that names "(4)". Null
 * when the brief has no such heading.
 */
export function decorationColours(brief: string): Array<string> | null {
  const lines = brief.split("\n")
  const heading = (line: string, n: string) =>
    /^#{1,6}\s/.test(line) && line.includes(`(${n})`)
  const start = lines.findIndex((line) => heading(line, "3"))
  if (start < 0) return null
  const after = lines.slice(start + 1)
  const end = after.findIndex((line) => heading(line, "4"))
  const section = (end < 0 ? after : after.slice(0, end)).join("\n")
  return [...new Set([...section.matchAll(HEX)].map((m) => normalHex(m[0])))]
}
