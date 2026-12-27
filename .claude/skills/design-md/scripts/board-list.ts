// Board prep, design board: check the board list and the decision candidates
// the brief agent wrote, and hand the artboard workflow and the canvas placer
// what they take from them.
//
// Usage:
//   tsx board-list.ts --cache <repo>/.claude/cache/design-md/{slug}
//
// Reads `{cache}/board-prep/board-brief/boards.json` and `decisions.json`,
// and the collection marker `{cache}/board-prep/collect/done.json` for the
// pages that each get a screen board and their captures. When the logo is
// picked at approval (`board-prep/logo/deferred.json`), the decisions must
// carry a `logo` decision over the collected candidates. When both pass, writes `artboards.json`
// (the workflow's `judge_boards` and `read_boards`) and `layout.json` (the
// plan `place-canvas --layout` reads) beside them.
//
// Exit codes:
//   0  both pass; the two files are written
//   1  the script itself failed
//   2  a bad call, or the board list or the decisions file is not there
//   4  a rule is broken (printed one per line); nothing is written

import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { parseBoardArgs } from "./board-prep/args"
import { boardPaths } from "./board-prep/board-files"
import {
  artboardArgs,
  canvasPlanOf,
  checkBoardList,
  checkDecisions,
} from "./board-prep/board-list"
import {
  LOGO_DEFERRED,
  LOGO_INDEX,
  checkLogoDecision,
  readLogoIndex,
} from "./board-prep/logo"
import { COLLECT_DIR, DONE_FILE, UsageError } from "./board-prep/plan"

// This file sits in .claude/skills/design-md/scripts/.
const REPO_ROOT = fileURLToPath(new URL("../../../../", import.meta.url))

const write = (file: string, value: unknown) =>
  writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`)

function main(): number {
  let paths
  let cacheDir: string
  try {
    ;({ cacheDir } = parseBoardArgs(process.argv.slice(2), REPO_ROOT, {}))
    paths = boardPaths(cacheDir)
    for (const file of [paths.boardList, paths.decisions])
      if (!existsSync(file)) throw new UsageError(`${file} is not there`)
  } catch (error) {
    if (error instanceof UsageError) {
      console.error(`[board-list] ${error.message}`)
      return 2
    }
    throw error
  }
  const marker = join(cacheDir, COLLECT_DIR, DONE_FILE)
  const markerText = existsSync(marker) ? readFileSync(marker, "utf8") : null
  const { problems, list } = checkBoardList(
    readFileSync(paths.boardList, "utf8"),
    markerText
  )
  problems.push(...checkDecisions(readFileSync(paths.decisions, "utf8")))
  // An entry whose logo waits for approval picks it in the decision table.
  if (existsSync(join(cacheDir, LOGO_DEFERRED))) {
    const index = join(cacheDir, LOGO_INDEX)
    problems.push(
      ...checkLogoDecision(
        readFileSync(paths.decisions, "utf8"),
        readLogoIndex(existsSync(index) ? readFileSync(index, "utf8") : null)
      )
    )
  }
  for (const problem of problems) console.error(`[board-list] BLOCK ${problem}`)
  if (problems.length > 0 || list === undefined) return 4
  const args = artboardArgs(list, markerText)
  write(paths.artboardArgs, args)
  write(paths.layout, canvasPlanOf(list))
  console.log(
    `[board-list] ${args.judge_boards.length} judge boards and ${args.read_boards.length} read boards in ${paths.artboardArgs}, canvas plan in ${paths.layout}`
  )
  return 0
}

try {
  process.exit(main())
} catch (error) {
  console.error("[board-list] failed:", error)
  process.exit(1)
}
