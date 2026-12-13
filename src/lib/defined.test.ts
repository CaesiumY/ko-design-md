import { describe, expect, it } from "vitest"
import { defined } from "./defined"

describe("defined", () => {
  it("returns a present value, falsy ones included", () => {
    expect(defined(["a"][0])).toBe("a")
    expect(defined([0][0])).toBe(0)
    expect(defined([""][0])).toBe("")
  })

  it("throws on undefined, saying what was missing", () => {
    expect(() => defined([][0], "the first list item")).toThrow(
      "expected the first list item, got undefined"
    )
  })

  it("throws on null, as querySelector returns for no match", () => {
    expect(() => defined(null)).toThrow("expected a value, got null")
  })
})
