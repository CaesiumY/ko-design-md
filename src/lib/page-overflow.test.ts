import { describe, expect, it } from "vitest"
import { renderPageOverflow, sweepExitCode } from "./page-overflow"
import type { PreviewOverflow } from "./page-overflow"

const WIDE: Array<PreviewOverflow> = [
  {
    slug: "krds",
    theme: "dark",
    width: 976,
    overflowPx: 183,
    culprits: ["div.notice-col-head", "a"],
  },
  { slug: "toss", theme: "light", width: 375, overflowPx: 12, culprits: [] },
]

describe("renderPageOverflow", () => {
  it("fails with a line per place, naming the preview, theme, width and pixels", () => {
    const lines = renderPageOverflow(WIDE, 240)
    expect(lines[0]).toMatch(/^FAIL page overflow — 2 of 240 screen/)
    const krds = lines.find((l) => l.includes("krds"))
    expect(krds).toContain("dark")
    expect(krds).toContain("976px")
    expect(krds).toContain("183px")
    expect(krds).toContain("div.notice-col-head, a")
    expect(lines.filter((l) => l.includes("toss"))).toHaveLength(1)
  })

  it("says how many screens it read when none overflowed", () => {
    // "No problem" has to be a statement: a run that read nothing would
    // otherwise print the same as a clean one.
    expect(renderPageOverflow([], 8)).toEqual([
      "page overflow — none on 8 screen(s).",
    ])
  })
})

describe("sweepExitCode", () => {
  const holds = { baseline: true, fonts: true }

  it("fails any run that saw an overflow, a one-preview run included", () => {
    expect(sweepExitCode(WIDE, null)).toBe(3)
    expect(sweepExitCode(WIDE, holds)).toBe(3)
  })

  it("passes a run without one, unless the gate it was asked to be does not hold", () => {
    expect(sweepExitCode([], null)).toBe(0)
    expect(sweepExitCode([], holds)).toBe(0)
    expect(sweepExitCode([], { baseline: false, fonts: true })).toBe(3)
    expect(sweepExitCode([], { baseline: true, fonts: false })).toBe(3)
  })
})
