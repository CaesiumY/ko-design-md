import { spawnSync } from "node:child_process"
import { mkdtempSync, readdirSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterAll, describe, expect, it } from "vitest"
import { COMPARE_USAGE } from "./preview-compare"

const CLI_TIMEOUT = 90_000
const noBrowsers = mkdtempSync(join(tmpdir(), "compare-preview-"))
afterAll(() => rmSync(noBrowsers, { recursive: true, force: true }))

function run(...args: Array<string>): { status: number | null; out: string } {
  const r = spawnSync(
    process.execPath,
    ["--import", "tsx", "scripts/compare-preview.ts", ...args],
    {
      cwd: process.cwd(),
      encoding: "utf8",
      timeout: CLI_TIMEOUT,
      env: { ...process.env, PLAYWRIGHT_BROWSERS_PATH: noBrowsers },
    }
  )
  return { status: r.status, out: `${r.stdout}${r.stderr}` }
}

describe("compare:preview where no browser is installed", () => {
  it(
    "refuses a bad call with exit 2 and the usage",
    { timeout: CLI_TIMEOUT },
    () => {
      const r = run("--slug")
      expect(r.status, r.out).toBe(2)
      expect(r.out).toContain(COMPARE_USAGE)
    }
  )

  it.each([
    ["a slug with no preview", ["--slug", "no-such-brand"], "no-such-brand"],
    ["the shared runtime folder", ["--slug", "_runtime"], "_runtime"],
    [
      "a commit git does not know",
      ["--slug", "toss", "--base", "no-such-commit"],
      "no-such-commit",
    ],
    ["a git option as the commit", ["--slug", "toss", "--base", "-h"], "-h"],
    [
      "a file as the commit",
      ["--slug", "toss", "--base", "HEAD:package.json"],
      "HEAD:package.json",
    ],
  ])("refuses %s with exit 2", { timeout: CLI_TIMEOUT }, (_, args, named) => {
    const r = run(...args)
    expect(r.status, r.out).toBe(2)
    expect(r.out).toContain(named)
  })

  it(
    "fails instead of passing without pictures, and installs nothing",
    { timeout: CLI_TIMEOUT },
    () => {
      const r = run("--slug", "toss", "--base", "HEAD")
      expect(r.status, r.out).toBe(1)
      expect(r.out).toContain("pnpm exec playwright install chromium")
      expect(readdirSync(noBrowsers)).toEqual([])
    }
  )
})
