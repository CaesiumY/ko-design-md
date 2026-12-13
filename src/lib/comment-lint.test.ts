import { describe, expect, it } from "vitest"
import { lintComments } from "./comment-lint"

describe("lintComments", () => {
  it("blocks an issue number in a comment, with its line and reason", () => {
    const source = "const a = 1\n// Fixed in #432 after review.\nconst b = 2\n"
    expect(lintComments("a.ts", source)).toEqual([
      { line: 2, reason: "issue or PR number: #432" },
    ])
  })

  it("lets colour values, code in backticks and character references pass", () => {
    const source = [
      "// #808080 on white is the placeholder, and #00000008 is 3% black.",
      "// A letter makes it a colour too: #FFFFFF, #3182F6.",
      "// The CSS writes color: #222, and `#222` in backticks is code.",
      "// `Blocked by #1` is an example the parser reads.",
      '/* "&#106;avascript:" is one way to hide a scheme. */',
    ].join("\n")
    expect(lintComments("a.ts", source)).toEqual([])
  })

  it("reads #222 as an issue outside a colour's context", () => {
    const source =
      "// The fallback came from (#222).\n// See issue 222 and PR #545.\n"
    expect(lintComments("a.ts", source)).toEqual([
      { line: 1, reason: "issue or PR number: #222" },
      { line: 2, reason: "issue or PR number: issue 222" },
      { line: 2, reason: "issue or PR number: PR #545" },
    ])
  })

  it("blocks the past-tense phrases that tell a story", () => {
    const source = [
      "// This used to list two types.",
      "/* The parser no longer reads tabs,",
      " * and Previously it did. */",
      "// 이전에는 두 곳에서 읽었다.",
    ].join("\n")
    expect(lintComments("a.ts", source)).toEqual([
      { line: 1, reason: "past-tense phrase: used to" },
      { line: 2, reason: "past-tense phrase: no longer" },
      { line: 3, reason: "past-tense phrase: Previously" },
      { line: 4, reason: "past-tense phrase: 이전에는" },
    ])
  })

  it("lets the passive 'is used to' pass", () => {
    const source = "// The length is used to spot an empty shell page.\n"
    expect(lintComments("a.ts", source)).toEqual([])
  })

  it("blocks a line over 100 characters that holds a comment", () => {
    const code =
      "const longName = computeTheValue(firstArgument, secondArgument)"
    const comment = " // and a reason that runs past the edge"
    const source = `${code}${comment}\n// short\n`
    expect(`${code}${comment}`).toHaveLength(103)
    expect(lintComments("a.ts", source)).toEqual([
      { line: 1, reason: "comment line over 100 characters: 103" },
    ])
  })

  it("counts characters, not bytes, so Korean lines are measured fairly", () => {
    const source = `// ${"가".repeat(97)}\n`
    expect(lintComments("a.ts", source)).toEqual([])
  })

  it("lets lint and type directives pass whatever they hold", () => {
    const source = [
      "// eslint-disable-next-line @typescript-eslint/no-unnecessary-condition, @typescript-eslint/no-explicit-any -- see #12",
      "// @ts-expect-error the fixture is wrong on purpose (#34)",
      "const a: number = 'x'",
    ].join("\n")
    expect(lintComments("a.ts", source)).toEqual([])
  })

  it("reads comments only, in JSX too, and leaves strings and text alone", () => {
    const source = [
      'const url = "https://x.test/a // see #12"',
      "const view = (",
      "  <p>",
      "    Ticket #34 used to ship here.",
      "    {/* Moved in #56. */}",
      "  </p>",
      ")",
    ].join("\n")
    expect(lintComments("a.tsx", source)).toEqual([
      { line: 5, reason: "issue or PR number: #56" },
    ])
  })
})
