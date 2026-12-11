import manifest from "./logo-copies.json"

// Picks which file a logo <img> loads: a lossless WebP copy at 3x the drawn
// size when one exists, else the original (ADR 0006: the original address and
// the DESIGN.md `logo` field never change; copies are derived files under
// /logos/w{width}/, made by `pnpm logos:build`, held to the originals by
// `pnpm logos:check`).

/** Copy widths: 3x the home mark (24px) and 3x the detail mark (80px). */
export const LOGO_COPY_WIDTHS = [72, 240] as const
export type LogoCopyWidth = (typeof LOGO_COPY_WIDTHS)[number]

/** Which PNG originals have a copy, per width. SVGs and larger copies have none. */
export type LogoCopies = Readonly<Record<LogoCopyWidth, ReadonlyArray<string>>>

/** A manifest with no copies at any width; build and check code fills it per width. */
export function emptyLogoCopies(): Record<LogoCopyWidth, Array<string>> {
  const out = {} as Record<LogoCopyWidth, Array<string>>
  for (const w of LOGO_COPY_WIDTHS) out[w] = []
  return out
}

const LOCAL_PNG = /^\/logos\/([^/?#]+\.png)$/

/** The copy's site path for an original file name such as `toss.png`. */
export function logoCopyPath(fileName: string, width: LogoCopyWidth): string {
  return `/logos/w${width}/${fileName.replace(/\.png$/, ".webp")}`
}

export function pickLogoSrc(
  src: string | undefined,
  size: number,
  copies: LogoCopies = manifest
): string | undefined {
  const fileName = src?.match(LOCAL_PNG)?.[1]
  if (!src || !fileName) return src
  const width = LOGO_COPY_WIDTHS.find((w) => w >= size * 3)
  if (width === undefined || !copies[width].includes(fileName)) return src
  return logoCopyPath(fileName, width)
}
