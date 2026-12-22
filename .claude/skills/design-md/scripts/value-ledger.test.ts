import { spawnSync } from "node:child_process"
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
  DESIGN_MD_BOARD_PREP_KB_ADOPTED,
  DESIGN_MD_BOARD_PREP_KB_LEDGER,
  DESIGN_MD_VALUE_LEDGER_SCRIPT,
  DESIGN_MD_VALUE_LEDGER_TEST_CACHE,
  readRepoFile,
} from "../../../../src/lib/skill-asset-paths"

// The value ledger's two commands, run as the skill runs them on an entry
// cache holding the KB adoption table as round 1. `sources` lists the adopted
// facts the layer agents may cite; `check` merges their files, checks them,
// and writes the ledger last, so a call after it skips the step.

const CLI_TIMEOUT = 60_000
const cache = join(process.cwd(), DESIGN_MD_VALUE_LEDGER_TEST_CACHE)
const research = join(cache, "board-prep/research")
const ledger = join(cache, "board-prep/ledger")

const run = (...args: Array<string>) => {
  const r = spawnSync(
    process.execPath,
    ["--import", "tsx", DESIGN_MD_VALUE_LEDGER_SCRIPT, ...args],
    { encoding: "utf8", timeout: CLI_TIMEOUT }
  )
  return { status: r.status, out: `${r.stdout}${r.stderr}` }
}
const readJson = (path: string) => JSON.parse(readFileSync(path, "utf8"))

const putTable = (round: number) => {
  const dir = join(research, `round-${round}`)
  mkdirSync(dir, { recursive: true })
  writeFileSync(
    join(dir, "adopted.json"),
    readRepoFile(DESIGN_MD_BOARD_PREP_KB_ADOPTED)
  )
}

// The KB ledger's entries for one of its files, as that layer's agent wrote
// them; the reference keeps the run's grade name for an observed value.
const layer = (file: string, change: (value: string) => string = (v) => v) => ({
  file,
  entries: JSON.parse(readRepoFile(DESIGN_MD_BOARD_PREP_KB_LEDGER))
    .entries.filter((e: { file: string }) => e.file === file)
    .map(
      ({
        file: _file,
        ...e
      }: {
        file: string
        value: string
        grade: string
      }) => ({
        ...e,
        value: change(e.value),
        grade: e.grade === "관측(미발행)" ? "관측" : e.grade,
      })
    ),
})

beforeEach(() => {
  rmSync(cache, { recursive: true, force: true })
  putTable(1)
})

afterAll(() => {
  rmSync(cache, { recursive: true, force: true })
})

describe("board-prep value ledger commands", () => {
  it(
    "lists evidence only from the rows the research adopted, by layer",
    { timeout: CLI_TIMEOUT },
    () => {
      const r = run("sources", "--cache", cache)
      expect(r.status, r.out).toBe(0)
      const sources = readJson(join(ledger, "sources.json"))
      const ids = sources.evidence.map((e: { id: string }) => e.id)
      expect(ids).toHaveLength(14)
      expect(ids).toContain("published-c001")
      // Refuted and unverified rows are no evidence.
      expect(ids).not.toContain("type-c003")
      expect(ids).not.toContain("type-c040")
      expect(
        sources.layers.map((l: { name: string; ids: Array<string> }) => [
          l.name,
          l.ids.length,
        ])
      ).toEqual([
        ["group-ci", 4],
        ["bank-web", 9],
        ["bank-mobile-web", 1],
      ])
      expect(r.out).toContain(
        "LAYERS: group-ci (4), bank-web (9), bank-mobile-web (1)"
      )
    }
  )

  it(
    "names a later round's rows with their round",
    { timeout: CLI_TIMEOUT },
    () => {
      putTable(2)
      expect(run("sources", "--cache", cache).status).toBe(0)
      const ids = readJson(join(ledger, "sources.json")).evidence.map(
        (e: { id: string }) => e.id
      )
      expect(ids).toContain("published-c001")
      expect(ids).toContain("round-2/published-c001")
    }
  )

  it(
    "stops when the research adopted nothing",
    { timeout: CLI_TIMEOUT },
    () => {
      rmSync(research, { recursive: true, force: true })
      const r = run("sources", "--cache", cache)
      expect(r.status, r.out).toBe(3)
      expect(r.out).toContain("NO_FACTS")
      expect(existsSync(join(ledger, "sources.json"))).toBe(false)
    }
  )

  it(
    "writes the ledger when every value is in its evidence, then skips",
    { timeout: CLI_TIMEOUT },
    () => {
      expect(run("sources", "--cache", cache).status).toBe(0)
      for (const file of ["published", "web"])
        writeFileSync(
          join(ledger, `layer-${file}.json`),
          JSON.stringify(layer(file))
        )
      const r = run("check", "--cache", cache)
      expect(r.status, r.out).toBe(0)
      const written = readJson(join(ledger, "tokens.json"))
      expect(written.totals.entries).toBe(8)
      expect(written.totals.by_grade).toEqual({ 발행: 1, 관측: 7 })
      expect(readJson(join(ledger, "tokens-check.json")).blocks).toEqual([])

      const again = run("sources", "--cache", cache)
      expect(again.status, again.out).toBe(0)
      expect(again.out).toContain("LEDGER_SKIPPED")
    }
  )

  it(
    "writes no ledger when a value is not in its evidence",
    { timeout: CLI_TIMEOUT },
    () => {
      expect(run("sources", "--cache", cache).status).toBe(0)
      writeFileSync(
        join(ledger, "layer-web.json"),
        JSON.stringify(layer("web", (v) => (v === "#F2F2F2" ? "#F2F2F3" : v)))
      )
      const r = run("check", "--cache", cache)
      expect(r.status, r.out).toBe(3)
      expect(r.out).toContain("#F2F2F3")
      expect(existsSync(join(ledger, "tokens.json"))).toBe(false)
      expect(readJson(join(ledger, "tokens-check.json")).blocks).toHaveLength(1)
    }
  )

  it(
    "blocks a layer file that is not JSON or has no entry list, naming the layer",
    { timeout: CLI_TIMEOUT },
    () => {
      expect(run("sources", "--cache", cache).status).toBe(0)
      writeFileSync(
        join(ledger, "layer-published.json"),
        JSON.stringify(layer("published"))
      )
      for (const bad of [
        "{ not json",
        "{}",
        JSON.stringify({ entries: "none" }),
        JSON.stringify({ entries: [null] }),
        "null",
      ]) {
        writeFileSync(join(ledger, "layer-web.json"), bad)
        const r = run("check", "--cache", cache)
        expect(r.status, `${bad}\n${r.out}`).toBe(3)
        expect(r.out).toMatch(/BLOCK layer-web\.json/)
        expect(r.out).not.toContain("layer-published.json")
        expect(r.out).not.toContain("failed")
        expect(existsSync(join(ledger, "tokens.json"))).toBe(false)
      }
    }
  )

  // The board revision fixes the layer files after the ledger is written;
  // --again merges and checks them again, and keeps the old ledger on a block.
  it(
    "checks a written ledger again with --again and keeps it on a block",
    { timeout: CLI_TIMEOUT },
    () => {
      expect(run("sources", "--cache", cache).status).toBe(0)
      for (const file of ["published", "web"])
        writeFileSync(
          join(ledger, `layer-${file}.json`),
          JSON.stringify(layer(file))
        )
      expect(run("check", "--cache", cache).status).toBe(0)
      const first = readFileSync(join(ledger, "tokens.json"), "utf8")
      writeFileSync(
        join(ledger, "layer-web.json"),
        JSON.stringify(layer("web", (v) => (v === "#F2F2F2" ? "#F2F2F3" : v)))
      )
      expect(run("check", "--cache", cache).out).toContain("LEDGER_SKIPPED")
      const blocked = run("check", "--cache", cache, "--again")
      expect(blocked.status, blocked.out).toBe(3)
      expect(readFileSync(join(ledger, "tokens.json"), "utf8")).toBe(first)
      writeFileSync(
        join(ledger, "layer-web.json"),
        JSON.stringify({
          ...layer("web"),
          entries: layer("web").entries.map((e: object) => ({
            ...e,
            detail: "고친 설명",
          })),
        })
      )
      const fixed = run("check", "--cache", cache, "--again")
      expect(fixed.status, fixed.out).toBe(0)
      expect(readFileSync(join(ledger, "tokens.json"), "utf8")).toContain(
        "고친 설명"
      )
      expect(run("sources", "--cache", cache, "--again").status).toBe(2)
    }
  )

  it(
    "refuses a cache outside the entry caches",
    { timeout: CLI_TIMEOUT },
    () => {
      expect(run("sources", "--cache", "/tmp").status).toBe(2)
    }
  )
})
