// `pnpm typecheck:unchecked-index`: tsc over the whole repository with
// noUncheckedIndexedAccess on, failing only on errors in paths the migration
// list names. The list rules and the verdict live in src/lib/unchecked-index.ts.
import { execFileSync, spawnSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import {
  MIGRATION_LIST_FILE,
  UNCHECKED_INDEX_TSCONFIG,
  entriesMatchingNothing,
  judgeTscRun,
  parseMigrationList,
} from "../src/lib/unchecked-index"

const entries = parseMigrationList(readFileSync(MIGRATION_LIST_FILE, "utf8"))

const tracked = execFileSync("git", ["ls-files"], { encoding: "utf8" })
  .split("\n")
  .filter((line) => line !== "")
const unmatched = entriesMatchingNothing(entries, tracked)
if (unmatched.length > 0) {
  console.error(
    `[unchecked-index] ${MIGRATION_LIST_FILE} names paths no tracked file falls under: ` +
      `${unmatched.join(", ")}. Fix the entry, or drop it if the files moved.`
  )
  process.exit(1)
}

// Node runs tsc's entry script directly, so no shell resolves `tsc` on Windows.
const tsc = createRequire(import.meta.url).resolve("typescript/bin/tsc")
const run = spawnSync(
  process.execPath,
  [tsc, "-p", UNCHECKED_INDEX_TSCONFIG, "--noEmit", "--pretty", "false"],
  { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }
)
if (run.error) throw run.error

const verdict = judgeTscRun(
  { status: run.status, output: `${run.stdout}${run.stderr}` },
  entries
)
for (const failure of verdict.failures) console.error(failure)
const summary =
  `${verdict.failures.length} error(s) in migrated paths, ` +
  `${verdict.ignored} in paths not yet on ${MIGRATION_LIST_FILE}`
if (verdict.failures.length > 0) {
  console.error(
    `[unchecked-index] FAILED: ${summary}. Handle each empty value as ADR 0022 says.`
  )
  process.exit(1)
}
console.log(`[unchecked-index] ok: ${summary}`)
