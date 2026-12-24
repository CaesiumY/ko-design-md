import { describe, expect, it } from "vitest"
import { formatViewCount } from "./format-view-count"

describe("formatViewCount", () => {
  it.each([
    [0, "0"],
    [999, "999"],
    [1_000, "1,000"],
    [12_022, "12,022"],
    [1_234_567, "1,234,567"],
  ])("writes %d in full, as %s", (count, text) => {
    expect(formatViewCount(count)).toBe(text)
  })
})
