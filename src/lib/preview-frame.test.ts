import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import { defined } from "./defined"
import { FRAME_CLASSES, frameSheetProblems } from "./preview-standard"

// The frame's stylesheet (ADR 0017). The preview validator reads the CSS a
// preview document writes and nothing a link loads, so what would be a finding
// in a preview is invisible here: this file holds the frame's stylesheet to
// the two things it must never carry, and to the class list the standard's
// checks go by.

const FRAME = readFileSync(
  fileURLToPath(
    new URL("../../public/preview/_runtime/frame.css", import.meta.url)
  ),
  "utf8"
)

const sheet = (rule: string): string =>
  `/* the frame */\n.pv-cell { min-width: 0; }\n${rule}\n`

describe("the frame's stylesheet — what the check stops", () => {
  it.each([
    ["a hex colour", ".pv-cell { border: 1px solid #e5e8eb; }", "#e5e8eb"],
    ["a colour function", ".pv-label { color: oklch(0.45 0 0); }", "oklch("],
    [
      "a mixed colour",
      ".pv-cell { background: color-mix(in oklab, var(--pv-ink) 8%, transparent); }",
      "color-mix(",
    ],
    ["a named colour", ".pv-zone { border-top: 1px solid gray; }", "gray"],
    ["a named colour in any case", ".pv-label { color: DimGray; }", "DimGray"],
    ["a system colour", ".pv-cell { background: Canvas; }", "Canvas"],
    [
      "a system colour under forced colours",
      "@media (forced-colors: active) { .pv-cell { border-color: ButtonText; } }",
      "ButtonText",
    ],
  ])("stops %s", (_what, rule, named) => {
    const problems = frameSheetProblems(sheet(rule))
    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain(named)
    expect(problems[0]).toContain("--pv-")
  })

  it.each([
    [
      "a dark-theme rule",
      '[data-theme="dark"] .pv-cell { border-width: 2px; }',
    ],
    [
      "a colour-scheme query",
      "@media (prefers-color-scheme: dark) { .pv-cell { border-width: 2px; } }",
    ],
    // No colour value and no query, and the browser's own colours for the
    // inputs in every cell now follow the reader's system, not the theme.
    ["a colour scheme for both", ".pv-page { color-scheme: light dark; }"],
    ["a colour scheme for dark", ".pv-page { color-scheme: dark; }"],
    ["a colour scheme for light alone", ".pv-page{COLOR-SCHEME:only light}"],
    [
      "a query on the colour scheme",
      "@supports (color-scheme: dark) { .pv-cell { border-width: 2px; } }",
    ],
  ])("stops %s", (_what, rule) => {
    const problems = frameSheetProblems(sheet(rule))
    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain("dark")
  })

  it("leaves alone colours taken as variables and words that only look like one", () => {
    expect(
      frameSheetProblems(
        sheet(
          ".pv-cell { border: 1px solid var(--pv-line); background: var(--pv-surface, transparent); color: inherit; }\n.pv-label { color: var(--pv-ink-muted); font-family: var(--pv-font); }"
        )
      )
    ).toEqual([])
  })

  it("takes a name the sheet gives an area or an animation for a colour when it is spelled like one", () => {
    // A limit, held so that it is not found by surprise: the check does not
    // know which property takes a colour.
    expect(
      frameSheetProblems(sheet(".pv-cell { grid-area: canvas; }"))
    ).toHaveLength(1)
    expect(frameSheetProblems(sheet(".pv-cell { grid-area: stage; }"))).toEqual(
      []
    )
  })

  it("does not take a name that only holds the words color-scheme for the property", () => {
    expect(
      frameSheetProblems(
        ".pv-cell { margin: var(--pv-color-scheme-gap); --my-color-scheme: 1; }"
      )
    ).toEqual([])
  })

  it("does not read a comment", () => {
    expect(
      frameSheetProblems(
        "/* no #fff here, no oklch(1 0 0), no [data-theme] */\n.pv-cell { min-width: 0; }"
      )
    ).toEqual([])
  })
})

describe("the frame's stylesheet — as shipped", () => {
  it("carries no colour value and no dark-theme rule", () => {
    expect(frameSheetProblems(FRAME)).toEqual([])
  })

  it("styles exactly the classes the standard knows as the frame's", () => {
    const css = FRAME.replace(/\/\*[\s\S]*?\*\//g, "")
    const styled = new Set([...css.matchAll(/\.(pv-[\w-]+)/g)].map((m) => m[1]))
    expect([...styled].sort()).toEqual([...FRAME_CLASSES].sort())
  })

  it("selects by the frame's classes alone", () => {
    const css = FRAME.replace(/\/\*[\s\S]*?\*\//g, "")
    const selectors = [...css.matchAll(/(?:^|[{}])\s*([^{}@]+?)\s*\{/g)]
      .map((m) => defined(m[1], "a selector list"))
      .flatMap((list) => list.split(","))
      .map((s) => s.trim())
    expect(selectors.length).toBeGreaterThan(0)
    const foreign = selectors.filter((s) => !/^\.pv-[\w-]+$/.test(s))
    expect(foreign).toEqual([])
  })

  it("names in its header every variable it takes from the entry", () => {
    const header = /\/\*[\s\S]*?\*\//.exec(FRAME)?.[0] ?? ""
    const css = FRAME.replace(/\/\*[\s\S]*?\*\//g, "")
    const declared = new Set(
      [...css.matchAll(/(--pv-[\w-]+)\s*:/g)].map((m) => m[1])
    )
    const taken = new Set(
      [...css.matchAll(/var\(\s*(--pv-[\w-]+)/g)]
        .map((m) => m[1])
        .filter((name) => !declared.has(name))
    )
    const named = new Set(
      [...header.matchAll(/--pv-[\w-]+/g)]
        .map((m) => m[0])
        .filter((name) => !declared.has(name))
    )
    expect(taken.size).toBeGreaterThan(0)
    expect([...named].sort()).toEqual([...taken].sort())
  })
})
