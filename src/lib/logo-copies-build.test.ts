import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import sharp from "sharp"
import { describe, expect, it } from "vitest"
import { buildLogoCopies } from "./logo-copies-build"

// Seeded noise: a 300px catalog logo of it is large and its 72px and 240px lossless
// copies are smaller; an 8px one is so small that its WebP copy comes out larger.
function noise(size: number, seed: number) {
  const raw = Buffer.alloc(size * size * 4)
  let x = seed
  for (let i = 0; i < raw.length; i++) {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0
    raw[i] = x >>> 24
  }
  return sharp(raw, { raw: { width: size, height: size, channels: 4 } })
}

const png = (size: number, seed = 1) =>
  noise(size, seed).png({ compressionLevel: 9 }).toBuffer()

const webp = (size: number, seed = 2) =>
  noise(size, seed).webp({ lossless: true }).toBuffer()

async function fixture() {
  const root = mkdtempSync(join(tmpdir(), "logos-"))
  const dir = join(root, "logos")
  mkdirSync(dir)
  writeFileSync(join(dir, "big.png"), await png(300))
  writeFileSync(join(dir, "tiny.png"), await png(8))
  writeFileSync(join(dir, "wide.webp"), await webp(300))
  writeFileSync(join(dir, "dot.webp"), await webp(8))
  writeFileSync(join(dir, "v.svg"), "<svg xmlns='http://www.w3.org/2000/svg'/>")
  return dir
}

describe("buildLogoCopies", () => {
  it("makes copies of PNG and WebP catalog logos only where smaller, never for SVG", async () => {
    const dir = await fixture()
    expect(await buildLogoCopies(dir)).toEqual({
      72: ["big.png", "wide.webp"],
      240: ["big.png", "wide.webp"],
    })
    expect(readdirSync(join(dir, "w72"))).toEqual(["big.webp", "wide.webp"])
    expect(readdirSync(join(dir, "w240"))).toEqual(["big.webp", "wide.webp"])
  })

  it("is a lossless WebP resized to fit its width folder", async () => {
    const dir = await fixture()
    await buildLogoCopies(dir)
    for (const [width, name] of [
      [72, "big.webp"],
      [240, "big.webp"],
      [72, "wide.webp"],
      [240, "wide.webp"],
    ] as const) {
      const file = join(dir, `w${width}`, name)
      const meta = await sharp(file).metadata()
      expect([meta.format, meta.width, meta.height]).toEqual([
        "webp",
        width,
        width,
      ])
      // VP8L is the lossless bitstream's chunk; a lossy copy would carry VP8.
      expect(readFileSync(file).includes("VP8L")).toBe(true)
    }
  })

  it("rebuilds from scratch: a stale copy of a removed catalog logo goes away", async () => {
    const dir = await fixture()
    await buildLogoCopies(dir)
    writeFileSync(join(dir, "w72", "ghost.webp"), "x")
    writeFileSync(join(dir, "w72", "tiny.webp"), "x")
    await buildLogoCopies(dir)
    expect(readdirSync(join(dir, "w72"))).toEqual(["big.webp", "wide.webp"])
  })
})
