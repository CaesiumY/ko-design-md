import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  statSync,
  utimesSync,
  writeFileSync,
} from "node:fs"
import { join } from "node:path"
import { afterAll, beforeEach, describe, expect, it } from "vitest"
import {
  DESIGN_MD_COPY_SCRIPT,
  DESIGN_MD_COPY_TEST_CACHE,
} from "../../../../src/lib/skill-asset-paths"
import { approvalRecord } from "./board-prep/approval"
import { hashedBoard } from "./board-prep/approval-files"
import { CLI_TIMEOUT, loadScript, spawnScript } from "./script-fixture"

const cache = join(process.cwd(), DESIGN_MD_COPY_TEST_CACHE)
const project = join(cache, "board-prep/board-src/project")
const copy = (name: string) => join(cache, "board-prep/board-copy", name)

const withPaths = <T extends { out: string }>(ran: T) => ({
  ...ran,
  paths: [...ran.out.matchAll(/ PATH (.+)$/gm)].map((m) => m[1]),
})
const run = async (...args: Array<string>) =>
  withPaths(await loadScript(() => import("./copy"), ...args))
const spawnRun = (...args: Array<string>) =>
  withPaths(spawnScript(DESIGN_MD_COPY_SCRIPT, ...args))

const draw = (name: string, text: string) =>
  writeFileSync(join(project, name), `<x-dc><p>${text}</p></x-dc>`)
const approve = () =>
  writeFileSync(
    join(cache, "board-prep/approval.json"),
    approvalRecord({ board: hashedBoard(cache), choices: [], at: "" })
  )

beforeEach(() => {
  rmSync(cache, { recursive: true, force: true })
  mkdirSync(project, { recursive: true })
  mkdirSync(join(cache, "board-prep/board-brief"), { recursive: true })
  writeFileSync(join(cache, "board-prep/board-brief/decisions.json"), "{}")
  draw("Main.dc.html", "#FFBC00")
  draw("Voice.dc.html", "해요체")
  writeFileSync(join(project, "canvas.json"), "{}")
  approve()
})
afterAll(() => rmSync(cache, { recursive: true, force: true }))

describe("copy.ts", () => {
  it(
    "hands over a copy of each artboard and every other board file as it is",
    () => {
      const made = spawnRun("--cache", cache)
      expect(made.status, made.out).toBe(0)
      expect(made.paths).toEqual([
        copy("Main.dc.html.md"),
        copy("Voice.dc.html.md"),
        join(project, "canvas.json"),
      ])
      expect(readFileSync(copy("Main.dc.html.md"), "utf8")).toContain("#FFBC00")
    },
    CLI_TIMEOUT
  )

  it(
    "writes only what changed, and drops the copy of an artboard that is gone",
    async () => {
      const first = await run("--cache", cache)
      const old = new Date(0)
      for (const name of ["Main.dc.html.md", "Voice.dc.html.md"])
        utimesSync(copy(name), old, old)
      expect((await run("--cache", cache)).paths).toEqual(first.paths)
      expect(statSync(copy("Main.dc.html.md")).mtime).toEqual(old)

      draw("Main.dc.html", "#F46600")
      rmSync(join(project, "Voice.dc.html"))
      approve()
      expect((await run("--cache", cache)).paths).toEqual([
        copy("Main.dc.html.md"),
        join(project, "canvas.json"),
      ])
      expect(readFileSync(copy("Main.dc.html.md"), "utf8")).toContain("#F46600")
      expect(existsSync(copy("Voice.dc.html.md"))).toBe(false)
    },
    CLI_TIMEOUT
  )

  it(
    "hands nothing over while the board is not the one approved",
    async () => {
      await run("--cache", cache)
      draw("Main.dc.html", "#F46600")
      const stale = await run("--cache", cache)
      expect(stale.status).toBe(4)
      expect(stale.paths).toEqual([])
      rmSync(join(cache, "board-prep/approval.json"))
      expect((await run("--cache", cache)).status).toBe(4)
    },
    CLI_TIMEOUT
  )

  it(
    "refuses a bad call and a cache with no built board",
    async () => {
      expect(spawnRun().status).toBe(2)
      expect((await run("--cache", cache, "--boards", "Main")).status).toBe(2)
      expect((await run("--cache", "/tmp")).status).toBe(2)
      rmSync(project, { recursive: true })
      expect((await run("--cache", cache)).status).toBe(2)
    },
    CLI_TIMEOUT
  )
})
