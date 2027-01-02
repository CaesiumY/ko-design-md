import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import { defined } from "./defined"
import {
  FOCUS_MARK_SELECTOR,
  FORCED_COLOURS_BLOCK,
  FRAME_CLASSES,
  MARK_SELECTOR,
  frameSheetProblems,
} from "./preview-standard"
import { splitSelectorList } from "./selector-text"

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

function selectorsOf(css: string): Array<string> {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, "")
  return [...text.matchAll(/(?:^|[{}])\s*([^{}@]+?)\s*\{/g)]
    .map((m) => defined(m[1], "a selector list"))
    .flatMap((list) => splitSelectorList(list))
    .map((s) => s.trim())
}

function ruleBody(css: string, selector: string): string {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, "")
  const bodies = [
    ...text.matchAll(/(?:^|(?<=[{}]))\s*([^{}@]+?)\s*\{([^{}]*)\}/g),
  ]
    .filter((m) => defined(m[1], "a selector list").trim() === selector)
    .map((m) => defined(m[2], "a rule body"))
  expect(bodies, `one rule for ${selector}`).toHaveLength(1)
  return defined(bodies[0], `the rule for ${selector}`)
}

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
    [
      "a system colour under forced colours on the mark and something else",
      "@media (forced-colors: active) { input + [data-pv-mark], .pv-cell { border-color: ButtonText; } }",
      "ButtonText",
    ],
    [
      "a system colour under forced colours on what holds the mark",
      "@media (forced-colors: active) { .pv-cell:has(input + [data-pv-mark]) { border-color: ButtonText; } }",
      "ButtonText",
    ],
    [
      "a system colour under forced colours on what follows the mark",
      "@media (forced-colors: active) { input + [data-pv-mark] ~ .pv-label { color: ButtonText; } }",
      "ButtonText",
    ],
    [
      "a system colour on the mark in the ordinary colours",
      "input + [data-pv-mark] { border-color: ButtonText; }",
      "ButtonText",
    ],
    [
      "a system colour on the mark after the forced-colours block closes",
      "@media (forced-colors: active) { input + [data-pv-mark] { border-width: 1px; } }\ninput + [data-pv-mark] { color: ButtonText; }",
      "ButtonText",
    ],
    [
      "a system colour on the mark under a query that reaches the ordinary colours",
      "@media (forced-colors: active), print { input + [data-pv-mark] { color: ButtonText; } }",
      "ButtonText",
    ],
    [
      "a colour the system does not pick, on the mark under forced colours",
      "@media (forced-colors: active) { input + [data-pv-mark] { color: navy; } }",
      "navy",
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

  it("leaves alone a system colour that draws the mark under forced colours", () => {
    expect(
      frameSheetProblems(
        sheet(
          "@media (forced-colors: active) {\n  input + [data-pv-mark] { border: 1px solid ButtonText !important; }\n  input:checked + [data-pv-mark]::after, input:checked + [data-pv-mark] > * { color: HighlightText; }\n}"
        )
      )
    ).toEqual([])
  })

  it("leaves alone a system colour inside a mark the input's kind or the mark's own value tells apart", () => {
    expect(
      frameSheetProblems(
        sheet(
          '@media (forced-colors: active) { input:checked:is([role="switch"], [type="radio"])\n    + [data-pv-mark]\n    > :not(svg), input:checked + [data-pv-mark="dot"]::after { background: HighlightText; } }'
        )
      )
    ).toEqual([])
  })

  it.each([
    'input[type="radio"] + [data-pv-mark]',
    'input + [data-pv-mark="tick"]',
    "input + [data-pv-mark]:hover",
    "input + [data-pv-mark] > i + i",
  ])(
    "stops a system colour on the mark written as %s, a limit of how selectors are read",
    (selector) => {
      const rule = `@media (forced-colors: active) { ${selector} { color: ButtonText; } }`
      expect(frameSheetProblems(sheet(rule))).toHaveLength(1)
    }
  )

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

  it("selects by the frame's classes alone, and the drawn mark of a hidden input by its attribute", () => {
    const selectors = selectorsOf(FRAME.replace(FORCED_COLOURS_BLOCK, ""))
    const foreign = selectors.filter(
      (s) => !/^\.pv-[\w-]+$/.test(s) && s !== FOCUS_MARK_SELECTOR
    )
    expect(selectors.length).toBeGreaterThan(0)
    expect(foreign).toEqual([])
  })

  it("selects nothing but the drawn mark and what is inside it under forced colours", () => {
    const blocks = FRAME.match(FORCED_COLOURS_BLOCK) ?? []
    const selectors = blocks.flatMap((block) => selectorsOf(block))
    expect(selectors.length).toBeGreaterThan(0)
    expect(selectors.filter((s) => !MARK_SELECTOR.test(s))).toEqual([])
  })

  it("rings the drawn mark of a hidden input on keyboard focus, in the frame's text colour, at no weight", () => {
    const body = ruleBody(FRAME, FOCUS_MARK_SELECTOR)
    expect(body).toMatch(/outline:\s*2px solid var\(--pv-ink\)/)
    expect(FOCUS_MARK_SELECTOR.startsWith(":where(")).toBe(true)
  })

  it("sets a cell's inner padding by one variable the entry can read", () => {
    const cell = ruleBody(FRAME, ".pv-cell")
    expect(cell).toMatch(/--pv-cell-pad:\s*\d+px/)
    expect(cell).toMatch(/padding:\s*var\(--pv-cell-pad\)/)
    const header = /\/\*[\s\S]*?\*\//.exec(FRAME)?.[0] ?? ""
    expect(header).toContain("--pv-cell-pad")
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
