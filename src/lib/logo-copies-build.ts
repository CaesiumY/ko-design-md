import {
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { join } from "node:path"
import sharp from "sharp"
import { LOGO_COPY_WIDTHS, emptyLogoCopies } from "./logo-copy-src"
import type { LogoCopies, LogoCopyWidth } from "./logo-copy-src"

// Node-only: makes the WebP copies of the PNG logos. The browser
// side is logo-copy-src.ts. SVGs get no copy; a copy that is not smaller than
// its original is not kept (the original is served instead).

const copyName = (png: string) => png.replace(/\.png$/, ".webp")

const pngs = (dir: string) =>
  readdirSync(dir)
    .filter((f) => f.endsWith(".png"))
    .sort()

/** exact keeps RGB under transparent pixels, so decoded copies compare equal. */
async function makeCopy(png: Buffer, width: LogoCopyWidth): Promise<Buffer> {
  return sharp(png)
    .resize(width, width, { fit: "inside", withoutEnlargement: true })
    .webp({ lossless: true, exact: true })
    .toBuffer()
}

/** Rewrites every copy under `dir/w{width}/` and returns what exists. */
export async function buildLogoCopies(dir: string): Promise<LogoCopies> {
  const out = emptyLogoCopies()
  for (const width of LOGO_COPY_WIDTHS) {
    const sub = join(dir, `w${width}`)
    rmSync(sub, { recursive: true, force: true })
    mkdirSync(sub)
    for (const name of pngs(dir)) {
      const original = readFileSync(join(dir, name))
      const copy = await makeCopy(original, width)
      if (copy.length >= original.length) continue
      writeFileSync(join(sub, copyName(name)), copy)
      out[width].push(name)
    }
  }
  return out
}
