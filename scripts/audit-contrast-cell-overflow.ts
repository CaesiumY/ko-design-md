// The page-side half of the cell-overflow check: which parts of the document
// the sweep has open leave their cell. `src/lib/cell-overflow.ts` folds the
// readings, and `src/lib/staged-contrast-report.ts` turns them into items.
//
// A function that runs inside the page, so — like the collector — it cannot
// import and must not close over anything outside itself.
//
// It compares element boxes. A shadow or an outline is not part of one, so it
// never counts, and neither does text that spills out of its own box. A box
// parked far off the left to hide it does count: being cut off or scrolled is
// the one exception.

import type { CellReading } from "../src/lib/cell-overflow"

export function readCellOverflow(): CellReading {
  const TOLERANCE_PX = 1

  // Whether this box is what an absolute or fixed descendant is placed in even
  // though it is not positioned itself.
  const holdsPositioned = (s: CSSStyleDeclaration): boolean =>
    [s.transform, s.translate, s.rotate, s.scale, s.perspective, s.filter].some(
      (value) => value !== "none"
    ) || /paint|layout|strict|content/.test(s.contain)

  // Whatever sits between the element and the cell, the cell included, may cut
  // the part off or put it behind a scroll, and then nobody sees it leave. Such
  // a box does neither to a positioned part placed in a box further out, so the
  // walk passes over the boxes that do not hold it.
  const isContained = (el: Element, cell: Element): boolean => {
    let { position } = getComputedStyle(el)
    for (let p = el.parentElement; p !== null; p = p.parentElement) {
      const style = getComputedStyle(p)
      const holds =
        (position !== "absolute" && position !== "fixed") ||
        (position === "absolute" && style.position !== "static") ||
        holdsPositioned(style)
      if (holds) {
        if (["hidden", "clip", "auto", "scroll"].includes(style.overflowX)) {
          return true
        }
        position = style.position
      }
      if (p === cell) return false
    }
    return false
  }

  const nameOf = (el: Element): string => {
    // Not `className`, which is an SVGAnimatedString on an SVG element.
    const classes = (el.getAttribute("class") ?? "").trim().split(/\s+/)
    return [el.tagName.toLowerCase(), ...classes.slice(0, 2)]
      .filter((part) => part !== "")
      .join(".")
  }

  const cells = Array.from(document.querySelectorAll("div.pv-cell"))
  const overflows: CellReading["overflows"] = []
  for (const cell of cells) {
    const box = cell.getBoundingClientRect()
    const label = (cell.querySelector("p.pv-label")?.textContent ?? "")
      .trim()
      .replace(/\s+/g, " ")
    // The furthest on each side. A parent comes before its children, so when
    // both reach as far the parent is the one named.
    const furthest = {
      left: { px: TOLERANCE_PX, element: "" },
      right: { px: TOLERANCE_PX, element: "" },
    }
    for (const el of Array.from(cell.querySelectorAll("*"))) {
      const rect = el.getBoundingClientRect()
      // Not rendered, so its box sits at the page's origin.
      if (el.getClientRects().length === 0) continue
      const past = {
        left: box.left - rect.left,
        right: rect.right - box.right,
      }
      for (const side of ["left", "right"] as const) {
        if (past[side] > furthest[side].px && !isContained(el, cell)) {
          furthest[side] = { px: past[side], element: nameOf(el) }
        }
      }
    }
    for (const side of ["left", "right"] as const) {
      const { px, element } = furthest[side]
      if (element === "") continue
      overflows.push({ label, element, side, px: Math.round(px * 10) / 10 })
    }
  }
  return { cells: cells.length, overflows }
}
