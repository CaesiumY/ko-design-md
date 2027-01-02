import { execFileSync, spawnSync } from "node:child_process"
import { mkdirSync, mkdtempSync, readdirSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterAll, describe, expect, it } from "vitest"
import { COMPARE_OG_USAGE } from "./og-compare"

const CLI_TIMEOUT = 90_000
const scratch = mkdtempSync(join(tmpdir(), "compare-og-test-"))
const temp = join(scratch, "temp")
const objects = join(scratch, "objects")
mkdirSync(temp)
mkdirSync(objects)
afterAll(() => rmSync(scratch, { recursive: true, force: true }))

// The commit a test makes goes into a folder of its own, not into this clone.
const repoObjects = execFileSync(
  "git",
  ["rev-parse", "--path-format=absolute", "--git-path", "objects"],
  { encoding: "utf8" }
).trim()
const env = {
  ...process.env,
  TMPDIR: temp,
  TEMP: temp,
  TMP: temp,
  GIT_OBJECT_DIRECTORY: objects,
  GIT_ALTERNATE_OBJECT_DIRECTORIES: repoObjects,
}

function run(...args: Array<string>): { status: number | null; out: string } {
  const r = spawnSync(
    process.execPath,
    ["--import", "tsx", "scripts/compare-og.ts", ...args],
    { encoding: "utf8", timeout: CLI_TIMEOUT, env }
  )
  return { status: r.status, out: `${r.stdout}${r.stderr}` }
}

function emptyCommit(): string {
  const git = (args: Array<string>) =>
    execFileSync("git", args, { encoding: "utf8", env, input: "" }).trim()
  const who = ["-c", "user.name=test", "-c", "user.email=test@example.com"]
  return git([...who, "commit-tree", "-m", "empty", git(["mktree"])])
}

describe("compare:og", () => {
  it(
    "refuses a bad call with exit 2 and the usage",
    { timeout: CLI_TIMEOUT },
    () => {
      const r = run("--base")
      expect(r.status, r.out).toBe(2)
      expect(r.out).toContain(COMPARE_OG_USAGE)
    }
  )

  it.each(["no-such-commit", "-h", "HEAD:package.json"])(
    "refuses %s as the commit with exit 2",
    { timeout: CLI_TIMEOUT },
    (base) => {
      const r = run("--base", base)
      expect(r.status, r.out).toBe(2)
      expect(r.out).toContain(`git does not know the commit ${base}`)
    }
  )

  it(
    "fails and leaves nothing behind when the commit's packages do not install",
    { timeout: CLI_TIMEOUT },
    () => {
      const r = run("--base", emptyCommit())
      expect(r.status, r.out).toBe(1)
      expect(r.out).toContain("FAIL no whole comparison was made")
      expect(r.out).toContain("pnpm install")
      expect(
        readdirSync(temp).filter((f) => f.startsWith("compare-og"))
      ).toEqual([])
    }
  )
})
