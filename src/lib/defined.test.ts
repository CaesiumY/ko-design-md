import { describe, expect, it } from "vitest"
import { captured, defined } from "./defined"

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

describe("captured", () => {
  it("returns a numbered group, an empty one included", () => {
    const match = defined(/^(\w+)=(\d*)$/.exec("width="))
    expect(captured(match, 1)).toBe("width")
    expect(captured(match, 2)).toBe("")
  })

  it("returns a named group", () => {
    const match = defined(/^(?<key>\w+)=/.exec("width=4"))
    expect(captured(match, "key")).toBe("width")
  })

  it("throws on a group the match did not take part in, naming it and the match", () => {
    const match = defined(/^(\w+)(?:=(\d+))?$/.exec("width"))
    expect(() => captured(match, 2)).toThrow(
      "expected capture group 2 of width, got undefined"
    )
    expect(() => captured(match, "key")).toThrow(
      "expected capture group key of width, got undefined"
    )
  })

  it("names what the group holds when told", () => {
    const match = defined(/^(\w+)(?:=(\d+))?$/.exec("width"))
    expect(() => captured(match, 2, "the width's value")).toThrow(
      "expected the width's value, got undefined"
    )
  })
})
