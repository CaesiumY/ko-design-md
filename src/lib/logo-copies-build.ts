import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { join } from "node:path"
import sharp from "sharp"
import { LOGO_COPY_WIDTHS } from "./logo-copy-src"
import type { LogoCopies, LogoCopyWidth } from "./logo-copy-src"

// Node-only: makes and checks the WebP copies of the PNG logos. The browser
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

async function pixels(buf: Buffer) {
  const { data, info } = await sharp(buf)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  return { data, w: info.width, h: info.height }
}

/** Rewrites every copy under `dir/w{width}/` and returns what exists. */
export async function buildLogoCopies(dir: string): Promise<LogoCopies> {
  const out: Record<LogoCopyWidth, Array<string>> = { 72: [], 240: [] }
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

/** The ways the committed copies disagree with the originals; empty when in sync. */
export async function checkLogoCopies(dir: string): Promise<Array<string>> {
  const problems: Array<string> = []
  const fix = "run `pnpm logos:build` and commit the result"
  for (const width of LOGO_COPY_WIDTHS) {
    const sub = join(dir, `w${width}`)
    const have = new Set(existsSync(sub) ? readdirSync(sub) : [])
    for (const name of pngs(dir)) {
      const original = readFileSync(join(dir, name))
      const fresh = await makeCopy(original, width)
      const keep = fresh.length < original.length
      const file = copyName(name)
      if (!keep) {
        if (have.has(file))
          problems.push(`w${width}/${file}: ${name} no longer needs a copy`)
        continue
      }
      have.delete(file)
      const path = join(sub, file)
      if (!existsSync(path)) {
        problems.push(`w${width}/${file} is missing for ${name}`)
        continue
      }
      const [a, b] = [await pixels(readFileSync(path)), await pixels(fresh)]
      if (a.w !== b.w || a.h !== b.h || !a.data.equals(b.data))
        problems.push(`w${width}/${file} differs from ${name}`)
    }
    for (const orphan of have)
      problems.push(`w${width}/${orphan} has no PNG original`)
  }
  return problems.map((p) => `${p} — ${fix}`)
}
