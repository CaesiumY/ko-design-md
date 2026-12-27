// The colours the research document has and the draft does not: the reviewer
// judges each one, so a value lost between the two is seen before the preview.
//
// Known limits. Only a colour written as hex in the research is read. A colour
// the draft has anywhere counts as carried, so a common one (white) left out of
// one component is not listed.

import { markdownSection } from "../../../../../src/lib/markdown-section"
import { deltaE, parseOklch } from "../../../../../src/lib/oklch-convert"
import { colourRows } from "./table"

const SECTIONS = ["## Color tokens", "## Components"]

// The draft copies the colour table's rounded numbers, so the two agree up to
// the last digit. The shared `DELTA_E_TOLERANCE` is wider than the step between
// neighbouring greys and would take one for the other.
const ROUNDING = 0.0015
const ALPHA_ROUNDING = 0.005

export interface OmittedItem {
  /** The research document's `## ` heading it stands under. */
  section: string
  /** Where its text starts in the research document, from 1. */
  line: number
  /** Its bold name, a table row's first cell, or the text itself. */
  item: string
  text: string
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
  return SECTIONS.flatMap((heading) =>
    itemsOf(research, heading).flatMap((item) => {
      const colours = colourRows(item.text)
        .filter(
          ([written, oklch]) => written.startsWith("#") && !isCarried(oklch)
        )
        .map(([written]) => written)
      return colours.length === 0
        ? []
        : [{ ...item, colours: [...new Set(colours)] }]
    })
  )
}

const BOLD_NAME = /^\s*(?:[-*+]|\d+[.)])\s+\*\*(.+?)\*\*/
const FIRST_CELL = /^\s*\|\s*([^|]+?)\s*\|/

// An item is a list line with a bold name, with the lines indented under it, or
// a table row. A line that is part of neither is an item of its own, so no
// colour of the section goes unread.
function itemsOf(
  research: string,
  heading: string
): Array<Omit<OmittedItem, "colours">> {
  const cut = markdownSection(research, heading)
  const first = research.slice(0, research.indexOf(cut)).split("\n").length
  const [section = heading, ...lines] = cut
    .split("\n")
    .map((line) => line.trimEnd())
  const items: Array<Omit<OmittedItem, "colours">> = []
  let named: Omit<OmittedItem, "colours"> | null = null
  lines.forEach((raw, i) => {
    const text = raw.trim()
    if (text === "") return
    const bold = BOLD_NAME.exec(raw)?.[1]
    if (named && bold === undefined && /^\s/.test(raw)) {
      named.text += `\n${text}`
      return
    }
    const cell = FIRST_CELL.exec(raw)?.[1]?.replaceAll("`", "")
    const item = {
      section,
      line: first + i + 1,
      item: bold ?? cell ?? text,
      text,
    }
    named = bold === undefined ? null : item
    items.push(item)
  })
  return items
}
