// How Stage 9a3 cuts a staged preview into the pictures the preview reviewer
// looks at: which part of the page each one shows, and what each file is
// called. scripts/staged-preview-pictures.ts takes them.

import type { Theme } from "./contrast-report"

export interface PictureSize {
  /** The most of the page one picture shows, in CSS px. */
  height: number
  /**
   * How much of a picture the next one repeats, so a line of text cut at one
   * edge is whole in the other.
   */
  overlap: number
}

/**
 * The widths photographed: a phone, and a desktop with every column open.
 *
 * The heights keep a picture small enough that a model reads it close to full
 * size; a taller one would be scaled down until small text is unreadable.
 */
export const PICTURE_SIZES: ReadonlyMap<number, PictureSize> = new Map([
  [375, { height: 1400, overlap: 80 }],
  [1440, { height: 1000, overlap: 80 }],
])

export interface PictureSlice {
  y: number
  height: number
}

export function pictureSlices(
  pageHeight: number,
  { height, overlap }: PictureSize
): Array<PictureSlice> {
  const slices: Array<PictureSlice> = []
  let shown = 0
  while (shown < pageHeight) {
    const y = shown === 0 ? 0 : shown - overlap
    slices.push({ y, height: Math.min(height, pageHeight - y) })
    shown = y + height
  }
  return slices
}

/** `n` counts from 1, top to bottom. */
export function pictureFile(theme: Theme, width: number, n: number): string {
  return `${theme}-${width}-${String(n).padStart(2, "0")}.png`
}

/** Whether a file is one this stage wrote, and so may delete before a rerun. */
export function isPictureFile(name: string): boolean {
  return /^(?:light|dark)-\d+-\d{2,}\.png$/.test(name)
}

/**
 * Told apart by which key is present, as the report's `render` is: a run that
 * took no picture must not read as one whose pictures showed nothing wrong.
 */
export type PicturesResult =
  | {
      /** Absolute paths, in the order to read them. */
      files: Array<string>
      /** Hosts a font or other file did not come from, so text may be drawn in a fallback. */
      notLoaded: Array<string>
    }
  | { skipped: { reason: string } }

export const NO_PICTURES = "no picture folder was given"
