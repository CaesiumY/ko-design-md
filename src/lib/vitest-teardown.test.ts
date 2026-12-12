import { spawnSync } from "node:child_process"
import { stripVTControlCharacters } from "node:util"
import { beforeAll, describe, expect, it } from "vitest"

// vitest loads vite.config.ts and the site plugins in it (Nitro is left out
// for tests, see vite.config.ts). A plugin that starts something on the test
// server and never stops it costs every test run the full teardown timeout,
// and the run still passes, so nothing else notices. A real vitest run is the
// only place that shows it.

const ROOT = process.cwd()
// Any small test file that imports no plugin-built module will do: the run
// is here for its startup and teardown, not for what it tests.
const TARGET = "src/lib/cache-headers.test.ts"
// Short enough that a hang fails this test in about a second, not the default 10.
const TEARDOWN_MS = 1000
// The child run and the hook that waits for it share one limit.
const RUN_LIMIT_MS = 60_000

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
    { cwd: ROOT, encoding: "utf8", env, timeout: RUN_LIMIT_MS }
  )
  return {
    status: result.status,
    out: stripVTControlCharacters(`${result.stdout}${result.stderr}`),
  }
}

describe("vitest with the site config", () => {
  let run: VitestRun
  beforeAll(() => {
    run = runVitestOnce()
  }, RUN_LIMIT_MS)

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
