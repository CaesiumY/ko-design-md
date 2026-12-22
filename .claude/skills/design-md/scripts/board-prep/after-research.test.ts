import { describe, expect, it } from "vitest"
import {
  DESIGN_MD_BOARD_PREP_KB_COLLECT_BRANCH_1440,
  DESIGN_MD_BOARD_PREP_KB_COLLECT_BRANCH_375,
  DESIGN_MD_BOARD_PREP_KB_COLLECT_OBANK_1440,
  DESIGN_MD_BOARD_PREP_KB_LEDGER,
  readRepoFile,
} from "../../../../../src/lib/skill-asset-paths"
import { findSurprises, nextStep, withAnswer } from "./after-research"
import type { LedgerEntry } from "./ledger"

// The check after research, run on the KB reference inputs: its ledger
// publishes one colour, and its screen records are two pages at three widths.

const json = (path: string) => JSON.parse(readRepoFile(path))

const kbRecords = () =>
  [
    DESIGN_MD_BOARD_PREP_KB_COLLECT_BRANCH_1440,
    DESIGN_MD_BOARD_PREP_KB_COLLECT_BRANCH_375,
    DESIGN_MD_BOARD_PREP_KB_COLLECT_OBANK_1440,
  ].map(json)
const kbEntries = (): Array<LedgerEntry> =>
  json(DESIGN_MD_BOARD_PREP_KB_LEDGER).entries

const rules = (input: Parameters<typeof findSurprises>[0]) =>
  findSurprises(input).map((s) => s.rule)

describe("findSurprises", () => {
  it("finds the KB published colour missing from the top of the counted colours", () => {
    const found = findSurprises({ entries: kbEntries(), records: kbRecords() })
    expect(found.map((s) => s.rule)).toEqual(["published-colour"])
    expect(found[0]?.message).toContain("#FFBC00")
  })
  it("asks nothing when the published colour is among the most counted", () => {
    const records = kbRecords()
    records[0].collected.bg.unshift("90\t#FFBC00\t[div.main]")
    expect(rules({ entries: kbEntries(), records })).toEqual([])
  })

  it("counts a published colour seen only below the top by its rank", () => {
    const records = kbRecords()
    records[0].collected.color.push("1\t#FFBC00\t[em]")
    const [found] = findSurprises({ entries: kbEntries(), records })
    expect(found?.rule).toBe("published-colour")
    expect(found?.message).toMatch(/#FFBC00.*번째\(1회\)/)
  })

  it("finds fewer than two opened pages, counting a page once across widths", () => {
    const branchOnly = kbRecords().slice(0, 2)
    expect(rules({ entries: kbEntries(), records: branchOnly })).toContain(
      "few-pages"
    )
    const closed = kbRecords()
    closed[2].ok = false
    expect(rules({ entries: kbEntries(), records: closed })).toContain(
      "few-pages"
    )
  })

  it("finds no publication when no ledger entry is graded published", () => {
    const observed = kbEntries().filter((e) => e.grade !== "발행")
    expect(rules({ entries: observed, records: kbRecords() })).toEqual([
      "no-publication",
    ])
  })

  it("finds no pages and no publication on an empty run, in a fixed order", () => {
    expect(rules({ entries: [], records: [] })).toEqual([
      "few-pages",
      "no-publication",
    ])
  })
})

describe("tasks the follow-up rounds left", () => {
  const left = [
    { id: "voice", focus: "말투 안내 문서" },
    { id: "app-pixels", focus: "앱 화면 픽셀 측정" },
  ]

  it("finds tasks left when the follow-up rounds hit their limit, last", () => {
    const found = findSurprises({ entries: [], records: [], left })
    expect(found.map((s) => s.rule)).toEqual([
      "few-pages",
      "no-publication",
      "gaps-left",
    ])
    expect(found[2]?.message).toContain("2회")
    expect(found[2]?.message).toContain("voice(말투 안내 문서)")
    expect(found[2]?.message).toContain("app-pixels(앱 화면 픽셀 측정)")
  })

  it("asks nothing about gaps when no task is left", () => {
    expect(
      rules({ entries: kbEntries(), records: kbRecords(), left: [] })
    ).toEqual(rules({ entries: kbEntries(), records: kbRecords() }))
  })
})

describe("the question kept in the cache", () => {
  const facts = [{ rule: "few-pages" as const, message: "열린 화면이 1개다." }]
  const saved = (answer: string | null, surprises = facts) =>
    JSON.stringify({ surprises, answer })

  it("finds the facts on the first call", () => {
    expect(nextStep(null)).toEqual({ step: "find" })
  })

  it("goes on without asking when nothing was found", () => {
    expect(nextStep(saved(null, []))).toEqual({ step: "go-on" })
  })

  it("asks the same question again after 그만, and before any answer", () => {
    expect(nextStep(saved(null))).toEqual({ step: "ask", surprises: facts })
    const stopped = withAnswer(saved(null), "그만")
    expect(nextStep(stopped)).toEqual({ step: "ask", surprises: facts })
  })

  it("goes on once the answer is 계속", () => {
    expect(nextStep(withAnswer(saved(null), "계속"))).toEqual({ step: "go-on" })
  })

  it("finds again when the kept file is not readable", () => {
    expect(nextStep("{")).toEqual({ step: "find" })
  })

  it("refuses an answer with no question kept, or one that is neither", () => {
    expect(() => withAnswer(null, "계속")).toThrow(/no question/)
    expect(() => withAnswer(saved(null), "예")).toThrow(/계속 or 그만/)
  })
})
