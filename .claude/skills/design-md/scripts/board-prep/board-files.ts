// Board prep, design board: where the board renderer and the canvas
// placer read and write inside an entry cache, and the calls they accept.
// Both work under `{cache}/board-prep/`, the board's work folder; the
// artboard templates name the same `board-src/` and `board-render/` places.

import { join } from "node:path"
import { defined } from "../../../../../src/lib/defined"
import { BOARD_SUFFIX } from "./canvas"
import { UsageError, entryCache } from "./plan"

export const BOARD_PREP_DIR = "board-prep"
export const PROJECT_DIR = "board-src/project"
export const RENDER_OUT_DIR = "board-render/out"
export const CANVAS_FILE = "canvas.json"
export const BRIEF_DIR = "board-brief"
export const REVIEW_DIR = "board-review"
// An artboard's name is its file name without the suffix; nothing that could
// leave the project folder.
const BOARD_NAME = /^[A-Za-z0-9_-]{1,80}$/

/** The board's places under one entry cache (see `entryCache`). */
export function boardPaths(cacheDir: string) {
  const work = join(cacheDir, BOARD_PREP_DIR)
  const src = join(work, PROJECT_DIR)
  const out = (name: string) => join(work, RENDER_OUT_DIR, name)
  const brief = join(work, BRIEF_DIR)
  const review = join(work, REVIEW_DIR)
  return {
    brief,
    boardList: join(brief, "boards.json"),
    decisions: join(brief, "decisions.json"),
    artboardArgs: join(brief, "artboards.json"),
    layout: join(brief, "layout.json"),
    briefText: join(brief, "brief.md"),
    // The value ledger's folder: the evidence list, the layer files, the
    // check and the merged ledger.
    ledgerDir: join(work, "ledger"),
    ledgerSources: join(work, "ledger", "sources.json"),
    ledger: join(work, "ledger", "tokens.json"),
    review,
    reviewArgs: join(review, "review-args.json"),
    boardValues: join(review, "board-values.json"),
    reviewRound: (round: number) => join(review, `board-review-${round}.json`),
    // The revision of round n: the check, the copies the fixes are diffed
    // against, each workflow call's args, the values fix's end marker, the
    // boards picked, the round's end marker, and the user's 한 바퀴 더.
    reviseCheck: (round: number) => join(review, `revise-${round}.json`),
    reviseBefore: (round: number) => join(review, `revise-${round}`),
    reviseValuesArgs: (round: number) =>
      join(review, `revise-${round}-values-args.json`),
    reviseValuesDone: (round: number) =>
      join(review, `revise-${round}-values-done.json`),
    reviseBoards: (round: number) =>
      join(review, `revise-${round}-boards.json`),
    reviseBoardsArgs: (round: number) =>
      join(review, `revise-${round}-boards-args.json`),
    reviseDone: (round: number) => join(review, `revise-${round}-done.json`),
    reviseMore: (round: number) => join(review, `revise-${round}-more.json`),
    src,
    canvas: join(src, CANVAS_FILE),
    board: (name: string) => join(src, `${name}${BOARD_SUFFIX}`),
    out,
    report: (name: string) => join(out(name), "render-report.json"),
    png: (name: string) => join(out(name), `${name}.png`),
  }
}

export interface BoardArgs {
  /** The entry cache, resolved. */
  cacheDir: string
  /** `--boards`: artboard names without `.dc.html`. */
  boards?: Array<string>
  /** `--layout`: the canvas plan file. */
  layout?: string
}

/**
 * `--cache <entry cache>` plus whichever of `--boards a,b` and `--layout file`
 * the command takes (`flags`). `repoRoot` is the repository whose entry
 * caches `--cache` may name. A flag given twice, or a board named twice, is a
 * bad call: either would leave one of the two values unread.
 */
export function parseBoardArgs(
  argv: Array<string>,
  repoRoot: string,
  flags: Array<"--boards" | "--layout">
): BoardArgs {
  const values = new Map<string, string>()
  for (let i = 0; i < argv.length; i++) {
    const flag = defined(argv[i], `argument ${i}`)
    if (flag !== "--cache" && !(flags as Array<string>).includes(flag))
      throw new UsageError(`Unknown argument: ${flag}`)
    const value = argv.at(i + 1)
    if (value === undefined || value.startsWith("--"))
      throw new UsageError(`${flag} requires a value`)
    if (values.has(flag)) throw new UsageError(`${flag} is given twice`)
    values.set(flag, value)
    i++
  }
  const given = values.get("--cache")
  if (given === undefined) throw new UsageError("--cache is required")
  let cacheDir: string
  try {
    cacheDir = entryCache(given, repoRoot)
  } catch (error) {
    throw new UsageError((error as Error).message)
  }
  const args: BoardArgs = { cacheDir }
  const boards = values.get("--boards")
  if (boards !== undefined) args.boards = parseBoardNames(boards)
  const layout = values.get("--layout")
  if (layout !== undefined) args.layout = layout
  return args
}

/**
 * The value of `--boards a,b`: one artboard name or more, each a name that
 * stays in the project folder and none named twice.
 */
export function parseBoardNames(value: string): Array<string> {
  const names = value.split(",").map((name) => name.trim())
  for (const name of names)
    if (!BOARD_NAME.test(name))
      throw new UsageError(
        `--boards: "${name}" is not an artboard name (the file name without ${BOARD_SUFFIX})`
      )
  const twice = names.find((name, i) => names.indexOf(name) !== i)
  if (twice !== undefined) throw new UsageError(`--boards names ${twice} twice`)
  return names
}
