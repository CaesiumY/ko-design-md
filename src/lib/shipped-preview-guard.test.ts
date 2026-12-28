import { spawnSync } from "node:child_process"
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { stripVTControlCharacters } from "node:util"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { SHIPPED_PREVIEW_TESTS } from "./shipped-preview-tests"

const ROOT = process.cwd()
const PREVIEW = "public/preview/toss/preview.html"
const CHILD_LIMIT_MS = 120_000
const OUTER_LIMIT_MS = CHILD_LIMIT_MS + 10_000

const READS: Record<string, string> = {
  readFileSync: `import { readFileSync } from "node:fs"
it("reads", () => { readFileSync("${PREVIEW}", "utf8") })`,
  "a file URL": `import { readFileSync } from "node:fs"
import { pathToFileURL } from "node:url"
it("reads", () => { readFileSync(pathToFileURL("${PREVIEW}")) })`,
  "fs/promises": `import { readFile } from "node:fs/promises"
it("reads", async () => { await readFile("${PREVIEW}") })`,
  "the default fs import": `import fs from "node:fs"
it("reads", async () => { await fs.promises.readFile("${PREVIEW}") })`,
  "a stream": `import { createReadStream } from "node:fs"
it("reads", async () => { for await (const _ of createReadStream("${PREVIEW}")) break })`,
  "a blob": `import { openAsBlob } from "node:fs"
it("reads", async () => { await openAsBlob("${PREVIEW}") })`,
  openSync: `import { closeSync, openSync } from "node:fs"
it("reads", () => { closeSync(openSync("${PREVIEW}", "r")) })`,
  "a copy of the whole folder": `import { cpSync, mkdtempSync } from "node:fs"
import { join } from "node:path"
it("reads", () => { cpSync("public/preview", join(import.meta.dirname, "copy"), { recursive: true }) })`,
  "a read while the file loads": `import { readFileSync } from "node:fs"
const html = readFileSync("${PREVIEW}", "utf8")
it("reads", () => { expect(html).toBeTruthy() })`,
  "a read whose error is swallowed": `import { readFileSync } from "node:fs"
it("reads", () => { try { readFileSync("${PREVIEW}") } catch {} })`,
}

const LEAVES_ALONE: Record<string, string> = {
  "the shared runtime files": `import { readFileSync } from "node:fs"
it("reads", () => { readFileSync("public/preview/_runtime/frame.css") })`,
  "a listing and an existence check": `import { existsSync, readdirSync } from "node:fs"
it("reads", () => { readdirSync("public/preview"); existsSync("${PREVIEW}") })`,
  "a preview of its own": `import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
it("reads", () => {
  const dir = join(import.meta.dirname, "public/preview/toss")
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, "preview.html"), "x")
  readFileSync(join(dir, "preview.html"))
})`,
}

describe("a test file that is not on the list", () => {
  let dir = ""
  let out = ""
  const names = new Map<string, string>()

  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), "shipped-preview-guard-"))
    Object.entries({ ...READS, ...LEAVES_ALONE }).forEach(([what, body], i) => {
      const name = `case-${i}.test.ts`
      names.set(what, name)
      writeFileSync(join(dir, name), body)
    })
    // Drop the variables this outer run set, so the child starts as a fresh
    // `pnpm test` would.
    const env = Object.fromEntries(
      Object.entries(process.env).filter(([key]) => !key.startsWith("VITEST"))
    )
    const run = spawnSync(
      process.execPath,
      ["node_modules/vitest/vitest.mjs", "run", "--dir", dir, "--globals"],
      { cwd: ROOT, encoding: "utf8", env, timeout: CHILD_LIMIT_MS }
    )
    out = stripVTControlCharacters(`${run.stdout}\n${run.stderr}`)
  }, OUTER_LIMIT_MS)

  afterAll(() => rmSync(dir, { recursive: true, force: true }))

  it("runs every case", () => {
    expect(out).toContain(
      `Test Files  ${Object.keys(READS).length} failed | ${Object.keys(LEAVES_ALONE).length} passed`
    )
  })

  it.each(Object.keys(READS))("fails when it reads by %s", (what) => {
    expect(out).toMatch(
      new RegExp(`${names.get(what)} reads public/preview[/,]`)
    )
  })

  it.each(Object.keys(LEAVES_ALONE))("passes with %s", (what) => {
    expect(out).not.toContain(`${names.get(what)} reads`)
  })
})

describe("the list pnpm test:previews runs", () => {
  it("names only files that exist, once each and in order", () => {
    expect(SHIPPED_PREVIEW_TESTS.filter((f) => !existsSync(f))).toEqual([])
    expect(SHIPPED_PREVIEW_TESTS).toEqual(
      [...new Set(SHIPPED_PREVIEW_TESTS)].sort()
    )
  })
})

describe("pnpm test:previews", () => {
  it(
    "takes no arguments, so none is dropped without a word",
    () => {
      const run = spawnSync(
        process.execPath,
        ["--import", "tsx", "scripts/test-previews.ts", "--slug", "toss"],
        { cwd: ROOT, encoding: "utf8", timeout: CHILD_LIMIT_MS }
      )
      expect(run.status, run.stderr).toBe(2)
      expect(run.stderr).toContain("usage: pnpm test:previews")
    },
    OUTER_LIMIT_MS
  )
})
