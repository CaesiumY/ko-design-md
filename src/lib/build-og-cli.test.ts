import { spawnSync } from "node:child_process"
import { existsSync, mkdtempSync, readdirSync, rmSync, statSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterAll, describe, expect, it } from "vitest"

const CLI_TIMEOUT = 90_000
const scratch = mkdtempSync(join(tmpdir(), "build-og-test-"))
afterAll(() => rmSync(scratch, { recursive: true, force: true }))

function run(...args: Array<string>): { status: number | null; out: string } {
  const r = spawnSync(
    process.execPath,
    ["--import", "tsx", "scripts/build-og.ts", ...args],
    { encoding: "utf8", timeout: CLI_TIMEOUT }
  )
  return { status: r.status, out: `${r.stdout}${r.stderr}` }
}

function siteCard(): number | null {
  const file = "public/og/default.png"
  return existsSync(file) ? statSync(file).mtimeMs : null
}

describe("build:og", () => {
  it(
    "draws into the folder it is given, and not into public/og",
    { timeout: CLI_TIMEOUT },
    () => {
      const before = siteCard()
      const folder = join(scratch, "cards")
      const r = run(folder)
      expect(r.status, r.out).toBe(0)
      expect(readdirSync(folder)).toContain("default.png")
      expect(siteCard()).toBe(before)
    }
  )

  it.each([
    ["an empty folder name", [""]],
    ["a blank folder name", [" "]],
    ["a flag", ["--help"]],
    ["a second argument", [join(scratch, "a"), join(scratch, "b")]],
  ])("refuses %s with exit 2", { timeout: CLI_TIMEOUT }, (_, args) => {
    const r = run(...args)
    expect(r.status, r.out).toBe(2)
    expect(r.out).toContain("usage: pnpm build:og [folder]")
  })
})
