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
// A server that never closes makes the run wait this long before vitest gives
// up, so this is also the cap on the whole run's time: a run that reaches it
// hung, even if vitest rewords its warnings. A healthy run takes a few seconds
// alone and can pass 20 s when the rest of `pnpm test` loads the machine, so
// the cap sits well above that.
const TEARDOWN_MS = 60_000
const CHILD_LIMIT_MS = 120_000
// Longer than the child's limit, so a killed child still reaches the assertions
// with its output instead of failing the hook on time.
const HOOK_LIMIT_MS = CHILD_LIMIT_MS + 10_000

type VitestRun = { status: number | null; out: string; durationMs: number }

function runVitestOnce(): VitestRun {
  // Drop the variables this outer run set, so the child starts as a fresh
  // `pnpm test` would.
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([key]) => !key.startsWith("VITEST"))
  )
  const startedAt = performance.now()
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
  const durationMs = performance.now() - startedAt
  return {
    status: result.status,
    durationMs,
    out: stripVTControlCharacters(
      [
        result.stdout,
        result.stderr,
        result.error?.message,
        result.signal && `child stopped by ${result.signal}`,
      ]
        .filter(Boolean)
        .join("\n")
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
    expect(run.durationMs, run.out).toBeLessThan(TEARDOWN_MS)
    expect(run.out).not.toContain("close timed out")
    expect(run.out).not.toMatch(/prevents (\d+ )?Vite servers? from exiting/)
  })

  // A server-side runner that a plugin starts on the test server reads the app
  // entry and fails on React's CommonJS build with this error.
  it("loads no module that fails to evaluate", () => {
    expect(run.out).not.toContain("module is not defined")
  })
})
