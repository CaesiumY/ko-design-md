import { execFileSync } from "node:child_process"
import { existsSync, readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { findAvoidedWords, namesConcept, readConcepts } from "./glossary-words"
import type { Concept } from "./glossary-words"

const COPY: Concept = {
  term: "표시 사본",
  name: "display copy",
  avoid: ["derived", "thumbnail"],
}

describe("readConcepts", () => {
  const entry = (line: string) =>
    `## 말\n\n**표시 사본 (display copy)**:\n줄여 만든 파일.\n_Avoid_: 썸네일\n${line}\n\n**파생색 (derived colour)**:\n만든 색.\n`

  it("reads an entry's code words with its Korean and English names", () => {
    expect(readConcepts(entry("_Avoid (code)_: derived, thumbnail"))).toEqual([
      COPY,
    ])
  })

  it("reads a CRLF checkout the same as LF", () => {
    const text = entry("_Avoid (code)_: derived, thumbnail")
    expect(readConcepts(text.replaceAll("\n", "\r\n"))).toEqual([COPY])
  })

  it.each(["_Avoid_: 축소본", "_Avoid_: source code, HEX code"])(
    "leaves out an entry with no code words: %s",
    (line) => {
      expect(readConcepts(entry(line))).toEqual([])
    }
  )

  it.each([
    ["no word", "_Avoid (code)_:"],
    ["an empty word", "_Avoid (code)_: derived,"],
    ["a phrase", "_Avoid (code)_: small copy"],
    ["a Korean word", "_Avoid (code)_: 파생물"],
    ["a capital letter", "_Avoid (code)_: Derived"],
    ["a misspelt label", "_Avoid(code)_: derived"],
    ["a list item", "- _Avoid (code)_: derived"],
    ["no colon", "_Avoid (code)_ derived"],
  ])("throws on a code line that would check nothing: %s", (_, line) => {
    expect(() => readConcepts(entry(line))).toThrow(`\`${line}\``)
  })

  it("throws on code words outside an entry with an English name", () => {
    expect(() => readConcepts("_Avoid (code)_: derived\n")).toThrow("entry")
    expect(() =>
      readConcepts(
        "**사본 (copy)**:\n\n## 다른 절\n\n_Avoid (code)_: derived\n"
      )
    ).toThrow("entry")
    expect(() =>
      readConcepts("**사본 (copy)**:\n\n**원본**:\n_Avoid (code)_: derived\n")
    ).toThrow("entry")
  })
})

describe("findAvoidedWords", () => {
  it.each([
    ["a line comment", "// Copies are derived files.", "derived"],
    ["a doc comment", "/** The thumbnail of a logo. */", "thumbnail"],
    ["a plural", "// Thumbnails, by width.", "thumbnail"],
    ["a name inside a comment", "// See `derivedSrc`.", "derived"],
    ["a variable", "const derived = 1", "derived"],
    ["a word of a camelCase name", "const logoThumbnails = []", "thumbnail"],
    ["a word of a constant", "const DERIVED_WIDTHS = []", "derived"],
    ["a function", "function makeThumbnail() {}", "thumbnail"],
    ["a parameter", "const f = (derivedSrc: string) => 1", "derived"],
    ["a type", "type DerivedLogo = string", "derived"],
    ["a property of a type", "type A = { thumbnail: 1 }", "thumbnail"],
    ["a destructured name", "const { src: derived } = a", "derived"],
    ["a destructured name kept as is", "const { thumbnail } = a", "thumbnail"],
    ["an import alias", 'import { a as derived } from "./a"', "derived"],
    ["a private field", "class A { #derived = 1 }", "derived"],
    ["a class method", "class A { makeThumbnail() {} }", "thumbnail"],
  ])("reports the word in %s", (_, line, word) => {
    const found = findAvoidedWords("a.ts", `const x = 1\n${line}\n`, COPY)
    expect(found).toEqual([{ line: 2, word }])
  })

  it.each([
    ["the glossary's own name", "// The display copy of a logo."],
    ["a neighbour word", "// It derives; the derivation is underived."],
    ["a neighbour name", "const derivedness = thumbnailer"],
    ["a string", 'const a = "derived, thumbnail"'],
    ["JSX text", "const a = <p>derived // thumbnail</p>"],
    ["a member another API names", "const a = file.thumbnail"],
    ["an attribute another component names", "const a = <A thumbnail />"],
    ["an object key", "const a = resize({ thumbnail: 1, derived })"],
    [
      "an object method or getter",
      "const a = { thumbnail() {}, get derived() {} }",
    ],
    ["an import under its own name", 'import { thumbnail } from "a"'],
    ["a re-export under its own name", 'export { thumbnail } from "a"'],
    ["an import renamed", 'import { thumbnail as small } from "a"'],
    ["a property renamed", "const { thumbnail: small } = a"],
  ])("lets %s pass", (_, line) => {
    expect(findAvoidedWords("a.tsx", `${line}\n`, COPY)).toEqual([])
  })

  it("reports each line of a block comment, and a word once per line", () => {
    const text = "/*\n * A derived, derived file.\n * One thumbnail.\n */\n"
    expect(findAvoidedWords("a.ts", text, COPY)).toEqual([
      { line: 2, word: "derived" },
      { line: 3, word: "thumbnail" },
    ])
  })
})

describe("namesConcept", () => {
  it.each([
    "// The display copy.",
    "// Two Display copies.",
    "// It loads the display\n// copy first.",
    "const displayCopy = 1",
    "const DISPLAY_COPY = 1",
  ])("is true for %j", (text) => {
    expect(namesConcept(text, COPY)).toBe(true)
  })

  it.each([
    "// Display the copy.",
    "// The display copyright.",
    "const redisplayCopy = 1",
  ])("is false for %j", (text) => {
    expect(namesConcept(text, COPY)).toBe(false)
  })
})

// Files that handle a concept, whether or not they spell out its name.
const LOGO_FILES = [
  "scripts/build-logo-copies.ts",
  "src/lib/logo-copies-build.ts",
  "src/lib/logo-copies-list.ts",
  "src/lib/logo-copies-plugin.ts",
  "src/lib/logo-copy-src.ts",
  "src/logo-copies.d.ts",
  "src/og/load-logo.ts",
  "src/routes/-home/components/service-logo.tsx",
]
const FILES_OF: Record<string, Array<string>> = {
  "catalog logo": LOGO_FILES,
  "display copy": LOGO_FILES,
}

// A file is read whole, so a comment there that means something else by a word
// on the list fails too; rewording it clears it.
describe("the repository's code", () => {
  const concepts = readConcepts(readFileSync("GLOSSARY.md", "utf8"))

  it("finds each concept with a file list in the glossary", () => {
    expect(concepts.map(({ name }) => name)).toEqual(
      expect.arrayContaining(Object.keys(FILES_OF))
    )
  })

  it("uses no word the glossary avoids for a concept, where it handles one", () => {
    const tracked = execFileSync(
      "git",
      ["ls-files", "*.ts", "*.tsx", "*.js", "*.mjs"],
      { encoding: "utf8" }
    )
      .split("\n")
      // A tracked file deleted without `git rm` is still listed; skip it.
      .filter((file) => file !== "" && existsSync(file))
    const texts = new Map(tracked.map((f) => [f, readFileSync(f, "utf8")]))
    const problems = concepts.flatMap((concept) => {
      const listed = FILES_OF[concept.name] ?? []
      expect(tracked).toEqual(expect.arrayContaining(listed))
      return [...texts]
        .filter(
          ([f, text]) => listed.includes(f) || namesConcept(text, concept)
        )
        .flatMap(([file, text]) =>
          findAvoidedWords(file, text, concept).map(
            ({ line, word }) =>
              `${file}:${line}: "${word}" — write "${concept.name}" ` +
              `(GLOSSARY.md 「${concept.term}」)`
          )
        )
    })
    expect(problems).toEqual([])
  }, 60_000)
})
