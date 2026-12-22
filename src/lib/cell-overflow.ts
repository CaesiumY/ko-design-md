// A part of a preview that leaves its cell (`div.pv-cell`, the box the preview
// standard draws around each component), whether or not the page widens. What
// counts is in GLOSSARY.md 「칸 넘침」; the browser side is
// `scripts/audit-contrast-cell-overflow.ts`.
//
// Everything here is pure, so the contract can be tested where no browser is
// installed.

import type { Theme } from "./contrast-report"

/** What the page says about one side of one cell. */
export interface CellOverflowReading {
  /** The cell's own label text (`p.pv-label`). */
  label: string
  /** The element that goes furthest, by tag and first two classes. */
  element: string
  side: "left" | "right"
  px: number
}

/** One screen's reading. */
export interface CellReading {
  /** How many cells the page has. */
  cells: number
  overflows: Array<CellOverflowReading>
}

export interface CellScreen extends CellReading {
  slug: string
  theme: Theme
  width: number
}

/** One place a part left its cell. */
export interface CellOverflow extends CellOverflowReading {
  slug: string
  theme: Theme
  width: number
}

/**
 * Told apart by which key is present, as the report's `render` is: a preview
 * with no cell has no place to list either, and must not read as a clean one.
 */
export type CellResult =
  { places: Array<CellOverflow> } | { skipped: { reason: string } }

export const NO_CELLS = "the preview has no `div.pv-cell`"

export function foldCellReadings(
  screens: ReadonlyArray<CellScreen>
): CellResult {
  if (screens.every((s) => s.cells === 0)) {
    return { skipped: { reason: NO_CELLS } }
  }
  return {
    places: screens.flatMap(({ slug, theme, width, overflows }) =>
      overflows.map((o) => ({ slug, theme, width, ...o }))
    ),
  }
}
