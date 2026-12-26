// Board prep, board revision: what runs between a review round and the next.
// Each finding is first held against what it names (the board it quotes,
// the value ledger, the files it cites), so a misread finding never changes
// a right value. The kept findings then pick what gets fixed.

import { JSDOM } from "jsdom"
import { normalHex } from "./review"
import type { ListedBoard } from "./board-list"
import type {
  RecheckLists,
  ReviewPart,
  ReviewScope,
  RoundCounts,
} from "./review"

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
export interface ReviewRound extends Partial<RoundCounts> {
  round: number
  /** `user` when the user's corrections made the round, not a review. */
  from?: "user"
  by_board: Record<string, Array<ReviewFinding>>
  other_owners: Array<ReviewFinding>
  policy_decisions?: Array<{ same_as_decisions_json: boolean }>
  missing_decisions?: Array<string>
  /** Each review agent's answer, what `axes` is counted from. */
  parts?: Array<ReviewPart>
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

// Korean can be stored composed or decomposed; names are compared composed.
const nfc = (text: string) => text.normalize("NFC")
const norm = (text: string) => text.replace(/\s+/g, " ").trim()

const boardText = (html: string) => {
  const { document } = new JSDOM(html).window
  return `${document.body.textContent} ${html}`
}

const HEX = /#(?:[0-9a-f]{6}|[0-9a-f]{3})(?![0-9a-z])/gi
const SIZE = /\d+(?:\.\d+)?(?:px|rem|em|%)/g
// The extensions a file in the cache has, in either case letter by letter:
// one reader of them holds the name before it to its case.
const FILE_EXT = "png|jpe?g|gif|webp|svg|json|css|html?|txt|md".replace(
  /[a-z]/g,
  (c) => `[${c}${c.toUpperCase()}]`
)
// Key and file names can hold Korean, and a particle can follow a name with no
// space between, so a word is held against the known names before it is taken
// as a name of its own.
const HANGUL = "\\p{Script=Hangul}"
const HAS_HANGUL = new RegExp(HANGUL, "u")
const NAME = `[\\w${HANGUL}-]`
// A dotted name not inside a path or a longer name. An ASCII name can start
// right after Korean, which can be a particle.
const NAME_START = new RegExp(
  `(?<![\\w./-])[a-z]|(?<!${NAME}|[./])${HANGUL}`,
  "giu"
)
const DOTTED = new RegExp(`${NAME}+(?:\\.(?:${NAME}+|\\*))+`, "uy")
// What ends a name: anything no ASCII name goes on with. Korean ends one (a
// particle), and so does a full stop no name follows.
const NAME_END = new RegExp(`^(?![\\w-]|\\.${NAME})`, "u")
const NEXT_SENTENCE = new RegExp(`^\\.${HANGUL}`, "u")
// The ASCII part of a name with Korean right after a letter or digit. The
// Korean can be a particle with another name after it.
const ASCII_NAME = new RegExp(`^[\\w.-]*\\w(?=${HANGUL})`, "u")
const LIKE_FILE = new RegExp(`\\.(?:${FILE_EXT})(?!\\.?[\\w-])`, "iu")
// A file an agent cites: a name with an extension the cache holds. Not ended
// where more dotted parts lead to another extension (`a.json.png`).
const FILE_END = `(?!\\w|(?:\\.[\\w-]+)*\\.(?:${FILE_EXT})(?!\\w))`
const FILE = new RegExp(
  `${NAME}+?(?:\\.${NAME}+?)*?\\.(?:${FILE_EXT})${FILE_END}`,
  "giu"
)
const FIELDS = ["label", "value", "detail", "usage", "grade", "source_url"]
// `field='text'` or `props.name='text'`, the way a reviewer quotes a ledger
// entry. A props name with a space in it is not read as one, since it cannot
// be told from the sentence, and a quote ends at the first quotation mark in
// the text it holds.
const QUOTED = new RegExp(
  `(?<![\\w.-])(${FIELDS.join("|")}|props(?:\\.(${NAME}(?:${NAME}|\\.)*))?)` +
    `\\s*=\\s*['"‘“]([^'"’”]*)['"’”]`,
  "gu"
)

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

const literal = (text: string) => text.replace(/[\\^$.*+?()[\]{}|/]/g, "\\$&")

/**
 * The whole word a name was read in (the words, when a known name up to `end`
 * holds a space), as a reason tells it, marks and all: a mark around a name
 * cannot be told from one in it. Nor can a name with a space in it from the
 * sentence, so the reason says it can be longer.
 */
function toldName(text: string, at: number, end = at): string {
  const from = /\S*$/.exec(text.slice(0, at))?.index ?? at
  const word = text.slice(from, end) + (/^\S*/.exec(text.slice(end))?.[0] ?? "")
  return `${word} (띄어 쓴 이름이면 더 길다)`
}

/**
 * Reads the keys a text names, and the words that read as a key but are none
 * of the ledger's.
 */
function keyReader(keys: Array<string>) {
  const full = new Set(keys)
  const heads = new Set(keys.map((key) => key.split(".")[0]))
  const known = new Set(
    keys.flatMap((key) => {
      const parts = key.split(".")
      return parts.map((_, i) => parts.slice(0, i + 1).join("."))
    })
  )
  const longestFirst = [...known].sort((a, b) => b.length - a.length)
  // The longest known name at a place in the text. After a dotted one, `.`
  // and Korean can be the next sentence, so it is not taken as an unknown key.
  const knownAt = (text: string, at: number) =>
    longestFirst.find((name) => {
      if (!text.startsWith(name, at)) return false
      const rest = text.slice(at + name.length)
      return (
        NAME_END.test(rest) || (name.includes(".") && NEXT_SENTENCE.test(rest))
      )
    })
  return (text: string) => {
    const named: Array<{ key: string; at: number }> = []
    const unknown: Array<string> = []
    let at = 0
    for (const start of text.matchAll(NAME_START)) {
      if (start.index < at) continue
      const name = knownAt(text, start.index)
      if (name !== undefined) {
        if (name.includes(".") && full.has(name))
          named.push({ key: name, at: start.index })
        at = start.index + name.length
        continue
      }
      DOTTED.lastIndex = start.index
      const whole = DOTTED.exec(text)?.[0] ?? ""
      const ascii = ASCII_NAME.exec(whole)?.[0]
      const word = ascii?.includes(".") ? ascii : whole
      const head = word.split(".")[0] ?? ""
      if (!heads.has(head)) continue
      // A first part with Korean cannot be told from two sentences with no
      // space between, so it is no unknown key.
      if (HAS_HANGUL.test(head)) {
        at = start.index + head.length
        continue
      }
      if (!LIKE_FILE.test(word)) unknown.push(toldName(text, start.index))
      at = start.index + word.length
    }
    return { named, unknown }
  }
}

/**
 * The file names a text cites that are none of the cache's. A cached name is
 * taken as cited whatever is next to it, a space, Korean or a mark, since a
 * particle or a mark of the sentence can be: `홈화면.png` and `홈@화면.png`
 * pass when only `화면.png` is there. It is another name when an ASCII letter,
 * a digit, `_` or `-` comes right before it or before a full stop there, or
 * when a dotted part after it is an extension of `FILE_EXT` again. A word
 * whose last extension has an ASCII letter, a digit or `_` right after it
 * (`logo.png2`) is read as no file at all.
 */
function missingFiles(text: string, files: Array<string>): Array<string> {
  const cited = (name: string) =>
    new RegExp(`(?<![\\w-]|[\\w-]\\.)${literal(name)}${FILE_END}`, "gu")
  const rest = files
    .filter((name) => text.includes(name))
    .sort((a, b) => b.length - a.length)
    .reduce(
      (left, name) => left.replace(cited(name), "/".repeat(name.length)),
      text
    )
  // The names left out are as long as they were, so a place is the same place.
  return [...rest.matchAll(FILE)].map((m) => toldName(text, m.index))
}

/** The texts of the props a quoted name means, a particle after it left out. */
function propTexts(
  props: Record<string, string>,
  quoted: string | undefined
): Array<string> {
  const all = Object.entries(props).map(([name, text]) => ({
    name: nfc(name),
    text,
  }))
  if (quoted === undefined) return all.map((p) => p.text)
  const particle = new RegExp(`^${HANGUL}*$`, "u")
  return all
    .filter(
      (p) =>
        quoted.startsWith(p.name) && particle.test(quoted.slice(p.name.length))
    )
    .sort((a, b) => b.name.length - a.name.length)
    .slice(0, 1)
    .map((p) => p.text)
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
 * cites a file the cache does not have. A name that cannot be told from a
 * sentence is not taken as a key the ledger lacks: its first part holds Korean, a known name in it
 * ends at a character no ASCII name holds (Korean, `@`, a quotation mark), or
 * a full stop and Korean follow a dotted known one. `missingFiles` says the
 * same of files. Findings of a round the user's corrections made are all kept.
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
  const entries = new Map(sources.ledger.entries.map((e) => [nfc(e.key), e]))
  const readKeys = keyReader([...entries.keys()])
  const files = sources.files.map((f) => nfc(f.split("/").at(-1) ?? f))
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
    const evidence = nfc(finding.evidence)
    const { unknown } = readKeys(`${nfc(finding.where)} ${evidence}`)
    for (const name of new Set(unknown))
      reasons.push(`값 정본에 없는 key 를 든다: ${name}`)
    for (const m of evidence.matchAll(QUOTED)) {
      const [, field = "", prop, text = ""] = m
      const read = readKeys(evidence.slice(0, m.index)).named.at(-1)
      if (read === undefined) continue
      const entry = entries.get(read.key)
      if (entry === undefined) continue
      const quoted = norm(nfc(text))
      const held = field.startsWith("props")
        ? propTexts(entry.props ?? {}, prop)
        : [String(entry[field as keyof typeof entry] ?? "")]
      if (quoted !== "" && !held.some((h) => norm(nfc(h)).includes(quoted)))
        reasons.push(
          `값 정본의 ${read.key} ${field} 에 그 글이 없다: ${quoted}, 인용한 이름은 ${toldName(evidence, read.at, read.at + read.key.length)}`
        )
    }
    for (const name of new Set(missingFiles(evidence, files)))
      reasons.push(`근거로 든 파일이 캐시에 없다: ${name}`)
    if (reasons.length > 0) dropped.push({ finding, reasons })
    else kept.push(finding)
  }
  return { kept, dropped }
}

// Who fixes a finding the ledger fix takes: a wrong ledger value, or a
// research claim the value came from.
const LEDGER_OWNERS = ["tokens", "research"]
export const POLICY_AXIS = 3
const VISUAL_AXIS = 4
// The agent that only looks at left findings again; it makes none.
const REST_AXIS = 0
// The kinds that carry the decisions: the decision board and the main board
// that sums them up.
const DECISION_KINDS = ["decisions", "main"]

export const onAxis = (finding: ReviewFinding, axis: number) =>
  Array.isArray(finding.axis)
    ? finding.axis.includes(axis)
    : finding.axis === axis

/**
 * The kept findings the ledger fix and the decision fix take, by id. The
 * decisions are also fixed when the review named a missing decision; that
 * list stands as `missing_decisions`. Empty lists mean no fix runs.
 */
export function valueTargets(
  round: Pick<ReviewRound, "missing_decisions">,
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

/**
 * Who looks again at the findings left from the round before: the agent that
 * looks at the finding's board, at the ledger layer it is on or names a key
 * of, or, when the policy axis runs, the policy agent. A blocking finding on
 * no artboard that none of them looks at (the canvas, a layer not under review)
 * goes to an agent of its own, or no fix could ever close it. Any other is on
 * no list and stands.
 */
export function recheckLists(
  left: Array<ReviewFinding>,
  scope: ReviewScope | null,
  sources: {
    boards: Array<string>
    ledger: { entries: Array<{ key: string; layer: string }> }
  }
): RecheckLists {
  const lists: RecheckLists = {
    source: {},
    value: {},
    policy: [],
    visual: {},
    rest: [],
  }
  if (scope === null) return lists
  const { entries } = sources.ledger
  const readKeys = keyReader(entries.map((e) => nfc(e.key)))
  const layerOf = new Map(entries.map((e) => [nfc(e.key), e.layer]))
  const layers = new Set(
    scope.keys.flatMap((key) => layerOf.get(nfc(key)) ?? [])
  )
  const put = (list: Record<string, Array<string>>, at: string, id: string) =>
    (list[at] = [...(list[at] ?? []), id])
  for (const f of left) {
    const only = (axis: number) => [f.axis].flat().every((a) => a === axis)
    if (scope.policy && onAxis(f, POLICY_AXIS)) lists.policy.push(f.id)
    else if (sources.boards.includes(f.board)) {
      if (scope.boards.includes(f.board))
        put(only(VISUAL_AXIS) ? lists.visual : lists.value, f.board, f.id)
    } else {
      const { named } = readKeys(nfc(`${f.where}\n${f.evidence}\n${f.board}`))
      const layer = only(POLICY_AXIS)
        ? undefined
        : [...named.map(({ key }) => layerOf.get(key) ?? ""), f.board].find(
            (name) => layers.has(name)
          )
      if (layer !== undefined) put(lists.source, layer, f.id)
      else if (f.severity === "block") lists.rest.push(f.id)
    }
  }
  return lists
}

/**
 * The findings of the round before that still stand: all but those the agent
 * `recheck` gave them to confirmed as fixed. One it did not answer for stands.
 */
export function carriedFindings(
  left: Array<ReviewFinding>,
  round: Pick<ReviewRound, "parts">,
  recheck: RecheckLists | undefined
): Array<ReviewFinding> {
  const given = ({ axis, part }: ReviewPart): Array<string> => {
    const ofBoards = (list: Record<string, Array<string>> = {}) =>
      part.split("+").flatMap((name) => list[name] ?? [])
    if (axis === POLICY_AXIS) return recheck?.policy ?? []
    if (axis === VISUAL_AXIS) return ofBoards(recheck?.visual)
    if (axis === REST_AXIS) return recheck?.rest ?? []
    return axis === 1 ? (recheck?.source[part] ?? []) : ofBoards(recheck?.value)
  }
  const settled = new Set(
    (round.parts ?? []).flatMap((p) =>
      given(p).filter((id) => p.settled?.includes(id))
    )
  )
  return left.filter((f) => !settled.has(f.id))
}

/**
 * The findings with a mark on each id that `taken` or a finding before it
 * holds. A finding is closed by its id, and the merging agent can give two
 * the same one.
 */
export function uniqueIds(
  findings: Array<ReviewFinding>,
  taken: Array<string>
): Array<ReviewFinding> {
  const seen = new Set(taken)
  return findings.map((f) => {
    let id = f.id
    for (let n = 2; seen.has(id); n++) id = `${f.id}#${n}`
    seen.add(id)
    return { ...f, id }
  })
}

/**
 * The missing decisions that stand after a round: what its policy agent
 * named. When the round does not show an answer of its policy agent, those from
 * before stand too.
 */
export function missingDecisions(
  before: Array<string>,
  round: Pick<ReviewRound, "from" | "missing_decisions" | "parts">
): Array<string> {
  const answered =
    round.from !== "user" &&
    (round.parts ?? []).some(
      (p) => p.axis === POLICY_AXIS && !p.failed && Array.isArray(p.findings)
    )
  const named = round.missing_decisions ?? []
  return answered ? named : [...new Set([...before, ...named])]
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
 * The artboards to fix, in board order: those a kept finding is on (with
 * `blockingOnly`, a blocking one), those showing a ledger key the fix changed,
 * and, when the decisions changed, the boards that carry them. A board with
 * none of these is left as it is. One that shows a changed value is fixed
 * though no finding is on it: the next review looks only at fixed boards, so
 * the old value would stay on it unseen.
 */
export function boardTargets(input: {
  boards: Array<ListedBoard>
  kept: Array<ReviewFinding>
  /** Per board, the ledger keys it names (`board-values.json`). */
  boardKeys: Record<string, Array<string>>
  changed: ChangedKeys
  decisionsChanged: boolean
  /** From the second round on: a warn or a note alone sends no board back. */
  blockingOnly?: boolean
}): Array<BoardTarget> {
  const sending = new Set(
    input.kept
      .filter((f) => !input.blockingOnly || f.severity === "block")
      .map((f) => f.board)
  )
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
        sending.has(t.name) || t.changed_keys.length > 0 || t.decisions_changed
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
  /** Blocking findings left after the check on every board, null before it. */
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
 * since the start or the user's last corrections, or once a review leaves no
 * fewer blocking findings than the one before, the user is asked first.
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
  const before = since.at(-2)?.blocks ?? Infinity
  if ((since.length >= MAX_ROUNDS || last.blocks >= before) && !last.more)
    return { step: "ask", round }
  return { step: "fix-values", round }
}
