// What `pnpm compare:og` decides: its arguments, and which cards changed.
// `scripts/compare-og.ts` drives it.

import sharp from "sharp"

export const COMPARE_OG_USAGE = "usage: pnpm compare:og [--base <commit>]"

export interface CompareOgArgs {
  /** Null: the commit this branch left `origin/main` at. */
  base: string | null
}

export function parseCompareOgArgs(
  argv: ReadonlyArray<string>
): CompareOgArgs | { error: string } {
  let base: string | null = null
  for (let i = 0; i < argv.length; i += 2) {
    const flag = argv[i]
    const value = argv[i + 1]
    if (flag !== "--base") return { error: `unknown argument: ${flag}` }
    if (value === undefined || value.trim() === "" || value.startsWith("--")) {
      return { error: "--base requires a commit" }
    }
    if (base !== null) return { error: "--base takes one commit" }
    base = value
  }
  return { base }
}

/** Cards by file name. */
export type Cards = ReadonlyMap<string, Buffer>

export interface ChangedCard {
  name: string
  before: Buffer
  after: Buffer
  /** The card as it is now, faded, with every pixel that changed in red. */
  marked: Buffer
}

export interface ComparedCards {
  same: Array<string>
  changed: Array<ChangedCard>
  onlyBefore: Array<string>
  onlyAfter: Array<string>
}

const RED = [224, 0, 48]

interface Pixels {
  data: Buffer
  width: number
  height: number
}

async function pixelsOf(png: Buffer): Promise<Pixels> {
  const { data, info } = await sharp(png)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  return { data, width: info.width, height: info.height }
}

/** One pixel's four channels, or null outside the card. */
function pixelAt({ data, width, height }: Pixels, x: number, y: number) {
  return x < width && y < height ? data.readUInt32LE((y * width + x) * 4) : null
}

/** The marked picture, or null when no pixel changed. */
async function markChanges(
  before: Buffer,
  after: Buffer
): Promise<Buffer | null> {
  const [old, now] = await Promise.all([pixelsOf(before), pixelsOf(after)])
  const width = Math.max(old.width, now.width)
  const height = Math.max(old.height, now.height)
  const marked = Buffer.alloc(width * height * 3)
  let anyChanged = false
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const at = (y * width + x) * 3
      const pixel = pixelAt(now, x, y)
      if (pixel === null || pixel !== pixelAt(old, x, y)) {
        anyChanged = true
        marked.set(RED, at)
        continue
      }
      for (const c of RED.keys()) {
        marked[at + c] = 255 - (255 - ((pixel >>> (8 * c)) & 255)) / 4
      }
    }
  }
  if (!anyChanged) return null
  return sharp(marked, { raw: { width, height, channels: 3 } })
    .png()
    .toBuffer()
}

/** Sorts the cards of two drawings by what became of each. */
export async function compareCards(
  before: Cards,
  after: Cards
): Promise<ComparedCards> {
  const found: ComparedCards = {
    same: [],
    changed: [],
    onlyBefore: [...before.keys()].filter((name) => !after.has(name)),
    onlyAfter: [...after.keys()].filter((name) => !before.has(name)),
  }
  for (const [name, now] of after) {
    const old = before.get(name)
    if (old === undefined) continue
    const marked = await markChanges(old, now)
    if (marked === null) found.same.push(name)
    else found.changed.push({ name, before: old, after: now, marked })
  }
  return found
}
