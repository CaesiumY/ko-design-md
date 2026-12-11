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
// not be read, 2 for an argument, a stale entry, a self-check that already
// fails unmutated, a backup it cannot read or another run in progress, 130 when
// stopped by a signal.
//
// Needs the browser the self-check needs. The original of the file being broken
// is kept under `.claude/cache/contrast-mutations/` (ignored by git) until it is
// back, and the next run puts it back first if a run was killed in between. A
// lock file there keeps two runs in one checkout from breaking files at once.

import { spawn } from "node:child_process"
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import {
  renderTable,
  restoreLeftover,
  runMutations,
} from "../src/lib/contrast-mutations"
import { CONTRAST_MUTATIONS } from "./audit-contrast-mutations"
import type { ChildProcess } from "node:child_process"
import type { SelfCheckRun } from "../src/lib/contrast-mutations"

const ROOT = fileURLToPath(new URL("..", import.meta.url))
const BACKUP_DIR = join(ROOT, ".claude", "cache", "contrast-mutations")
const LOCK = join(BACKUP_DIR, "lock")
/** A self-check takes about a minute; ten means it hung. */
const SELF_CHECK_TIMEOUT_MS = 10 * 60 * 1000

function fail(message: string): never {
  console.error(message)
  process.exit(2)
}

type Args = { only: Array<string>; restore: boolean }

/** Every argument check, so a bad one is refused before the lock is taken. */
function parseArgs(argv: Array<string>): Args {
  const only: Array<string> = []
  let restore = false
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === "--restore") restore = true
    else if (a === "--only") {
      const val = argv.at(++i)
      if (val === undefined || val === "" || val.startsWith("--")) {
        fail("Error: --only requires a mutation id")
      }
      if (!only.includes(val)) only.push(val)
    } else fail(`Unknown argument: ${a}`)
  }
  if (restore && only.length > 0) {
    fail("Error: --restore takes no --only; it puts back whatever was left")
  }
  const known = CONTRAST_MUTATIONS.map((m) => m.id)
  const unknown = only.filter((id) => !known.includes(id))
  if (unknown.length > 0) {
    fail(
      `Error: no mutation named ${unknown.join(", ")}. Known: ${known.join(", ")}`
    )
  }
  return { only, restore }
}

// The self-check stays in this process's group, so Ctrl-C and a closed
// terminal reach it directly; a signal sent to this process alone is passed
// on. Playwright, inside the self-check, closes the browser it started on
// such a signal; a self-check that then still hangs is ended by the timeout.
let current: ChildProcess | null = null

function signalSelfCheck(signal: NodeJS.Signals): void {
  current?.kill(signal)
}

function runSelfCheck(): Promise<SelfCheckRun> {
  return new Promise((done, reject) => {
    const child = spawn(
      process.execPath,
      ["--import", "tsx", "scripts/audit-contrast.ts", "--self-check"],
      { cwd: ROOT, stdio: ["ignore", "pipe", "pipe"] }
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

/** False when another run holds the lock and is still alive. */
function takeLock(): boolean {
  mkdirSync(BACKUP_DIR, { recursive: true })
  const claim = (): boolean => {
    try {
      writeFileSync(LOCK, String(process.pid), { flag: "wx" })
      return true
    } catch {
      return false
    }
  }
  if (claim()) return true
  const pid = Number(readFileSync(LOCK, "utf8"))
  if (Number.isInteger(pid) && pid > 0 && alive(pid)) return false
  // The run that held it is gone; its backup, if any, is restored next. Two
  // runs started at the same moment after a crash can both get past here;
  // the lock guards against a second run started by hand, not that.
  rmSync(LOCK, { force: true })
  return claim()
}

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return true
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === "EPERM"
  }
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2))
  if (!takeLock()) {
    fail(
      "Error: another mutation run is in progress in this checkout. Wait " +
        "for it, or stop it and run with --restore. If no run is going, " +
        `delete ${LOCK} and run again.`
    )
  }
  // On exit rather than in a finally: fail() exits without unwinding.
  process.on("exit", () => {
    rmSync(LOCK, { force: true })
  })
  await run(args)
}

async function run(args: Args): Promise<void> {
  let restored: string | null
  try {
    restored = restoreLeftover(ROOT, BACKUP_DIR)
  } catch (e) {
    fail(`Error: ${(e as Error).message}`)
  }
  if (restored !== null) {
    console.error(
      `Note: restored ${restored}, left broken by a run that stopped`
    )
  }
  if (args.restore) {
    if (restored === null) console.log("Nothing to restore.")
    return
  }

  const chosen =
    args.only.length === 0
      ? CONTRAST_MUTATIONS
      : CONTRAST_MUTATIONS.filter((m) => args.only.includes(m.id))

  // A signal is passed on to the self-check (Ctrl-C reaches it twice, which
  // ends it either way), and these handlers keep this process alive long
  // enough to put the file back and print what it has. A second signal still
  // finds them, so a hung restore needs SIGKILL, and the next run's
  // restoreLeftover covers that.
  let stopped = false
  const stop = (signal: NodeJS.Signals): void => {
    stopped = true
    signalSelfCheck(signal)
  }
  process.on("SIGINT", stop)
  process.on("SIGTERM", stop)
  process.on("SIGHUP", stop)

  console.error("Self-check, unmutated…")
  let done = 0
  const result = await runMutations(chosen, {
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

await main()
