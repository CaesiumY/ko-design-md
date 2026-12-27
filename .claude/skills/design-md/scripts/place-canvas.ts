// Board prep, design board: place the artboards on the canvas and
// check the result against the placement rules.
//
// Usage:
//   tsx place-canvas.ts --cache <repo>/.claude/cache/design-md/{slug}
//                       --layout <plan.json>
//
// The plan (`CanvasPlan` in `board-prep/canvas.ts`) gives the canvas title,
// the intro note and the rows of boards in order. Sizes come from each
// artboard's `$preview` in `{cache}/board-prep/board-src/project/`; a canvas.json
// already there keeps its note texts, frame titles and is_interactive.
// Writes that folder's canvas.json, then prints every rule it breaks.
//
// Exit codes, in full under 「캔버스에 자리 놓기」 in
// `.claude/skills/design-md/references/board-prep-board.md`:
//   0  placed, and every rule holds
//   1  the placer itself failed
//   2  a bad call
//   4  placed and written, but a rule is broken or a board was skipped

import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { parseBoardArgs } from "./board-prep/args"
import { boardPaths } from "./board-prep/board-files"
import {
  BOARD_SUFFIX,
  checkCanvas,
  placeCanvas,
  previewSize,
  readIndex,
  readPlan,
} from "./board-prep/canvas"
import { UsageError } from "./board-prep/plan"
import type { CanvasIndex, CanvasPlan, Sizes } from "./board-prep/canvas"

// This file sits in .claude/skills/design-md/scripts/.
const REPO_ROOT = fileURLToPath(new URL("../../../../", import.meta.url))

// The canvas.json already there, whose texts and titles are kept. One that
// does not read as an index is a bad input to fix by hand, not a file to
// write over.
function readPrevious(file: string): CanvasIndex | null {
  if (!existsSync(file)) return null
  try {
    return readIndex(JSON.parse(readFileSync(file, "utf8")))
  } catch (error) {
    throw new UsageError(`cannot read ${file}: ${(error as Error).message}`)
  }
}

function main(): number {
  let paths
  let plan: CanvasPlan
  let previous: CanvasIndex | null
  try {
    const args = parseBoardArgs(process.argv.slice(2), REPO_ROOT, {
      needs: ["--layout"],
    })
    const layout = args.required("--layout")
    paths = boardPaths(args.cacheDir)
    try {
      plan = readPlan(JSON.parse(readFileSync(layout, "utf8")))
    } catch (error) {
      throw new UsageError(
        `--layout: cannot read ${layout}: ${(error as Error).message}`
      )
    }
    previous = readPrevious(paths.canvas)
  } catch (error) {
    if (error instanceof UsageError) {
      console.error(`[canvas] ${error.message}`)
      return 2
    }
    throw error
  }

  const sizes: Sizes = {}
  const unsized: Array<string> = []
  for (const file of existsSync(paths.src) ? readdirSync(paths.src) : []) {
    if (!file.endsWith(BOARD_SUFFIX)) continue
    try {
      sizes[file] = previewSize(readFileSync(join(paths.src, file), "utf8"))
    } catch (error) {
      unsized.push(`${file}: ${(error as Error).message}`)
    }
  }
  let index: CanvasIndex
  try {
    index = placeCanvas(plan, sizes, previous)
  } catch (error) {
    console.error(`[canvas] ${(error as Error).message}`)
    return 2
  }
  writeFileSync(paths.canvas, `${JSON.stringify(index, null, 2)}\n`)

  const planned = plan.rows.flatMap((row) => row.boards.map((b) => b.file))
  const skipped = planned.filter((file) => !(file in index.boards))
  for (const line of unsized) console.error(`[canvas] UNSIZED ${line}`)
  for (const file of skipped)
    console.error(`[canvas] SKIPPED ${file}: no artboard with a $preview size`)
  const problems = checkCanvas(index, sizes)
  for (const problem of problems)
    console.error(`[canvas] ${problem.rule} ${problem.message}`)
  console.log(
    `[canvas] ${Object.keys(index.boards).length} boards placed in ${paths.canvas}, ${problems.length} rule problems`
  )
  return problems.length > 0 || skipped.length > 0 ? 4 : 0
}

try {
  process.exit(main())
} catch (error) {
  console.error("[canvas] failed:", error)
  process.exit(1)
}
