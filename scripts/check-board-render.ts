// Draw the small fixture board with `pnpm board-prep:render` and check that it
// reports exactly the findings planted there. The code measuring overlap and
// clipping runs inside the browser, where no unit test sees it miss one.
//
//   pnpm check:board-render
//
// Exit 0 when the render matches `BOARD_FINDINGS` in
// `scripts/board-render-check.ts`, 1 when it does not. Needs the installed
// Chromium. The renderer reads only an entry cache, so the board is copied into
// one of its own, which goes at the end.

import { spawnSync } from "node:child_process"
import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import {
  boardPaths,
  readJson,
} from "../.claude/skills/design-md/scripts/board-prep/board-files"
import {
  DESIGN_MD_BOARD_PREP_RENDER_CHECK,
  DESIGN_MD_RENDER_BOARD_SCRIPT,
} from "../src/lib/skill-asset-paths"
import { BOARD_FINDINGS, boardRenderProblems } from "./board-render-check"
import type { RenderReport } from "../.claude/skills/design-md/scripts/board-prep/render-report"

const ROOT = fileURLToPath(new URL("..", import.meta.url))

const cache = join(ROOT, `.claude/cache/design-md/render-check-${process.pid}`)
const paths = boardPaths(cache)

try {
  mkdirSync(dirname(paths.src), { recursive: true })
  cpSync(join(ROOT, DESIGN_MD_BOARD_PREP_RENDER_CHECK), paths.src, {
    recursive: true,
  })
  const { status } = spawnSync(
    process.execPath,
    ["--import", "tsx", DESIGN_MD_RENDER_BOARD_SCRIPT, "--cache", cache],
    { cwd: ROOT, stdio: "inherit" }
  )
  const reports = Object.fromEntries(
    Object.keys(BOARD_FINDINGS).map((name) => {
      const file = paths.report(name)
      return [name, existsSync(file) ? readJson<RenderReport>(file) : null]
    })
  )
  const problems = boardRenderProblems(status, reports)
  for (const line of problems) console.error(`[board-render] ${line}`)
  if (problems.length > 0) process.exitCode = 1
  else console.log("[board-render] every planted finding was reported")
} finally {
  rmSync(cache, { recursive: true, force: true })
}
