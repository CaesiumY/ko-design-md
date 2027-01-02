// Putting the pictures `scripts/compare-preview.ts` takes and the cards
// `scripts/compare-og.ts` draws side by side.

import sharp from "sharp"
import type { OverlayOptions } from "sharp"

export interface Picture {
  png: Buffer
  width: number
  height: number
}

const GAP = 24
const LABEL_HEIGHT = 64
const BACKGROUND = "#8a8f98"

/** A PNG with its size read from it. */
export async function sizedPicture(png: Buffer): Promise<Picture> {
  const { width, height } = await sharp(png).metadata()
  return { png, width, height }
}

async function onCanvas(
  width: number,
  height: number,
  parts: Array<OverlayOptions>
): Promise<Picture> {
  const png = await sharp({
    create: { width, height, channels: 3, background: BACKGROUND },
  })
    .composite(parts)
    .png()
    .toBuffer()
  return { png, width, height }
}

/** Whether every pixel is the same colour: a page that drew nothing. */
export async function isBlank({ png }: Picture): Promise<boolean> {
  const { channels } = await sharp(png).removeAlpha().stats()
  return channels.every(({ min, max }) => min === max)
}

/** The pieces of one tall page, joined back into one picture. */
export async function joinPieces(
  pieces: ReadonlyArray<Buffer>
): Promise<Picture> {
  const sized = await Promise.all(pieces.map(sizedPicture))
  return stack(sized, 0)
}

/** Pictures under one another, left-aligned. */
export async function stack(
  pictures: ReadonlyArray<Picture>,
  gap = GAP
): Promise<Picture> {
  let top = 0
  const parts = pictures.map(({ png, height }) => {
    const part = { input: png, left: 0, top }
    top += height + gap
    return part
  })
  return onCanvas(
    Math.max(...pictures.map(({ width }) => width)),
    top - gap,
    parts
  )
}

/** Pictures next to one another, top-aligned, each under its label. */
export async function sideBySide(
  columns: ReadonlyArray<{ label: string; picture: Picture }>
): Promise<Picture> {
  let left = 0
  const parts = columns.flatMap(({ label, picture }) => {
    const at = left
    left += picture.width + GAP
    return [
      { input: labelSvg(label, picture.width), left: at, top: 0 },
      { input: picture.png, left: at, top: LABEL_HEIGHT },
    ]
  })
  return onCanvas(
    left - GAP,
    LABEL_HEIGHT + Math.max(...columns.map(({ picture }) => picture.height)),
    parts
  )
}

/** Pictures in one row, each at half its size. */
export async function halfSizeRow(
  pictures: ReadonlyArray<Picture>
): Promise<Picture> {
  const halves = await Promise.all(
    pictures.map(async ({ png, width }) =>
      sizedPicture(
        await sharp(png)
          .resize({ width: Math.round(width / 2) })
          .png()
          .toBuffer()
      )
    )
  )
  let left = 0
  const parts = halves.map(({ png, width }) => {
    const part = { input: png, left, top: 0 }
    left += width + GAP
    return part
  })
  return onCanvas(
    left - GAP,
    Math.max(...halves.map(({ height }) => height)),
    parts
  )
}

/** The same picture in a palette, for a file small enough to attach. */
export async function smallFile({ png }: Picture): Promise<Buffer> {
  return sharp(png).png({ palette: true }).toBuffer()
}

/** Stands where one side has nothing to show. */
export async function nothingHere(width: number): Promise<Picture> {
  return onCanvas(width, LABEL_HEIGHT, [
    { input: labelSvg("not here", width), left: 0, top: 0 },
  ])
}

function labelSvg(label: string, width: number): Buffer {
  // A narrow crop still has to hold its label.
  const size = Math.min(36, Math.floor((width * 1.6) / label.length))
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${LABEL_HEIGHT}">` +
      `<text x="0" y="44" font-family="sans-serif" font-size="${size}" fill="#fff">${label}</text></svg>`
  )
}
