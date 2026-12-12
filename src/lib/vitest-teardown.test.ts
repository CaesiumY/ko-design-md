import { spawnSync } from "node:child_process"
import { stripVTControlCharacters } from "node:util"
import { beforeAll, describe, expect, it } from "vitest"

// vitest builds its server from vite.config.ts. A plugin there that starts
// something on the test server and never stops it costs every test run the
// full teardown timeout, and the run still passes, so nothing else notices.
// A real vitest run is the only place that shows it.

const ROOT = process.cwd()
// Any small test file that imports no plugin-built module will do: the run
// is here for its startup and teardown, not for what it tests.
const TARGET = "src/lib/cache-headers.test.ts"
// Short enough that a hang fails this test in about a second, not the default 10.
const TEARDOWN_MS = 1000
const CHILD_LIMIT_MS = 60_000
// Longer than the child's limit, so a killed child still reaches the assertions
// with its output instead of failing the hook on time.
const HOOK_LIMIT_MS = CHILD_LIMIT_MS + 10_000

type VitestRun = { status: number | null; out: string }

function runVitestOnce(): VitestRun {
  // Drop the variables this outer run set, so the child starts as a fresh
  // `pnpm test` would.
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([key]) => !key.startsWith("VITEST"))
  )
  const result = spawnSync(
    process.execPath,
    [
      "node_modules/vitest/vitest.mjs",
      "run",
      TARGET,
      `--teardownTimeout=${TEARDOWN_MS}`,
    ],
    { cwd: ROOT, encoding: "utf8", env, timeout: CHILD_LIMIT_MS }
  )
  return {
    status: result.status,
    // spawnSync sets error when the child can't finish on its own (killed at the
    // limit, failed to start, too much output), and the output alone would not
    // say so.
    out: stripVTControlCharacters(
      `${result.stdout}${result.stderr}${result.error ? `\n${result.error.message}` : ""}`
    ),
  }
}

describe("vitest with the site config", () => {
  let run: VitestRun
  beforeAll(() => {
    run = runVitestOnce()
  }, HOOK_LIMIT_MS)

  it("passes the one file it runs", () => {
    expect(run.status, run.out).toBe(0)
    expect(run.out).toMatch(/Test Files\s+1 passed/)
  })

  it("closes its Vite servers within the teardown timeout", () => {
    expect(run.out).not.toContain("close timed out")
    expect(run.out).not.toMatch(/prevents (\d+ )?Vite servers? from exiting/)
  })

  // A server-side runner that a plugin starts on the test server reads the app
  // entry and fails on React's CommonJS build with this error.
  it("loads no module that fails to evaluate", () => {
    expect(run.out).not.toContain("module is not defined")
  })
})
