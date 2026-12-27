// Board prep, design board: the static format check of artboards, run by
// each artboard's author before the render.
//
// Usage:
//   tsx check-boards.ts --cache <repo>/.claude/cache/design-md/{slug}
//                       [--boards Main,Logos]
//
// Reads `{cache}/board-prep/board-src/project/{name}.dc.html` (every artboard
// there without --boards). Prints one line per artboard, `{name}.dc.html:
// blocks=N`, and under it one `BLOCK` line per broken rule. Writes nothing.
//
// Exit codes:
//   0  every artboard passes
//   1  the check itself failed
//   2  a bad call, a named artboard that is not there, or no artboard at all
//   4  at least one artboard has a BLOCK line

import { existsSync, readFileSync, readdirSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { parseBoardArgs } from "./board-prep/args"
import { boardPaths } from "./board-prep/board-files"
import { checkArtboardFormat } from "./board-prep/check-boards"
import { BOARD_SUFFIX } from "./board-prep/canvas"
import { UsageError } from "./board-prep/plan"

// This file sits in .claude/skills/design-md/scripts/.
const REPO_ROOT = fileURLToPath(new URL("../../../../", import.meta.url))

function main(): number {
  let paths
  let names: Array<string>
  try {
    const args = parseBoardArgs(process.argv.slice(2), REPO_ROOT, {
      takes: ["--boards"],
    })
    paths = boardPaths(args.cacheDir)
    const src = paths.src
    names =
      args.boards ??
      (existsSync(src) ? readdirSync(src) : [])
        .filter((file) => file.endsWith(BOARD_SUFFIX))
        .map((file) => file.slice(0, -BOARD_SUFFIX.length))
        .sort()
    if (names.length === 0)
      throw new UsageError(`no artboard ${BOARD_SUFFIX} in ${src} to check`)
    for (const name of names)
      if (!existsSync(paths.board(name)))
        throw new UsageError(`no artboard ${name}${BOARD_SUFFIX} in ${src}`)
  } catch (error) {
    if (error instanceof UsageError) {
      console.error(`[check-boards] ${error.message}`)
      return 2
    }
    throw error
  }
  let blocked = 0
  for (const name of names) {
    const problems = checkArtboardFormat(
      readFileSync(paths.board(name), "utf8")
    )
    console.log(`${name}${BOARD_SUFFIX}: blocks=${problems.length}`)
    for (const problem of problems) console.log(`  BLOCK ${problem}`)
    if (problems.length > 0) blocked++
  }
  return blocked > 0 ? 4 : 0
}

try {
  process.exit(main())
} catch (error) {
  console.error("[check-boards] failed:", error)
  process.exit(1)
}
