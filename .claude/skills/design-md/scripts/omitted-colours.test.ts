import { spawnSync } from "node:child_process"
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { DESIGN_MD_OMITTED_COLOURS_SCRIPT } from "../../../../src/lib/skill-asset-paths"
import { omittedColours } from "./oklch-table/omitted"

const researchOf = ({
  colours = [],
  components = [],
}: {
  colours?: Array<string>
  components?: Array<string>
}) =>
  [
    "# research",
    "",
    "## Color tokens (cited)",
    "",
    ...colours,
    "",
    "## Typography (cited)",
    "",
    "- **본문**: 14px `#123ABC` [src:1]",
    "",
    "## Components (named)",
    "",
    ...components,
    "",
    "## Sources",
    "",
    "1. https://a.test/#fff",
    "",
  ].join("\n")

describe("colours of the research a draft leaves out", () => {
  it("lists the item whose colour the draft does not have", () => {
    const research = researchOf({
      components: [
        "- **빠른조회 입력**: 높이 27px, 테두리 1px #FF0000 [src:20]",
        "- **공지 띠**: 바탕 #0000FF [src:20]",
      ],
    })
    // The widely published OKLCH of pure blue, as the colour table rounds it.
    const draft = "## Components\n\n- 띠: `oklch(0.452 0.313 264)`\n"
    expect(omittedColours(research, draft)).toEqual([
      {
        section: "## Components (named)",
        line: 12,
        item: "빠른조회 입력",
        text: "- **빠른조회 입력**: 높이 27px, 테두리 1px #FF0000 [src:20]",
        colours: ["#FF0000"],
      },
    ])
  })

  const leftOut = (research: string, draft: string) =>
    omittedColours(research, draft).map(({ item, colours }) => [item, colours])

  it("leaves out a colour the draft gives under Known Gaps", () => {
    const research = researchOf({ components: ["- **VIP 칩**: #FF0000"] })
    const gaps = (bullet: string) => `## Known Gaps\n\n${bullet}\n`
    expect(leftOut(research, gaps("- 다크 모드"))).toEqual([
      ["VIP 칩", ["#FF0000"]],
    ])
    expect(
      leftOut(research, gaps("- 싣지 않은 색: `oklch(0.628 0.258 29)` — 앱 값"))
    ).toEqual([])
  })

  it("does not list a colour the draft has in another place or notation", () => {
    const research = researchOf({
      components: ["- **칩**: 글자 #fff, 바탕 #FF0000, 선 #0000FF"],
    })
    const draft = [
      "---",
      "colors:",
      "  white: oklch(1 0 0)",
      '  red: "x" # #ff0000',
      "---",
      "그림자 rgb(0, 0, 255)",
    ].join("\n")
    expect(leftOut(research, draft)).toEqual([])
  })

  it("does not take a neighbouring grey for the colour", () => {
    // The two greys as the colour table writes them.
    const research = researchOf({ components: ["- **선**: #DFDFDF"] })
    expect(leftOut(research, "`oklch(0.904 0.000 0)`")).toEqual([])
    expect(leftOut(research, "`oklch(0.907 0.000 0)`")).toEqual([
      ["선", ["#DFDFDF"]],
    ])
  })

  it("holds a hex with an opacity to that opacity, one without to none", () => {
    const research = researchOf({
      colours: ["- **그림자**: #000000@0.5", "- **막**: #000000"],
    })
    expect(leftOut(research, "`oklch(0 0 0 / 50%)`")).toEqual([])
    expect(leftOut(research, "`oklch(0 0 0 / 0.3)`")).toEqual([
      ["그림자", ["#000000@0.5"]],
    ])
  })

  it("reads both sections, table rows, and the lines under a named item", () => {
    const research = researchOf({
      colours: [
        "### 선",
        "",
        "| 역할 | 값 |",
        "| --- | --- |",
        "| `border` | #FF0000, #ff0000 |",
        "",
        "| `a\\|b` | #00FF7F |",
        "",
        "회갈색 테두리 #D8D5D1",
      ],
      components: [
        "- **탭**: 여섯 칸",
        "  - 테두리 #00FF00",
        "",
        "  고른 칸 #0000FF",
        "- 이름 없는 줄 #FFFF00",
        "1. **쪽 번호**: 27px",
        "",
        "### 배너",
        "",
        "  바탕 #00FFFF",
      ],
    })
    expect(leftOut(research, "")).toEqual([
      ["border", ["#FF0000"]],
      ["a\\|b", ["#00FF7F"]],
      ["회갈색 테두리 #D8D5D1", ["#D8D5D1"]],
      ["탭", ["#00FF00", "#0000FF"]],
      ["- 이름 없는 줄 #FFFF00", ["#FFFF00"]],
      ["바탕 #00FFFF", ["#00FFFF"]],
    ])
  })

  it("reads on after a comment in a code fence and a subsection of the same name", () => {
    const research = researchOf({
      colours: [
        "### Components",
        "",
        "```bash",
        "# 받은 스타일",
        "## 버튼",
        "--line: #00FF00",
        "```",
        "- **선**: #FF0000",
      ],
      components: ["- **칩**: #0000FF"],
    })
    expect(leftOut(research, "")).toEqual([
      ["--line: #00FF00", ["#00FF00"]],
      ["선", ["#FF0000"]],
      ["칩", ["#0000FF"]],
    ])
  })

  // What a fence holds is read for colours but opens no section, so a line
  // taken for a fence by mistake would hide the next heading.
  it.each([
    ["a longer fence around a shorter one", ["````md", "```", "# 가", "````"]],
    ["a fence closed by a longer one", ["```", "# 가", "`````"]],
    ["a tilde fence around a backtick one", ["~~~", "```", "# 가", "~~~"]],
    [
      "a fence whose inner line has more after it",
      ["```", "```js", "# 가", "```"],
    ],
    ["inline code that starts a line", ["```a``` 는 이름이다"]],
  ])("finds the next section after %s", (_, lines) => {
    const research = researchOf({
      colours: [...lines, "- **선**: #FF0000"],
      components: ["- **칩**: #0000FF"],
    })
    expect(leftOut(research, "").map(([item]) => item)).toEqual(["선", "칩"])
  })

  it("reads a document with Windows line ends", () => {
    const research = researchOf({ components: ["- **칩**: #FF0000"] })
    expect(omittedColours(research.replaceAll("\n", "\r\n"), "")).toEqual(
      omittedColours(research, "")
    )
  })

  it("throws when the research lacks a section, rather than list nothing", () => {
    expect(() => omittedColours("## Components\n", "")).toThrow(
      "## Color tokens"
    )
    expect(() =>
      omittedColours("## Color tokens\n\n## ComponentsX\n", "")
    ).toThrow("## Components")
  })
})

describe("the command the skill runs before the reviewer", () => {
  let dir = ""
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "omitted-colours-"))
  })
  afterEach(() => rmSync(dir, { recursive: true, force: true }))

  const run = (...names: Array<string>) =>
    spawnSync(
      process.execPath,
      [
        "--import",
        "tsx",
        DESIGN_MD_OMITTED_COLOURS_SCRIPT,
        ...names.map((name) => `${dir}/${name}`),
      ],
      { encoding: "utf8", timeout: 60_000 }
    )

  it("writes the list anew for each draft and never blocks on it", () => {
    const list = () =>
      JSON.parse(readFileSync(join(dir, "list.json"), "utf8")) as {
        items: Array<{ item: string }>
      }
    writeFileSync(
      join(dir, "research.md"),
      researchOf({ components: ["- **칩**: #FF0000"] })
    )
    writeFileSync(join(dir, "draft.md"), "없음")
    expect(run("research.md", "draft.md", "list.json").status).toBe(0)
    expect(list().items.map(({ item }) => item)).toEqual(["칩"])

    writeFileSync(join(dir, "draft.md"), "`oklch(0.628 0.258 29)`")
    expect(run("research.md", "draft.md", "list.json").status).toBe(0)
    expect(list()).toEqual({ items: [] })
  }, 120_000)

  // The list written over the research or the draft would lose it, and a
  // document held against itself would always come out complete.
  it.each([
    ["research.md", "draft.md", "research.md"],
    ["research.md", "draft.md", "./draft.md"],
    ["research.md", "research.md", "list.json"],
  ])(
    "refuses one file given twice (%s %s %s)",
    (...names) => {
      const research = researchOf({ components: ["- **칩**: #FF0000"] })
      writeFileSync(join(dir, "research.md"), research)
      writeFileSync(join(dir, "draft.md"), "없음")
      expect(run(...names).status).toBe(2)
      expect(readFileSync(join(dir, "research.md"), "utf8")).toBe(research)
      expect(readFileSync(join(dir, "draft.md"), "utf8")).toBe("없음")
      expect(existsSync(join(dir, "list.json"))).toBe(false)
    },
    120_000
  )

  it("tells a bad call from files it cannot read", () => {
    expect(run("research.md", "draft.md").status).toBe(2)
    const failed = run("research.md", "draft.md", "list.json")
    expect(failed.status).toBe(1)
    expect(failed.stderr).toContain("research.md")
  }, 120_000)
})
