// Picks which file a logo <img> loads: the smallest lossless WebP copy at least
// 3x the drawn size when one exists, else the original. The original address and the DESIGN.md
// `logo` field never change; copies are derived, git-ignored files under
// /logos/w{width}/ written by `pnpm logos:build` (ADR 0006).

/** Copy widths, ascending: 3x the home mark (24px) and 3x the detail mark (80px). */
export const LOGO_COPY_WIDTHS = [72, 240] as const
export type LogoCopyWidth = (typeof LOGO_COPY_WIDTHS)[number]

/** Which raster originals have a copy, per width. SVGs and larger copies have none. */
export type LogoCopies = Readonly<Record<LogoCopyWidth, ReadonlyArray<string>>>

/** A manifest with no copies at any width; build and check code fills it per width. */
export function emptyLogoCopies(): Record<LogoCopyWidth, Array<string>> {
  const out = {} as Record<LogoCopyWidth, Array<string>>
  for (const w of LOGO_COPY_WIDTHS) out[w] = []
  return out
}

const COPY_SOURCE = /\.(?:png|webp)$/
const LOCAL_COPY_SOURCE = /^\/logos\/([^/?#]+\.(?:png|webp))$/

/** Whether a catalog logo file (`toss.webp`, `greeting.svg`) gets display copies. */
export function hasLogoCopySource(fileName: string): boolean {
  return COPY_SOURCE.test(fileName)
}

/** The copy's file name inside a width folder: always WebP. */
export function logoCopyName(fileName: string): string {
  return fileName.replace(COPY_SOURCE, ".webp")
}

/** The copy's site path for an original file name such as `toss.webp`. */
export function logoCopyPath(fileName: string, width: LogoCopyWidth): string {
  return `/logos/w${width}/${logoCopyName(fileName)}`
}

export function pickLogoSrc(
  src: string | undefined,
  size: number,
  copies: LogoCopies
): string | undefined {
  const fileName = src?.match(LOCAL_COPY_SOURCE)?.[1]
  if (!src || !fileName) return src
  const width = LOGO_COPY_WIDTHS.find((w) => w >= size * 3)
  if (width === undefined || !copies[width].includes(fileName)) return src
  return logoCopyPath(fileName, width)
}
