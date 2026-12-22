import { describe, expect, it } from "vitest"
import { defined } from "../../../../../src/lib/defined"
import {
  DESIGN_MD_BOARD_PREP_KB_ADOPTED,
  DESIGN_MD_BOARD_PREP_KB_LEDGER,
  DESIGN_MD_BOARD_PREP_KB_LEDGER_CHECK,
  readRepoFile,
} from "../../../../../src/lib/skill-asset-paths"
import { buildLedgerOklchTable } from "../oklch-table/table"
import {
  adoptedEvidence,
  checkLedger,
  ledgerSources,
  mergeLedger,
} from "./ledger"
import type { LedgerEntry } from "./ledger"

// The value ledger's machine check: every colour an entry carries must stand
// in the evidence its ids name, so a value an agent changed while copying it
// is caught. Run on the reference inputs board-prep/README.md describes: the
// KB ledger against its adopted table.

const json = (path: string) => JSON.parse(readRepoFile(path))

// The reference ledger keeps the grade names of the run it came from
// (board-prep/README.md, 「어휘가 자리마다 다르다」); the ledger now has four.
const kbEntries = (): Array<LedgerEntry> =>
  json(DESIGN_MD_BOARD_PREP_KB_LEDGER).entries.map((e: LedgerEntry) => ({
    ...e,
    grade: e.grade === "관측(미발행)" ? "관측" : e.grade,
  }))
const kbEvidence = () => adoptedEvidence(json(DESIGN_MD_BOARD_PREP_KB_ADOPTED))

const entry = (over: Partial<LedgerEntry>): LedgerEntry => ({
  key: "web.desktop.color.hours",
  section: "color",
  label: "지점 결과 영업시간 숫자",
  value: "#F46600",
  grade: "관측",
  layer: "web-desktop",
  usage: "dd",
  ids: ["web-render-c048"],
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

describe("board-prep value ledger check, entry by entry", () => {
  it("passes a value its adopted row holds", () => {
    expect(checkLedger([entry({})], kbEvidence())).toEqual({
      blocks: [],
      warns: [],
    })
  })

  it("blocks a colour from another adopted row", () => {
    const { blocks } = checkLedger(
      [entry({ ids: ["web-render-c038"] })],
      kbEvidence()
    )
    expect(blocks).toMatchObject([{ rule: "color" }])
  })

  it("blocks a colour changed in props", () => {
    const { blocks } = checkLedger(
      [entry({ props: { 숫자: "#F46600", 건수: "#AFAFAE" } })],
      kbEvidence()
    )
    expect(blocks).toMatchObject([{ rule: "color" }])
    expect(defined(blocks[0], "the block").message).toContain("#AFAFAE")
  })

  it("warns of a grade the adopted rows cannot give", () => {
    const { blocks, warns } = checkLedger(
      [entry({ grade: "발행" })],
      kbEvidence()
    )
    expect(blocks).toEqual([])
    expect(warns).toMatchObject([{ rule: "grade" }])
  })

  it("warns of a role name on an observed value", () => {
    const { warns } = checkLedger(
      [entry({ label: "브랜드 강조색" })],
      kbEvidence()
    )
    expect(warns).toMatchObject([{ rule: "label" }])
  })

  it.each([
    [{ key: "" }, "key"],
    [{ grade: "관측(미발행)" }, "grade"],
    [{ ids: [] }, "ids"],
    [{ ids: ["web-render-c999"] }, "ids"],
    [{ source_url: "http://localhost:3000/" }, "source_url"],
    [{ source_url: "file:///C:/cache/x.html" }, "source_url"],
  ] as const)("blocks %o", (over, rule) => {
    const { blocks } = checkLedger(
      [entry(over as Partial<LedgerEntry>)],
      kbEvidence()
    )
    expect(blocks.map((b) => b.rule)).toContain(rule)
  })

  it("blocks a key used twice", () => {
    const { blocks } = checkLedger([entry({}), entry({})], kbEvidence())
    expect(blocks).toMatchObject([{ rule: "key" }])
  })
})

describe("board-prep value ledger sources", () => {
  it("lists the adopted rows of every round, by layer", () => {
    const table = json(DESIGN_MD_BOARD_PREP_KB_ADOPTED)
    const { evidence, layers } = ledgerSources([
      { round: 1, table },
      { round: 2, table: { adopted: table.adopted.slice(0, 1) } },
    ])
    expect(evidence).toHaveLength(15)
    expect(evidence.at(-1)?.id).toBe("round-2/published-c001")
    expect(layers).toEqual([
      {
        name: "group-ci",
        ids: [
          "published-c001",
          "published-c012",
          "published-c064",
          "published-c071",
          "round-2/published-c001",
        ],
      },
      {
        name: "bank-web",
        ids: [
          "type-c007",
          "type-c008",
          "type-c009",
          "type-c042",
          "type-c043",
          "type-c055",
          "type-c060",
          "web-render-c038",
          "web-render-c048",
        ],
      },
      { name: "bank-mobile-web", ids: ["web-render-c089"] },
    ])
  })
})

describe("board-prep value ledger layers", () => {
  const rows = (...layers: Array<string>) => ({
    adopted: layers.map((layer, i) => ({
      cluster_id: `c${i + 1}`,
      status: "채택",
      layer,
    })),
  })

  it("keeps Korean layer names apart", () => {
    const { layers } = ledgerSources([
      { round: 1, table: rows("웹", "앱", "모바일 웹", "그룹 CI", "웹") },
    ])
    expect(layers).toEqual([
      { name: "웹", ids: ["c1", "c5"] },
      { name: "앱", ids: ["c2"] },
      { name: "모바일-웹", ids: ["c3"] },
      { name: "그룹-ci", ids: ["c4"] },
    ])
  })

  it("does not merge two layers whose file names would be the same", () => {
    const { layers } = ledgerSources([
      { round: 1, table: rows("Web", "web", "web!", "", "Web") },
    ])
    expect(layers).toEqual([
      { name: "web", ids: ["c1", "c5"] },
      { name: "web-2", ids: ["c2"] },
      { name: "web-3", ids: ["c3"] },
      { name: "layer", ids: ["c4"] },
    ])
  })
})

describe("board-prep value ledger check, colour forms", () => {
  const evidence = (text: string) => [
    { id: "web-c001", kinds: ["관측"], text, urls: [] },
  ]
  const blocksFor = (value: string, text: string) =>
    checkLedger([entry({ value, ids: ["web-c001"] })], evidence(text)).blocks

  it.each([
    ["oklch(0.62 0.21 41)", "값 oklch(0.62 0.21 41)"],
    ["rgb(244, 102, 0)", "computed rgb(244, 102, 0)"],
    ["rgba(0,0,0,0.5)", "scrim rgba(0, 0, 0, 0.5)"],
    ["hsl(24 100% 48%)", "hsl( 24  100% 48% )"],
    ["color(srgb 1 0.4 0)", "Color(SRGB 1 0.4 0)"],
    ["#fff", "바탕 #FFF"],
    ["#F46600CC", "#f46600cc 로 칠한다"],
    ["#000000@0.5", "dim #000000@0.5"],
    ["#000000@50%", "dim #000000@0.5"],
  ])("passes %s when the evidence writes it as %s", (value, text) => {
    expect(blocksFor(value, text)).toEqual([])
  })

  it.each([
    ["oklch(0.62 0.21 41)", "값 oklch(0.62 0.21 40)"],
    ["rgb(244, 102, 0)", "#F46600"],
    ["rgba(0, 0, 0, 0.4)", "rgba(0, 0, 0, 0.5)"],
    ["hsl(24 100% 48%)", "hsl(24 100% 47%)"],
    ["color(srgb 1 0.4 0)", "color(srgb 1 0.4 0.1)"],
    ["#ffe", "#FFF"],
    ["#F46600", "#F46600CC"],
    ["#F46600CC", "#F46600"],
    ["#F46600CC", "#F46600CD"],
    ["#000000@0.4", "#000000@0.5"],
    ["#000000", "#000000@0.5"],
  ])("blocks %s when the evidence writes only %s", (value, text) => {
    const blocks = blocksFor(value, text)
    expect(blocks).toMatchObject([{ rule: "color" }])
  })

  it.each([
    "color-mix(in srgb, #F46600 50%, white)",
    "rgb(var(--brand))",
    "oklch(from #F46600 l c h)",
    "light-dark(#FFFFFF, #000000)",
  ])("blocks %s, a colour form it cannot check", (value) => {
    const blocks = blocksFor(value, value)
    expect(blocks).toMatchObject([{ rule: "color" }])
    expect(defined(blocks[0], "the block").message).toContain("cannot check")
  })

  it.each([
    "lab(52% 40 -20)",
    "lch(52% 45 330)",
    "hwb(210 20% 40%)",
    "color(display-p3 1 0.4 0)",
    "rgb(100% 0% 0%)",
    "rgba(0, 0, 0, 1.5)",
  ])("blocks %s, a colour the colour table cannot carry", (value) => {
    const blocks = blocksFor(value, value)
    expect(blocks).toMatchObject([{ rule: "color" }])
    expect(defined(blocks[0], "the block").message).toContain(
      "the colour table cannot carry"
    )
  })

  // The draft may use only colours the table has a row for, so a colour the
  // check passes and the table drops would pass here and be blocked there.
  it("passes only colours the ledger's colour table gives a row", () => {
    const values = [
      "#1A2B3C",
      "#000000@0.5",
      "oklch(0.62 0.19 255)",
      "OKLCH(62% 0.19 255deg / 50%)",
      "oklab(0.6 -0.05 0.1)",
      "hsl(210, 50%, 40%)",
      "hsla(210 50% 40% / .5)",
      "color(srgb 0.2 0.4 0.6)",
      "rgb(0 128.5 255)",
      "rgba(0,0,0,0.15)",
      "lab(52% 40 -20)",
      "lch(52% 45 330)",
      "hwb(210 20% 40%)",
      "color(display-p3 1 0.4 0)",
      "color(srgb 1.2 0 0)",
      "rgb(300 0 0)",
    ]
    const entries = values.map((value, i) =>
      entry({ key: `k${i}`, value, ids: ["web-c001"] })
    )
    const { blocks } = checkLedger(entries, evidence(values.join("\n")))
    const blocked = new Set(blocks.map((b) => b.key))
    const passed = entries.filter((e) => !blocked.has(e.key))
    expect(passed.map((e) => e.value)).toEqual(values.slice(0, 10))
    const table = buildLedgerOklchTable({ entries: passed })
    for (const { key } of passed)
      expect(table).toMatch(new RegExp(`\\| ${key} \\|`))
  })

  it.each(["#3182F", "#3182F66", "#3182F6600", "#ab", "#F"])(
    "blocks %s, a hex with a digit count no colour has",
    (value) => {
      const blocks = blocksFor(value, "primary #3182F6")
      expect(blocks).toMatchObject([{ rule: "color" }])
      expect(defined(blocks[0], "the block").message).toContain(value)
    }
  )

  it.each(["단계 #1", "그리드 #12"])(
    "does not read %s, a numbered name, as a colour",
    (value) => {
      expect(blocksFor(value, "없음")).toEqual([])
    }
  )

  it.each([
    ["4px", true],
    ["5rem", true],
    ["14px", false],
    ["0.5rem", false],
  ])("warns of %s against evidence of 14px and 0.5rem: %s", (value, warned) => {
    const { warns } = checkLedger(
      [entry({ value, ids: ["web-c001"] })],
      evidence("gap 14px, 0.5rem")
    )
    expect(warns.some((w) => w.rule === "size")).toBe(warned)
  })

  it("does not read a link's fragment as a colour", () => {
    expect(blocksFor("https://brand.test/a#add 참고", "없음")).toEqual([])
  })
})
