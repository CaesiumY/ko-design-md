import { execFileSync, spawn, spawnSync } from "node:child_process"
import { once } from "node:events"
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { delimiter, join } from "node:path"
import { afterAll, describe, expect, it, vi } from "vitest"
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

const leftBehind = () =>
  readdirSync(temp).filter((file) => file.startsWith("compare-og"))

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
      expect(leftBehind()).toEqual([])
    }
  )

  // Windows ends a process without giving it the signal.
  it.skipIf(process.platform === "win32").each([
    ["SIGINT", 130],
    ["SIGTERM", 143],
  ] as const)(
    "stops the install and leaves nothing behind on %s",
    { timeout: CLI_TIMEOUT },
    async (signal, code) => {
      const bin = join(scratch, signal)
      const pidFile = join(bin, "pid")
      mkdirSync(bin)
      writeFileSync(
        join(bin, "pnpm"),
        `#!/bin/sh\necho $$ > "${pidFile}.part"\nmv "${pidFile}.part" "${pidFile}"\nexec sleep 60\n`,
        { mode: 0o755 }
      )
      // Through the tsx command, as `pnpm compare:og` runs it: it kills a
      // script that does not answer a signal at once.
      const command = spawn(
        process.execPath,
        [
          "node_modules/tsx/dist/cli.mjs",
          "scripts/compare-og.ts",
          "--base",
          "HEAD",
        ],
        {
          env: { ...env, PATH: `${bin}${delimiter}${process.env.PATH}` },
          stdio: "ignore",
        }
      )
      const exit = once(command, "exit")
      await vi.waitFor(() => expect(existsSync(pidFile)).toBe(true), 30_000)
      const install = Number(readFileSync(pidFile, "utf8"))
      command.kill(signal)
      expect((await exit)[0]).toBe(code)
      expect(leftBehind()).toEqual([])
      expect(() => process.kill(install, 0)).toThrow("ESRCH")
    }
  )
})
