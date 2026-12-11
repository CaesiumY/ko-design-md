import { describe, expect, it } from "vitest"
import { compareSources } from "./comment-compare"

const compare = (before: string, after: string, file = "a.ts") =>
  compareSources(file, before, after)

describe("compareSources", () => {
  it("calls code the same when only comments changed", () => {
    const before = [
      "// Used to read the old table (#123).",
      "export function f(a: number) {",
      "  /* add one */",
      "  return a + 1 // the next index",
      "}",
    ].join("\n")
    const after = "export function f(a: number) {\n  return a + 1\n}\n"
    expect(compare(before, after)).toEqual({ kind: "same" })
  })

  it("ignores formatting that comment removal brings", () => {
    const before = "const x = [\n  1, // one\n  2,\n]\n"
    const after = "const x = [1, 2]\n"
    expect(compare(before, after)).toEqual({ kind: "same" })
  })

  it("keeps comment-like text inside strings and templates as code", () => {
    const before = 'const s = "// keep"\nconst t = `/* keep */`\n'
    const after = 'const s = ""\nconst t = `/* keep */`\n'
    expect(compare(before, after)).toMatchObject({
      kind: "code",
      beforeLine: 1,
      afterLine: 1,
    })
  })

  it("reports the first differing line when code changed", () => {
    const before = "const a = 1\n// note\nconst b = 2\n"
    const after = "const a = 1\nconst b = 3\n"
    expect(compare(before, after)).toEqual({
      kind: "code",
      beforeLine: 3,
      afterLine: 2,
      before: "2",
      after: "3",
    })
  })

  it("lists renamed test names apart from code changes", () => {
    const before = [
      'describe("parser", () => {',
      "  // rejects an empty input",
      '  it("works", () => {',
      "    expect(1).toBe(1)",
      "  })",
      '  it.each([1])("case %s", () => {})',
      "})",
    ].join("\n")
    const after = [
      'describe("parser", () => {',
      '  it("rejects an empty input", () => {',
      "    expect(1).toBe(1)",
      "  })",
      '  it.each([1])("keeps case %s", () => {})',
      "})",
    ].join("\n")
    expect(compare(before, after, "a.test.ts")).toEqual({
      kind: "testNames",
      changes: [
        { line: 2, before: '"works"', after: '"rejects an empty input"' },
        { line: 5, before: '"case %s"', after: '"keeps case %s"' },
      ],
    })
  })

  it("counts a changed string outside a test name as code", () => {
    const before = 'it("a", () => {\n  expect(f("x")).toBe(1)\n})\n'
    const after = 'it("a", () => {\n  expect(f("y")).toBe(1)\n})\n'
    expect(compare(before, after)).toMatchObject({ kind: "code" })
  })

  it("drops a JSX expression that holds only a comment", () => {
    const before = [
      "export const A = () => (",
      "  <div>",
      "    {/* the label */}",
      "    <span>hi</span>",
      "  </div>",
      ")",
    ].join("\n")
    const after =
      "export const A = () => (\n  <div>\n    <span>hi</span>\n  </div>\n)\n"
    expect(compare(before, after, "a.tsx")).toEqual({ kind: "same" })
  })

  it("sees changed JSX text as code", () => {
    const before = "export const A = () => <p>hello</p>\n"
    const after = "export const A = () => <p>hullo</p>\n"
    expect(compare(before, after, "a.tsx")).toMatchObject({ kind: "code" })
  })
})

describe("compareSources with Prettier reflow", () => {
  it("ignores parentheses around JSX that fits on one line", () => {
    const before = [
      "export const A = () => (",
      "  // the label",
      "  <span>hi</span>",
      ")",
    ].join("\n")
    const after = "export const A = () => <span>hi</span>\n"
    expect(compareSources("a.tsx", before, after)).toEqual({ kind: "same" })
  })

  it("still sees a removed comma between items", () => {
    expect(compareSources("a.ts", "f(a, b)\n", "f(a b)\n")).toMatchObject({
      kind: "code",
    })
  })
})

describe("compareSources with returned values", () => {
  it("ignores parentheses around a returned value", () => {
    const before =
      "function f() {\n  return (\n    // all of them\n    list.map(g)\n  )\n}\n"
    const after = "function f() {\n  return list.map(g)\n}\n"
    expect(compareSources("a.ts", before, after)).toEqual({ kind: "same" })
  })

  it("still sees parentheses that change grouping", () => {
    expect(
      compareSources("a.ts", "x = (a + b) * c\n", "x = a + b * c\n")
    ).toMatchObject({
      kind: "code",
    })
  })
})
