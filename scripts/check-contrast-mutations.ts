// Run every mutation in `scripts/audit-contrast-mutations.ts`: break the code,
// run `pnpm audit:contrast --self-check`, check the anchors the entry names
// failed, put the code back. Prints one table row per mutation.
//
//   pnpm audit:contrast:mutations                    every entry
//   pnpm audit:contrast:mutations --only <id> ...    the named entries
//   pnpm audit:contrast:mutations --restore          only put back a file an
//                                                    interrupted run left broken
//
// Exit 0 when every mutation was caught, 1 when one was missed or its run could
// not be read, 2 for an argument, a stale entry or a self-check that already
// fails unmutated, 130 when stopped by a signal.
//
// Needs the browser the self-check needs. The original of the file being broken
// is kept under `.claude/cache/contrast-mutations/` (ignored by git) until it is
// back, and the next run puts it back first if a run was killed in between.

import { spawnSync } from "node:child_process"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import {
  renderTable,
  restoreLeftover,
  runMutations,
} from "../src/lib/contrast-mutations"
import { CONTRAST_MUTATIONS } from "./audit-contrast-mutations"
import type { SelfCheckRun } from "../src/lib/contrast-mutations"

const ROOT = fileURLToPath(new URL("..", import.meta.url))
const BACKUP_DIR = join(ROOT, ".claude", "cache", "contrast-mutations")

function fail(message: string): never {
  console.error(message)
  process.exit(2)
}

function parseArgs(argv: Array<string>): {
  only: Array<string>
  restore: boolean
} {
  const only: Array<string> = []
  let restore = false
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === "--restore") restore = true
    else if (a === "--only") {
      const val = argv.at(++i)
      if (val === undefined || val.startsWith("--")) {
        fail("Error: --only requires a mutation id")
      }
      only.push(val)
    } else fail(`Unknown argument: ${a}`)
  }
  return { only, restore }
}

function runSelfCheck(): SelfCheckRun {
  const r = spawnSync(
    process.execPath,
    ["--import", "tsx", "scripts/audit-contrast.ts", "--self-check"],
    { cwd: ROOT, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }
  )
  if (r.error !== undefined) throw r.error
  return { status: r.status, output: `${r.stdout}${r.stderr}` }
}

function main(): void {
  const args = parseArgs(process.argv.slice(2))

  const restored = restoreLeftover(ROOT, BACKUP_DIR)
  if (restored !== null) {
    console.error(
      `Note: restored ${restored}, left broken by a run that stopped`
    )
  }
  if (args.restore) {
    if (restored === null) console.log("Nothing to restore.")
    return
  }

  const known = CONTRAST_MUTATIONS.map((m) => m.id)
  const unknown = args.only.filter((id) => !known.includes(id))
  if (unknown.length > 0) {
    fail(
      `Error: no mutation named ${unknown.join(", ")}. Known: ${known.join(", ")}`
    )
  }
  const chosen =
    args.only.length === 0
      ? CONTRAST_MUTATIONS
      : CONTRAST_MUTATIONS.filter((m) => args.only.includes(m.id))

  // Ctrl-C reaches the self-check too and ends it; the run then puts the file
  // back and stops before the next mutation instead of exiting mid-way.
  let stopped = false
  const stop = (): void => {
    stopped = true
  }
  process.on("SIGINT", stop)
  process.on("SIGTERM", stop)

  console.error("Self-check, unmutated…")
  let done = 0
  const result = runMutations(chosen, {
    root: ROOT,
    backupDir: BACKUP_DIR,
    runSelfCheck,
    shouldStop: () => stopped,
    onRow: (row) => {
      done++
      console.error(
        `[${done}/${chosen.length}] ${row.mutation.id}: ${row.outcome}`
      )
    },
  })

  if (result.kind === "invalid") {
    for (const e of result.errors) console.error(`Error: ${e}`)
    fail(
      "The mutation list no longer matches the code; " +
        "fix the entries in scripts/audit-contrast-mutations.ts."
    )
  }
  if (result.kind === "baseline-failed") {
    console.error(result.run.output)
    fail(
      "The self-check fails before any mutation, so a failing anchor would " +
        "prove nothing. Fix the self-check first."
    )
  }

  console.log(renderTable(result.rows))
  if (result.interrupted) {
    console.error(`Stopped after ${result.rows.length} of ${chosen.length}.`)
    process.exitCode = 130
    return
  }
  if (result.rows.some((r) => r.outcome !== "caught")) process.exitCode = 1
}

main()
