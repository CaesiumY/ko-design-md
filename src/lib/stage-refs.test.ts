import { describe, expect, it } from "vitest"
import { numberedSteps, stageRefs, stageSection, stepRefs } from "./stage-refs"

describe("stageRefs", () => {
  it.each([
    ["a stage", "go back to Stage 6 and", ["6"]],
    ["a stage of two digits", "Stage 10's code block", ["10"]],
    ["a sub-stage", "in Stage 4b2, before", ["4b2"]],
    ["a sub-stage whose letter no stage has yet", "Stage 6z", ["6z"]],
    ["a bare sub-stage", "proceed to 9b", ["9b"]],
    [
      "a bare sub-stage with a number",
      "(6a2/6b) and **9a3**",
      ["6a2", "6b", "9a3"],
    ],
    [
      "both kinds, in the order written",
      "9a3 waits for Stage 11, then 9c",
      ["9a3", "11", "9c"],
    ],
    ["the lettered ends of a plural", "Stages 4a to 4c", ["4a", "4c"]],
    ["one next to Korean", "9a3에서 Stage 11을", ["9a3", "11"]],
  ])("reads %s", (_what, text, want) => {
    expect(stageRefs(text)).toEqual(want)
  })

  it.each([
    ["seconds", "within 90s"],
    ["a factor", "a 2x image"],
    ["a size", "16px and 1.5em"],
    ["a hex colour", "#9a3 or #00508f"],
    ["a decimal", "1.2a"],
    ["a number inside a word", "v9a and x-9a"],
    ["an ordinal", "Stage 12th"],
    ["a bare number", "the 9 of them"],
    ["a step", "step 3"],
    ["a lettered placeholder", "Stage N"],
  ])("does not read %s", (_what, text) => {
    expect(stageRefs(text)).toEqual([])
  })

  // Written out so a caller knows them: each reads less than the text says.
  it.each([
    ["stages without letters in a plural", "Stages 6 and 9", []],
    ["the rest of a slash list", "Stage 8/10/11", ["8"]],
    ["the far end of a hyphen range", "Stages 9a-9c", ["9a"]],
    ["the far end after a singular", "Stage 6a-6d", ["6a"]],
    ["a bare sub-stage past d, the last letter in use", "go to 9e", []],
  ])("leaves out %s", (_what, text, want) => {
    expect(stageRefs(text)).toEqual(want)
  })
})

describe("stageSection", () => {
  const text = [
    "## Stage 4 — Inputs",
    "### Stage 4b — Crawl",
    "crawl",
    "### Stage 4b2 — Prep",
    "prep",
    "## Stage 9 — Preview",
    "### 9a. Dispatch",
    "dispatch",
    "### 9a3. Render",
    "render",
  ].join("\n")

  it.each([
    [
      "9",
      "## Stage 9 — Preview\n### 9a. Dispatch\ndispatch\n### 9a3. Render\nrender",
    ],
    ["4b", "### Stage 4b — Crawl\ncrawl"],
    ["4b2", "### Stage 4b2 — Prep\nprep"],
    ["9a", "### 9a. Dispatch\ndispatch"],
    ["9a3", "### 9a3. Render\nrender"],
  ])("reads stage %s under its own heading", (ref, want) => {
    expect(stageSection(text, ref)).toBe(want)
  })

  it.each(["1", "4c", "9a2", "90"])("throws on %s, which has none", (ref) => {
    expect(() => stageSection(text, ref)).toThrow(`no heading for stage ${ref}`)
  })
})

describe("stepRefs", () => {
  it.each([
    ["one step", "once step 3 passes", { text: "step 3", steps: [3] }],
    [
      "a step of two digits",
      "before step 12",
      { text: "step 12", steps: [12] },
    ],
    [
      "a range",
      "browser steps 4 to 6",
      { text: "steps 4 to 6", steps: [4, 5, 6] },
    ],
    ["a hyphen range", "steps 1-3", { text: "steps 1-3", steps: [1, 2, 3] }],
    ["a pair", "steps 1 and 4 now", { text: "steps 1 and 4", steps: [1, 4] }],
    [
      "a list",
      "steps 1, 2, and 4",
      { text: "steps 1, 2, and 4", steps: [1, 2, 4] },
    ],
    [
      "a list that goes on after a comma",
      "steps 1, 2 and 4 run",
      { text: "steps 1, 2 and 4", steps: [1, 2, 4] },
    ],
    [
      "a list of commas alone, up to the punctuation",
      "after steps 1, 2, 4.",
      { text: "steps 1, 2, 4", steps: [1, 2, 4] },
    ],
    [
      "a list of commas alone, up to the end",
      "steps 1, 2",
      { text: "steps 1, 2", steps: [1, 2] },
    ],
    [
      "a list of commas alone, up to a blank line",
      "steps 1, 2\n\nThen",
      { text: "steps 1, 2", steps: [1, 2] },
    ],
    [
      "a list of commas alone, up to the next bullet",
      "- steps 1, 2\n- Next",
      { text: "steps 1, 2", steps: [1, 2] },
    ],
    [
      "a list of commas alone, up to the next numbered step",
      "9. steps 1, 2\n10. Next",
      { text: "steps 1, 2", steps: [1, 2] },
    ],
    [
      "a list of commas alone, up to a heading",
      "steps 1, 2\n## Next",
      { text: "steps 1, 2", steps: [1, 2] },
    ],
    [
      "a list of commas alone, up to a symbol",
      "steps 1, 2 → next",
      { text: "steps 1, 2", steps: [1, 2] },
    ],
    [
      "a list of commas alone, up to a code block",
      "steps 1, 2\n```bash\nrun\n```",
      { text: "steps 1, 2", steps: [1, 2] },
    ],
    [
      "a list of commas alone, in emphasis",
      "**steps 1, 2** run",
      { text: "steps 1, 2", steps: [1, 2] },
    ],
    [
      "a list of commas alone, in brackets",
      "「steps 1, 2」 run",
      { text: "steps 1, 2", steps: [1, 2] },
    ],
    [
      "a list of commas alone, up to a parenthesis",
      "steps 1, 2 (3 images)",
      { text: "steps 1, 2", steps: [1, 2] },
    ],
    [
      "a range inside a list",
      "steps 1, 3 to 5, and 7",
      { text: "steps 1, 3 to 5, and 7", steps: [1, 3, 4, 5, 7] },
    ],
    [
      "a stage's step",
      "the Stage 8 step 4 command",
      { text: "Stage 8 step 4", stage: "8", steps: [4] },
    ],
    [
      "a stage's steps",
      "Stage 4a steps 1 to 2",
      { text: "Stage 4a steps 1 to 2", stage: "4a", steps: [1, 2] },
    ],
    ["the start of a sentence", "Step 2 runs", { text: "Step 2", steps: [2] }],
  ])("reads %s", (_what, text, want) => {
    expect(stepRefs(text)).toEqual([{ ...want, at: text.indexOf(want.text) }])
  })

  it.each([
    ["a count", "rerun Stage 8 steps 1 to 3, 30 seconds later"],
    ["a range of a count", "Stage 8 steps 1 to 3, 2 to 4 times"],
    ["a count that may be more", "Stage 8 steps 1 to 3, 30 or more times"],
    [
      "a count split by a line break",
      "Stage 8 steps 1 to 3, 30\nseconds later",
    ],
    ["a count of a word in emphasis", "Stage 8 steps 1 to 3, 30 **full** runs"],
    ["a count of a code name", "Stage 8 steps 1 to 3, 30 `curl` calls"],
    ["a count next to Korean", "Stage 8 steps 1 to 3, 30초 뒤"],
    ["a rate", "Stage 8 steps 1 to 3, 30/min"],
    ["a number with a symbol", "Stage 8 steps 1 to 3, 30+ times"],
    ["a dash range of a count", "Stage 8 steps 1 to 3, 30–40 times"],
    ["a time", "Stage 8 steps 1 to 3, 0:30 later"],
    ["a decimal", "Stage 8 steps 1 to 3, 1.5 seconds later"],
    ["a number of four digits", "Stage 8 steps 1 to 3, 1,000 times"],
    ["a percentage", "Stage 8 steps 1 to 3, 30% faster"],
    ["a number with a unit", "Stage 8 steps 1 to 3, 30-second waits"],
  ])("does not read %s after a comma as a step", (_what, text) => {
    expect(stepRefs(text)).toEqual([
      {
        text: "Stage 8 steps 1 to 3",
        at: text.indexOf("Stage"),
        stage: "8",
        steps: [1, 2, 3],
      },
    ])
  })

  // Written out so a caller knows them: each reads less than the text says, or
  // a count the words alone do not tell from a step.
  it.each([
    [
      "leaves out the last step of a list with no `and` before a word",
      "steps 1, 2, 4 run",
      [1, 2],
    ],
    [
      "leaves out the last step of a list with no `and` right before a symbol",
      "steps 1, 2→ next",
      [1],
    ],
    ["leaves out what follows `or`", "steps 1, 2 or 3", [1, 2]],
    ["leaves out what follows `or` in emphasis", "steps 1, 2 or **3**", [1, 2]],
    ["leaves out what follows a split `or`", "steps 1, 2 or\n3", [1, 2]],
    ["leaves out what follows a line break", "steps 1, 2\nand 4", [1, 2]],
    [
      "reads the counts around `and`",
      "steps 1 to 3, 30 and 40 seconds",
      [1, 2, 3, 30, 40],
    ],
    [
      "reads a count before `or` and another",
      "steps 1 to 3, 30 or 40 seconds",
      [1, 2, 3, 30],
    ],
    [
      "reads a count before a punctuation mark",
      "steps 1 to 3, 30, 40 seconds",
      [1, 2, 3, 30],
    ],
    [
      "reads a count before a symbol after a space",
      "steps 1 to 3, 30 × 40 px",
      [1, 2, 3, 30],
    ],
  ])("%s", (_what, text, want) => {
    expect(stepRefs(text).map((r) => r.steps)).toEqual([want])
  })

  it.each([
    ["a stage", "Stage 9a3"],
    ["a word ending in step", "footstep 3"],
    ["a step with no number", "the next step"],
    ["a lettered step", "step 3b"],
    ["a count of steps", "3 steps"],
  ])("does not read %s", (_what, text) => {
    expect(stepRefs(text)).toEqual([])
  })

  it("leaves out a stage named after the step", () => {
    expect(stepRefs("step 3 of Stage 4a")).toEqual([
      { text: "step 3", at: 0, steps: [3] },
    ])
  })

  it("throws on a range that runs backwards", () => {
    expect(() => stepRefs("steps 4 to 2")).toThrow("steps 4 to 2")
  })
})

describe("numberedSteps", () => {
  it("splits a numbered list, each step with the lines below it", () => {
    const text = "Intro\n1. One\n   more\n\n   1. inner\n2. Two\n10. Ten\nend"
    expect([...numberedSteps(text)]).toEqual([
      [1, "1. One\n   more\n\n   1. inner\n"],
      [2, "2. Two\n"],
      [10, "10. Ten\nend"],
    ])
  })

  it.each([
    ["a paragraph", "after it"],
    ["a list", "- after it"],
    ["a code block", "```bash\nafter it\n```"],
  ])("ends the last step before %s that is not indented", (_what, after) => {
    const last = "2. Two\n\n   more\n\n   - inner\n     1. deep\n\n"
    expect([...numberedSteps(`1. One\n${last}${after}\n\n   x\n`)]).toEqual([
      [1, "1. One\n"],
      [2, last],
    ])
  })

  it("ends the last step at the same place when lines end in CRLF", () => {
    expect(numberedSteps("1. One\r\n\r\n   more\r\n\r\nafter").get(1)).toBe(
      "1. One\r\n\r\n   more\r\n\r\n"
    )
  })

  it("keeps a paragraph that is not indented in a step another one follows", () => {
    expect(numberedSteps("1. One\n\nbetween\n\n2. Two").get(1)).toBe(
      "1. One\n\nbetween\n\n"
    )
  })

  it.each([
    ["a decimal at the start of a line", "1.5 px"],
    ["bullets", "- 1. one"],
    ["prose", "none here"],
  ])("finds no step in %s", (_what, text) => {
    expect(numberedSteps(text).size).toBe(0)
  })

  it("throws when a number comes twice, since a reference could mean either", () => {
    expect(() => numberedSteps("1. a\n2. b\n\n1. c")).toThrow("step 1 twice")
  })
})
