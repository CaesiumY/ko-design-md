import { readFileSync, readdirSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { parse } from "yaml"
import { BOARD_SUFFIX } from "../.claude/skills/design-md/scripts/board-prep/canvas"
import { DESIGN_MD_BOARD_PREP_RENDER_CHECK } from "../src/lib/skill-asset-paths"
import { BOARD_FINDINGS, boardRenderProblems } from "./board-render-check"
import type { RenderReport } from "../.claude/skills/design-md/scripts/board-prep/render-report"

const HERE = { x: 0, y: 0, w: 9, h: 9 }
const OVERLAP: RenderReport["overlaps"][number] = {
  a: "root>p",
  b: "root>i",
  texts: ["a", "b"],
  at: HERE,
}
const CLIP = {
  path: "root>div",
  by: { top: 0, right: 60, bottom: 0, left: 0 },
}

const report = (over: Partial<RenderReport> = {}): RenderReport => ({
  taller: 0,
  wider: 0,
  clipped: [],
  overlaps: [],
  brokenImg: [],
  holes: [],
  err: [],
  ...over,
})
const good = {
  Main: report(),
  Overlap: report({ overlaps: [OVERLAP] }),
  Clipped: report({ clipped: [CLIP] }),
}

describe("boardRenderProblems", () => {
  it("finds nothing wrong with one overlap, one clip and a clean board, exit 4", () => {
    expect(boardRenderProblems(4, good)).toEqual([])
  })

  it.each([
    ["0, everything clean", 0],
    ["1, the renderer failed", 1],
    ["3, no browser", 3],
    ["none, killed", null],
  ])("names an exit code of %s", (_, status) => {
    expect(boardRenderProblems(status, good).join()).toContain(
      `exit ${status ?? "none"}, expected 4`
    )
  })

  it.each([
    [
      "an overlap no longer seen",
      { ...good, Overlap: report() },
      ["Overlap: overlaps=0, expected 1"],
    ],
    [
      "a clip no longer seen",
      { ...good, Clipped: report() },
      ["Clipped: clipped=0, expected 1"],
    ],
    [
      "a finding where the board has none",
      { ...good, Main: report({ clipped: [CLIP], err: ["x"] }) },
      ["Main: clipped=1, expected 0", "Main: err=1, expected 0"],
    ],
    [
      "content past the root",
      { ...good, Main: report({ taller: 3 }) },
      ["Main: taller=3, expected 0"],
    ],
    [
      "a board that left no report",
      { ...good, Clipped: null },
      ["Clipped: no render-report.json"],
    ],
  ])("names %s", (_, reports, problems) => {
    expect(boardRenderProblems(4, reports)).toEqual(problems)
  })
})

it("expects findings of exactly the artboards in the fixture", () => {
  const boards = readdirSync(DESIGN_MD_BOARD_PREP_RENDER_CHECK)
    .filter((file) => file.endsWith(BOARD_SUFFIX))
    .map((file) => file.replace(BOARD_SUFFIX, ""))
  expect(Object.keys(BOARD_FINDINGS).sort()).toEqual(boards.sort())
})

describe("the contrast job's board render step", () => {
  const { jobs } = parse(readFileSync(".github/workflows/ci.yml", "utf8")) as {
    jobs: {
      contrast: {
        steps: Array<{
          id?: string
          if?: string
          run?: string
          "continue-on-error"?: boolean
        }>
      }
    }
  }
  const { steps } = jobs.contrast
  const at = steps.findIndex((s) => s.run === "pnpm check:board-render")

  it("runs after the browser and the fonts are in, and can fail the job", () => {
    const browser = steps.findIndex(
      (s) => s.run === "pnpm exec playwright install chromium"
    )
    const fonts = steps.findIndex((s) => s.id === "korean-font")
    expect(browser).toBeGreaterThan(-1)
    expect(fonts).toBeGreaterThan(browser)
    expect(at).toBeGreaterThan(fonts)
    expect(steps[at]?.["continue-on-error"]).toBeUndefined()
  })

  it("runs whichever way the contrast steps before it went", () => {
    expect(steps[at]?.if).toBe(
      "${{ !cancelled() && steps.korean-font.outcome == 'success' }}"
    )
  })
})
