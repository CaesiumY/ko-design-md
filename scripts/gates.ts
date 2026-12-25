// CI's pre-build checks, and the local warnings after them, as one command:
//
//   pnpm gates                  # branch checks against origin/main, as for a PR on main
//   pnpm gates --base <ref>     # a branch stacked on another: compare with that one
//   pnpm gates --keep-going     # run every step past a failure, list the failures at the end
//
// The steps, argument parsing and run loop live in src/lib/gates.ts; this file
// only spawns the processes.
import { spawnSync } from "node:child_process"
import { parseGatesArgs, runGates } from "../src/lib/gates"

const run = parseGatesArgs(process.argv.slice(2))
if (run === null) {
  console.error("usage: pnpm gates [--base <ref>] [--keep-going]")
  process.exit(2)
}

const code = runGates(
  run.steps,
  (step) => {
    // One command string through a shell: `pnpm` is `pnpm.cmd` on Windows,
    // which only a shell resolves, and an args array with `shell: true` is
    // deprecated (DEP0190). Every piece is
    // a constant of the step lists or a ref parseGatesArgs admitted.
    const command = ["pnpm", "run", step.script, ...(step.args ?? [])].join(" ")
    return spawnSync(command, { stdio: "inherit", shell: true }).status
  },
  (line) => console.log(line),
  { keepGoing: run.keepGoing }
)
process.exit(code)
