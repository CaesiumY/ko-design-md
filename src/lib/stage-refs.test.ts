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
