import { describe, expect, it } from "vitest"
import { hoverWidthOf } from "../../scripts/audit-contrast-sweep"

// The hover pass is measured at one width. A run with no widths has none to
// pick, and reading that as a width of undefined would measure nothing.

describe("hoverWidthOf", () => {
  it("prefers the detail page's embed width when it is swept", () => {
    expect(hoverWidthOf([375, 976, 1440])).toBe(976)
  })

  it("falls back to the first width", () => {
    expect(hoverWidthOf([375, 1440])).toBe(375)
  })

  it("refuses a run with no widths", () => {
    expect(() => hoverWidthOf([])).toThrow("expected at least one width")
  })
})
