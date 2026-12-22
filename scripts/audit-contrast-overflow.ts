// The page-side half of the horizontal-overflow check: whether the document the
// sweep has open is wider than its viewport, and which elements make it so.
// `src/lib/page-overflow.ts` turns a reading into the CI job's failure, and
// `src/lib/staged-contrast-report.ts` into the onboarding loop's item.
//
// A function that runs inside the page, so — like the collector — it cannot
// import and must not close over anything outside itself.
//
// It reads the document's `scrollWidth`, so a part that spills out of its own
// box without widening the page is not seen here. Text is as wide as the font the
// browser has: with outside requests blocked, the sweep's default, that is a
// fallback, so a page can overflow by a little here and fit with the brand face,
// or the other way round.

export interface OverflowReading {
  /** How far the document runs past the viewport. 0 when it fits. */
  overflowPx: number
  /**
   * The first elements that reach past the viewport's right edge, by tag and
   * first two classes.
   */
  culprits: Array<string>
}

export function readPageOverflow(): OverflowReading {
  // `scrollWidth` and `clientWidth` are rounded, so a page that fits can still
  // read one pixel wide.
  const TOLERANCE_PX = 1
  const MAX_CULPRITS = 6

  const root = document.documentElement
  const viewport = root.clientWidth
  const overflowPx = root.scrollWidth - viewport
  if (overflowPx <= TOLERANCE_PX) return { overflowPx: 0, culprits: [] }

  // A chip row or a carousel that scrolls on its own reports children past the
  // viewport edge without extending the document, so nothing inside a box that
  // clips or scrolls sideways is the cause.
  const isContained = (el: Element): boolean => {
    for (
      let p = el.parentElement;
      p !== null && p !== document.body;
      p = p.parentElement
    ) {
      const { overflowX } = getComputedStyle(p)
      if (["hidden", "clip", "auto", "scroll"].includes(overflowX)) return true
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

  const culprits: Array<string> = []
  for (const el of Array.from(document.querySelectorAll("body *"))) {
    // The right edge alone: a box parked off the left, such as a skip link,
    // does not make the page scroll.
    const { right } = el.getBoundingClientRect()
    // A fixed box past the right does not either, but is still named here when
    // something else widens the page.
    if (right <= viewport + TOLERANCE_PX || isContained(el)) continue
    culprits.push(nameOf(el))
    if (culprits.length === MAX_CULPRITS) break
  }
  return { overflowPx, culprits }
}
