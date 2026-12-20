// Board prep, research report: the check after the report workflow. The
// writing agent leaves a draft and the reading agent its value check; this
// command adds the checks a script can make (`board-prep/report.ts`) and keeps
// the report only when nothing blocks.
//
// Usage: tsx research-report.ts check --cache <repo>/.claude/cache/design-md/{slug}
//
// Files, under `{cache}/board-prep/`:
//   ledger/sources.json       the adopted facts, from `pnpm board-prep:ledger sources`
//   research/leftover.json    the tasks the follow-up rounds left, when there are
//   report/draft.md           the writing agent's draft
//   report/value-check.json   the reading agent's findings
//   report/report-check.json  this check's blocks and warnings
//   report/research-report.md the kept report, written last; while it is
//                             there the command skips
//
// Exit codes: 0 kept or skipped, 3 nothing to check yet or a block (the
// lines say which), 2 a bad call, 1 failed.

import { copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { boardPaths } from "./board-prep/board-files"
import { entryCache } from "./board-prep/plan"
import {
  LEFTOVER_FILE,
  REPORT_CHECK_FILE,
  REPORT_DIR,
  REPORT_DRAFT_FILE,
  REPORT_FILE,
  REPORT_VALUE_CHECK_FILE,
  checkReportFormat,
  checkReportValues,
  leftoverIds,
  valueCheckBlocks,
} from "./board-prep/report"
import type { Evidence } from "./board-prep/ledger"

// This file sits in .claude/skills/design-md/scripts/.
const REPO_ROOT = fileURLToPath(new URL("../../../../", import.meta.url))

const say = (line: string) => console.log(`[report] ${line}`)
const fail = (line: string) => {
  console.error(`[report] ${line}`)
  return 3
}

function check(cacheDir: string): number {
  const dir = join(cacheDir, REPORT_DIR)
  const done = join(dir, REPORT_FILE)
  if (existsSync(done)) {
    say(`REPORT_SKIPPED: ${done} is written`)
    return 0
  }
  const sources = boardPaths(cacheDir).ledgerSources
  if (!existsSync(sources))
    return fail(
      `NO_SOURCES: run pnpm board-prep:ledger sources first (${sources}); with no adopted fact there is no report`
    )
  const draft = join(dir, REPORT_DRAFT_FILE)
  if (!existsSync(draft))
    return fail(`NO_DRAFT: run the report workflow first (${draft})`)
  const valueCheck = join(dir, REPORT_VALUE_CHECK_FILE)
  if (!existsSync(valueCheck))
    return fail(`NO_VALUE_CHECK: run the report workflow again (${valueCheck})`)

  const evidence = (
    JSON.parse(readFileSync(sources, "utf8")) as { evidence: Array<Evidence> }
  ).evidence
  const leftoverPath = join(cacheDir, LEFTOVER_FILE)
  const leftover = existsSync(leftoverPath)
    ? leftoverIds(readFileSync(leftoverPath, "utf8"))
    : []
  const text = readFileSync(draft, "utf8")
  const values = checkReportValues(text, evidence)
  const blocks = [
    ...checkReportFormat(text, leftover),
    ...values.blocks,
    ...valueCheckBlocks(readFileSync(valueCheck, "utf8")),
  ]
  writeFileSync(
    join(dir, REPORT_CHECK_FILE),
    `${JSON.stringify({ blocks, warns: values.warns, leftover }, null, 2)}\n`
  )
  for (const w of values.warns) say(`WARN ${w}`)
  if (blocks.length > 0) {
    for (const b of blocks) console.error(`[report] BLOCK ${b}`)
    return fail(`REPORT_BLOCKED: ${blocks.length}; ${REPORT_FILE} not written`)
  }
  copyFileSync(draft, done)
  say(`REPORT_DONE: ${done}`)
  return 0
}

function main(): number {
  const [mode, flag, given, ...rest] = process.argv.slice(2)
  if (mode !== "check" || flag !== "--cache" || !given || rest.length > 0) {
    console.error("[report] usage: check --cache <entry cache>")
    return 2
  }
  let cacheDir: string
  try {
    cacheDir = entryCache(given, REPO_ROOT)
  } catch (error) {
    console.error(`[report] ${(error as Error).message}`)
    return 2
  }
  return check(cacheDir)
}

try {
  process.exit(main())
} catch (error) {
  console.error("[report] failed:", error)
  process.exit(1)
}
