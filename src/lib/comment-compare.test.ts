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
    expect(compare(before, after)).toMatchObject({ kind: "same" })
  })

  it("ignores formatting that comment removal brings", () => {
    const before = "const x = [\n  1, // one\n  2,\n]\n"
    const after = "const x = [1, 2]\n"
    expect(compare(before, after)).toMatchObject({ kind: "same" })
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
    expect(compare(before, after, "a.test.ts")).toMatchObject({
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
    expect(compare(before, after, "a.tsx")).toMatchObject({ kind: "same" })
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
    expect(compareSources("a.tsx", before, after)).toMatchObject({
      kind: "same",
    })
  })

  it("still sees a comma that leaves an array hole", () => {
    expect(
      compareSources("a.ts", "const x = [,]\n", "const x = []\n")
    ).toMatchObject({
      kind: "code",
    })
  })
})

describe("compareSources with returned values", () => {
  it("ignores parentheses around a returned value", () => {
    const before =
      "function f() {\n  return (\n    // all of them\n    list.map(g)\n  )\n}\n"
    const after = "function f() {\n  return list.map(g)\n}\n"
    expect(compareSources("a.ts", before, after)).toMatchObject({
      kind: "same",
    })
  })

  it("still sees parentheses that change grouping", () => {
    expect(
      compareSources("a.ts", "x = (a + b) * c\n", "x = a + b * c\n")
    ).toMatchObject({
      kind: "code",
    })
  })
})

describe("compareSources with JSX whitespace", () => {
  it("ignores whitespace around line breaks in JSX text", () => {
    const before =
      "export const A = () => (\n  <p>\n    hello\n    world\n  </p>\n)\n"
    const after = "export const A = () => <p>hello world</p>\n"
    expect(compareSources("a.tsx", before, after)).toMatchObject({
      kind: "same",
    })
  })

  it("sees a space next to an element on the same line as code", () => {
    const before = "export const A = () => <p>Hello <b>x</b></p>\n"
    const after = "export const A = () => <p>Hello<b>x</b></p>\n"
    expect(compareSources("a.tsx", before, after)).toMatchObject({
      kind: "code",
    })
  })
})

describe("compareSources with test names", () => {
  it("catches names of describe.skip and template names around code", () => {
    const before = 'describe.skip("a", () => {})\nit(`case ${n}`, () => {})\n'
    const after = 'describe.skip("b", () => {})\nit(`kind ${n}`, () => {})\n'
    expect(compareSources("a.test.ts", before, after)).toMatchObject({
      kind: "testNames",
      changes: [
        { line: 1, before: '"a"', after: '"b"' },
        { line: 2, before: "`case ${", after: "`kind ${" },
      ],
    })
  })

  it("sees code inside a template test name as code", () => {
    const before = "it(`case ${f()}`, () => {})\n"
    const after = "it(`case ${g()}`, () => {})\n"
    expect(compareSources("a.test.ts", before, after)).toMatchObject({
      kind: "code",
    })
  })

  it("does not read a call on another `it` member as a test", () => {
    const before = 'const v = it.next("x")\n'
    const after = 'const v = it.next("y")\n'
    expect(compareSources("a.ts", before, after)).toMatchObject({
      kind: "code",
    })
  })
})

describe("compareSources with other files", () => {
  it("reads .mjs files and drops their JSDoc", () => {
    const before = "/** @type {number} */\nexport const n = 1\n"
    expect(
      compareSources("a.mjs", before, "export const n = 1\n")
    ).toMatchObject({
      kind: "same",
    })
  })

  it("reports a file that no longer parses", () => {
    expect(compareSources("a.ts", "f(a, b)\n", "f(a b)\n")).toMatchObject({
      kind: "parseError",
      line: 1,
    })
  })
})

describe("compareSources with round-two reflow cases", () => {
  it('reads {" "} at a JSX line break as a space', () => {
    const before = [
      "export const A = () => (",
      "  <p>",
      '    on{" "}',
      "    {/* the name */}",
      "    <b>x</b>",
      "  </p>",
      ")",
    ].join("\n")
    const after =
      "export const A = () => (\n  <p>\n    on <b>x</b>\n  </p>\n)\n"
    expect(compareSources("a.tsx", before, after)).toMatchObject({
      kind: "same",
    })
  })

  it("ignores the leading | of a union", () => {
    const before = 'type K =\n  | "a" // first\n  | "b"\n'
    const after = 'type K = "a" | "b"\n'
    expect(compareSources("a.ts", before, after)).toMatchObject({
      kind: "same",
    })
  })

  it("reads a Playwright test.describe name as a test name", () => {
    const before = 'test.describe("home", () => {})\n'
    const after = 'test.describe("home page", () => {})\n'
    expect(compareSources("a.spec.ts", before, after)).toMatchObject({
      kind: "testNames",
    })
  })
})

describe("compareSources with directive comments", () => {
  it("sees a removed directive as a change", () => {
    const before =
      "// @ts-expect-error the type is wrong\nconst n: number = 'x'\n"
    const after = "const n: number = 'x'\n"
    expect(compareSources("a.ts", before, after)).toMatchObject({
      kind: "code",
      before: "@ts-expect-error",
    })
  })

  it("lets the reason after a directive change", () => {
    const before =
      "// eslint-disable-next-line no-console -- debugging output\nconsole.log(1)\n"
    const after =
      "// eslint-disable-next-line no-console -- shown to the user\nconsole.log(1)\n"
    expect(compareSources("a.ts", before, after)).toMatchObject({
      kind: "same",
    })
  })

  it("keeps an inline @vite-ignore", () => {
    const before = "await import(/* @vite-ignore */ path)\n"
    expect(
      compareSources("a.ts", before, "await import(path)\n")
    ).toMatchObject({
      kind: "code",
    })
  })
})

describe("compareSources with prose that names a tool", () => {
  it("lets a comment that only mentions eslint go", () => {
    const before =
      "// eslint runs on these files too, see the config\nexport const n = 1\n"
    expect(
      compareSources("a.ts", before, "export const n = 1\n")
    ).toMatchObject({
      kind: "same",
    })
  })
})

describe("compareSources with moved or long directives", () => {
  it("sees a directive moved to other code", () => {
    const before = "// eslint-disable-next-line no-console\nf()\ng()\n"
    const after = "f()\n// eslint-disable-next-line no-console\ng()\n"
    expect(compareSources("a.ts", before, after)).toMatchObject({
      kind: "code",
    })
  })

  it("reads a block directive that spans lines", () => {
    const before = "/* eslint-disable\n  no-console */\nconsole.log(1)\n"
    expect(compareSources("a.ts", before, "console.log(1)\n")).toMatchObject({
      kind: "code",
    })
  })

  it("reads Playwright's test.describe.serial name as a test name", () => {
    const before = 'test.describe.serial("a", () => {})\n'
    const after = 'test.describe.serial("b", () => {})\n'
    expect(compareSources("a.spec.ts", before, after)).toMatchObject({
      kind: "testNames",
    })
  })
})

describe("compareSources with line breaks that change meaning", () => {
  it("sees a line break inside a comment after return as a change", () => {
    const before = "function f() { return /* the count */ 1 }\n"
    const after = "function f() { return /* the\n count */ 1 }\n"
    expect(compareSources("a.ts", before, after)).toMatchObject({
      kind: "code",
    })
  })

  it("sees a comment between a next-line directive and its code", () => {
    const before = "// eslint-disable-next-line no-console\nconsole.log(1)\n"
    const after =
      "// eslint-disable-next-line no-console\n// prints it\nconsole.log(1)\n"
    expect(compareSources("a.ts", before, after)).toMatchObject({
      kind: "code",
      after: "eslint-disable-next-line no-console (moved, or on other code)",
    })
  })

  it("sees a same-line directive moved onto its own line", () => {
    const before = "console.log(1) // eslint-disable-line no-console\n"
    const after = "// eslint-disable-line no-console\nconsole.log(1)\n"
    expect(compareSources("a.ts", before, after)).toMatchObject({
      kind: "code",
    })
  })

  it("lets a comment above a next-line directive go", () => {
    const before =
      "// old note\n// eslint-disable-next-line no-console\nconsole.log(1)\n"
    const after = "// eslint-disable-next-line no-console\nconsole.log(1)\n"
    expect(compareSources("a.ts", before, after)).toMatchObject({
      kind: "same",
    })
  })
})

describe("compareSources with a long @ts-expect-error reason", () => {
  it("lets reason lines under @ts-expect-error go", () => {
    const before =
      "// @ts-expect-error the type is wrong\n// because of the old shape\nconst n: number = 'x'\n"
    const after =
      "// @ts-expect-error the type is wrong\nconst n: number = 'x'\n"
    expect(compareSources("a.ts", before, after)).toMatchObject({
      kind: "same",
    })
  })
})

describe("compareSources with syntax that a line break splits", () => {
  it("sees a class modifier split from its member", () => {
    const before = "class C { async /* a */ f() {} }\n"
    const after = "class C { async /* a\n */ f() {} }\n"
    expect(compareSources("a.ts", before, after)).toMatchObject({
      kind: "code",
    })
  })

  it("sees a line break before an arrow", () => {
    const before = "const g = (a: number) /* a */ => a\n"
    const after = "const g = (a: number) /* a\n */ => a\n"
    expect(compareSources("a.ts", before, after)).toMatchObject({
      kind: "code",
    })
  })

  it("lets Prettier join an object onto one line", () => {
    const before = "const x = {\n  a: 1, // first\n  b: 2,\n}\n"
    const after = "const x = { a: 1, b: 2 }\n"
    expect(compareSources("a.ts", before, after)).toMatchObject({
      kind: "same",
    })
  })
})

describe("compareSources with the line a directive binds to", () => {
  it("sees the next line's code change under eslint-disable-next-line", () => {
    const before =
      "// eslint-disable-next-line no-console\nconst x = [console.log(1)]\n"
    const after =
      "// eslint-disable-next-line no-console\nconst x = [\n  console.log(1),\n]\n"
    expect(compareSources("a.ts", before, after)).toMatchObject({
      kind: "code",
    })
  })

  it("lets the reason of eslint-disable-line change", () => {
    const before = "console.log(1) // eslint-disable-line no-console -- old\n"
    const after = "console.log(1) // eslint-disable-line no-console -- new\n"
    expect(compareSources("a.ts", before, after)).toMatchObject({
      kind: "same",
    })
  })

  it("sees eslint-disable-line moved off a multi-line token's last line", () => {
    const before = "const s = `a\nb` // eslint-disable-line x\n"
    const after = "// eslint-disable-line x\nconst s = `a\nb`\n"
    expect(compareSources("a.ts", before, after)).toMatchObject({
      kind: "code",
    })
  })

  it("sees a block comment line put under @ts-expect-error", () => {
    const before = "// @ts-expect-error wrong\nconst n: number = 'x'\n"
    const after =
      "// @ts-expect-error wrong\n/* note */\nconst n: number = 'x'\n"
    expect(compareSources("a.ts", before, after)).toMatchObject({
      kind: "code",
    })
  })

  it("reads JSX text that looks like a structure label as text", () => {
    const before = "const a = <p>x</p>\n"
    const after = "const a = <p>(Block)</p>\n"
    expect(compareSources("a.tsx", before, after)).toMatchObject({
      kind: "code",
    })
  })
})

describe("compareSources with a directive inside a multi-line node", () => {
  it("sees code joined onto an eslint-disable-line line", () => {
    const before = "foo(\n  bar(a, // eslint-disable-line no-x\n  b))\n"
    const after = "foo(bar(a, // eslint-disable-line no-x\n  b))\n"
    expect(compareSources("a.ts", before, after)).toMatchObject({
      kind: "code",
    })
  })

  it("sees code split under a block eslint-disable-next-line", () => {
    const before = "/* eslint-disable-next-line x */ a\nb(c)\n"
    const after = "/* eslint-disable-next-line x */ a\nb(\nc)\n"
    expect(compareSources("a.ts", before, after)).toMatchObject({
      kind: "code",
    })
  })
})

describe("compareSources counts comment lines before and after", () => {
  it("counts each line a line comment or a block comment covers", () => {
    const before = [
      "// one",
      "/* two",
      "   three */",
      "export const n = 1 // four",
    ].join("\n")
    const after = "/** one */\nexport const n = 1\n"
    expect(compareSources("a.ts", before, after)).toEqual({
      kind: "same",
      commentLines: { before: 4, after: 1 },
    })
  })

  it("counts a JSX comment and leaves // in strings, templates and JSX text out", () => {
    const before = [
      'const s = "// not a comment"',
      "const t = `/* nor this */`",
      "export const A = () => (",
      "  <p>",
      "    {/* the label */}",
      "    // text, not a comment",
      "  </p>",
      ")",
    ].join("\n")
    const after = [
      'const s = "// not a comment"',
      "const t = `/* nor this */`",
      "export const A = () => <p>// text, not a comment</p>",
    ].join("\n")
    expect(compareSources("a.tsx", before, after)).toEqual({
      kind: "same",
      commentLines: { before: 1, after: 0 },
    })
  })

  it("counts comment lines when only test names changed", () => {
    const before = '// fixes the empty case\nit("works", () => {})\n'
    const after = 'it("keeps the empty case", () => {})\n'
    expect(compareSources("a.test.ts", before, after)).toEqual({
      kind: "testNames",
      changes: [
        { line: 1, before: '"works"', after: '"keeps the empty case"' },
      ],
      commentLines: { before: 1, after: 0 },
    })
  })
})
