// Board prep, board review: get a review round's inputs ready. Splits the
// review into its agents' work lists and pulls the values on each artboard
// that the value ledger does not hold, so the value agents only check that
// names and values pair up.
//
// Usage:
//   tsx review-prep.ts --cache <repo>/.claude/cache/design-md/{slug}
//
// Reads `{cache}/board-prep/board-brief/boards.json` and `brief.md`, the
// ledger `{cache}/board-prep/ledger/tokens.json`, every listed artboard in
// `board-src/project/` and, when there is one, the collection marker
// `{cache}/board-prep/collect/done.json` for the pages' captures. Writes, under
// `{cache}/board-prep/board-review/`:
//   review-args.json   the review workflow's work lists (see `reviewShards`):
//                      everything in the first round, then what the round
//                      before fixed or its review failed on (see
//                      `reviewScope`) and the findings left
//                      there to confirm (see `recheckLists`)
//   board-values.json  per board, the ledger keys it names and the colours on
//                      it that are neither in the ledger nor decoration
//
// Exit codes:
//   0  both files are written
//   1  the script itself failed
//   2  a bad call, or an input is missing: a file, the brief's section (3),
//      or a listed artboard

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { parseBoardArgs } from "./board-prep/args"
import { boardPaths } from "./board-prep/board-files"
import { COLLECT_DIR, DONE_FILE, UsageError } from "./board-prep/plan"
import {
  boardValues,
  decorationColours,
  reviewShards,
} from "./board-prep/review"
import { recheckLists } from "./board-prep/revise"
import {
  reviewScope,
  roundStates,
  standingAfter,
} from "./board-prep/revise-files"
import type { ReviewArgs } from "./board-prep/revise-files"
import type { BoardList } from "./board-prep/board-list"

// This file sits in .claude/skills/design-md/scripts/.
const REPO_ROOT = fileURLToPath(new URL("../../../../", import.meta.url))

const write = (file: string, value: unknown) =>
  writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`)

function main(): number {
  try {
    const { cacheDir } = parseBoardArgs(process.argv.slice(2), REPO_ROOT, {})
    const paths = boardPaths(cacheDir)
    for (const file of [paths.boardList, paths.briefText, paths.ledger])
      if (!existsSync(file)) throw new UsageError(`${file} is not there`)
    const list = JSON.parse(readFileSync(paths.boardList, "utf8")) as BoardList
    const ledger = JSON.parse(readFileSync(paths.ledger, "utf8"))
    const decoration = decorationColours(readFileSync(paths.briefText, "utf8"))
    if (decoration === null)
      throw new UsageError(
        `${paths.briefText} has no heading naming (3), the board's decoration colours`
      )
    const marker = join(cacheDir, COLLECT_DIR, DONE_FILE)
    const boards: Record<string, ReturnType<typeof boardValues>> = {}
    for (const { name } of list.rows.flatMap((row) => row.boards)) {
      const file = paths.board(name)
      if (!existsSync(file))
        throw new UsageError(`${file} is not there; draw the board first`)
      boards[name] = boardValues(readFileSync(file, "utf8"), ledger, decoration)
    }
    const last = roundStates(cacheDir).at(-1)
    const round = last === undefined ? 1 : last.round + (last.fixed ? 1 : 0)
    const scope = reviewScope(cacheDir, round, boards, ledger)
    const recheck = recheckLists(standingAfter(cacheDir, round - 1), scope, {
      boards: Object.keys(boards),
      ledger,
    })
    const lists = reviewShards(
      list,
      ledger,
      existsSync(marker) ? readFileSync(marker, "utf8") : null,
      scope
    )
    const shards: ReviewArgs = {
      ...lists,
      agents: lists.agents + (recheck.rest.length > 0 ? 1 : 0),
      recheck,
    }
    mkdirSync(paths.review, { recursive: true })
    write(paths.reviewArgs, shards)
    write(paths.boardValues, { decoration, boards })
    const loose = Object.values(boards)
      .flatMap((b) => b.not_in_ledger)
      .filter((v) => !v.marked).length
    console.log(
      `[review-prep] ${shards.agents} review agents in ${paths.reviewArgs}; ` +
        `${loose} unmarked values not in the ledger in ${paths.boardValues}`
    )
    return 0
  } catch (error) {
    if (error instanceof UsageError) {
      console.error(`[review-prep] ${error.message}`)
      return 2
    }
    throw error
  }
}

try {
  process.exit(main())
} catch (error) {
  console.error("[review-prep] failed:", error)
  process.exit(1)
}
