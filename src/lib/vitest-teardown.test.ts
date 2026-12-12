import { spawnSync } from "node:child_process"
import { beforeAll, describe, expect, it } from "vitest"

// vitest loads vite.config.ts with every site plugin. A plugin that starts
// something on the test server and never stops it costs every test run the
// full teardown timeout, and the run still passes, so nothing else notices.
// A real vitest run is the only place that shows it.

const ROOT = process.cwd()
const TARGET = "src/lib/cache-headers.test.ts"
const TEARDOWN_MS = 1000

function runVitestOnce(): { status: number | null; out: string } {
  // Drop the variables this outer run set, so the child starts as a fresh
  // `pnpm test` would.
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([key]) => !key.startsWith("VITEST"))
  )
  const r = spawnSync(
    process.execPath,
    [
      "node_modules/vitest/vitest.mjs",
      "run",
      TARGET,
      `--teardownTimeout=${TEARDOWN_MS}`,
    ],
    { cwd: ROOT, encoding: "utf8", env, timeout: 60_000 }
  )
  return { status: r.status, out: `${r.stdout}${r.stderr}` }
}

describe("vitest with the site config", () => {
  let run: { status: number | null; out: string }
  beforeAll(() => {
    run = runVitestOnce()
  }, 60_000)

  it("passes the one file it runs", () => {
    expect(run.status, run.out).toBe(0)
    expect(run.out).toContain("1 passed")
  })

  it("closes its Vite servers within the teardown timeout", () => {
    expect(run.out).not.toContain("close timed out")
    expect(run.out).not.toMatch(/prevents \d+ Vite servers? from exiting/)
  })

  it("loads no module that fails to evaluate", () => {
    expect(run.out).not.toContain("module is not defined")
  })
})
