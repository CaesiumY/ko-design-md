// @vitest-environment node
import sharp from "sharp"
import { describe, expect, it } from "vitest"
import { loadOgLogo } from "./load-logo"
import { renderOgPng } from "./render"
import type { RenderOgOptions } from "./render"

// The card rasterizer draws PNG and SVG images but leaves a WebP image blank
// without an error, so a WebP catalog logo has to reach the card as PNG.

const CARD: RenderOgOptions = {
  breadcrumb: [{ text: "CATALOG" }, { text: "/" }, { text: "Finance" }],
  colophon: "UPDATED · 2026-12-11",
  titleSegments: [{ text: "토스" }],
  lede: "토스는 금융 앱이다.",
}

async function rawPixels(png: Buffer): Promise<Buffer> {
  const { data } = await sharp(png)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  return data
}

function differingPixels(a: Buffer, b: Buffer): number {
  expect(a.length).toBe(b.length)
  let count = 0
  for (let i = 0; i < a.length; i += 4) {
    if (
      a[i] !== b[i] ||
      a[i + 1] !== b[i + 1] ||
      a[i + 2] !== b[i + 2] ||
      a[i + 3] !== b[i + 3]
    ) {
      count++
    }
  }
  return count
}

function dataUri(mime: string, bytes: Buffer): string {
  return `data:${mime};base64,${bytes.toString("base64")}`
}

describe("OG card logo formats", () => {
  it("draws a WebP logo exactly as the same logo in PNG", async () => {
    // toss.png is a catalog logo; the WebP is a lossless copy of the same pixels.
    const pngUri = loadOgLogo("https://getdesign.kr/logos/toss.png")
    expect(pngUri).toBeDefined()
    const pngBytes = Buffer.from(pngUri!.split(",")[1], "base64")
    const webpBytes = await sharp(pngBytes)
      .webp({ lossless: true, exact: true })
      .toBuffer()
    const { width, height } = await sharp(pngBytes).metadata()
    const blankBytes = await sharp({
      create: {
        width,
        height,
        channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      },
    })
      .png()
      .toBuffer()

    const [withPng, withWebp, withBlank] = await Promise.all(
      [
        pngUri!,
        dataUri("image/webp", webpBytes),
        dataUri("image/png", blankBytes),
      ].map(async (logoDataUri) =>
        rawPixels(await renderOgPng({ ...CARD, logoDataUri }))
      )
    )

    // Same layout as a card whose logo slot holds nothing, so any difference
    // is logo ink.
    expect(differingPixels(withWebp, withBlank)).toBeGreaterThan(0)
    expect(differingPixels(withWebp, withPng)).toBe(0)
  })
})
