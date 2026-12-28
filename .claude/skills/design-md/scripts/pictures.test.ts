import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { join } from "node:path"
import { afterAll, beforeEach, describe, expect, it } from "vitest"
import {
  DESIGN_MD_PICTURES_SCRIPT,
  DESIGN_MD_PICTURES_TEST_CACHE,
} from "../../../../src/lib/skill-asset-paths"
import { TERMS_FILE } from "./board-prep/usage-terms"
import {
  answeredPictures,
  termsRecord,
  termsRow,
} from "./board-prep/usage-terms-fixture"
import { CLI_TIMEOUT, loadScript, spawnScript } from "./script-fixture"

// The picture step on an entry cache holding one logo candidate and one page
// captured at two widths.

const cache = join(process.cwd(), DESIGN_MD_PICTURES_TEST_CACHE)
const table = join(cache, "board-prep/board-brief/assets.md")
const CANVAS = "https://claude.ai/artifact/one"
const LOGO = "board-prep/logo/icon-aaaa.svg"
const NARROW = "board-prep/collect/home-375.png"
const WIDE = "board-prep/collect/home-1440.png"

const run = (mode: string, ...args: Array<string>) =>
  loadScript(() => import("./pictures"), mode, "--cache", cache, ...args)
const spawnRun = (mode: string, ...args: Array<string>) =>
  spawnScript(DESIGN_MD_PICTURES_SCRIPT, mode, "--cache", cache, ...args)
const add = (file: string, address: string) =>
  run("add", "--file", file, "--address", address)
const uploads = (out: string) =>
  [...out.matchAll(/ UPLOAD (.+)$/gm)].map((m) => m[1])
const rowsOf = (file: string) =>
  readFileSync(table, "utf8")
    .split("\n")
    .filter((line) => line.includes(file))

const target = (width: number) => ({
  name: "home",
  url: "https://brand.test/",
  width,
})

const writeTerms = (without: Array<string>) =>
  writeFileSync(join(cache, TERMS_FILE), answeredPictures(without))

beforeEach(() => {
  rmSync(cache, { recursive: true, force: true })
  for (const dir of ["logo", "collect", "board-brief"])
    mkdirSync(join(cache, "board-prep", dir), { recursive: true })
  for (const file of [LOGO, NARROW, WIDE]) writeFileSync(join(cache, file), "x")
  writeFileSync(
    join(cache, "board-prep/logo/index.json"),
    JSON.stringify({
      candidates: [
        {
          file: LOGO,
          kind: "icon",
          url: "https://brand.test/icon.svg",
          page: "home",
        },
      ],
    })
  )
  writeFileSync(
    join(cache, "board-prep/collect/done.json"),
    JSON.stringify({
      done: [target(375), target(1440)],
      files: [{ path: "home-375.png" }, { path: "home-1440.png" }],
    })
  )
})
afterAll(() => rmSync(cache, { recursive: true, force: true }))

describe("pictures.ts", () => {
  it(
    "leaves the page captures out when the user goes on without pictures",
    async () => {
      writeTerms(["그림"])
      expect(uploads((await run("next")).out)).toEqual([LOGO])
      await run("canvas", "--url", CANVAS)
      expect((await add(NARROW, "/_blob/n1")).status).toBe(2)
      expect((await add(LOGO, "/_blob/l1")).status).toBe(0)
      expect((await run("next")).status).toBe(0)

      writeTerms([])
      expect(uploads((await run("next")).out)).toEqual([NARROW, WIDE])

      // Terms that have to be asked again leave nothing out by themselves.
      writeFileSync(join(cache, TERMS_FILE), termsRecord(termsRow(["그림"])))
      expect(uploads((await run("next")).out)).toEqual([NARROW, WIDE])
    },
    CLI_TIMEOUT
  )

  it(
    "asks for the canvas, then for each picture the table does not hold",
    async () => {
      const first = await run("next")
      expect(first.status).toBe(4)
      expect(first.out).toContain("NO_CANVAS")

      expect((await run("canvas", "--url", CANVAS)).status).toBe(0)
      expect(existsSync(table)).toBe(true)
      const all = await run("next")
      expect(all.status).toBe(4)
      expect(all.out).toContain(`CANVAS ${CANVAS}`)
      expect(uploads(all.out)).toEqual([LOGO, NARROW, WIDE])

      expect((await add(LOGO, "/_blob/aa11")).status).toBe(0)
      expect((await add(NARROW, "/_blob/bb22")).status).toBe(0)
      expect(uploads((await run("next")).out)).toEqual([WIDE])

      expect((await add(WIDE, "/_blob/cc33")).status).toBe(0)
      const done = await run("next")
      expect(done.status).toBe(0)
      expect(uploads(done.out)).toEqual([])
      expect(done.out).toContain(`CANVAS ${CANVAS}`)
      expect(rowsOf(NARROW)).toHaveLength(1)
      expect(rowsOf(NARROW)[0]).toContain("/_blob/bb22")
    },
    CLI_TIMEOUT
  )

  it(
    "keeps one canvas and one address per picture",
    async () => {
      expect((await add(LOGO, "/_blob/aa11")).status).toBe(2)
      expect((await run("canvas", "--url", CANVAS)).status).toBe(0)
      await add(LOGO, "/_blob/aa11")
      // A run called again records the same canvas and keeps the table.
      expect((await run("canvas", "--url", CANVAS)).status).toBe(0)
      expect(rowsOf(LOGO)).toHaveLength(1)
      const second = await run(
        "canvas",
        "--url",
        "https://claude.ai/artifact/two"
      )
      expect(second.status).toBe(2)
      expect((await run("next")).out).toContain(`CANVAS ${CANVAS}`)

      // An address that did not open is replaced by the new upload's.
      expect((await add(LOGO, "/_blob/dd44")).status).toBe(0)
      expect(rowsOf(LOGO)).toEqual([expect.stringContaining("/_blob/dd44")])
    },
    CLI_TIMEOUT
  )

  it(
    "sets the old canvas's rows aside when it is replaced",
    async () => {
      const old = join(cache, "board-prep/board-brief/assets-old.md")
      const second = "https://claude.ai/artifact/two"
      await run("canvas", "--url", CANVAS)
      // Nothing was uploaded, so there is no row to set aside.
      expect((await run("replace", "--url", second)).status).toBe(0)
      expect(existsSync(old)).toBe(false)

      await add(LOGO, "/_blob/aa11")
      expect((await run("replace", "--url", CANVAS)).status).toBe(0)
      const next = (await run("next")).out
      expect(next).toContain(`CANVAS ${CANVAS}`)
      expect(uploads(next)).toEqual([LOGO, NARROW, WIDE])
      expect(readFileSync(old, "utf8")).toContain(`| ${LOGO} | /_blob/aa11 |`)

      // A replacement that is lost too adds its rows to the first's.
      await add(LOGO, "/_blob/bb22")
      await run("replace", "--url", second)
      expect(uploads((await run("next")).out)).toEqual([LOGO, NARROW, WIDE])
      for (const address of ["/_blob/aa11", "/_blob/bb22"])
        expect(readFileSync(old, "utf8")).toContain(address)
    },
    CLI_TIMEOUT
  )

  it(
    "keeps the table when only the canvas's record is gone",
    async () => {
      const record = join(cache, "board-prep/board-brief/artifact.json")
      await run("canvas", "--url", CANVAS)
      await add(LOGO, "/_blob/aa11")
      rmSync(record)
      const again = await run("canvas", "--url", CANVAS)
      expect(again.status).toBe(0)
      expect(again.out).toContain("KEPT 1")
      expect(rowsOf(LOGO)).toHaveLength(1)

      // With the link lost as well, a new canvas takes the place of the old,
      // also when it was recorded with canvas first. A row written by hand is
      // set aside with the others.
      writeFileSync(
        table,
        `${readFileSync(table, "utf8")}| 로고 | 32px | /_blob/ee55 |\n`
      )
      rmSync(record)
      await run("canvas", "--url", "https://claude.ai/artifact/two")
      expect(
        (await run("replace", "--url", "https://claude.ai/artifact/two")).status
      ).toBe(0)
      expect(rowsOf("/_blob/")).toEqual([])
      const old = readFileSync(
        join(cache, "board-prep/board-brief/assets-old.md"),
        "utf8"
      )
      for (const address of ["/_blob/aa11", "/_blob/ee55"])
        expect(old).toContain(address)
    },
    CLI_TIMEOUT
  )

  it(
    "refuses an address another picture holds, unless the two are one picture",
    async () => {
      await run("canvas", "--url", CANVAS)
      writeFileSync(join(cache, LOGO), "logo")
      expect((await add(LOGO, "/_blob/aa11")).status).toBe(0)
      expect((await add(NARROW, "/_blob/aa11")).status).toBe(2)
      expect(uploads((await run("next")).out)).toEqual([NARROW, WIDE])

      // Two files of the same bytes may be given one address.
      expect((await add(NARROW, "/_blob/bb22")).status).toBe(0)
      expect((await add(WIDE, "/_blob/bb22")).status).toBe(0)
      expect((await run("next")).status).toBe(0)

      // The wrong row may be the earlier one: correcting it frees the address.
      expect((await add(LOGO, "/_blob/cc33")).status).toBe(0)
      const held = await add(WIDE, "/_blob/cc33")
      expect(held.status).toBe(2)
      expect(held.out).toContain(`add "${LOGO}" with its own address first`)
      expect((await add(LOGO, "/_blob/aa11")).status).toBe(0)
      expect((await add(WIDE, "/_blob/cc33")).status).toBe(0)

      // The bytes of a picture that is gone cannot be compared.
      rmSync(join(cache, NARROW))
      expect((await add(WIDE, "/_blob/bb22")).status).toBe(2)
    },
    CLI_TIMEOUT
  )

  it(
    "writes no row for a file or an address the board cannot use",
    async () => {
      await run("canvas", "--url", CANVAS)
      const before = readFileSync(table, "utf8")
      expect(
        (await add("board-prep/logo/other.svg", "/_blob/aa11")).status
      ).toBe(2)
      for (const address of [
        "https://claude.ai/_blob/aa11",
        "/_blob/",
        "/_blob/aa | /_blob/bb",
        LOGO,
      ])
        expect((await add(LOGO, address)).status, address).toBe(2)
      expect(readFileSync(table, "utf8")).toBe(before)
    },
    CLI_TIMEOUT
  )

  it(
    "refuses a call it cannot read and records nothing",
    async () => {
      const url = ["--url", CANVAS]
      for (const args of [
        ["--url", "http://claude.ai/artifact/one"],
        ["--url", "artifact"],
        ["--url", ""],
        ["--url"],
        [],
        [...url, ...url],
        [...url, "--file", LOGO],
      ])
        expect((await run("canvas", ...args)).status, args.join(" ")).toBe(2)
      expect((await run("list")).status).toBe(2)
      expect((await run("next")).out).toContain("NO_CANVAS")
    },
    CLI_TIMEOUT
  )

  it(
    "starts the table again when only the table is gone",
    async () => {
      await run("canvas", "--url", CANVAS)
      rmSync(table)
      expect((await add(LOGO, "/_blob/aa11")).status).toBe(0)
      expect(rowsOf(LOGO)).toHaveLength(1)
    },
    CLI_TIMEOUT
  )

  it(
    "leaves out a listed picture whose file is gone",
    () => {
      expect(spawnRun("canvas", "--url", CANVAS).status).toBe(0)
      rmSync(join(cache, WIDE))
      const next = spawnRun("next")
      expect(next.status).toBe(4)
      expect(uploads(next.out)).toEqual([LOGO, NARROW])
    },
    CLI_TIMEOUT
  )
})
