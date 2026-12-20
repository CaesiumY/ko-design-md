// Board prep, board revision: what runs between a review round and the next.
// Each finding is first held against what it names (the board it quotes,
// the value ledger, the files it cites), so a misread finding never changes
// a right value. The kept findings then pick what gets fixed.

import { JSDOM } from "jsdom"
import { normalHex } from "./review"
import type { ListedBoard } from "./board-list"

export interface ReviewFinding {
  id: string
  ids?: Array<string>
  /** 1 to 4 for the review axes, several when merged, `user` for the user. */
  axis: number | Array<number> | "user"
  board: string
  severity: "block" | "warn" | "note"
  where: string
  problem: string
  evidence: string
  fix: string
  fix_owner: string
  conflict?: unknown
}

/** A review round file (`board-review-{n}.json`), the parts read here. */
export interface ReviewRound {
  round: number
  /** `user` when the user's corrections made the round, not a review. */
  from?: "user"
  by_board: Record<string, Array<ReviewFinding>>
  other_owners: Array<ReviewFinding>
  missing_decisions?: Array<string>
}

interface LedgerLike {
  entries: Array<{
    key: string
    label?: string
    value?: string
    props?: Record<string, string>
    detail?: string
    usage?: string
    grade?: string
    source_url?: string
  }>
}

export interface CheckSources {
  /** Every artboard's html, by name. */
  boards: Record<string, string>
  ledger: LedgerLike
  /** Every file in the entry cache, relative to it. */
  files: Array<string>
}

export interface Dropped {
  finding: ReviewFinding
  reasons: Array<string>
}

const norm = (text: string) => text.replace(/\s+/g, " ").trim()

const boardText = (html: string) => {
  const { document } = new JSDOM(html).window
  return `${document.body.textContent} ${html}`
}

const HEX = /#(?:[0-9a-f]{6}|[0-9a-f]{3})(?![0-9a-z])/gi
const SIZE = /\d+(?:\.\d+)?(?:px|rem|em|%)/g
// A file an agent cites: a name with an extension the cache holds.
const FILE_EXT = "png|jpe?g|gif|webp|svg|json|css|html?|txt|md"
const FILE = new RegExp(
  `[\\w-]+(?:\\.[\\w-]+)*\\.(?:${FILE_EXT})(?![\\w])`,
  "gi"
)
const ENDS_AS_FILE = new RegExp(`\\.(?:${FILE_EXT})$`, "i")
// A dotted name not inside a path or a longer name.
const DOTTED = /(?<![\w./-])[a-z][\w-]*(?:\.(?:[\w-]+|\*))+/gi
// `field='text'`, the way a reviewer quotes a ledger entry.
const QUOTED = /([\w.-]+)\s*=\s*['"‘“]([^'"’”]*)['"’”]/g
const FIELDS = ["label", "value", "detail", "usage", "grade", "source_url"]

/** The values a phrase names: colours as `#AABBCC`, sizes as written. */
const valuesIn = (text: string) => [
  ...[...text.matchAll(HEX)].map((m) => normalHex(m[0])),
  ...[...text.matchAll(SIZE)].map((m) => m[0]),
]

const ledgerText = (ledger: LedgerLike) =>
  ledger.entries
    .map((e) =>
      [
        e.key,
        e.label,
        e.value,
        ...Object.values(e.props ?? {}),
        e.detail,
        e.usage,
      ].join(" ")
    )
    .join(" ")

// Whether one ` / `-separated piece of a where is in the text: word for word,
// or, for a place described rather than quoted, every value it names.
const placed = (piece: string, text: string, upper: string) => {
  if (text.includes(piece)) return true
  const values = valuesIn(piece)
  return (
    values.length > 0 &&
    values.every((v) => (v.startsWith("#") ? upper : text).includes(v))
  )
}

/** Every finding of a round, the board lists first, in file order. */
export const roundFindings = (round: ReviewRound): Array<ReviewFinding> => [
  ...Object.values(round.by_board).flat(),
  ...round.other_owners,
]

/**
 * The round's findings, kept or set aside. A finding is set aside when what
 * it says it saw is not there: its where (a phrase from the board, word for
 * word) is on no board it could mean, it names a ledger key the ledger
 * lacks, it quotes a ledger field with words the field does not hold, or it
 * cites a file the cache does not have. Findings of a round the user's
 * corrections made are all kept.
 */
export function checkFindings(
  round: ReviewRound,
  sources: CheckSources
): { kept: Array<ReviewFinding>; dropped: Array<Dropped> } {
  const texts = new Map(
    Object.entries(sources.boards).map(([name, html]) => [
      name,
      norm(boardText(html)),
    ])
  )
  const everywhere = norm(
    [...texts.values(), ledgerText(sources.ledger)].join(" ")
  )
  const entries = new Map(sources.ledger.entries.map((e) => [e.key, e]))
  const heads = new Set(sources.ledger.entries.map((e) => e.key.split(".")[0]))
  const keys = [...entries.keys()]
  const isKey = (name: string) =>
    entries.has(name) || keys.some((k) => k.startsWith(`${name}.`))
  const files = new Set(sources.files.map((f) => f.split("/").at(-1)))
  const kept: Array<ReviewFinding> = []
  const dropped: Array<Dropped> = []
  for (const finding of roundFindings(round)) {
    if (round.from === "user" || finding.axis === "user") {
      kept.push(finding)
      continue
    }
    const reasons: Array<string> = []
    const target = texts.get(finding.board) ?? everywhere
    const upper = target.toUpperCase()
    const pieces = finding.where
      .split(/\s+\/\s+/)
      .map(norm)
      .filter(Boolean)
    if (pieces.length > 0 && !pieces.some((p) => placed(p, target, upper)))
      reasons.push(
        `where 의 구절이 ${texts.has(finding.board) ? finding.board : "어느 장에도, 값 정본에도"} 없다: ${finding.where}`
      )
    const seen = `${finding.where} ${finding.evidence}`
    const named = [...seen.matchAll(DOTTED)]
      .map((m) => m[0].replace(/\.\*$/, ""))
      .filter((n) => heads.has(n.split(".")[0]) && !ENDS_AS_FILE.test(n))
    for (const name of new Set(named))
      if (!isKey(name)) reasons.push(`값 정본에 없는 key 를 든다: ${name}`)
    for (const m of finding.evidence.matchAll(QUOTED)) {
      const [field, prop] = (m[1] ?? "").split(".", 2)
      if (!(FIELDS.includes(field ?? "") || field === "props")) continue
      const before = finding.evidence.slice(0, m.index)
      const key = [...before.matchAll(DOTTED)]
        .map((k) => k[0])
        .filter((k) => entries.has(k))
        .at(-1)
      const entry = key === undefined ? undefined : entries.get(key)
      if (entry === undefined) continue
      const quoted = norm(m[2] ?? "")
      const held =
        field === "props"
          ? prop === undefined
            ? Object.values(entry.props ?? {})
            : [entry.props?.[prop] ?? ""]
          : [String(entry[field as keyof typeof entry] ?? "")]
      if (!held.some((h) => norm(h).includes(quoted)))
        reasons.push(`값 정본의 ${key} ${m[1]} 에 그 글이 없다: ${quoted}`)
    }
    for (const m of finding.evidence.matchAll(FILE))
      if (!files.has(m[0]))
        reasons.push(`근거로 든 파일이 캐시에 없다: ${m[0]}`)
    if (reasons.length > 0) dropped.push({ finding, reasons })
    else kept.push(finding)
  }
  return { kept, dropped }
}

// Who fixes a finding the ledger fix takes: a wrong ledger value, or a
// research claim the value came from.
const LEDGER_OWNERS = ["tokens", "research"]
const POLICY_AXIS = 3
// The kinds that carry the decisions: the decision board and the main board
// that sums them up.
const DECISION_KINDS = ["decisions", "main"]

const onAxis = (finding: ReviewFinding, axis: number) =>
  Array.isArray(finding.axis)
    ? finding.axis.includes(axis)
    : finding.axis === axis

/**
 * The kept findings the ledger fix and the decision fix take, by id. The
 * decisions are also fixed when the review named a missing decision; that
 * list stands as `missing_decisions`. Empty lists mean no fix runs.
 */
export function valueTargets(
  round: ReviewRound,
  kept: Array<ReviewFinding>
): { ledger: Array<string>; decisions: Array<string> } {
  const decisions = kept.filter((f) => onAxis(f, POLICY_AXIS)).map((f) => f.id)
  if ((round.missing_decisions ?? []).length > 0)
    decisions.push("missing_decisions")
  return {
    ledger: kept
      .filter((f) => LEDGER_OWNERS.includes(f.fix_owner))
      .map((f) => f.id),
    decisions,
  }
}

/** Ledger keys the fix changed, with the fields, as `changed-keys` files. */
export interface ChangedKeys {
  changed: Array<{ key: string; f: Array<string> }>
}

// The fields a board shows. A new evidence id changes no shown value.
const SHOWN = [
  "label",
  "value",
  "props",
  "detail",
  "usage",
  "grade",
  "source_url",
]

/** What the ledger fix changed: keys added, removed, or with shown fields changed. */
export function changedKeys(
  before: LedgerLike,
  after: LedgerLike
): ChangedKeys {
  const old = new Map(before.entries.map((e) => [e.key, e]))
  const now = new Map(after.entries.map((e) => [e.key, e]))
  const changed: ChangedKeys["changed"] = []
  for (const [key, entry] of now) {
    const was = old.get(key)
    if (was === undefined) {
      changed.push({ key, f: ["added"] })
      continue
    }
    const f = SHOWN.filter(
      (field) =>
        JSON.stringify(was[field as keyof typeof was] ?? null) !==
        JSON.stringify(entry[field as keyof typeof entry] ?? null)
    )
    if (f.length > 0) changed.push({ key, f })
  }
  for (const key of old.keys())
    if (!now.has(key)) changed.push({ key, f: ["removed"] })
  return { changed }
}

interface DecisionsLike {
  decisions: Array<{ id: string }>
}

/** Decision ids the decision fix changed, added or removed, in file order. */
export function changedDecisions(
  before: DecisionsLike,
  after: DecisionsLike
): Array<string> {
  const old = new Map(before.decisions.map((d) => [d.id, JSON.stringify(d)]))
  const ids = after.decisions
    .filter((d) => old.get(d.id) !== JSON.stringify(d))
    .map((d) => d.id)
  const now = new Set(after.decisions.map((d) => d.id))
  return [...ids, ...[...old.keys()].filter((id) => !now.has(id))]
}

export interface BoardTarget {
  name: string
  n: number
  title: string
  tier: string
  /** The kept findings on this board, by id. */
  findings: Array<string>
  /** Ledger keys this board shows that the ledger fix changed. */
  changed_keys: Array<string>
  /** The board carries the decisions and the decision fix changed them. */
  decisions_changed: boolean
}

/**
 * The artboards to fix, in board order: those a kept finding is on, those
 * showing a ledger key the fix changed, and, when the decisions changed, the
 * boards that carry them. A board with none of these is left as it is; one
 * that shows a changed value is fixed though no finding is on it, or the
 * next review would find it and spend one of the rounds.
 */
export function boardTargets(input: {
  boards: Array<ListedBoard>
  kept: Array<ReviewFinding>
  /** Per board, the ledger keys it names (`board-values.json`). */
  boardKeys: Record<string, Array<string>>
  changed: ChangedKeys
  decisionsChanged: boolean
}): Array<BoardTarget> {
  const changed = new Set(input.changed.changed.map((c) => c.key))
  return [...input.boards]
    .sort((a, b) => a.n - b.n)
    .map((board) => ({
      name: board.name,
      n: board.n,
      title: board.title,
      tier: board.tier,
      findings: input.kept
        .filter((f) => f.board === board.name)
        .map((f) => f.id),
      changed_keys: (input.boardKeys[board.name] ?? []).filter((k) =>
        changed.has(k)
      ),
      decisions_changed:
        input.decisionsChanged && DECISION_KINDS.includes(board.kind),
    }))
    .filter(
      (t) =>
        t.findings.length > 0 ||
        t.changed_keys.length > 0 ||
        t.decisions_changed
    )
}

/**
 * Reviews that may run before the user is asked whether to go on: the count
 * the earlier onboarding needed to clear its blocking findings by hand.
 */
export const MAX_ROUNDS = 3

/** One round as its files show it. */
export interface RoundState {
  round: number
  /** The user's corrections made the round, not a review. */
  user: boolean
  /** Blocking findings kept after the check, null before the check. */
  blocks: number | null
  /** The value fixes are over. */
  valuesFixed: boolean
  /** The boards to fix are picked. */
  boardsPicked: boolean
  /** The board fixes are over. */
  fixed: boolean
  /** The user said 한 바퀴 더 for this round. */
  more: boolean
}

export type Step = {
  step:
    | "review"
    | "check"
    | "fix-values"
    | "pick-boards"
    | "fix-boards"
    | "clean"
    | "ask"
  round: number
}

/**
 * What to do next, from the rounds' files. The last round decides: once its
 * check keeps no blocking finding the loop is over; after MAX_ROUNDS reviews
 * since the start or the user's last corrections the user is asked first.
 */
export function nextStep(rounds: Array<RoundState>): Step {
  const sorted = [...rounds].sort((a, b) => a.round - b.round)
  const last = sorted.at(-1)
  if (last === undefined) return { step: "review", round: 1 }
  const round = last.round
  if (last.blocks === null) return { step: "check", round }
  if (last.blocks === 0) return { step: "clean", round }
  if (last.fixed) return { step: "review", round: round + 1 }
  if (last.boardsPicked) return { step: "fix-boards", round }
  if (last.valuesFixed) return { step: "pick-boards", round }
  const lastUser = sorted.map((r) => r.user).lastIndexOf(true)
  const since = sorted.slice(lastUser + 1)
  if (since.length >= MAX_ROUNDS && !last.more) return { step: "ask", round }
  return { step: "fix-values", round }
}
