import { describe, expect, it } from "vitest"
import { hasHeading, markdownIntro, markdownSection } from "./markdown-section"

const doc = (...lines: Array<string>): string => lines.join("\n")

describe("markdownSection", () => {
  const text = doc(
    "# Title",
    "## Stage 1 — one",
    "a",
    "### 1a. Sub",
    "b",
    "#### Deeper",
    "c",
    "### 1b. Sub",
    "d",
    "## Stage 2 — two",
    "e"
  )

  it.each([
    [
      "a heading's own subsections, up to the next of its level",
      "## Stage 1 —",
      doc(
        "## Stage 1 — one",
        "a",
        "### 1a. Sub",
        "b",
        "#### Deeper",
        "c",
        "### 1b. Sub",
        "d"
      ),
    ],
    [
      "up to the next heading of its level",
      "### 1a.",
      doc("### 1a. Sub", "b", "#### Deeper", "c"),
    ],
    ["up to a heading of a higher level", "### 1b.", doc("### 1b. Sub", "d")],
    [
      "up to the end of the document when no heading follows",
      "## Stage 2 —",
      doc("## Stage 2 — two", "e"),
    ],
  ])("reads %s", (_what, heading, want) => {
    expect(markdownSection(text, heading)).toBe(want)
  })

  it("throws on a heading the document does not have", () => {
    expect(() => markdownSection(text, "## Stage 3 —")).toThrow(
      "## Stage 3 — must exist"
    )
  })

  // Prompts hold shell blocks, whose comments look like `# ` headings, and
  // templates of whole documents, whose headings are not the prompt's own.
  it.each([
    ["a backtick fence", "```bash", "```"],
    ["a tilde fence", "~~~", "~~~"],
    ["a fence indented under a list item", "   ```bash", "   ```"],
    ["a longer fence around a shorter one", "````md\n```\n# x\n```", "````"],
    ["a fence closed by a longer one", "```", "`````"],
  ])("reads past heading-like lines inside %s", (_what, open, close) => {
    const inside = doc("## A", open, "# comment", "## B", close, "after")
    const fenced = doc(inside, "## B", "real")
    expect(markdownSection(fenced, "## A")).toBe(inside)
    expect(markdownSection(fenced, "## B")).toBe("## B\nreal")
  })

  it("does not take a line of inline code for a fence", () => {
    const inline = doc("## A", "```not a fence```", "## B")
    expect(markdownSection(inline, "## A")).toBe("## A\n```not a fence```")
  })

  it.each([
    ["### 9a", "### 9a2. Longer", "### 9a. Meant"],
    ["## Stage 1", "## Stage 13 — Longer", "## Stage 1 — Meant"],
    ["## 기록", "## 기록하는 법", "## 기록 (뜻한 것)"],
  ])("does not take %s for the start of %s", (heading, longer, meant) => {
    expect(markdownSection(doc(longer, "a", meant, "b"), heading)).toBe(
      doc(meant, "b")
    )
  })

  it("does not take a heading named in a sentence for the heading", () => {
    const named = doc("## A", "see ## B — two", "## B — two", "b")
    expect(markdownSection(named, "## B —")).toBe("## B — two\nb")
  })

  it("keeps CRLF documents apart at the same headings", () => {
    expect(markdownSection("## A\r\na\r\n## B\r\nb", "## A")).toBe(
      "## A\r\na\r"
    )
  })

  it("reads past a fence with a language in a CRLF document", () => {
    const inside = "## A\r\n```bash\r\n# comment\r\n```\r\nafter\r"
    expect(markdownSection(`${inside}\n## B\r\n`, "## A")).toBe(inside)
  })

  it.each(["Stage 1", "##", "## "])(
    "throws on %j, which is not a heading",
    (heading) => {
      expect(() => markdownSection("## \nStage 1", heading)).toThrow(
        "is not a heading"
      )
    }
  )
})

describe("markdownIntro", () => {
  it.each([
    [
      "up to its first subsection",
      ["## A", "a", "### A1", "b", "### A2", "## B"],
    ],
    [
      "up to the next section when it has none",
      ["## A", "a", "## B", "### B1"],
    ],
    ["up to the end when nothing follows", ["## A", "a"]],
  ])("reads a section %s", (_what, lines) => {
    expect(markdownIntro(doc(...lines), "## A")).toBe("## A\na")
  })
})

describe("hasHeading", () => {
  it("finds only what markdownSection would cut", () => {
    const text = doc("```", "## A", "```", "### 9a2. Longer", "## B")
    const found = ["## A", "### 9a", "### 9a2.", "## B"].filter((h) =>
      hasHeading(text, h)
    )
    expect(found).toEqual(["### 9a2.", "## B"])
  })
})
