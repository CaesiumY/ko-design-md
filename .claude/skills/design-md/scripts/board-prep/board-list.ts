// Board prep, design board: the board list the brief agent writes
// (`board-brief/boards.json`) and the decision candidates beside it
// (`board-brief/decisions.json`). The list names every artboard, its row on
// the canvas and the tier it is drawn at; the checks here hold it to the
// fixed boards and the tier each kind takes, and turn it into the artboard
// workflow's per-tier lists and the canvas placer's plan.

import { BOARD_SUFFIX } from "./canvas"
import { LOGO_DECISION } from "./logo"
import { doneTargets, pageCaptures } from "./plan"
import type { CanvasPlan } from "./canvas"

export type BoardTier = "read" | "judge"

/**
 * Every kind of board, its Korean name and its tier. Screen reproductions,
 * components and decisions are judgement work; the rest copy the ledger as
 * the brief says. `once` kinds appear exactly once on every board; a screen
 * board appears once per collected page; `extra` boards are the brief's own.
 */
export const BOARD_KINDS: Record<
  string,
  { label: string; tier: BoardTier; once: boolean }
> = {
  main: { label: "대표", tier: "read", once: true },
  published: { label: "발행값", tier: "read", once: true },
  "observed-colors": { label: "관측한 색", tier: "read", once: true },
  typography: { label: "글자", tier: "read", once: true },
  shape: { label: "모양", tier: "read", once: true },
  components: { label: "컴포넌트", tier: "judge", once: true },
  voice: { label: "말투", tier: "read", once: true },
  decisions: { label: "결정", tier: "judge", once: true },
  captures: { label: "캡처", tier: "read", once: true },
  logo: { label: "로고", tier: "read", once: true },
  screen: { label: "화면 재현", tier: "judge", once: false },
  extra: { label: "그 밖의 장", tier: "read", once: false },
}

export interface ListedBoard {
  /** The artboard's file name without `.dc.html`. */
  name: string
  n: number
  title: string
  kind: string
  tier: string
  /** A screen board's collected page: a `name` in done.json's `done` list. */
  screen?: string
  is_interactive?: boolean
}
export interface BoardList {
  title: string
  intro: string
  rows: Array<{ title?: string; boards: Array<ListedBoard> }>
}

// The same names `--boards` takes, so every listed board can be rendered.
const BOARD_NAME = /^[A-Za-z0-9_-]{1,80}$/

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

function shapeProblems(json: unknown): Array<string> {
  if (!isRecord(json)) return ["boards.json is not a JSON object"]
  if (typeof json.title !== "string") return ["boards.json has no title"]
  if (typeof json.intro !== "string") return ["boards.json has no intro"]
  if (!Array.isArray(json.rows)) return ["boards.json has no rows"]
  const out: Array<string> = []
  json.rows.forEach((row: unknown, i) => {
    if (!isRecord(row) || !Array.isArray(row.boards))
      return out.push(`row ${i + 1} has no boards`)
    for (const board of row.boards as Array<unknown>)
      if (
        !isRecord(board) ||
        typeof board.name !== "string" ||
        typeof board.n !== "number" ||
        typeof board.title !== "string" ||
        typeof board.kind !== "string" ||
        typeof board.tier !== "string"
      )
        out.push(
          `row ${i + 1} has a board without name, n, title, kind and tier`
        )
    return undefined
  })
  return out
}

/**
 * The board list read from its text and checked against the collection
 * marker's text (`done.json`, or null when there is none). `list` is set
 * only when the list reads; `problems` names each rule it breaks.
 */
export function checkBoardList(
  text: string,
  markerText: string | null
): { problems: Array<string>; list?: BoardList } {
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    return { problems: ["boards.json is not JSON"] }
  }
  const shape = shapeProblems(json)
  if (shape.length > 0) return { problems: shape }
  const list = json as BoardList
  const boards = list.rows.flatMap((row) => row.boards)
  const problems: Array<string> = []

  const first = list.rows[0]?.boards ?? []
  if (first.length !== 1 || first[0]?.kind !== "main")
    problems.push("the first row is not Main alone")

  const seenNames = new Set<string>()
  const seenNumbers = new Set<number>()
  for (const board of boards) {
    if (!BOARD_NAME.test(board.name))
      problems.push(
        `${board.name}: not an artboard name (letters, digits, "-" and "_")`
      )
    if (seenNames.has(board.name))
      problems.push(`${board.name}: the name is used twice`)
    if (seenNumbers.has(board.n))
      problems.push(`${board.name}: the number ${board.n} is used twice`)
    seenNames.add(board.name)
    seenNumbers.add(board.n)
    const kind = BOARD_KINDS[board.kind]
    if (kind === undefined) {
      problems.push(
        `${board.name}: kind "${board.kind}" is not one of ${Object.keys(BOARD_KINDS).join(", ")}`
      )
      continue
    }
    if (board.tier !== kind.tier)
      problems.push(
        `${board.name}: kind "${board.kind}" is drawn at the ${kind.tier} tier, not ${board.tier}`
      )
  }

  for (const [kind, { label, once }] of Object.entries(BOARD_KINDS)) {
    if (!once) continue
    const count = boards.filter((board) => board.kind === kind).length
    if (count === 0)
      problems.push(
        `no board of kind "${kind}" (${label}); every board has one`
      )
    if (count > 1) problems.push(`${count} boards of kind "${kind}"; one only`)
  }

  const pages = [...new Set(doneTargets(markerText).map((t) => t.name))]
  const screens = boards.filter((board) => board.kind === "screen")
  for (const board of screens)
    if (board.screen === undefined || !pages.includes(board.screen))
      problems.push(
        `${board.name}: "${board.screen ?? ""}" is not a collected page in done.json`
      )
  for (const page of pages) {
    const count = screens.filter((board) => board.screen === page).length
    if (count === 0)
      problems.push(`no screen board for the collected page "${page}"`)
    if (count > 1)
      problems.push(`${count} screen boards for the page "${page}"; one only`)
  }
  return { problems, list }
}

export interface ArtboardJob {
  name: string
  n: number
  title: string
  /** A screen board's own page, captured; relative to the entry cache. */
  screen_captures?: Array<string>
}

/**
 * The captures of the page a screen board redraws, from the collection
 * marker's text. Undefined for a board of another kind.
 */
export const screenCaptures = (
  board: ListedBoard,
  markerText: string | null
): Array<string> | undefined =>
  board.kind === "screen"
    ? pageCaptures(markerText, board.screen ?? "")
    : undefined

/** The artboard workflow's lists, one per tier, each in board number order. */
export function artboardArgs(
  list: BoardList,
  markerText: string | null
): {
  judge_boards: Array<ArtboardJob>
  read_boards: Array<ArtboardJob>
} {
  const boards = list.rows
    .flatMap((row) => row.boards)
    .sort((a, b) => a.n - b.n)
  const of = (tier: BoardTier) =>
    boards
      .filter((board) => BOARD_KINDS[board.kind]?.tier === tier)
      .map((board) => {
        const { name, n, title } = board
        const screen_captures = screenCaptures(board, markerText)
        return { name, n, title, ...(screen_captures && { screen_captures }) }
      })
  return { judge_boards: of("judge"), read_boards: of("read") }
}

/** The plan `pnpm board-prep:place-canvas --layout` reads, rows kept. */
export function canvasPlanOf(list: BoardList): CanvasPlan {
  return {
    title: list.title,
    intro: list.intro,
    rows: list.rows.map((row) => ({
      ...(row.title === undefined ? {} : { title: row.title }),
      boards: row.boards.map((board) => ({
        file: `${board.name}${BOARD_SUFFIX}`,
        n: board.n,
        title: board.title,
        ...(board.is_interactive === true ? { is_interactive: true } : {}),
      })),
    })),
  }
}

// The verdicts a decision's option may carry. A policy breach is shown, not
// dropped, so it can be ruled out before the user is asked.
export const POLICY_VERDICTS = ["허용", "정책 위반", "정책이 말하지 않음"]

/** What breaks the decision candidates' shape, one line each. */
export function checkDecisions(text: string): Array<string> {
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    return ["decisions.json is not JSON"]
  }
  if (!isRecord(json) || !Array.isArray(json.decisions))
    return ["decisions.json has no decisions list"]
  const out: Array<string> = []
  json.decisions.forEach((item: unknown, i) => {
    if (!isRecord(item) || typeof item.id !== "string")
      return out.push(`decision ${i + 1} has no id`)
    const options = Array.isArray(item.options)
      ? (item.options as Array<unknown>).filter(isRecord)
      : []
    // The logo decision offers the candidates the collection found, and
    // one found candidate is still a pick the user approves.
    const fewest = item.id === LOGO_DECISION ? 1 : 2
    if (options.length < fewest)
      return out.push(
        fewest === 1
          ? `${item.id}: the logo decision needs a candidate`
          : `${item.id}: a decision needs two options or more`
      )
    const keys = options.map((o) => String(o.key))
    if (!keys.includes(String(item.recommendation)))
      out.push(
        `${item.id}: the recommendation "${String(item.recommendation)}" is not one of its options (${keys.join(", ")})`
      )
    for (const option of options)
      if (!POLICY_VERDICTS.includes(String(option.policy)))
        out.push(
          `${item.id} option ${String(option.key)}: policy "${String(option.policy)}" is not ${POLICY_VERDICTS.slice(0, -1).join(", ")} or ${POLICY_VERDICTS.at(-1)}`
        )
    return undefined
  })
  return out
}
