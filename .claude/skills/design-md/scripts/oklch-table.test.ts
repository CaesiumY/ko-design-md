import { spawnSync } from "node:child_process"
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import {
  DESIGN_MD_BOARD_PREP_KB_LEDGER,
  DESIGN_MD_BOARD_PREP_KB_OKLCH_TABLE,
  DESIGN_MD_OKLCH_TABLE_SCRIPT,
  readRepoFile,
} from "../../../../src/lib/skill-asset-paths"
import { defined } from "../../../../src/lib/defined"
import {
  buildLedgerOklchTable,
  buildOklchTable,
  writeOklchTable,
} from "./oklch-table/table"

const SCRIPT = join(process.cwd(), DESIGN_MD_OKLCH_TABLE_SCRIPT)

// `| value as written | oklch(…) |` rows of a table, whatever columns follow.
const rowsOf = (table: string): Array<[string, string]> =>
  table
    .split("\n")
    .map((line) => line.split("|").map((cell) => cell.trim()))
    .filter((cells) => cells[2]?.startsWith("oklch("))
    .map((cells): [string, string] => [
      defined(cells[1], "the value cell of a table row"),
      defined(cells[2], "the oklch cell of a table row"),
    ])

describe("colour table: values", () => {
  // The expected side is the table an earlier onboarding computed with the
  // repository's converter, kept as a reference input.
  it("gives the KB onboarding's colours the values its table has", () => {
    const expected = rowsOf(readRepoFile(DESIGN_MD_BOARD_PREP_KB_OKLCH_TABLE))
    expect(expected.length).toBeGreaterThan(0)
    const research = expected.map(([hex]) => `- 색 ${hex} [src:1]`).join("\n")
    expect(rowsOf(buildOklchTable(research))).toEqual(expected)
  })

  // The expected OKLCH literals are the widely published ones for pure black,
  // white, red, and blue, not a second run of the converter.
  it("keeps the opacity of an rgba() or an eight-digit hex", () => {
    const research = [
      "`rgb(255,0,0)`와 `rgba(0,0,0,0.15)`, `rgba(255,255,255,.3)`,",
      "`rgb(0 0 255 / 50%)`, `RGBA( 0, 0, 0, 1 )`, `#00000080`",
    ].join("\n")
    expect(Object.fromEntries(rowsOf(buildOklchTable(research)))).toEqual({
      "rgb(255,0,0)": "oklch(0.628 0.258 29)",
      "rgba(0,0,0,0.15)": "oklch(0.000 0.000 0 / 15%)",
      "rgba(255,255,255,0.3)": "oklch(1.000 0.000 0 / 30%)",
      "rgba(0,0,255,0.5)": "oklch(0.452 0.313 264 / 50%)",
      "rgba(0,0,0,1)": "oklch(0.000 0.000 0 / 100%)",
      "#00000080": "oklch(0.000 0.000 0 / 50%)",
    })
  })

  // The author copies the row as it is, so rounding a written opacity to a
  // whole percent would change the published value (2.5% would ship as 3%). An
  // eight-digit hex has only 256 steps, and the catalog writes it whole.
  it("keeps every digit of a written opacity", () => {
    const table = buildOklchTable(
      "`rgba(0,0,0,0.025)`, `rgb(0 0 255 / 12.5%)`, `#000000@0.07`, `#00000008`"
    )
    expect(Object.fromEntries(rowsOf(table))).toEqual({
      "rgba(0,0,0,0.025)": "oklch(0.000 0.000 0 / 2.5%)",
      "rgba(0,0,255,0.125)": "oklch(0.452 0.313 264 / 12.5%)",
      "#000000@0.07": "oklch(0.000 0.000 0 / 7%)",
      "#00000008": "oklch(0.000 0.000 0 / 3%)",
    })
  })

  // Research files write a translucent token as `#000000@0.5`. Reading only the
  // hex would hand the author an opaque value for it.
  it("reads the opacity written after a hex with @", () => {
    const table = buildOklchTable("| `scrim` | `#000000@0.5` | 바탕 #000000 |")
    expect(Object.fromEntries(rowsOf(table))).toEqual({
      "#000000": "oklch(0.000 0.000 0)",
      "#000000@0.5": "oklch(0.000 0.000 0 / 50%)",
    })
  })

  // An `@` tail that cannot be read must not take the colour's own row with it.
  it("keeps the hex row when what follows @ is no opacity", () => {
    const table = buildOklchTable(
      "`#FFFFFF@2x` 로고, `#000000@1.5`, `#00000080@0.5`, #111111@50%off, #222222@0.5."
    )
    expect(rowsOf(table).map(([written]) => written)).toEqual([
      "#000000",
      "#00000080",
      "#111111",
      "#222222@0.5",
      "#FFFFFF",
    ])
  })

  it("reads a colour where Korean text, punctuation, or a slash touches it", () => {
    const table = buildOklchTable(
      "KB색#FFBC00은 #fff!important, `#FFBC00/#ffcc00`, #000-#111 [src:1]"
    )
    expect(rowsOf(table).map(([written]) => written)).toEqual([
      "#000000",
      "#111111",
      "#FFBC00",
      "#FFCC00",
      "#FFFFFF",
    ])
  })

  // The draft's trailing comment writes six or eight digits, so a colour the
  // research wrote short has to be found under that spelling.
  it("gives a short hex and its long form one row", () => {
    const table = buildOklchTable(
      "`#fff` `#FFFFFF` `#0008` `#00000088` `#000@0.5`"
    )
    expect(Object.fromEntries(rowsOf(table))).toEqual({
      "#000000@0.5": "oklch(0.000 0.000 0 / 50%)",
      "#00000088": "oklch(0.000 0.000 0 / 53%)",
      "#FFFFFF": "oklch(1.000 0.000 0)",
    })
    expect(rowsOf(table)).toHaveLength(3)
  })

  it("takes no colour from an address, an anchor, or a longer token", () => {
    const research = [
      "1. https://example.com/guide#add — 가이드",
      "2. https://example.com/a?x=1#bad",
      "3. https://brand.co.kr/디자인#face <https://brand.co.kr/색/안내#fab>",
      "[목차](#cafe-menu) [얼굴](#face) `#face_id` `&#123;` `item#abc` `#12345` `#1234567`",
      "`#FFBC00FFA`",
    ].join("\n")
    expect(rowsOf(buildOklchTable(research))).toEqual([])
  })

  // A row asks the author to copy it as it is, so a spelling that cannot be
  // read whole gets no row at all rather than one that drops a channel.
  it("gives no row to an rgb() it cannot read whole", () => {
    const research = [
      "RGB(발행), `rgb(65 84 255…)`, `rgb(229 0 15/…)`,",
      "`rgb(0 0 0 / var(--a))`, `rgba(var(--brand), .5)`, `rgb(300,0,0)`,",
      "`rgba(0,0,0,2)`, `rgb(0, 0 0)`",
    ].join("\n")
    expect(rowsOf(buildOklchTable(research))).toEqual([])
  })

  // hsl(210 50% 40%), color(srgb 0.2 0.4 0.6) and rgb(51.0 …) are all #336699
  // by the CSS definitions, so each must convert to that hex's row.
  it("converts hsl(), color(srgb …) and decimal rgb() as their hex", () => {
    const rows = Object.fromEntries(
      rowsOf(
        buildOklchTable(
          "#336699 hsl(210, 50%, 40%) HSLA(210deg 50% 40% / .5) color(srgb 0.2 0.4 0.6) rgb(51.0 102.0 153.0)"
        )
      )
    )
    const hex = defined(rows["#336699"], "the hex row")
    expect(rows).toEqual({
      "#336699": hex,
      "hsl(210,50%,40%)": hex,
      "hsla(210deg 50% 40%/.5)": hex.replace(")", " / 50%)"),
      "color(srgb 0.2 0.4 0.6)": hex,
      "rgb(51,102,153)": hex,
    })
  })

  it("keeps a decimal rgb() channel in the row's spelling", () => {
    expect(rowsOf(buildOklchTable("rgb(0 128.5 255)"))).toEqual([
      ["rgb(0,128.5,255)", expect.stringMatching(/^oklch\(/)],
    ])
  })

  // OKLCH is oklab's L with chroma hypot(a, b) and hue atan2(b, a).
  it("converts oklab() and carries oklch() as written", () => {
    const table = buildOklchTable(
      "oklab(0.6 0.1 0) oklab(0.6 0 0.1 / 25%) oklch(0.62 0.19 255) OKLCH(62% 0.19 255.5deg / 0.5)"
    )
    expect(Object.fromEntries(rowsOf(table))).toEqual({
      "oklab(0.6 0.1 0)": "oklch(0.600 0.100 0)",
      "oklab(0.6 0 0.1/25%)": "oklch(0.600 0.100 90 / 25%)",
      "oklch(0.62 0.19 255)": "oklch(0.62 0.19 255)",
      "oklch(62% 0.19 255.5deg/0.5)": "oklch(0.62 0.19 255.5 / 50%)",
    })
  })

  // Converting these needs a white point or gamut step the table does not
  // take, so the value ledger check blocks them before the table is built.
  it("gives no row to lab(), lch(), hwb() or a color() space other than srgb", () => {
    const research =
      "lab(52% 40 -20) lch(52% 45 330) hwb(210 20% 40%) color(display-p3 1 0.4 0) color(srgb 1.2 0 0)"
    expect(rowsOf(buildOklchTable(research))).toEqual([])
  })
})

// The table built from the value ledger: its colours, the keys that carry each
// one, and the rule that a colour the table lacks is not used.
describe("colour table: from the value ledger", () => {
  // `| value | oklch | keys |` rows, the keys cell included.
  const fullRowsOf = (table: string) =>
    table
      .split("\n")
      .map((line) => line.split("|").map((cell) => cell.trim()))
      .filter((cells) => cells[2]?.startsWith("oklch("))
      .map((cells) => cells.slice(1, 4))

  it("gives the KB ledger the rows and keys of the KB onboarding's table", () => {
    const expected = fullRowsOf(
      readRepoFile(DESIGN_MD_BOARD_PREP_KB_OKLCH_TABLE)
    )
    const ledger = JSON.parse(readRepoFile(DESIGN_MD_BOARD_PREP_KB_LEDGER))
    expect(expected.length).toBe(5)
    expect(fullRowsOf(buildLedgerOklchTable(ledger))).toEqual(expected)
  })

  it("says a colour the table lacks is not used", () => {
    const table = buildLedgerOklchTable({ entries: [] })
    expect(table).toContain("표에 없는 색은 쓰지 않는다")
    expect(buildOklchTable("#FFBC00")).not.toContain(
      "표에 없는 색은 쓰지 않는다"
    )
  })

  // Only what the ledger carries: no colour from an address or a key.
  it("reads colours from the value, the detail and the props only", () => {
    const entry = (key: string, over: object) => ({
      key,
      value: "",
      source_url: "https://a.example/#ABCDEF",
      ...over,
    })
    const table = buildLedgerOklchTable({
      entries: [
        entry("a", { value: "#111111" }),
        entry("b", { detail: "바탕 rgba(0,0,0,0.5)" }),
        entry("c", { props: { 글자: "#111111" } }),
        entry("d", { value: "#111111" }),
        entry("e", { value: "#111111" }),
      ],
    })
    expect(fullRowsOf(table)).toEqual([
      ["#111111", "oklch(0.178 0.000 0)", "a, c, d"],
      ["rgba(0,0,0,0.5)", "oklch(0.000 0.000 0 / 50%)", "b"],
    ])
  })
})

// A board the user brought is the approved design, so its colours may reach
// the draft though the research never found them: they get rows too.
describe("colour table: with a brought board", () => {
  const cellsOf = (table: string) =>
    table
      .split("\n")
      .map((line) => line.split("|").map((cell) => cell.trim()))
      .filter((cells) => cells[2]?.startsWith("oklch("))
      .map((cells) => [cells[1], cells[3]])

  it("adds the brought files' colours, comments left out", () => {
    const table = buildLedgerOklchTable(
      { entries: [{ key: "web.color.link", value: "#1B6DA6" }] },
      [
        {
          file: "colors_and_type.css",
          text: ":root { --accent: #ff0000; --link: #1B6DA6 } /* #00FF00 */",
        },
        {
          file: "Main.dc.html",
          text: '<p style="color:#FF0000"><!-- #0000FF -->',
        },
      ]
    )
    expect(cellsOf(table)).toEqual([
      ["#1B6DA6", "web.color.link, 가져온 colors_and_type.css"],
      ["#FF0000", "가져온 colors_and_type.css, 가져온 Main.dc.html"],
    ])
    expect(table).toContain("표에 없는 색은 쓰지 않는다")
    expect(table).toContain("가져온 보드")
  })

  it("names the colours of the source check apart from a brought board", () => {
    const table = buildLedgerOklchTable({ entries: [] }, [
      {
        file: "review-source.json",
        text: '{"issues":[{"fix":"≈ #111111, .a{color:#222222}","values":["#00508f"]}]}',
      },
    ])
    expect(cellsOf(table)).toEqual([["#00508F", "원본 대조"]])
    expect(table).not.toContain("가져온")
  })

  it("leaves the ledger-only table as it was when nothing is brought", () => {
    const ledger = JSON.parse(readRepoFile(DESIGN_MD_BOARD_PREP_KB_LEDGER))
    expect(buildLedgerOklchTable(ledger, [])).toBe(
      buildLedgerOklchTable(ledger)
    )
    expect(buildLedgerOklchTable(ledger)).not.toContain("가져온")
  })
})

describe("colour table: the cache file", () => {
  let cache = ""
  const research = () => join(cache, "research.md")
  const ledger = () => join(cache, "tokens.json")
  const table = () => join(cache, "oklch-table.md")
  beforeEach(() => {
    cache = mkdtempSync(join(tmpdir(), "oklch-table-"))
  })
  afterEach(() => rmSync(cache, { recursive: true, force: true }))

  it("writes the table of the research file, and nothing else", () => {
    writeFileSync(research(), "- 대표색 #FFBC00 [src:1]")
    expect(writeOklchTable(ledger(), research(), table())).toBe(
      "written from research"
    )
    expect(readFileSync(table(), "utf8")).toBe(
      buildOklchTable("- 대표색 #FFBC00 [src:1]")
    )
    expect(readdirSync(cache).sort()).toEqual(["oklch-table.md", "research.md"])
  })

  it("builds from the ledger when there is one, not from the research", () => {
    writeFileSync(research(), "- 대표색 #FFBC00 [src:1]")
    const written = { entries: [{ key: "k", value: "#F2F2F2" }] }
    writeFileSync(ledger(), JSON.stringify(written))
    expect(writeOklchTable(ledger(), research(), table())).toBe(
      "written from ledger"
    )
    expect(readFileSync(table(), "utf8")).toBe(buildLedgerOklchTable(written))
  })

  // The file is the stage's completion marker: a resumed run leaves it alone,
  // even where the research beside it has changed.
  it("keeps a table that is already there", () => {
    writeFileSync(research(), "#FFBC00")
    writeOklchTable(ledger(), research(), table())
    const first = readFileSync(table())
    writeFileSync(research(), "#000000")
    expect(writeOklchTable(ledger(), research(), table())).toBe("kept")
    expect(readFileSync(table())).toEqual(first)
  })

  it("writes the marker for research with no colour in it", () => {
    writeFileSync(research(), "(no published tokens)")
    expect(writeOklchTable(ledger(), research(), table())).toBe(
      "written from research"
    )
    expect(rowsOf(readFileSync(table(), "utf8"))).toEqual([])
  })

  // The skill calls the script through
  // `pnpm build:oklch-table <ledger> <research> <out>`.
  it("runs from the command line and says whether it wrote or kept", () => {
    writeFileSync(research(), "#FFBC00")
    const run = (...args: Array<string>) =>
      spawnSync(process.execPath, ["--import", "tsx", SCRIPT, ...args], {
        encoding: "utf8",
      })
    const args = [ledger(), research(), table()]
    expect(run(...args).stdout).toContain("oklch table written from research")
    expect(run(...args).stdout).toContain("oklch table kept")
    expect(run(research(), table()).status).toBe(2)
    const absent = join(cache, "absent.md")
    expect(run(ledger(), absent, join(cache, "t.md")).status).toBe(1)
    writeFileSync(ledger(), JSON.stringify({ entries: [] }))
    expect(run(ledger(), absent, join(cache, "t2.md")).stdout).toContain(
      "oklch table written from ledger"
    )
  })

  // `pnpm build:oklch-table <ledger> <research> <out> <brought path>...`: a
  // folder is read with everything under it; a file with a NUL byte is not.
  it("takes the brought board's paths after the three", () => {
    const board = join(cache, "board")
    mkdirSync(join(board, "nested"), { recursive: true })
    writeFileSync(join(board, "nested", "Main.dc.html"), "<p>#ABCDEF</p>")
    writeFileSync(join(board, "frame.png"), Buffer.from([0, 35, 70, 70]))
    writeFileSync(ledger(), JSON.stringify({ entries: [] }))
    writeFileSync(research(), "")
    const r = spawnSync(
      process.execPath,
      ["--import", "tsx", SCRIPT, ledger(), research(), table(), board],
      { encoding: "utf8" }
    )
    expect(r.status, r.stderr).toBe(0)
    expect(readFileSync(table(), "utf8")).toMatch(
      /\| #ABCDEF \| oklch\([^)]+\) \| 가져온 nested\/Main\.dc\.html \|/
    )
  })

  it("carries the source check's colours without a ledger too", () => {
    writeFileSync(research(), "#FFBC00")
    const text = '{"issues":[{"values":["48px","#00508f"]}]}'
    writeOklchTable(ledger(), research(), table(), [
      { file: "review-source.json", text },
      { file: "board.css", text: "#ABCDEF" },
    ])
    const written = readFileSync(table(), "utf8")
    expect(written).toContain("| #FFBC00 |")
    expect(written).toContain("| #00508F |")
    expect(written).not.toContain("#ABCDEF")
  })

  it("leaves no table behind when the research file is missing", () => {
    expect(() => writeOklchTable(ledger(), research(), table())).toThrow(
      /research\.md/
    )
    expect(existsSync(table())).toBe(false)
  })
})
