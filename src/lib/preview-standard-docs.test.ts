import { existsSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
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

/**
 * Three or more of the given names in a row, with only list marks between.
 * The names are zone titles and identifiers: letters and hyphens, nothing a
 * pattern reads as its own.
 */
function listOf(names: ReadonlyArray<string>): RegExp {
  const one = `(?:${names.join("|")})`
  const quote = "[ \"'`]*"
  const between = `${quote}[,|/]${quote}`
  return new RegExp(`${one}${between}${one}${between}${one}`)
}

describe("the preview rules — the zone list", () => {
  const titles = PREVIEW_ZONES.flatMap((zone) => zone.title ?? [])
  const ids = PREVIEW_ZONES.map((zone) => zone.id)

  it("points at the module that holds it", () => {
    expect(RULES).toContain("`src/lib/preview-zones.ts`")
  })

  it("does not copy the zone titles out of it", () => {
    const copied = RULES.split("\n").filter((line) => listOf(titles).test(line))
    expect(
      copied,
      `${PREVIEW_RULES} lists zone titles. The titles and their order are written in src/lib/preview-zones.ts alone: point at that file instead of copying the list.`
    ).toEqual([])
  })

  it("does not copy the zone identifiers out of it", () => {
    const copied = RULES.split("\n").filter((line) => listOf(ids).test(line))
    expect(
      copied,
      `${PREVIEW_RULES} lists zone identifiers. They are written in src/lib/preview-zones.ts alone: point at that file instead of copying the list.`
    ).toEqual([])
  })

  it("would catch a copy", () => {
    expect(listOf(titles).test("버튼, 입력, 선택")).toBe(true)
    expect(listOf(titles).test("| 화면 | 버튼 | 입력 |")).toBe(true)
    expect(listOf(ids).test('"screens", "buttons", "inputs"')).toBe(true)
    expect(
      listOf(titles).test("버튼을 누르면 입력창이 열린다, 선택은 그대로")
    ).toBe(false)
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
      ...section.matchAll(/`((?:src|public|scripts)\/[\w./-]+\.[a-z]+)`/g),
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
