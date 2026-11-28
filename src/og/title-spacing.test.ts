// @vitest-environment node
import sharp from "sharp"
import { describe, expect, it } from "vitest"
import { renderOgPng } from "./render"
import { TYPE, pickTitleStyle } from "./tokens"
import type { TitleSegment } from "./template"

// A title is split into segments only to colour some of them (the "/" of
// ko/design.md). satori lays each segment out as its own box, so the split must
// not change how wide the title is drawn. Only segments of one word or mark
// each are checked, which is how the cards split; a segment satori could wrap
// inside ("ko/") still draws wider than the unsplit title.

// Rightmost column with dark ink on a card that carries nothing but the title.
async function titleRightEdge(
  titleSegments: Array<TitleSegment>
): Promise<number> {
  const png = await renderOgPng({ breadcrumb: [], titleSegments, lede: "" })
  const { data, info } = await sharp(png)
    .flatten({ background: "#ffffff" })
    .raw()
    .toBuffer({ resolveWithObject: true })
  let edge = -1
  for (let i = 0; i < data.length; i += info.channels) {
    if (data[i] >= 120 || data[i + 1] >= 120 || data[i + 2] >= 120) continue
    edge = Math.max(edge, (i / info.channels) % info.width)
  }
  return edge
}

describe("social card title spacing", () => {
  // Both title sizes: they track their letters by different amounts.
  it.each([
    ["the large size", TYPE.title, ["ko", "/", "design.md"]],
    [
      "the compact size",
      TYPE.titleCompact,
      ["design", "/", "system", "/", "korea"],
    ],
  ])(
    "draws a split title as wide as an unsplit one at %s",
    async (_, style, parts) => {
      expect(pickTitleStyle(parts.join(""))).toBe(style)
      const whole = await titleRightEdge([{ text: parts.join("") }])
      const split = await titleRightEdge(parts.map((text) => ({ text })))
      expect(whole).toBeGreaterThan(0)
      // Box widths are rounded to whole pixels, once per segment. A seam left
      // without its spacing is off by the whole letter spacing, which is more.
      expect(Math.abs(split - whole)).toBeLessThanOrEqual(4)
    }
  )
})
