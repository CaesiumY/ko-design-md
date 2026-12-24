import { execFileSync } from "node:child_process"
import { existsSync, readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { declares, filesNamed, findSymbolRefs } from "./symbol-refs"

describe("findSymbolRefs", () => {
  it.each([
    ["`src/lib/a.ts` 의 `darkSheetReport`", "src/lib/a.ts", "darkSheetReport"],
    ["`LOGO_TAKEDOWNS` (`src/lib/b.ts`)", "src/lib/b.ts", "LOGO_TAKEDOWNS"],
    ["`UNUSED`(`src/lib/c.ts`)", "src/lib/c.ts", "UNUSED"],
    ["`THEME_ROOTS` in `src/lib/d.ts`", "src/lib/d.ts", "THEME_ROOTS"],
    ["`EMPTY` in src/lib/e.ts).", "src/lib/e.ts", "EMPTY"],
    ["`defined` from `src/lib/f.ts`", "src/lib/f.ts", "defined"],
    ["`buildDoc()` in `scripts/g.ts`", "scripts/g.ts", "buildDoc"],
    ["`plugin` in `vite.config.ts`", "vite.config.ts", "plugin"],
    ["`EMPTY` (src/lib/h.ts)", "src/lib/h.ts", "EMPTY"],
    [
      "`TAKEDOWNS` (src/lib/i.ts, docs/TAKEDOWN.md)",
      "src/lib/i.ts",
      "TAKEDOWNS",
    ],
    ["\\`TAKEDOWNS\\` (src/lib/j.ts)", "src/lib/j.ts", "TAKEDOWNS"],
    ["`src/lib/k.ts` 의 `defined(value, what)`", "src/lib/k.ts", "defined"],
    [
      "`List` in `src/routes/services/$slug.tsx`",
      "src/routes/services/$slug.tsx",
      "List",
    ],
  ])("reads %s", (text, path, symbol) => {
    expect(findSymbolRefs(text, "docs/a.md")).toEqual([
      { line: 1, path, symbol },
    ])
  })

  it("reads a pointer wrapped onto the next line, in prose and in a comment", () => {
    const prose = "정본은\n`src/lib/a.ts` 의\n`strayClosingBraces` 주석이다."
    expect(findSymbolRefs(prose, "docs/a.md")).toEqual([
      { line: 2, path: "src/lib/a.ts", symbol: "strayClosingBraces" },
    ])
    const comment =
      "// judged unsure (`MAYBE` in\n// src/lib/contrast-pseudo.ts)."
    expect(findSymbolRefs(comment, "docs/a.md")).toEqual([
      { line: 1, path: "src/lib/contrast-pseudo.ts", symbol: "MAYBE" },
    ])
    const crlf = "// (`MAYBE` in\r\n// src/lib/contrast-pseudo.ts)."
    expect(findSymbolRefs(crlf, "docs/a.md")).toHaveLength(1)
  })

  it.each([
    ["a member, not a declaration", "`doc.tokens` in `src/lib/a.ts`"],
    ["a file named alone", "`src/lib/a.ts` reads the table"],
    ["a name beside a file in a list", "(`TokenCardSection`, `src/lib/a.tsx`)"],
    [
      "a file the name is not said to be in",
      "`readFile` 로 `src/lib/a.ts` 를 읽는다",
    ],
    ["a path outside the code folders", "`rubric` in `docs/a.ts`"],
    ["a markdown file", "`Rounded` in `services/toss.md`"],
    ["a longer path that starts the same", "`a` in src/lib/a.tsx.bak"],
  ])("passes %s", (_, text) => {
    expect(findSymbolRefs(text, "docs/a.md")).toEqual([])
  })
})

describe("findSymbolRefs in a code file", () => {
  const read = (text: string) => findSymbolRefs(text, "src/lib/z.ts")

  it.each([
    ["// GATE_STEPS in src/lib/a.ts.", "src/lib/a.ts", "GATE_STEPS"],
    ["// SWATCH_LIMIT in b.ts (a cap)", "b.ts", "SWATCH_LIMIT"],
    ["// `keyOf` in `c.ts`", "c.ts", "keyOf"],
    ["// `EMPTY` in d.ts", "d.ts", "EMPTY"],
    ["// see buildDoc() in `d.ts`", "d.ts", "buildDoc"],
    ["// `CanvasPlan` in `prep/e.ts`", "prep/e.ts", "CanvasPlan"],
    ["// `List` in `f.tsx`", "f.tsx", "List"],
    ["// readAll in\n// g.ts", "g.ts", "readAll"],
    ["// `useE2E in h.mjs", "h.mjs", "useE2E"],
    ["// readV2Doc in i.ts", "i.ts", "readV2Doc"],
    ["// md5Of in j.ts", "j.ts", "md5Of"],
    ["// EMPTY in k.ts", "k.ts", "EMPTY"],
    ["// EMPTY` in k.ts", "k.ts", "EMPTY"],
    ["// HTMLElement in l.ts", "l.ts", "HTMLElement"],
    ["// List in m.tsx", "m.tsx", "List"],
    ["//EMPTY in n.ts", "n.ts", "EMPTY"],
  ])("reads %s", (text, path, symbol) => {
    expect(read(text)).toEqual([{ line: 1, path, symbol }])
  })

  it.each([
    "// `EMPTY_CONTENT` in src/lib/a.ts",
    "// v`EMPTY_CONTENT` in `src/lib/a.ts`",
    "// x`keyOf` in a.ts",
  ])("reads the one pointer in %s once", (text) => {
    expect(read(text)).toHaveLength(1)
  })

  it.each([
    ["a plain word", "// the rule in src/lib/a.ts"],
    ["one lowercase word in backticks", "// `docs` in `a.ts`"],
    ["a member", "// doc.siteTokens in a.ts"],
    ["a name after a slash", "// lib/Foo in a.ts"],
    ["a longer path that starts the same", "// keyOf in a.ts.bak"],
    ["a markdown file", "// `PAST_TENSE` in audit-notes.md"],
  ])("passes %s", (_, text) => {
    expect(read(text)).toEqual([])
  })

  it.each(["docs/a.md", "docs/a.json"])(
    "leaves the wider shape out of %s",
    (file) => {
      expect(findSymbolRefs("GATE_STEPS in a.ts", file)).toEqual([])
    }
  )
})

describe("filesNamed", () => {
  const tracked = [
    "src/lib/a.ts",
    "scripts/a.ts",
    "src/lib/aa.ts",
    "b.ts",
    ".claude/skills/x/scripts/d.ts",
  ]
  it.each([
    ["src/lib/a.ts", ["src/lib/a.ts"]],
    ["a.ts", ["src/lib/a.ts", "scripts/a.ts"]],
    ["lib/a.ts", ["src/lib/a.ts"]],
    ["b.ts", ["b.ts"]],
    ["c.ts", []],
    ["x/scripts/d.ts", [".claude/skills/x/scripts/d.ts"]],
    ["scripts/d.ts", []],
  ])("finds the files %s can mean", (path, files) => {
    expect(filesNamed(path, tracked, "src/lib/z.ts")).toEqual(files)
  })

  it.each([
    ["./a.ts", "src/lib/z.ts", ["src/lib/a.ts"]],
    ["./a.ts", "src/z.ts", []],
    ["./b.ts", "z.ts", ["b.ts"]],
    ["../../scripts/a.ts", "src/lib/z.ts", ["scripts/a.ts"]],
    [
      "../scripts/d.ts",
      ".claude/skills/x/t/z.ts",
      [".claude/skills/x/scripts/d.ts"],
    ],
    ["../scripts/d.ts", "src/z.ts", []],
    ["./src/lib/a.ts", "src/lib/z.ts", []],
  ])("reads %s from the folder of %s", (path, from, files) => {
    expect(filesNamed(path, tracked, from)).toEqual(files)
  })
})

describe("declares", () => {
  it.each([
    ["export function darkSheetReport(", "darkSheetReport"],
    ["async function load() {", "load"],
    ["function* walk() {", "walk"],
    ["export const PAST_TENSE = [", "PAST_TENSE"],
    ["let count = 0", "count"],
    ["export interface RawLayer {", "RawLayer"],
    ["export type Blocker =", "Blocker"],
    ["class Sweep {", "Sweep"],
    ["enum Kind {", "Kind"],
    ["const [previewTheme, setPreviewTheme] = useState(", "previewTheme"],
    ["const { stack, veil }: Effect = pseudoEffect(", "veil"],
    ["const { a = 1, veil } = o", "veil"],
    ["const { a: veil } = o", "veil"],
    ["const { [key]: veil } = o", "veil"],
    ["const [first, { inner = 2 }] = list", "inner"],
    ["let { ...rest }: Props = props", "rest"],
    ['// reads services/*.md\nexport const catalog = load("*/")', "catalog"],
    ['const { a = "}", b } = o', "b"],
    ["export { lintComments, PAST_TENSE }", "PAST_TENSE"],
    ["export { read as readFrontmatter }", "readFrontmatter"],
    ["const $root = 1", "$root"],
    ["export const a = 1, Foo = 2", "Foo"],
    ["let a = f(x, y), Foo", "Foo"],
    ["const a = 1, { b: Foo } = o", "Foo"],
  ])("finds %s", (source, symbol) => {
    expect(declares(source, symbol, "src/lib/a.ts")).toBe(true)
  })

  it.each([
    ["a use", "const a = darkSheetReport(x)", "darkSheetReport"],
    [
      "an import",
      'import { DetailTabsList } from "./detail-tabs"',
      "DetailTabsList",
    ],
    ["a longer name", "export const PAST_TENSE_LIST = []", "PAST_TENSE"],
    ["an object key outside a config", "const o = { note: 1 }", "note"],
    ["a renamed key", "const { veil: v } = o", "veil"],
    [
      "a use between two destructurings",
      "const { a } = source\nuse(missing)\nconst { b } = other",
      "missing",
    ],
    ["a default value", "const { a = fallback } = o", "fallback"],
    ["an argument of a first declarator's value", "let a = f(x, Foo)", "Foo"],
    ["a type argument", "const a: Map<string, Foo> = new Map()", "Foo"],
    ["an argument of a default value", "const { a = g(x, y) } = o", "y"],
    [
      "a use after a destructuring, before a comparison",
      "const [x] = f()\nif (darkSheetReport(x)[0] === 1) {}",
      "darkSheetReport",
    ],
    [
      "a name imported and used",
      'import { defined } from "./defined"\nconst { a } = o\ndefined(a, "a")',
      "defined",
    ],
    ["the inner name of a renamed export", "export { read as readFm }", "read"],
    ["a declaration in a comment line", "// see function walk here", "walk"],
    [
      "a declaration in a block comment",
      "/**\n * type Foo = string\n */",
      "Foo",
    ],
    ["a declaration in a trailing comment", "run() // type Foo here", "Foo"],
    ["a declaration in a string", 'const a = "type Foo = string"', "Foo"],
    ["a block comment line without a star", "/*\n  function walk\n*/", "walk"],
    ["an inline type import", 'import { type Doc, parse } from "./x"', "Doc"],
    ["a type import", 'import type Foo from "./x"', "Foo"],
    ["a re-export", 'export type { Foo } from "./x"', "Foo"],
    ["a re-export of everything", 'export * as Foo from "./x"', "Foo"],
    ["an import passed on", 'import { Foo } from "./x"\nexport { Foo }', "Foo"],
    ["a computed key", "const { [key]: v } = o", "key"],
    [
      "a name in a comment only",
      "// darkSheetReport reads the sheet",
      "darkSheetReport",
    ],
  ])("does not count %s", (_, source, symbol) => {
    expect(declares(source, symbol, "src/lib/a.ts")).toBe(false)
  })

  it("counts an object key in a tool config", () => {
    const config = "export default [{ ignores: ['dist'] }]"
    expect(declares(config, "ignores", "eslint.config.js")).toBe(true)
    expect(declares(config, "ignores", "src/lib/a.js")).toBe(false)
  })
})

// The checker's own files write example pointers to files that do not exist.
const SELF = new Set(["src/lib/symbol-refs.ts", "src/lib/symbol-refs.test.ts"])

const lsFiles = (...args: Array<string>) =>
  execFileSync("git", ["ls-files", ...args], { encoding: "utf8" })
    .split("\n")
    .filter((file) => file !== "" && existsSync(file))
// With files not added yet, which a comment may already point at.
const repoFiles = lsFiles("--cached", "--others", "--exclude-standard")

const problemsIn = (file: string, text: string) =>
  findSymbolRefs(text, file).flatMap(({ line, path, symbol }) => {
    const where = `${file}:${line}: \`${symbol}\` in ${path}`
    const targets = filesNamed(path, repoFiles, file)
    if (targets.length === 0)
      return [
        `${where}: no such file (a path that starts with ./ or ../ is read from this file's folder); point at the file that declares it now`,
      ]
    return targets.some((target) =>
      declares(readFileSync(target, "utf8"), symbol, target)
    )
      ? []
      : [`${where}: the file declares no such name; point at where it is now`]
  })

describe("the repository's file-and-name pointers", () => {
  it("each name the file it points at", () => {
    const files = lsFiles(
      ".claude/rules",
      ".claude/skills",
      "docs",
      "*.ts",
      "*.tsx",
      "*.js",
      "*.mts",
      "*.mjs",
      "*.md"
    ).filter(
      (file) =>
        !SELF.has(file) &&
        !file.startsWith(".claude/worktrees/") &&
        !file.startsWith(".claude/cache/") &&
        !file.startsWith("services/")
    )
    const texts = files.map((file) => ({
      file,
      text: readFileSync(file, "utf8"),
    }))
    // Checked against something: the shapes still match what the files write.
    expect(
      texts.flatMap(({ file, text }) => findSymbolRefs(text, file)).length
    ).toBeGreaterThan(30)
    expect(texts.flatMap(({ file, text }) => problemsIn(file, text))).toEqual(
      []
    )
  }, 60_000)

  it("fail when a comment without backticks keeps a moved name's old file", () => {
    const comment = (path: string) =>
      problemsIn("src/lib/z.ts", `// SWATCH_FILL_LIMIT in ${path} (a cap).`)
    expect(comment("preview-validator-mockup.ts")).toEqual([])
    expect(comment("preview-validator.ts")).toEqual([
      expect.stringContaining("declares no such name"),
    ])
  })
})
