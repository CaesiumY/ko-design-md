// The hex colours in the research document's colour and component sections that
// the draft does not have: the reviewer judges each one, so a value lost between
// the two is seen before the preview.
//
// Known limits. A colour the draft has anywhere counts as carried, so a common
// one (white) left out of one component is not listed. A code fence that is never
// closed runs to the end of the document, as in Markdown, so no heading after it
// is read, nor is an indented heading.
// A reference number of three, four, six or eight digits (`#762`) is also a
// well-formed hex (`#333`), so it is listed, and one in the draft counts as a
// colour it has; the reviewer passes over the listed one.

import { deltaE, parseOklch } from "../../../../../src/lib/oklch-convert"
import { colourRows } from "./table"

const SECTIONS = ["## Color tokens", "## Components"]

// Takes in a last digit of the table's lightness or chroma. A vivid colour whose
// hue is half a degree off is listed though the draft has it; the wider
// `DELTA_E_TOLERANCE` would take a neighbouring grey for the colour.
const ROUNDING = 0.0015
const ALPHA_ROUNDING = 0.005

interface ResearchItem {
  /** The research document's `## ` heading it stands under. */
  section: string
  /** Where its text starts in the research document, from 1. */
  line: number
  /** Its bold name, a table row's first cell, or the text itself. */
  item: string
  text: string
}

export interface OmittedItem extends ResearchItem {
  /** Its colours the draft has nowhere, as `colourRows` spells them. */
  colours: Array<string>
}

const colourOf = (oklch: string) => {
  const read = parseOklch(oklch)
  return read === null ? [] : [read]
}

/**
 * The items of the research document's colour and component sections with a
 * hex colour the draft writes nowhere, in hex, OKLCH or another notation the
 * colour table reads. Throws when the document lacks one of the sections.
 */
export function omittedColours(
  research: string,
  draft: string
): Array<OmittedItem> {
  const carried = colourRows(draft).flatMap(([, oklch]) => colourOf(oklch))
  // An opacity the research gives in words is not in its hex, so a hex without
  // one is carried at any opacity.
  const isCarried = (oklch: string) =>
    colourOf(oklch).some(({ lab, alpha }) =>
      carried.some(
        (own) =>
          deltaE(lab, own.lab) <= ROUNDING &&
          (alpha === null ||
            Math.abs(alpha - (own.alpha ?? 1)) <= ALPHA_ROUNDING)
      )
    )
  return itemsOf(research).flatMap((item) => {
    const colours = colourRows(item.text)
      .filter(
        ([written, oklch]) => written.startsWith("#") && !isCarried(oklch)
      )
      .map(([written]) => written)
    return colours.length === 0
      ? []
      : [{ ...item, colours: [...new Set(colours)] }]
  })
}

const FENCE = /^\s*(`{3,}(?!.*`)|~{3,})/
const BOLD_NAME = /^\s*(?:[-*+]|\d+[.)])\s+\*\*(.+?)\*\*/
const FIRST_CELL = /^\s*\|\s*((?:\\.|[^|\\])+?)\s*\|/

// An item is a list line with a bold name, with the lines indented under it, or
// a table row. A line that is part of neither is an item of its own, so no
// line of the two sections but their headings goes unread.
function itemsOf(research: string): Array<ResearchItem> {
  const items: Array<ResearchItem> = []
  const missing = new Set(SECTIONS)
  let section: string | null = null
  let fence: string | null = null
  let named: ResearchItem | null = null
  research.split(/\r?\n/).forEach((raw, i) => {
    const text = raw.trim()
    const mark = FENCE.exec(raw)?.[1]
    if (fence !== null) {
      if (mark?.startsWith(fence) && text === mark) fence = null
    } else if (mark !== undefined) {
      fence = mark
    } else if (/^##? /.test(raw)) {
      const heading = SECTIONS.find((start) =>
        new RegExp(`^${start}\\b`).test(raw)
      )
      if (heading !== undefined) missing.delete(heading)
      section = heading === undefined ? null : text
      named = null
      return
    }
    if (section === null || text === "") return
    const bold = BOLD_NAME.exec(raw)?.[1]
    if (named && bold === undefined && /^\s/.test(raw)) {
      named.text += `\n${text}`
      return
    }
    const cell = FIRST_CELL.exec(raw)?.[1]?.replaceAll("`", "")
    const item = { section, line: i + 1, item: bold ?? cell ?? text, text }
    named = bold === undefined ? null : item
    items.push(item)
  })
  if (missing.size > 0)
    throw new Error(
      `the research document has no ${[...missing].join(" or ")} section`
    )
  return items
}
