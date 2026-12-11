import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import sharp from "sharp"
import { describe, expect, it } from "vitest"
import { buildLogoCopies, checkLogoCopies } from "./logo-copies-build"

// Seeded noise: a 300px PNG of it is large and a 72px lossless copy is smaller;
// an 8px one is so small that its WebP copy comes out larger than the PNG.
async function png(size: number, seed = 1): Promise<Buffer> {
  const raw = Buffer.alloc(size * size * 4)
  let x = seed
  for (let i = 0; i < raw.length; i++) {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0
    raw[i] = x >>> 24
  }
  return sharp(raw, { raw: { width: size, height: size, channels: 4 } })
    .png({ compressionLevel: 9 })
    .toBuffer()
}

async function fixture() {
  const root = mkdtempSync(join(tmpdir(), "logos-"))
  const dir = join(root, "logos")
  mkdirSync(dir)
  writeFileSync(join(dir, "big.png"), await png(300))
  writeFileSync(join(dir, "tiny.png"), await png(8))
  writeFileSync(join(dir, "v.svg"), "<svg xmlns='http://www.w3.org/2000/svg'/>")
  return dir
}

describe("buildLogoCopies / checkLogoCopies", () => {
  it("makes copies only where smaller than the original, never for SVG", async () => {
    const dir = await fixture()
    const manifest = await buildLogoCopies(dir)
    expect(manifest).toEqual({ 72: ["big.png"], 240: ["big.png"] })
    expect(readdirSync(join(dir, "w72"))).toEqual(["big.webp"])
    expect(await checkLogoCopies(dir)).toEqual([])
  })

  it("fails when an original changes after its copy was made", async () => {
    const dir = await fixture()
    await buildLogoCopies(dir)
    writeFileSync(join(dir, "big.png"), await png(300, 3))
    const problems = await checkLogoCopies(dir)
    expect(problems.join("\n")).toMatch(/big\.png/)
    expect(problems.join("\n")).toMatch(/logos:build/)
  })

  it("fails when a copy is missing", async () => {
    const dir = await fixture()
    await buildLogoCopies(dir)
    rmSync(join(dir, "w72", "big.webp"))
    const problems = (await checkLogoCopies(dir)).join("\n")
    expect(problems).toMatch(/w72\/big\.webp is missing for big\.png/)
    expect(problems).not.toMatch(/w240/)
  })

  it("fails when a copy has no PNG original", async () => {
    const dir = await fixture()
    await buildLogoCopies(dir)
    writeFileSync(join(dir, "w72", "ghost.webp"), "x")
    expect((await checkLogoCopies(dir)).join("\n")).toMatch(
      /w72\/ghost\.webp has no PNG original/
    )
  })

  it("fails when a copy exists for an original that no longer needs one", async () => {
    const dir = await fixture()
    await buildLogoCopies(dir)
    writeFileSync(join(dir, "w72", "tiny.webp"), "x")
    // Reported once, as "no longer needs a copy" — not also as an orphan.
    expect(await checkLogoCopies(dir)).toEqual([
      "w72/tiny.webp: tiny.png no longer needs a copy — run `pnpm logos:build` and commit the result",
    ])
  })
})
