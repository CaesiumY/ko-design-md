import { describe, expect, it } from "vitest"
import { getCategoryStyle } from "../lib/category-style"
import { CATEGORIES } from "../lib/content-types"
import { coveredCodePoints } from "../lib/font-cmap"
import { OG_LEDE_MAX_CHARS, ogLede } from "../lib/og-lede"
import { collectOgJobs } from "./jobs"
import { loadOgFonts } from "./load-fonts"

// satori draws only with the fonts it is handed: it has no system fallback, and
// it leaves a character they do not carry off the card without an error, so
// nothing else notices. This holds the characters of every card, and the ones a
// new entry could add through its category or a cut lede, to every card weight.

function cardTexts(): Array<[string, string]> {
  const texts: Array<[string, string]> = collectOgJobs().map((job) => [
    job.outputName,
    [
      ...job.breadcrumb.map((segment) => segment.text),
      job.colophon ?? "",
      ...job.titleSegments.map((segment) => segment.text),
      job.lede,
    ].join(""),
  ])
  // Today's entries may not use these, but a new entry can: every category's
  // index letter and label, and what ogLede appends when it cuts a long line.
  for (const category of CATEGORIES) {
    const { koIndex, label } = getCategoryStyle(category)
    texts.push([`category ${category}`, `${koIndex}.${label}`])
  }
  texts.push(["a cut lede", ogLede("가 ".repeat(OG_LEDE_MAX_CHARS))])
  return texts
}

describe("social card glyph coverage", () => {
  const texts = cardTexts()
  const fonts = loadOgFonts().map((font) => ({
    weight: font.weight,
    covered: coveredCodePoints(Buffer.from(font.data as ArrayBuffer)),
  }))

  it("collects the default card and the entry cards (input is not empty)", () => {
    const names = texts.map(([name]) => name)
    expect(names).toContain("default.png")
    expect(names).toContain("toss.png")
  })

  it("reads each card font's character table (parser sanity)", () => {
    expect(fonts.length).toBeGreaterThan(0)
    for (const { covered } of fonts) {
      // 가 is in every build; U+0378 is an unassigned code point no font maps.
      expect(covered.has("가".codePointAt(0)!)).toBe(true)
      expect(covered.has(0x0378)).toBe(false)
    }
  })

  it("has every character of every card in every card font", () => {
    const missing: Array<string> = []
    for (const { weight, covered } of fonts) {
      for (const [name, text] of texts) {
        // The meta rows are drawn in capitals (textTransform: uppercase). Every
        // text is checked in both cases, which is stricter than the card needs.
        for (const char of new Set(text + text.toUpperCase())) {
          const code = char.codePointAt(0)!
          if (covered.has(code)) continue
          const hex = code.toString(16).toUpperCase().padStart(4, "0")
          missing.push(`${char} (U+${hex}) in ${name}, weight ${weight}`)
        }
      }
    }
    expect(
      missing,
      "a card font loaded by src/og/load-fonts.ts has no glyph for these characters, so the social card would silently leave them out. Reword the text. For text that cannot change (a brand name), every font load-fonts.ts loads has to carry it: this test asks each one, so adding a fallback face alone does not pass."
    ).toEqual([])
  })
})
