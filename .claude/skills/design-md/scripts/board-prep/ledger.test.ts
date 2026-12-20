import { describe, expect, it } from "vitest"
import { defined } from "../../../../../src/lib/defined"
import {
  DESIGN_MD_BOARD_PREP_KB_ADOPTED,
  DESIGN_MD_BOARD_PREP_KB_COLLECT_BRANCH_1440,
  DESIGN_MD_BOARD_PREP_KB_COLLECT_BRANCH_375,
  DESIGN_MD_BOARD_PREP_KB_LEDGER,
  DESIGN_MD_BOARD_PREP_KB_LEDGER_CHECK,
  readRepoFile,
} from "../../../../../src/lib/skill-asset-paths"
import {
  adoptedEvidence,
  checkLedger,
  collectEvidence,
  mergeLedger,
} from "./ledger"
import type { LedgerEntry } from "./ledger"

// The value ledger's machine check: every colour an entry carries must stand
// in the evidence its ids name, so a value an agent changed while copying it
// is caught. Run on the reference inputs board-prep/README.md describes: the
// KB ledger against its adopted table, and the KB screen records.

const json = (path: string) => JSON.parse(readRepoFile(path))

// The reference ledger keeps the grade names of the run it came from
// (board-prep/README.md, 「어휘가 자리마다 다르다」); the ledger now has four.
const kbEntries = (): Array<LedgerEntry> =>
  json(DESIGN_MD_BOARD_PREP_KB_LEDGER).entries.map((e: LedgerEntry) => ({
    ...e,
    grade: e.grade === "관측(미발행)" ? "관측" : e.grade,
  }))
const kbEvidence = () => adoptedEvidence(json(DESIGN_MD_BOARD_PREP_KB_ADOPTED))

const branch = (path: string) => {
  const record = json(path)
  return { file: `${record.name}-${record.viewport}`, record }
}
const records = () => [
  branch(DESIGN_MD_BOARD_PREP_KB_COLLECT_BRANCH_1440),
  branch(DESIGN_MD_BOARD_PREP_KB_COLLECT_BRANCH_375),
]

const entry = (over: Partial<LedgerEntry>): LedgerEntry => ({
  key: "web.desktop.color.hours",
  section: "color",
  label: "지점 결과 영업시간 숫자",
  value: "#F46600",
  grade: "관측",
  layer: "web-desktop",
  usage: "dd",
  ids: ["branch-1440/color"],
  source_url: "https://omoney.kbstar.com/quics?page=C016505",
  ...over,
})

describe("board-prep value ledger check, on the KB adopted table", () => {
  it("passes the KB ledger as its own check did", () => {
    const expected = json(DESIGN_MD_BOARD_PREP_KB_LEDGER_CHECK)
    expect(checkLedger(kbEntries(), kbEvidence())).toEqual({
      blocks: expected.blocks,
      warns: expected.warns,
    })
  })

  it("blocks a colour the evidence does not hold", () => {
    const changed = kbEntries().map((e) =>
      e.key === "web.desktop.color.surface.f2" ? { ...e, value: "#F2F2F3" } : e
    )
    const { blocks } = checkLedger(changed, kbEvidence())
    expect(blocks).toHaveLength(1)
    expect(blocks[0]).toMatchObject({
      key: "web.desktop.color.surface.f2",
      rule: "color",
    })
    expect(defined(blocks[0], "the block").message).toContain("#F2F2F3")
  })

  it("blocks an id that is not an adopted row", () => {
    const changed = kbEntries().map((e) =>
      e.key === "web.desktop.type.root" ? { ...e, ids: ["type-c003"] } : e
    )
    expect(checkLedger(changed, kbEvidence()).blocks).toMatchObject([
      { key: "web.desktop.type.root", rule: "ids" },
    ])
  })

  it("warns of a size the evidence does not hold", () => {
    const changed = kbEntries().map((e) =>
      e.key === "web.desktop.type.root" ? { ...e, value: "17px" } : e
    )
    const result = checkLedger(changed, kbEvidence())
    expect(result.blocks).toEqual([])
    expect(result.warns).toMatchObject([
      { key: "web.desktop.type.root", rule: "size" },
    ])
  })

  it("merges layer files into the totals the KB ledger carries", () => {
    const entries = json(DESIGN_MD_BOARD_PREP_KB_LEDGER).entries as Array<
      LedgerEntry & { file: string }
    >
    const files = ["published", "web"].map((file) => ({
      file,
      entries: entries
        .filter((e) => e.file === file)
        .map(({ file: _file, ...e }) => e),
    }))
    const merged = mergeLedger(files)
    const kb = json(DESIGN_MD_BOARD_PREP_KB_LEDGER)
    expect(merged.totals).toEqual(kb.totals)
    expect(merged.all_hex).toEqual(kb.all_hex)
    expect(merged.entries).toEqual(kb.entries)
  })
})

describe("board-prep value ledger check, on screen records", () => {
  it("names a record's column as the evidence id", () => {
    const ids = collectEvidence(records()).map((e) => e.id)
    expect(ids).toContain("branch-1440/color")
    expect(ids).toContain("branch-1440/type")
    expect(ids).toContain("branch-1440/body")
    expect(ids).toContain("branch-1440/components.button")
  })

  it("passes a value the record counted", () => {
    expect(checkLedger([entry({})], collectEvidence(records()))).toEqual({
      blocks: [],
      warns: [],
    })
  })

  it("blocks a colour from another column of the record", () => {
    // #F46600 is a text colour on this page, not a background.
    const { blocks } = checkLedger(
      [entry({ ids: ["branch-1440/bg"] })],
      collectEvidence(records())
    )
    expect(blocks).toMatchObject([{ rule: "color" }])
  })

  it("blocks a colour changed in props", () => {
    const { blocks } = checkLedger(
      [
        entry({
          key: "web.desktop.component.button",
          section: "component",
          value: "보조 버튼",
          props: { 바탕: "#FFFFFF", 글자: "#4E473F", 테두리: "#AFAFAE" },
          ids: ["branch-1440/components.button"],
        }),
      ],
      collectEvidence(records())
    )
    expect(blocks).toMatchObject([{ rule: "color" }])
    expect(defined(blocks[0], "the block").message).toContain("#AFAFAE")
  })

  it("warns of a grade the records cannot give", () => {
    const { blocks, warns } = checkLedger(
      [entry({ grade: "발행" })],
      collectEvidence(records())
    )
    expect(blocks).toEqual([])
    expect(warns).toMatchObject([{ rule: "grade" }])
  })

  it("warns of a role name on an observed value", () => {
    const { warns } = checkLedger(
      [entry({ label: "브랜드 강조색" })],
      collectEvidence(records())
    )
    expect(warns).toMatchObject([{ rule: "label" }])
  })

  it.each([
    [{ key: "" }, "key"],
    [{ grade: "관측(미발행)" }, "grade"],
    [{ ids: [] }, "ids"],
    [{ ids: ["branch-1440/nothing"] }, "ids"],
    [{ source_url: "http://localhost:3000/" }, "source_url"],
    [{ source_url: "file:///C:/cache/x.html" }, "source_url"],
  ] as const)("blocks %o", (over, rule) => {
    const { blocks } = checkLedger(
      [entry(over as Partial<LedgerEntry>)],
      collectEvidence(records())
    )
    expect(blocks.map((b) => b.rule)).toContain(rule)
  })

  it("blocks a key used twice", () => {
    const { blocks } = checkLedger(
      [entry({}), entry({})],
      collectEvidence(records())
    )
    expect(blocks).toMatchObject([{ rule: "key" }])
  })
})
