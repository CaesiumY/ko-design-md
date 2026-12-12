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
  webpLogoName,
} from "./logo-copy-src"
import type { LogoCopies, LogoCopyWidth } from "./logo-copy-src"

// Node-only (sharp): makes the display copies of the catalog logos; the browser
// side is logo-copy-src.ts. A copy not smaller than its catalog logo is dropped.

const copySourceFiles = (dir: string) =>
  readdirSync(dir).filter(hasLogoCopySource).sort()

/** Lossless WebP, no larger than the catalog logo (checked by the caller). */
async function makeCopy(logo: Buffer, width: LogoCopyWidth): Promise<Buffer> {
  return sharp(logo)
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
    for (const name of copySourceFiles(dir)) {
      const logo = readFileSync(join(dir, name))
      const copy = await makeCopy(logo, width)
      if (copy.length >= logo.length) continue
      writeFileSync(join(sub, webpLogoName(name)), copy)
      out[width].push(name)
    }
  }
  return out
}
