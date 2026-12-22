import { spawnSync } from "node:child_process"
import { mkdirSync, rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { afterAll, beforeEach, describe, expect, it } from "vitest"
import {
  DESIGN_MD_CHECK_BOARDS_SCRIPT,
  DESIGN_MD_CHECK_BOARDS_TEST_CACHE,
} from "../../../../src/lib/skill-asset-paths"

const CLI_TIMEOUT = 60_000
const cache = join(process.cwd(), DESIGN_MD_CHECK_BOARDS_TEST_CACHE)
const project = join(cache, "board-prep/board-src/project")

const run = (...args: Array<string>) => {
  const r = spawnSync(
    process.execPath,
    [
      "--import",
      "tsx",
      DESIGN_MD_CHECK_BOARDS_SCRIPT,
      "--cache",
      cache,
      ...args,
    ],
    { encoding: "utf8", timeout: CLI_TIMEOUT }
  )
  return { status: r.status, out: `${r.stdout}${r.stderr}` }
}

const board = (name: string, body: string) => {
  mkdirSync(project, { recursive: true })
  writeFileSync(join(project, `${name}.dc.html`), body)
}

beforeEach(() => {
  rmSync(cache, { recursive: true, force: true })
  mkdirSync(cache, { recursive: true })
})
afterAll(() => rmSync(cache, { recursive: true, force: true }))

describe("check-boards", { timeout: CLI_TIMEOUT * 3 }, () => {
  it("refuses a call that finds no artboard to check", () => {
    const none = run()
    expect(none.status, none.out).toBe(2)
    expect(none.out).toContain("no artboard")
    mkdirSync(project, { recursive: true })
    writeFileSync(join(project, "notes.txt"), "")
    expect(run().status).toBe(2)
  })

  it("prints one blocks line per artboard and exits 4 on a BLOCK", () => {
    board("Main", '<iframe src="https://a.test/"></iframe>')
    const r = run("--boards", "Main")
    expect(r.status, r.out).toBe(4)
    expect(r.out).toMatch(/^Main\.dc\.html: blocks=[1-9]\d*$/m)
    expect(r.out).toContain("  BLOCK ")
  })
})
