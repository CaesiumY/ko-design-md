// Which ancestor cuts an element off by its overflow or paint containment, and
// which one an element is placed in, as far as one computed style tells. The
// board render, the contrast collector and the cell-overflow check each walk
// the ancestors their own way and ask these rules at each step.
//
// `evaluateWithClipRules` ships the rules to the page as source text, so
// `clipRules` is self-contained.
//
// Misread, against what Chromium does: a motion path (`offset-path`, and
// `will-change` naming it) places boxes and is not counted; an inline element
// is counted by properties that place nothing on one (all but the filters);
// and so is one with `display: contents`, which has no box to place in.

/** What the rules read of a computed style. */
type Style = Pick<CSSStyleDeclaration, "getPropertyValue">

export interface ClipRules {
  /**
   * Whether an element cuts what its descendants paint to its padding box by
   * paint containment.
   */
  containsPaint: (style: Style) => boolean
  /** Whether an element cuts or scrolls what overflows it, on either axis. */
  cutsOverflow: (style: Style) => boolean
  /**
   * Whether an ancestor with this style is what a box of `position` is placed
   * in, when no nearer one is.
   */
  placesBox: (style: Style, position: string) => boolean
}

export interface ClipOptions {
  /**
   * Also take two things to place absolute and fixed boxes that Chromium does
   * not place them by: `container-type: size` and `inline-size`, and
   * `will-change` naming a property that only holds the name of one that
   * counts (`transform-origin`).
   */
  loose?: boolean
}

export function clipRules(options: ClipOptions = {}): ClipRules {
  // An empty value is a property this browser does not know.
  const sets = (style: Style, name: string, initial: string): boolean =>
    !["", initial].includes(style.getPropertyValue(name))

  const containsPaint = (style: Style): boolean =>
    sets(style, "content-visibility", "visible") ||
    /\b(paint|strict|content)\b/.test(style.getPropertyValue("contain"))

  const cutsOverflow = (style: Style): boolean =>
    sets(style, "overflow-x", "visible") || sets(style, "overflow-y", "visible")

  const CAPTURING = [
    "transform",
    "translate",
    "rotate",
    "scale",
    "filter",
    "backdrop-filter",
    "perspective",
  ]

  const willCapture = (style: Style): boolean =>
    style
      .getPropertyValue("will-change")
      .split(",")
      .map((name) => name.trim().replace(/^-webkit-/, ""))
      .some((name) =>
        [...CAPTURING, "transform-style", "contain"].some((capturing) =>
          options.loose === true ? name.includes(capturing) : name === capturing
        )
      )

  // Whether an element that is not positioned places absolute and fixed boxes.
  const holdsPositioned = (style: Style): boolean =>
    CAPTURING.some((name) => sets(style, name, "none")) ||
    style.getPropertyValue("transform-style") === "preserve-3d" ||
    containsPaint(style) ||
    /\blayout\b/.test(style.getPropertyValue("contain")) ||
    willCapture(style) ||
    (options.loose === true &&
      /^(size|inline-size)$/.test(style.getPropertyValue("container-type")))

  const placesBox = (style: Style, position: string): boolean =>
    (position !== "absolute" && position !== "fixed") ||
    (position === "absolute" && sets(style, "position", "static")) ||
    holdsPositioned(style)

  return { containsPaint, cutsOverflow, placesBox }
}

/**
 * Runs `read`, a self-contained function, inside the page with the rules as
 * its argument. `page.evaluate` ships one function and nothing it imports, so
 * the two go as one piece of source text.
 */
export function evaluateWithClipRules<T>(
  page: { evaluate: <TResult>(source: string) => Promise<TResult> },
  read: (rules: ClipRules) => T,
  options: ClipOptions = {}
): Promise<T> {
  return page.evaluate<T>(
    `(${read.toString()})((${clipRules.toString()})(${JSON.stringify(options)}))`
  )
}
