// Board prep, board approval: shows the decision table for the board the
// skill built, keeps the user's answer with the board's hash, and checks that
// the published board is the local one. The board is every file under
// `board-prep/board-src/project/` and the decision candidates.
//
// Usage:
//   tsx approve-board.ts ask --cache <repo>/.claude/cache/design-md/{slug}
//   tsx approve-board.ts answer --cache <same> [--change <id>=<key>,...]
//     [--with-blocking]
//   tsx approve-board.ts published --cache <same> --from <folder>
//
// Exit codes: 0 approved (ask: the kept approval covers the board as it is;
// answer: written; published: every file matches), 4 ask the user (ask: the
// table is printed; answer: a change cannot be taken, or blocking findings
// are left and --with-blocking was not given; published: files differ),
// 3 entry files changed before approval (ask and answer), 2 a bad call or a
// table without the logo pick the entry waits for, 1 failed. When the logo
// waits for approval, `answer` prints a `LOGO` line naming the picked file.

import { execFileSync } from "node:child_process"
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs"
import { basename, join } from "node:path"
import { fileURLToPath } from "node:url"
import {
  APPROVAL_FILE,
  DECISIONS_DOCUMENT,
  approvalRecord,
  approvalStatus,
  boardHash,
  decisionRows,
  decisionsDocument,
  parseChanges,
  publishedMismatch,
  resolveChoices,
  touchedBeforeApproval,
} from "./board-prep/approval"
import {
  LOGO_DEFERRED,
  LOGO_INDEX,
  checkLogoDecision,
  pickedLogoFile,
  readLogoIndex,
} from "./board-prep/logo"
import { filesUnder as listedFiles } from "./board-prep/inventory"
import { capturesLeftOut, missingPictures } from "./board-prep/pictures"
import { entryCache } from "./board-prep/plan"
import {
  remainingBlocks,
  remainingFindings,
  remainingMissing,
  turnCost,
} from "./board-prep/revise-files"

// This file sits in .claude/skills/design-md/scripts/.
const REPO_ROOT = fileURLToPath(new URL("../../../../", import.meta.url))

const PROJECT = "board-prep/board-src/project"
const DECISIONS = "board-prep/board-brief/decisions.json"

const readOrNull = (path: string) =>
  existsSync(path) ? readFileSync(path, "utf8") : null

const filesUnder = (root: string) =>
  listedFiles(root).map((path) => ({
    path,
    bytes: readFileSync(join(root, path)),
  }))

function hashedBoard(cacheDir: string) {
  return boardHash([
    ...filesUnder(join(cacheDir, PROJECT)).map((f) => ({
      ...f,
      path: `board-src/project/${f.path}`,
    })),
    {
      path: "board-brief/decisions.json",
      bytes: readFileSync(join(cacheDir, DECISIONS)),
    },
  ])
}

const logoDeferred = (cacheDir: string) =>
  existsSync(join(cacheDir, LOGO_DEFERRED))

// When the logo waits for approval, what keeps the decision table from
// carrying its pick: one line each, empty otherwise.
function logoProblems(cacheDir: string): Array<string> {
  if (!logoDeferred(cacheDir)) return []
  return checkLogoDecision(
    readFileSync(join(cacheDir, DECISIONS), "utf8"),
    readLogoIndex(readOrNull(join(cacheDir, LOGO_INDEX)))
  )
}

function touched(cacheDir: string): Array<string> {
  let status: string
  try {
    status = execFileSync(
      "git",
      [
        "status",
        "--porcelain",
        "--untracked-files=all",
        "--",
        "services",
        "public",
      ],
      { cwd: REPO_ROOT, encoding: "utf8" }
    )
  } catch {
    console.log(
      "[approve-board] NOTE: git status did not run; entry files not checked"
    )
    return []
  }
  return touchedBeforeApproval(
    status.split("\n").filter((line) => line !== ""),
    basename(cacheDir),
    { logoDeferred: logoDeferred(cacheDir) }
  )
}

// Both ask and answer stop here: an entry file written before approval is
// found however long the user took between the two calls.
function stopForTouched(cacheDir: string): boolean {
  const changed = touched(cacheDir)
  for (const path of changed) console.log(`[approve-board] TOUCHED ${path}`)
  if (changed.length > 0)
    console.log(
      "[approve-board] STOP: nothing under services/ or public/ is written before approval"
    )
  return changed.length > 0
}

function printBlocks(cacheDir: string) {
  const blocks = remainingBlocks(cacheDir)
  for (const f of blocks)
    console.log(`[approve-board] BLOCKING ${f.id} ${f.board}: ${f.problem}`)
  return blocks
}

function ask(cacheDir: string): number {
  const board = hashedBoard(cacheDir)
  const status = approvalStatus(
    readOrNull(join(cacheDir, APPROVAL_FILE)),
    board.hash
  )
  if (status === "approved") {
    console.log(
      `[approve-board] APPROVED: the board is the one approved; decisions_path is ${join(cacheDir, DECISIONS_DOCUMENT)}`
    )
    return 0
  }
  if (stopForTouched(cacheDir)) return 3
  if (status === "stale")
    console.log("[approve-board] STALE: the board changed after its approval")
  const blocks = printBlocks(cacheDir)
  if (blocks.length > 0) console.log(`[approve-board] ${turnCost(cacheDir)}`)
  for (const f of remainingFindings(cacheDir))
    if (f.severity !== "block")
      console.log(
        `[approve-board] LEFT ${f.severity} ${f.id} ${f.board}: ${f.problem}`
      )
  for (const name of remainingMissing(cacheDir))
    console.log(`[approve-board] MISSING_DECISION ${name}`)
  for (const file of missingPictures(cacheDir))
    console.log(`[approve-board] NO_PICTURE ${file}`)
  if (capturesLeftOut(cacheDir).length > 0)
    console.log(
      "[approve-board] LEFT_OUT 화면 캡처: the user goes on without the brand's pictures"
    )
  for (const row of decisionRows(
    readFileSync(join(cacheDir, DECISIONS), "utf8")
  )) {
    console.log(
      `[approve-board] DECISION ${row.id} (추천 ${row.recommendation}): ${row.question}`
    )
    for (const o of row.options)
      console.log(
        `[approve-board] OPTION ${row.id} ${o.key} [${o.policy}${o.selectable ? "" : ", 고를 수 없음"}] ${o.label}: ${o.what}${o.file === "" ? "" : ` (${join(cacheDir, o.file)})`}`
      )
  }
  console.log(
    blocks.length > 0
      ? "[approve-board] ASK: show the BLOCKING lines at the top, the LEFT and MISSING_DECISION lines and the table; say how many AGENTS the last turn ran; ask 한 바퀴 더 / 이대로 승인 / 취소 together with 추천대로 / 몇 개만 바꾸기 / 고치고 다시"
      : "[approve-board] ASK: show the LEFT and MISSING_DECISION lines and the table, and ask 추천대로 / 몇 개만 바꾸기 / 고치고 다시 / 취소, then call answer"
  )
  return 4
}

function answer(
  cacheDir: string,
  changes: Record<string, string>,
  withBlocking: boolean
): number {
  if (stopForTouched(cacheDir)) return 3
  if (!withBlocking && printBlocks(cacheDir).length > 0) {
    console.log(
      "[approve-board] ASK: blocking findings are left; approve only after the user picks 이대로 승인, with --with-blocking"
    )
    return 4
  }
  const text = readFileSync(join(cacheDir, DECISIONS), "utf8")
  const { choices, problems } = resolveChoices(text, changes)
  if (problems.length > 0) {
    for (const p of problems) console.log(`[approve-board] PROBLEM ${p}`)
    console.log("[approve-board] ASK: nothing was approved; ask again")
    return 4
  }
  writeFileSync(
    join(cacheDir, DECISIONS_DOCUMENT),
    decisionsDocument(text, choices)
  )
  writeFileSync(
    join(cacheDir, APPROVAL_FILE),
    approvalRecord({
      board: hashedBoard(cacheDir),
      choices,
      at: new Date().toISOString(),
    })
  )
  console.log(
    `[approve-board] APPROVED: decisions_path is ${join(cacheDir, DECISIONS_DOCUMENT)}`
  )
  const logo = pickedLogoFile(text, choices)
  if (logo !== null)
    console.log(
      `[approve-board] LOGO ${join(cacheDir, logo)}: place it as Stage 4a step 1 says`
    )
  return 0
}

function published(cacheDir: string, from: string): number {
  const local = boardHash(filesUnder(join(cacheDir, PROJECT))).files
  const remote = boardHash(filesUnder(from)).files
  const problems = publishedMismatch(local, remote)
  for (const p of problems) console.log(`[approve-board] DIFFERS ${p}`)
  if (problems.length > 0) return 4
  console.log(
    `[approve-board] SAME: ${Object.keys(local).length} published files match the local board`
  )
  return 0
}

function main(): number {
  const [mode, ...given] = process.argv.slice(2)
  const withBlocking = given.includes("--with-blocking")
  const rest = given.filter((arg) => arg !== "--with-blocking")
  const flags: Record<string, string> = {}
  for (let i = 0; i < rest.length; i += 2) {
    const flag = rest[i] ?? ""
    const value = rest[i + 1]
    if (
      !["--cache", "--change", "--from"].includes(flag) ||
      value === undefined ||
      flag in flags
    ) {
      flags.bad = flag
      break
    }
    flags[flag] = value
  }
  const allowed: Record<string, Array<string>> = {
    ask: ["--cache"],
    answer: ["--cache", "--change"],
    published: ["--cache", "--from"],
  }
  const ok =
    mode !== undefined &&
    mode in allowed &&
    flags.bad === undefined &&
    "--cache" in flags &&
    Object.keys(flags).every((f) => allowed[mode]?.includes(f)) &&
    (mode !== "published" || "--from" in flags) &&
    (mode === "answer" || !withBlocking)
  if (!ok) {
    console.error(
      "[approve-board] usage: ask --cache <entry cache> | answer --cache <entry cache> [--change <id>=<key>,...] [--with-blocking] | published --cache <entry cache> --from <folder>"
    )
    return 2
  }
  let cacheDir: string
  try {
    cacheDir = entryCache(flags["--cache"] ?? "", REPO_ROOT)
  } catch (error) {
    console.error(`[approve-board] ${(error as Error).message}`)
    return 2
  }
  for (const need of [PROJECT, DECISIONS])
    if (!existsSync(join(cacheDir, need))) {
      console.error(`[approve-board] no ${need}: the skill has built no board`)
      return 2
    }
  if (mode !== "published") {
    const problems = logoProblems(cacheDir)
    for (const p of problems) console.error(`[approve-board] ${p}`)
    if (problems.length > 0) {
      console.error(
        "[approve-board] the board brief must carry the logo pick; rerun it"
      )
      return 2
    }
  }
  if (mode === "ask") return ask(cacheDir)
  if (mode === "published") {
    const from = flags["--from"] ?? ""
    if (!existsSync(from) || !statSync(from).isDirectory()) {
      console.error(`[approve-board] --from is not a folder: ${from}`)
      return 2
    }
    return published(cacheDir, from)
  }
  let changes: Record<string, string>
  try {
    changes = parseChanges(flags["--change"])
  } catch (error) {
    console.error(`[approve-board] ${(error as Error).message}`)
    return 2
  }
  return answer(cacheDir, changes, withBlocking)
}

try {
  process.exit(main())
} catch (error) {
  console.error("[approve-board] failed:", error)
  process.exit(1)
}
