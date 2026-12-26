// Board prep, reading copies: writes what each artboard of the approved board
// says as Markdown (`board-prep/board-reading.ts`) and lists the files the
// research agent reads: those copies, and every other board file as it is.
// The board must be the one approved. The copies are made on every call and a
// file is written only when it differs, so they always match the board.
//
// Usage: tsx copy-board.ts --cache <repo>/.claude/cache/design-md/{slug}
//
// Reads  {cache}/board-prep/board-src/project/, {cache}/board-prep/approval.json,
//        {cache}/board-prep/board-brief/decisions.json (the approval covers it)
// Writes {cache}/board-prep/board-copy/{artboard file}.md
//
// Exit codes: 0 the copies match the board and a `PATH` line names each file
// to hand over, 4 the board is not the one approved, 2 a bad call or no built
// board, 1 failed.

import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { APPROVAL_FILE, approvalStatus } from "./board-prep/approval"
import {
  DECISIONS,
  PROJECT,
  hashedBoard,
  readOrNull,
} from "./board-prep/approval-files"
import { boardReading } from "./board-prep/board-reading"
import { BOARD_SUFFIX } from "./board-prep/canvas"
import { filesUnder } from "./board-prep/inventory"
import { entryCache } from "./board-prep/plan"

// This file sits in .claude/skills/design-md/scripts/.
const REPO_ROOT = fileURLToPath(new URL("../../../../", import.meta.url))

const COPIES = "board-prep/board-copy"

function main(): number {
  const [flag, given, ...rest] = process.argv.slice(2)
  if (flag !== "--cache" || given === undefined || rest.length > 0) {
    console.error("[copy-board] usage: --cache <entry cache>")
    return 2
  }
  let cacheDir: string
  try {
    cacheDir = entryCache(given, REPO_ROOT)
  } catch (error) {
    console.error(`[copy-board] ${(error as Error).message}`)
    return 2
  }
  for (const need of [PROJECT, DECISIONS])
    if (!existsSync(join(cacheDir, need))) {
      console.error(`[copy-board] no ${need}: the skill has built no board`)
      return 2
    }
  const status = approvalStatus(
    readOrNull(join(cacheDir, APPROVAL_FILE)),
    hashedBoard(cacheDir).hash
  )
  if (status !== "approved") {
    console.log(
      "[copy-board] NOT_APPROVED: the board is not the one approved; run `pnpm board-prep:approve ask` again"
    )
    return 4
  }

  const project = join(cacheDir, PROJECT)
  const copies = join(cacheDir, COPIES)
  const kept = new Set<string>()
  const size = { board: 0, copy: 0, written: 0 }
  const paths = filesUnder(project).map((file) => {
    if (!file.endsWith(BOARD_SUFFIX)) return join(project, file)
    const html = readFileSync(join(project, file), "utf8")
    const text = boardReading(file, html)
    const out = join(copies, `${file}.md`)
    if (readOrNull(out) !== text) {
      mkdirSync(dirname(out), { recursive: true })
      writeFileSync(`${out}.partial`, text, "utf8")
      renameSync(`${out}.partial`, out)
      size.written++
    }
    kept.add(`${file}.md`)
    size.board += html.length
    size.copy += text.length
    return out
  })
  if (existsSync(copies))
    for (const file of filesUnder(copies))
      if (!kept.has(file)) rmSync(join(copies, file))
  for (const path of paths) console.log(`[copy-board] PATH ${path}`)
  console.log(
    `[copy-board] COPIES_DONE: ${kept.size} artboards, ${size.written} written, ${size.board} characters read as ${size.copy}`
  )
  return 0
}

try {
  process.exit(main())
} catch (error) {
  console.error("[copy-board] failed:", error)
  process.exit(1)
}
