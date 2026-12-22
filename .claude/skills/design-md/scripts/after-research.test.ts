import { spawnSync } from "node:child_process"
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { afterAll, beforeEach, describe, expect, it } from "vitest"
import {
  DESIGN_MD_AFTER_RESEARCH_SCRIPT,
  DESIGN_MD_AFTER_RESEARCH_TEST_CACHE,
  DESIGN_MD_BOARD_PREP_KB_COLLECT_BRANCH_1440,
  DESIGN_MD_BOARD_PREP_KB_LEDGER,
  readRepoFile,
} from "../../../../src/lib/skill-asset-paths"
import { LEFTOVER_FILE } from "./board-prep/report"

// The check after research, run as the skill runs it on an entry cache with
// the KB ledger and one KB screen record: two facts to ask about.

const CLI_TIMEOUT = 60_000
const cache = join(process.cwd(), DESIGN_MD_AFTER_RESEARCH_TEST_CACHE)
const kept = join(cache, "board-prep/after-research.json")

const run = (...args: Array<string>) => {
  const r = spawnSync(
    process.execPath,
    ["--import", "tsx", DESIGN_MD_AFTER_RESEARCH_SCRIPT, ...args],
    { encoding: "utf8", timeout: CLI_TIMEOUT }
  )
  return { status: r.status, out: `${r.stdout}${r.stderr}` }
}
const check = () => run("check", "--cache", cache)
const answer = (a: string) => run("answer", a, "--cache", cache)
const facts = (out: string) => out.split("\n").filter((l) => l.includes("FACT"))

beforeEach(() => {
  rmSync(cache, { recursive: true, force: true })
  const record = JSON.parse(
    readRepoFile(DESIGN_MD_BOARD_PREP_KB_COLLECT_BRANCH_1440)
  )
  const collect = join(cache, "board-prep/collect")
  mkdirSync(collect, { recursive: true })
  mkdirSync(join(cache, "board-prep/ledger"), { recursive: true })
  writeFileSync(join(collect, "branch-1440.json"), JSON.stringify(record))
  writeFileSync(
    join(collect, "done.json"),
    JSON.stringify({
      done: [{ name: "branch", url: record.requested_url, width: 1440 }],
    })
  )
  writeFileSync(
    join(cache, "board-prep/ledger/tokens.json"),
    readRepoFile(DESIGN_MD_BOARD_PREP_KB_LEDGER)
  )
})
afterAll(() => rmSync(cache, { recursive: true, force: true }))

describe("after-research.ts", () => {
  it(
    "asks, keeps the cache on 그만, and asks the same question on the next call",
    () => {
      const first = check()
      expect(first.status).toBe(4)
      expect(facts(first.out).join("\n")).toMatch(
        /published-colour[\s\S]*few-pages/
      )

      const stop = answer("그만")
      expect(stop.status).toBe(0)
      expect(stop.out).toContain("STOPPED")
      expect(JSON.parse(readFileSync(kept, "utf8")).answer).toBe("그만")

      // The cache changing after the question does not change it.
      rmSync(join(cache, "board-prep/ledger/tokens.json"))
      const again = check()
      expect(again.status).toBe(4)
      expect(facts(again.out)).toEqual(facts(first.out))
    },
    CLI_TIMEOUT
  )

  it(
    "goes on after 계속",
    () => {
      check()
      expect(answer("계속").status).toBe(0)
      const next = check()
      expect(next.status).toBe(0)
      expect(next.out).toContain("GO_ON")
    },
    CLI_TIMEOUT
  )

  it(
    "shows the tasks a follow-up round left at the limit",
    () => {
      // The file the gap check writes when the limit keeps tasks from running.
      mkdirSync(join(cache, "board-prep/research"), { recursive: true })
      writeFileSync(
        join(cache, LEFTOVER_FILE),
        JSON.stringify({
          round: 3,
          angles: [{ id: "voice", focus: "말투 안내 문서", files: [] }],
        })
      )
      const r = check()
      expect(r.status).toBe(4)
      expect(facts(r.out).join("\n")).toContain("gaps-left")
      expect(facts(r.out).join("\n")).toContain("voice(말투 안내 문서)")
    },
    CLI_TIMEOUT
  )

  it(
    "refuses an answer before the check, and a bad call",
    () => {
      expect(answer("계속").status).toBe(2)
      expect(run("check").status).toBe(2)
    },
    CLI_TIMEOUT
  )
})
