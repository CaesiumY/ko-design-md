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
  DESIGN_MD_BOARD_PREP_KB_COLLECT_BRANCH_1440,
  DESIGN_MD_BOARD_PREP_KB_COLLECT_OBANK_1440,
  DESIGN_MD_VALUE_LEDGER_SCRIPT,
  DESIGN_MD_VALUE_LEDGER_TEST_CACHE,
  readRepoFile,
} from "../../../../src/lib/skill-asset-paths"

// The value ledger's two commands, run as the skill runs them on an entry
// cache holding two KB screen records. `sources` lists the evidence the
// layer agents may cite; `check` merges their files, checks them, and writes
// the ledger last, so a call after it skips the step.

const CLI_TIMEOUT = 60_000
const cache = join(process.cwd(), DESIGN_MD_VALUE_LEDGER_TEST_CACHE)
const collect = join(cache, "board-prep/collect")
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

const branch = JSON.parse(
  readRepoFile(DESIGN_MD_BOARD_PREP_KB_COLLECT_BRANCH_1440)
)
const obank = JSON.parse(
  readRepoFile(DESIGN_MD_BOARD_PREP_KB_COLLECT_OBANK_1440)
)
const target = (r: {
  name: string
  requested_url: string
  viewport: number
}) => ({
  name: r.name,
  url: r.requested_url,
  width: r.viewport,
})

const layer = (value: string) => ({
  file: "web-desktop",
  entries: [
    {
      key: "web.desktop.color.hours",
      section: "color",
      label: "지점 결과 영업시간 숫자",
      value,
      grade: "관측",
      layer: "web-desktop",
      usage: "dd",
      ids: ["branch-1440/color"],
      source_url: branch.requested_url,
    },
  ],
})

beforeEach(() => {
  rmSync(cache, { recursive: true, force: true })
  mkdirSync(collect, { recursive: true })
  writeFileSync(join(collect, "branch-1440.json"), JSON.stringify(branch))
  // A record the marker does not list: left by a call that stopped.
  writeFileSync(join(collect, "obank-main-1440.json"), JSON.stringify(obank))
  writeFileSync(
    join(collect, "done.json"),
    JSON.stringify({
      finished_at: "2026-12-20T00:00:00Z",
      done: [target(branch)],
      set_aside: [
        {
          name: "install",
          url: "https://bank.test/",
          width: 1440,
          reason: "보안프로그램을 설치해 주십시오.",
        },
      ],
      files: [],
    })
  )
})

afterAll(() => {
  rmSync(cache, { recursive: true, force: true })
})

describe("board-prep value ledger commands", () => {
  it(
    "lists evidence only from the records the marker lists as done",
    { timeout: CLI_TIMEOUT },
    () => {
      const r = run("sources", "--cache", cache)
      expect(r.status, r.out).toBe(0)
      const sources = readJson(join(ledger, "sources.json"))
      const ids = sources.evidence.map((e: { id: string }) => e.id)
      expect(ids).toContain("branch-1440/color")
      expect(ids.some((id: string) => id.startsWith("obank"))).toBe(false)
      expect(ids.some((id: string) => id.startsWith("install"))).toBe(false)
      expect(sources.set_aside).toEqual([
        { name: "install", url: "https://bank.test/", width: 1440 },
      ])
    }
  )

  it("stops when nothing was collected", { timeout: CLI_TIMEOUT }, () => {
    rmSync(join(collect, "done.json"))
    const r = run("sources", "--cache", cache)
    expect(r.status, r.out).toBe(3)
    expect(existsSync(join(ledger, "sources.json"))).toBe(false)
  })

  it(
    "writes the ledger when every value is in its evidence, then skips",
    { timeout: CLI_TIMEOUT },
    () => {
      expect(run("sources", "--cache", cache).status).toBe(0)
      writeFileSync(
        join(ledger, "layer-web-desktop.json"),
        JSON.stringify(layer("#F46600"))
      )
      const r = run("check", "--cache", cache)
      expect(r.status, r.out).toBe(0)
      expect(readJson(join(ledger, "tokens.json")).totals.entries).toBe(1)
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
        join(ledger, "layer-web-desktop.json"),
        JSON.stringify(layer("#F46601"))
      )
      const r = run("check", "--cache", cache)
      expect(r.status, r.out).toBe(3)
      expect(r.out).toContain("#F46601")
      expect(existsSync(join(ledger, "tokens.json"))).toBe(false)
      expect(readJson(join(ledger, "tokens-check.json")).blocks).toHaveLength(1)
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
