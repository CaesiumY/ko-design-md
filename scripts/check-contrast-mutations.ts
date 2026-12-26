// Run every mutation in `scripts/audit-contrast-mutations.ts`: break the code,
// run `pnpm audit:contrast --self-check`, check the anchors the entry names
// failed. Prints one table row per mutation.
//
//   pnpm audit:contrast:mutations                    every entry
//   pnpm audit:contrast:mutations --only <id> ...    the named entries
//
// Exit 0 when every mutation was caught, 1 when one was missed or its run could
// not be read, 2 for an argument, a stale entry, a copy it cannot make or a
// self-check that already fails unmutated, 130 when stopped by a signal.
//
// Needs the browser the self-check needs. The code is broken in a copy of the
// working tree made at the start (src/lib/work-tree-copy.ts), uncommitted
// changes included, so the tree can be edited, linted and committed meanwhile.
// The copy goes at the end; one a killed run left goes when the next run starts,
// unless another process has its process id by then.

import { spawn } from "node:child_process"
import { tmpdir } from "node:os"
import { fileURLToPath } from "node:url"
import { renderTable, runMutations } from "../src/lib/contrast-mutations"
import {
  copyWorkTree,
  removeCopy,
  sweepCopies,
} from "../src/lib/work-tree-copy"
import { CONTRAST_MUTATIONS } from "./audit-contrast-mutations"
import type { ChildProcess } from "node:child_process"
import type { SelfCheckRun } from "../src/lib/contrast-mutations"

const ROOT = fileURLToPath(new URL("..", import.meta.url))
/** A self-check takes about a minute; ten means it hung. */
const SELF_CHECK_TIMEOUT_MS = 10 * 60 * 1000

function fail(message: string): never {
  console.error(message)
  process.exit(2)
}

/** The ids `--only` named, none for every mutation. */
function parseArgs(argv: Array<string>): Array<string> {
  const only: Array<string> = []
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === "--only") {
      const val = argv.at(++i)
      if (val === undefined || val === "" || val.startsWith("--")) {
        fail("Error: --only requires a mutation id")
      }
      if (!only.includes(val)) only.push(val)
    } else fail(`Unknown argument: ${a}`)
  }
  const known = CONTRAST_MUTATIONS.map((m) => m.id)
  const unknown = only.filter((id) => !known.includes(id))
  if (unknown.length > 0) {
    fail(
      `Error: no mutation named ${unknown.join(", ")}. Known: ${known.join(", ")}`
    )
  }
  return only
}

// The self-check stays in this process's group, so Ctrl-C and a closed
// terminal reach it directly; a signal sent to this process alone is passed
// on. Playwright, inside the self-check, closes the browser it started on
// such a signal; a self-check that then still hangs is ended by the timeout.
let current: ChildProcess | null = null

function signalSelfCheck(signal: NodeJS.Signals): void {
  current?.kill(signal)
}

function runSelfCheck(root: string): Promise<SelfCheckRun> {
  return new Promise((done, reject) => {
    const child = spawn(
      process.execPath,
      ["--import", "tsx", "scripts/audit-contrast.ts", "--self-check"],
      { cwd: root, stdio: ["ignore", "pipe", "pipe"] }
    )
    current = child
    let output = ""
    child.stdout.setEncoding("utf8").on("data", (d: string) => (output += d))
    child.stderr.setEncoding("utf8").on("data", (d: string) => (output += d))
    let timedOut = false
    let killer: NodeJS.Timeout | undefined
    // SIGTERM first so Playwright can close the browser; SIGKILL if it hangs.
    const timer = setTimeout(() => {
      timedOut = true
      child.kill("SIGTERM")
      killer = setTimeout(() => child.kill("SIGKILL"), 10_000)
    }, SELF_CHECK_TIMEOUT_MS)
    const settle = (): void => {
      clearTimeout(timer)
      clearTimeout(killer)
      current = null
    }
    child.on("error", (e) => {
      settle()
      reject(e)
    })
    child.on("close", (status) => {
      settle()
      if (timedOut) output += "\n(self-check timed out and was killed)"
      done({ status, output })
    })
  })
}

async function main(): Promise<void> {
  const only = parseArgs(process.argv.slice(2))
  const chosen =
    only.length === 0
      ? CONTRAST_MUTATIONS
      : CONTRAST_MUTATIONS.filter((m) => only.includes(m.id))

  // A signal is passed on to the self-check (Ctrl-C reaches it twice, which
  // ends it either way), and these handlers keep this process alive long
  // enough to remove the copy and print what it has. They are in place before
  // the copy is made, or a signal in between would leave it.
  let stopped = false
  const stop = (signal: NodeJS.Signals): void => {
    stopped = true
    signalSelfCheck(signal)
  }
  process.on("SIGINT", stop)
  process.on("SIGTERM", stop)
  process.on("SIGHUP", stop)

  for (const stuck of sweepCopies(tmpdir())) {
    console.error(`Note: could not remove ${stuck}, left by a run that stopped`)
  }
  let copy: string
  try {
    copy = copyWorkTree(ROOT, tmpdir())
  } catch (e) {
    fail(`Error: could not copy the working tree: ${(e as Error).message}`)
  }
  // On exit rather than in a finally: fail() exits without unwinding.
  process.on("exit", () => {
    try {
      removeCopy(copy)
    } catch (e) {
      console.error(`Note: could not remove ${copy}: ${(e as Error).message}`)
    }
  })

  console.error("Self-check, unmutated…")
  let done = 0
  const result = await runMutations(chosen, {
    root: copy,
    runSelfCheck: () => runSelfCheck(copy),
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

await main()
