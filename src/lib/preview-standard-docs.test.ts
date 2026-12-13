import { existsSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import { defined } from "./defined"
import { PREVIEW_ZONES } from "./preview-zones"
import { PREVIEW_RULES, readRepoFile } from "./skill-asset-paths"

// The preview rules (`.claude/rules/preview.md`) and the code they point at.
//
// The zone list is written in one module and the rules point at it (ADR 0015,
// ADR 0017). The structure trial's guide copied the list into a table, and the
// table had to be edited whenever the order was: a copy is what this stops.
// What the rules do name (files, constants) is held to what exists, so a
// pointer cannot go on pointing at something that was renamed away.

const ROOT = fileURLToPath(new URL("../..", import.meta.url))
const RULES = readRepoFile(PREVIEW_RULES)

// What is read as a copy of the list, and what is not. Read: three or more of
// the names in a row with one list mark between each two (a comma, a slash, a
// table bar, a middle dot, a dash, an arrow, a semicolon, a plus, an
// ampersand, or 와/과, 및, 그리고, 또는) and nothing else but spaces and
// quotes, on one line or on a line and the lines a paragraph is wrapped onto;
// and three or more lines on end that each open a list item or a table row
// with one of the names. Not read: names with only spaces between ("화면 입력
// 선택자 …" is a sentence, and the identifiers are everyday English words),
// names spread through a sentence with other words between ("버튼은 위에,
// 입력은 아래에"), which no pattern tells from prose that happens to use the
// words, and any file but the preview rules. A name is matched wherever it
// stands, as part of a longer word too.

/**
 * Three or more of the given names in a row, with only list marks between.
 * The names are zone titles and identifiers: letters and hyphens, nothing a
 * pattern reads as its own.
 */
function listOf(names: ReadonlyArray<string>): RegExp {
  const one = `(?:${names.join("|")})`
  const quote = "[ \"'`]*"
  const between = `${quote}(?:[,|/·ㆍ・、，;→>+&~–—-]|[와과] |및 |그리고 |또는 )${quote}`
  return new RegExp(`${one}${between}${one}${between}${one}`)
}

/**
 * The text with each wrapped paragraph on one line: a line break is taken
 * out where the next line does not open a list item or a table row. The
 * rules are wrapped by hand, and a list broken across two lines is one list.
 */
function unwrapped(text: string): string {
  // The indent is looked past before it is taken, so that an indented item
  // is not joined by giving one space of its indent back.
  return text.replace(/\n(?![ \t]*(?:[-*+|]|[0-9]+[.]|\n|$))[ \t]*/g, " ")
}

/**
 * The lines that open a list item or a table row with one of the names, where
 * three or more of them run on end: the list written one name to a line.
 */
function listedByLine(
  text: string,
  names: ReadonlyArray<string>
): Array<string> {
  const opens = new RegExp(
    `^ *(?:[-*+]|[0-9]+[.]|[|]) *["'\`*]*(?:${names.join("|")})(?![가-힣A-Za-z0-9_-])`
  )
  const copied: Array<string> = []
  let run: Array<string> = []
  for (const line of [...text.split("\n"), ""]) {
    if (opens.test(line)) run.push(line)
    else {
      if (run.length >= 3) copied.push(...run)
      run = []
    }
  }
  return copied
}

/** Every line of the text that copies the names, by either form. */
function copiesOf(text: string, names: ReadonlyArray<string>): Array<string> {
  return [
    ...unwrapped(text)
      .split("\n")
      .filter((line) => listOf(names).test(line)),
    ...listedByLine(text, names),
  ]
}

describe("the preview rules — the zone list", () => {
  const titles = PREVIEW_ZONES.flatMap((zone) => zone.title ?? [])
  const ids = PREVIEW_ZONES.map((zone) => zone.id)

  it("points at the module that holds it", () => {
    expect(RULES).toContain("`src/lib/preview-zones.ts`")
  })

  it("does not copy the zone titles out of it", () => {
    const copied = copiesOf(RULES, titles)
    expect(
      copied,
      `${PREVIEW_RULES} lists zone titles. The titles and their order are written in src/lib/preview-zones.ts alone: point at that file instead of copying the list.`
    ).toEqual([])
  })

  it("does not copy the zone identifiers out of it", () => {
    const copied = copiesOf(RULES, ids)
    expect(
      copied,
      `${PREVIEW_RULES} lists zone identifiers. They are written in src/lib/preview-zones.ts alone: point at that file instead of copying the list.`
    ).toEqual([])
  })

  it("would catch a copy", () => {
    expect(listOf(titles).test("버튼, 입력, 선택")).toBe(true)
    expect(listOf(titles).test("| 화면 | 버튼 | 입력 |")).toBe(true)
    expect(listOf(ids).test('"screens", "buttons", "inputs"')).toBe(true)
    expect(listOf(titles).test("버튼과 입력, 선택 구역")).toBe(true)
    expect(listOf(titles).test("화면 · 버튼 · 입력 · 선택")).toBe(true)
    expect(listOf(titles).test("버튼·입력·선택")).toBe(true)
    expect(listOf(titles).test("버튼 및 입력 그리고 선택")).toBe(true)
    expect(listOf(titles).test("화면、버튼，입력")).toBe(true)
    expect(listOf(titles).test("화면 → 버튼 → 입력")).toBe(true)
    expect(listOf(ids).test("screens > buttons > inputs")).toBe(true)
    expect(listOf(titles).test("화면 - 버튼 - 입력")).toBe(true)
    expect(listOf(ids).test("screens-buttons-inputs")).toBe(true)
    expect(listOf(titles).test("버튼; 입력; 선택")).toBe(true)
    expect(listOf(titles).test("버튼 + 입력 & 선택")).toBe(true)
    expect(listOf(titles).test("버튼 또는 입력 또는 선택")).toBe(true)
    // Names with only spaces between are a sentence as often as a list.
    expect(listOf(titles).test("화면 버튼 입력")).toBe(false)
    expect(listOf(titles).test("화면 입력 선택자를 고른다")).toBe(false)
    expect(listOf(ids).test("the brand content feedback loop")).toBe(false)
    expect(listOf(ids).test("`screens` `buttons` `inputs`")).toBe(false)
    expect(listOf(titles).test("버튼 안의 입력 옆의 선택")).toBe(false)
    expect(listOf(titles).test("버튼, 입력")).toBe(false)
    expect(
      listOf(titles).test("버튼을 누르면 입력창이 열린다, 선택은 그대로")
    ).toBe(false)
  })

  it("would catch a copy wrapped onto the next line", () => {
    const wrapped = ["구역은 화면, 버튼,", "    입력 순서다."].join("\n")
    expect(copiesOf(wrapped, titles)).toHaveLength(1)
    // A list item is its own line: three items that only end and begin with
    // a name are not joined into one.
    const items = ["- 먼저 화면", "  - 버튼", "    1. 입력은 나중"].join("\n")
    expect(unwrapped(items)).toBe(items)
    expect(
      listOf(titles).test(
        defined(unwrapped(items).split("\n")[0], "the first line")
      )
    ).toBe(false)
  })

  it("would catch a copy written one name to a line", () => {
    const bullets = "- 화면: 맨 앞\n- 버튼: 다음\n- **입력**\n\n끝"
    expect(listedByLine(bullets, titles)).toHaveLength(3)
    const rows =
      "| `screens` | 화면 |\n| `buttons` | 버튼 |\n| `inputs` | 입력 |"
    expect(listedByLine(rows, ids)).toHaveLength(3)
    // Two items are no list, and an item that only starts with the word
    // ("버튼은 …") is a sentence about buttons.
    expect(listedByLine("- 화면: 맨 앞\n- 버튼: 다음\n\n끝", titles)).toEqual(
      []
    )
    expect(
      listedByLine("- 버튼은 눌린다\n- 입력은 받는다\n- 선택은 남는다", titles)
    ).toEqual([])
  })
})

describe("the preview rules — what the standard's section names", () => {
  const start = RULES.indexOf("\n## 프리뷰 기준\n")
  const end = RULES.indexOf("\n## ", start + 1)
  const section = RULES.slice(start, end)

  it("has a section for the preview standard", () => {
    expect(start).toBeGreaterThan(-1)
    expect(end).toBeGreaterThan(start)
  })

  it("names only files that exist", () => {
    const paths = [
      ...section.matchAll(/`((?:src|public|scripts|docs)\/[\w./-]+\.[a-z]+)`/g),
    ].map((m) => m[1])
    expect(paths.length).toBeGreaterThan(3)
    const missing = paths.filter((path) => !existsSync(`${ROOT}/${path}`))
    expect(missing).toEqual([])
  })

  // The section gives a threshold and a list by the name of the constant that
  // holds it, not by its value, so the number is written once.
  it.each([
    ["INLINE_STYLE_REPEAT_LIMIT", "src/lib/preview-standard.ts"],
    ["unusedRules", "src/lib/preview-standard.ts"],
    ["PREVIEW_STANDARD_BACKLOG", "src/lib/preview-standard-backlog.ts"],
  ])("names %s, which %s defines", (name, path) => {
    expect(section).toContain(`\`${name}\``)
    const source = readRepoFile(path)
    expect(
      [`const ${name}:`, `const ${name} =`, `function ${name}(`].some((form) =>
        source.includes(form)
      )
    ).toBe(true)
  })
})
