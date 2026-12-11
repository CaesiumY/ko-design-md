import {
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { join } from "node:path"
import sharp from "sharp"
import {
  LOGO_COPY_WIDTHS,
  emptyLogoCopies,
  hasLogoCopySource,
  logoCopyName,
} from "./logo-copy-src"
import type { LogoCopies, LogoCopyWidth } from "./logo-copy-src"

// Node-only (sharp): makes the WebP copies of the PNG and WebP logos; the browser
// side is logo-copy-src.ts. A copy not smaller than its original is dropped.

const sources = (dir: string) =>
  readdirSync(dir).filter(hasLogoCopySource).sort()

/** Lossless WebP, no larger than the original (checked by the caller). */
async function makeCopy(
  original: Buffer,
  width: LogoCopyWidth
): Promise<Buffer> {
  return sharp(original)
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
    for (const name of sources(dir)) {
      const original = readFileSync(join(dir, name))
      const copy = await makeCopy(original, width)
      if (copy.length >= original.length) continue
      writeFileSync(join(sub, logoCopyName(name)), copy)
      out[width].push(name)
    }
  }
  return out
}
