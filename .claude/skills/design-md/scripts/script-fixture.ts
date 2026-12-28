import { spawnSync } from "node:child_process"
import { format } from "node:util"
import { vi } from "vitest"

// Two ways for a test to run a board prep command. Both give its exit code and
// what it printed.

export const CLI_TIMEOUT = 60_000

/**
 * The command as a process of its own, as the skill starts it. Each takes a
 * second or more, so it is for the tests of the real exit code and output.
 */
export const spawnScript = (script: string, ...args: Array<string>) => {
  const r = spawnSync(process.execPath, ["--import", "tsx", script, ...args], {
    encoding: "utf8",
    timeout: CLI_TIMEOUT,
  })
  return { status: r.status, out: `${r.stdout}${r.stderr}` }
}

/**
 * The command's file loaded afresh in this process. `load` imports it, and the
 * file must end in `process.exit` without waiting for anything. The first
 * `process.exit` ends the call: the stub throws there, and what the script's
 * own catch then says or exits with is not the command's. Nothing cuts off a
 * command that hangs, as the timeout of `spawnScript` does.
 */
export const loadScript = async (
  load: () => Promise<unknown>,
  ...args: Array<string>
) => {
  const exited = new Error("process.exit")
  const lines: Array<string> = []
  let status: number | undefined
  const say = (...said: Array<unknown>) => {
    if (status === undefined) lines.push(format(...said))
  }
  const argv = process.argv
  const spies = [
    vi.spyOn(console, "log").mockImplementation(say),
    vi.spyOn(console, "error").mockImplementation(say),
    vi.spyOn(process, "exit").mockImplementation((code) => {
      status ??= Number(code ?? 0)
      throw exited
    }),
  ]
  process.argv = [...argv.slice(0, 2), ...args]
  vi.resetModules()
  try {
    await load()
  } catch (error) {
    if (error !== exited) throw error
  } finally {
    process.argv = argv
    for (const spy of spies) spy.mockRestore()
  }
  if (status === undefined) throw new Error("the script never exited")
  return { status, out: lines.join("\n") }
}
