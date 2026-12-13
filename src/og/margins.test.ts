// @vitest-environment node
import sharp from "sharp"
import { describe, expect, it } from "vitest"
import { renderOgPng } from "./render"
import { CANVAS, PADDING_X } from "./tokens"

// The card keeps everything between the side margins, and the hairline under
// the top row runs to the right margin. satori sizes boxes as content-box, so
// padding outside the width would cut the date and the lede off at the edge.

// Leftmost and rightmost columns with any ink, the pale hairline included.
async function inkColumns(png: Buffer): Promise<[number, number]> {
  const { data, info } = await sharp(png)
    .flatten({ background: "#ffffff" })
    .raw()
    .toBuffer({ resolveWithObject: true })
  let left = info.width
  let right = -1
  for (let i = 0; i < data.length; i += info.channels) {
    const ink = [
      data.readUInt8(i),
      data.readUInt8(i + 1),
      data.readUInt8(i + 2),
    ]
    if (ink.every((channel) => channel >= 245)) continue
    const x = (i / info.channels) % info.width
    left = Math.min(left, x)
    right = Math.max(right, x)
  }
  return [left, right]
}

describe("social card side margins", () => {
  it("keeps a long date and lede inside the margins", async () => {
    const png = await renderOgPng({
      breadcrumb: [{ text: "Catalog" }, { text: "/" }, { text: "Finance" }],
      colophon: "Updated · 2026-11-16",
      titleSegments: [{ text: "토스" }],
      lede: "토스는 금융 앱이고, 흰 캔버스 위에 파란 하나로 행동을 이끄는 차분한 화면을 만든다. 이 문장은 두 줄을 넘겨 오른쪽 여백까지 닿도록 길게 쓴다.",
    })
    const [left, right] = await inkColumns(png)
    expect(left).toBe(PADDING_X)
    // The hairline ends on the right margin; nothing goes past it.
    expect(right).toBe(CANVAS.width - PADDING_X - 1)
  })
})
