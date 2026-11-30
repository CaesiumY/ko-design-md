import { spawnSync } from "node:child_process"
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterAll, describe, expect, it } from "vitest"
import { BROWSER_INSTALL_COMMAND } from "../../docs-crawler/scripts/crawl/fetch-page"
import {
  DESIGN_MD_CHECK_BROWSER_SCRIPT,
  DESIGN_MD_COLLECT_SCREENS_SCRIPT,
} from "../../../../src/lib/skill-asset-paths"
import { doneMarker, parseCollectArgs, pendingTargets } from "./board-prep/plan"

// The collector and the browser check, run as the skill runs them, on a
// machine with no browser. Pointing PLAYWRIGHT_BROWSERS_PATH at an empty
// directory makes `chromium.launch()` fail exactly as it does where Chromium
// was never installed (the precedent is observe-staged-contrast-cli.test.ts),
// so no browser starts and no site is reached: the address is a closed local
// port, and the run must stop before it would be fetched.

const CLI_TIMEOUT = 60_000
const scratch = mkdtempSync(join(tmpdir(), "board-prep-collect-"))
const noBrowsers = mkdtempSync(join(tmpdir(), "board-prep-no-browser-"))
const cache = join(scratch, ".claude", "cache", "design-md", "demo")
const URL_ = "http://127.0.0.1:9/"

afterAll(() => {
  rmSync(scratch, { recursive: true, force: true })
  rmSync(noBrowsers, { recursive: true, force: true })
})

function run(script: string, args: Array<string>) {
  const r = spawnSync(process.execPath, ["--import", "tsx", script, ...args], {
    cwd: process.cwd(),
    encoding: "utf8",
    timeout: CLI_TIMEOUT,
    env: { ...process.env, PLAYWRIGHT_BROWSERS_PATH: noBrowsers },
  })
  return { status: r.status, out: `${r.stdout}${r.stderr}` }
}

describe("board-prep without a browser", () => {
  it(
    "names the install command and installs nothing",
    { timeout: CLI_TIMEOUT },
    () => {
      const r = run(DESIGN_MD_CHECK_BROWSER_SCRIPT, [])
      expect(r.status, r.out).toBe(3)
      expect(r.out).toContain(BROWSER_INSTALL_COMMAND)
      expect(readdirSync(noBrowsers)).toEqual([])
    }
  )

  it("collects nothing and writes nothing", { timeout: CLI_TIMEOUT }, () => {
    const r = run(DESIGN_MD_COLLECT_SCREENS_SCRIPT, [
      "--cache",
      cache,
      "--urls",
      URL_,
    ])
    expect(r.status, r.out).toBe(3)
    expect(r.out).toContain(BROWSER_INSTALL_COMMAND)
    expect(readdirSync(noBrowsers)).toEqual([])
    expect(existsSync(join(cache, "board-prep"))).toBe(false)
  })

  it(
    "still skips a collection its marker says is finished",
    { timeout: CLI_TIMEOUT },
    () => {
      const { plan } = parseCollectArgs(["--cache", cache, "--urls", URL_])
      const dir = join(cache, "board-prep", "collect")
      mkdirSync(dir, { recursive: true })
      writeFileSync(
        join(dir, "done.json"),
        JSON.stringify(
          doneMarker(pendingTargets(null, plan), [], "2026-11-30T00:00:00Z")
        )
      )
      const r = run(DESIGN_MD_COLLECT_SCREENS_SCRIPT, [
        "--cache",
        cache,
        "--urls",
        URL_,
      ])
      expect(r.status, r.out).toBe(0)
      expect(r.out).toContain("COLLECT_SKIPPED")
      expect(readdirSync(dir)).toEqual(["done.json"])
    }
  )

  it(
    "refuses a folder that is not an entry cache",
    { timeout: CLI_TIMEOUT },
    () => {
      const r = run(DESIGN_MD_COLLECT_SCREENS_SCRIPT, [
        "--cache",
        join(scratch, "public", "preview", "demo"),
        "--urls",
        URL_,
      ])
      expect(r.status, r.out).toBe(2)
      expect(existsSync(join(scratch, "public"))).toBe(false)
    }
  )
})
