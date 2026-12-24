// @vitest-environment node
import sharp from "sharp"
import { describe, expect, it } from "vitest"
import { collectOgJobs } from "./jobs"
import { renderOgPng } from "./render"
import { CANVAS, PADDING_BOTTOM, PADDING_X } from "./tokens"

// The card keeps everything between the side margins and above the bottom one,
// and the hairline under the top row runs to the right margin. satori sizes
// boxes as content-box, so padding outside the width would cut the date and the
// lede off at the edge.

const LAST_ROW_INSIDE = CANVAS.height - PADDING_BOTTOM - 1

// Outermost pixels with any ink, the pale hairline included. The top is left
// out: longer text grows downward, so it never moves the first row of ink.
async function inkEdges(
  png: Buffer
): Promise<{ sides: [number, number]; bottom: number }> {
  const { data, info } = await sharp(png)
    .flatten({ background: "#ffffff" })
    .raw()
    .toBuffer({ resolveWithObject: true })
  let left = info.width
  let right = -1
  let bottom = -1
  for (let i = 0; i < data.length; i += info.channels) {
    const ink = [
      data.readUInt8(i),
      data.readUInt8(i + 1),
      data.readUInt8(i + 2),
    ]
    if (ink.every((channel) => channel >= 245)) continue
    const pixel = i / info.channels
    const x = pixel % info.width
    left = Math.min(left, x)
    right = Math.max(right, x)
    bottom = Math.floor(pixel / info.width)
  }
  return { sides: [left, right], bottom }
}

describe("social card margins", () => {
  it("keeps a long date and lede inside the margins", async () => {
    const png = await renderOgPng({
      breadcrumb: [{ text: "Catalog" }, { text: "/" }, { text: "Finance" }],
      colophon: "Updated · 2026-11-16",
      titleSegments: [{ text: "토스" }],
      lede: "토스는 금융 앱이고, 흰 캔버스 위에 파란 하나로 행동을 이끄는 차분한 화면을 만든다. 이 문장은 두 줄을 넘겨 오른쪽 여백까지 닿도록 길게 쓴다.",
    })
    const {
      sides: [left, right],
      bottom,
    } = await inkEdges(png)
    expect(left).toBe(PADDING_X)
    // The hairline ends on the right margin; nothing goes past it.
    expect(right).toBe(CANVAS.width - PADDING_X - 1)
    expect(bottom).toBeLessThanOrEqual(LAST_ROW_INSIDE)
  })

  // One test per card, so a run reports every failing card by name.
  it.each(collectOgJobs())(
    "keeps $outputName inside the margins",
    async ({ outputName, ...card }) => {
      const { sides, bottom } = await inkEdges(await renderOgPng(card))
      expect(
        sides,
        `the ink on ${outputName} should run from margin to margin, as its hairline does. Ink past a margin may be cut off on the social card. On an edited or new entry, look for a word of the name or of the one-line intro that is too long for one line, or a line that starts or ends with a letter hanging over its edge, such as a leading j or a trailing f: reword it, or make room in src/og/template.tsx. On a satori update, see the satori group in .github/dependabot.yml.`
      ).toEqual([PADDING_X, CANVAS.width - PADDING_X - 1])
      expect(
        bottom,
        `the ink on ${outputName} should end above the bottom margin. Ink past it may be cut off at the bottom of the social card. On an edited or new entry, shorten the name or the one-line intro so it takes fewer lines, or make room in src/og/template.tsx. On a satori update, see the satori group in .github/dependabot.yml.`
      ).toBeLessThanOrEqual(LAST_ROW_INSIDE)
    }
  )
})
