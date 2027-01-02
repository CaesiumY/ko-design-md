// Commands that end with the script that runs them. `tsx` kills a script that
// does not answer a signal within a few hundredths of a second, before it can
// clean up, so a command that takes longer may not block the script.
import { spawn } from "node:child_process"
import { constants } from "node:os"
import type { ChildProcess } from "node:child_process"

let running: ChildProcess | null = null

/**
 * Runs `command` in `dir`; its warnings are shown, its output when it fails.
 * With `shell`, nothing is quoted.
 */
export function runIn(
  dir: string,
  command: string,
  args: ReadonlyArray<string>,
  { shell = false } = {}
): Promise<void> {
  return new Promise((done, reject) => {
    const line = [command, ...args].join(" ")
    // One string for a shell: an args array with `shell: true` is deprecated
    // (DEP0190).
    const child = spawn(shell ? line : command, shell ? [] : args, {
      cwd: dir,
      shell,
      stdio: ["ignore", "pipe", "inherit"],
    })
    running = child
    let output = ""
    child.stdout.setEncoding("utf8").on("data", (d: string) => (output += d))
    const fail = (why: string): void =>
      reject(new Error(`\`${line}\` failed in ${dir}:\n${why}`))
    child.on("error", (e) => fail(e.message))
    child.on("close", (status) => {
      running = null
      if (status === 0) done()
      else fail(output)
    })
  })
}

/**
 * On a signal, ends the command that is running, then this process with 128
 * and the signal's number. What `process.on("exit")` cleans up is cleaned up.
 */
export function exitOnSignal(): void {
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const) {
    process.on(signal, () => {
      const exit = () => process.exit(128 + constants.signals[signal])
      if (running === null) return exit()
      running.on("close", exit)
      running.kill(signal)
    })
  }
}
