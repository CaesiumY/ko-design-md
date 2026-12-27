import { describe, expect, it } from "vitest"
import { diffSection, importedDiff, importedValues } from "./compare-imported"

// What an imported bundle or board says against the value ledger: the three
// kinds of difference the approval shows, and nothing when they agree.

const entry = (key: string, label: string, value: string, extra = {}) => ({
  key,
  section: "color",
  label,
  value,
  grade: "관측",
  layer: "web",
  usage: "",
  ids: ["home-1440/color"],
  source_url: "https://example.com/",
  ...extra,
})

const css = (body: string) => ({ file: "colors_and_type.css", text: body })

describe("importedValues", () => {
  it("reads custom properties with their names and bare colours without", () => {
    const values = importedValues([
      css(":root { --color-primary: #1b6da6; --radius-md: 8px; }"),
      {
        file: "Board.dc.html",
        text: '<div style="background: #FFBC00"></div><!-- #000000 -->',
      },
    ])
    expect(values).toEqual([
      { name: "color-primary", value: "#1B6DA6", file: "colors_and_type.css" },
      { name: "radius-md", value: "8px", file: "colors_and_type.css" },
      { name: null, value: "#FFBC00", file: "Board.dc.html" },
    ])
  })

  it("leaves out what a CSS comment says", () => {
    expect(
      importedValues([css("/* --old: #123456; */ a{color:#ABCDEF}")])
    ).toEqual([{ name: null, value: "#ABCDEF", file: "colors_and_type.css" }])
  })
})

describe("importedDiff", () => {
  it("finds a name both sides use with a different value", () => {
    const diff = importedDiff(
      [css(":root { --color-primary: #1B6DA6; }")],
      [entry("web.color.primary", "링크 글자", "#06809B")]
    )
    expect(diff.changed).toEqual([
      {
        name: "color-primary",
        imported: "#1B6DA6",
        file: "colors_and_type.css",
        key: "web.color.primary",
        ledger: ["#06809B"],
      },
    ])
    expect(diff.imported_only).toEqual([])
    expect(diff.ledger_only).toEqual([])
  })

  it.each([
    ["#fff", "#FFFFFF"],
    ["#FFFFFF", "#fff"],
    ["#ffffffff", "#FFFFFFFF"],
    ["rgb(0, 0, 0)", "rgb(0,0,0)"],
  ])("reads %s as the ledger's %s, the same colour", (imported, ledger) => {
    const diff = importedDiff(
      [css(`:root { --primary: ${imported}; }`)],
      [entry("web.color.primary", "링크 글자", ledger)]
    )
    expect(diff).toEqual({ changed: [], imported_only: [], ledger_only: [] })
  })

  it("matches a name against the ledger's label too", () => {
    const diff = importedDiff(
      [css(":root { --kb-yellow-positive: #FFBC00; }")],
      [entry("color.group.yellow", "KB Yellow Positive", "#FFBC00")]
    )
    expect(diff).toEqual({ changed: [], imported_only: [], ledger_only: [] })
  })

  it("finds a value only the imported side has", () => {
    const diff = importedDiff(
      [
        css(
          ":root { --accent: #FF0000; } a { color: #00FF00; color: #00ff00 }"
        ),
      ],
      [entry("web.color.link", "링크", "#1B6DA6")]
    )
    expect(diff.imported_only).toEqual([
      { name: "accent", value: "#FF0000", file: "colors_and_type.css" },
      { name: null, value: "#00FF00", file: "colors_and_type.css" },
    ])
    expect(diff.changed).toEqual([])
  })

  it("finds a ledger value the imported side never shows", () => {
    const diff = importedDiff(
      [css("a { color: #1B6DA6 }")],
      [
        entry("web.color.link", "링크", "#1B6DA6"),
        entry("web.color.surface", "바탕", "#F2F2F2"),
        entry("web.radius.card", "카드 반경", "12px", { section: "radius" }),
        entry("voice.tone", "말투", "짧게 쓴다", { section: "voice" }),
      ]
    )
    expect(diff.ledger_only).toEqual([
      { key: "web.color.surface", label: "바탕", values: ["#F2F2F2"] },
      { key: "web.radius.card", label: "카드 반경", values: ["12px"] },
    ])
    expect(diff.imported_only).toEqual([])
  })

  // Sizes count wherever the brought files write them, not only in custom
  // properties; prose with no colour or size is not a value to look for.
  it("counts a ledger size the brought files write anywhere as shown", () => {
    const diff = importedDiff(
      [
        {
          file: "Type.dc.html",
          text: '<p style="font: 12PX/19.8px KBText">본문</p><!-- 16px -->',
        },
      ],
      [
        entry("web.type.body", "본문", "12px/19.8px", { section: "type" }),
        entry("web.type.root", "기준 크기", "16px", { section: "type" }),
        entry("web.font.mix", "섞임", "지점 KBText 45 대 맑은 고딕 51", {
          section: "font",
        }),
      ]
    )
    expect(diff.ledger_only).toEqual([
      { key: "web.type.root", label: "기준 크기", values: ["16px"] },
    ])
  })

  it("counts a value carried in props as the ledger's", () => {
    const diff = importedDiff(
      [css(":root { --btn-bg: #222222; }")],
      [
        entry("web.component.button", "버튼", "기본 버튼", {
          props: { 바탕: "#222222" },
        }),
      ]
    )
    expect(diff).toEqual({ changed: [], imported_only: [], ledger_only: [] })
  })

  it("finds nothing when both sides agree", () => {
    const diff = importedDiff(
      [css(":root { --surface: #f2f2f2; }")],
      [entry("web.color.surface", "바탕", "#F2F2F2")]
    )
    expect(diff).toEqual({ changed: [], imported_only: [], ledger_only: [] })
  })
})

describe("diffSection", () => {
  it("adds nothing to the approval when nothing differs", () => {
    expect(
      diffSection({ changed: [], imported_only: [], ledger_only: [] })
    ).toBe("")
  })

  it("lists each kind of difference under its own heading", () => {
    const text = diffSection({
      changed: [
        {
          name: "color-primary",
          imported: "#1B6DA6",
          file: "colors_and_type.css",
          key: "web.color.primary",
          ledger: ["#06809B"],
        },
      ],
      imported_only: [{ name: null, value: "#00FF00", file: "Board.dc.html" }],
      ledger_only: [
        { key: "web.color.surface", label: "바탕", values: ["#F2F2F2"] },
      ],
    })
    expect(text).toContain("같은 이름, 다른 값")
    expect(text).toContain(
      "| `--color-primary` | #1B6DA6 | `web.color.primary` | #06809B |"
    )
    expect(text).toContain("가져온 쪽에만 있는 값")
    expect(text).toContain("| (이름 없음) | #00FF00 | Board.dc.html |")
    expect(text).toContain("값 정본에만 있는 값")
    expect(text).toContain("| 값 정본 키 | 라벨 | 값 |")
    expect(text).toContain("| `web.color.surface` | 바탕 | #F2F2F2 |")
  })

  it("leaves out the heading of a kind with nothing in it", () => {
    const text = diffSection({
      changed: [],
      imported_only: [],
      ledger_only: [
        { key: "web.color.surface", label: "바탕", values: ["#F2F2F2"] },
      ],
    })
    expect(text).not.toContain("같은 이름, 다른 값")
    expect(text).not.toContain("가져온 쪽에만 있는 값")
  })
})
