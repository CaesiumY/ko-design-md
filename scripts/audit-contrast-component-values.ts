// The page-side half of the component value table: what the page the sweep has
// open drew for every element marked with a component name, and for what is
// inside it. `src/lib/component-values.ts` folds the readings of the screens
// into the table.
//
// Functions that run inside the page, so — like the collector — they cannot
// import and must not close over anything outside themselves.

import type { ComponentElement } from "../src/lib/component-values"

/**
 * Numbers the marked elements before a theme is set. The dark theme can put
 * elements in and take others out, so an element's place among its siblings
 * does not name the same element in both themes; the number does.
 */
export function numberComponentElements(attribute: string): void {
  document
    .querySelectorAll(`[${attribute}], [${attribute}] *`)
    .forEach((el, n) => Object.assign(el, { componentElementNumber: n }))
}

export function readComponentValues(names: {
  attribute: string
  outer: string
}): Array<ComponentElement> {
  const px = (n: number): string => `${Math.round(n * 10) / 10}px`

  // Written once when the four sides agree, as the padding shorthand does.
  const perSide = (values: Array<string>): string => {
    const different = [...new Set(values)]
    return (different.length === 1 ? different : values).join(" / ")
  }

  const nameOf = (el: Element): string => {
    // Not `className`, which is an SVGAnimatedString on an SVG element.
    const classes = (el.getAttribute("class") ?? "").trim().split(/\s+/)
    return [el.tagName.toLowerCase(), ...classes.slice(0, 2)]
      .filter((part) => part !== "")
      .join(".")
  }

  // An element the theme put in has no number, and is known by its place.
  const keyOf = (el: Element): string => {
    const { componentElementNumber: n } = el as {
      componentElementNumber?: number
    }
    if (n !== undefined) return `${n}`
    const steps: Array<number> = []
    for (let at = el; at.parentElement !== null; at = at.parentElement) {
      steps.unshift(Array.from(at.parentElement.children).indexOf(at))
    }
    return `added ${steps.join("/")}`
  }

  const valuesOf = (el: Element): ComponentElement["values"] => {
    const style = getComputedStyle(el)
    const box = el.getBoundingClientRect()
    return {
      width: px(box.width),
      height: px(box.height),
      padding: style.padding,
      radius: style.borderRadius,
      border: perSide(
        ["top", "right", "bottom", "left"].map(
          (side) =>
            `${style.getPropertyValue(`border-${side}-width`)} ${style.getPropertyValue(`border-${side}-style`)}`
        )
      ),
      fontSize: style.fontSize,
      lineHeight: style.lineHeight,
      fontWeight: style.fontWeight,
      color: style.color,
      background: style.backgroundColor,
    }
  }

  const elements: Array<ComponentElement> = []
  for (const mark of Array.from(
    document.querySelectorAll(`[${names.attribute}]`)
  )) {
    const component = mark.getAttribute(names.attribute) ?? ""
    const visit = (el: Element, depth: number): void => {
      if (el.getClientRects().length > 0 && el.tagName !== "BR") {
        elements.push({
          component,
          part: depth === 0 ? names.outer : nameOf(el),
          depth,
          key: keyOf(el),
          values: valuesOf(el),
        })
      }
      // A drawing's own shapes are no part the document gives values for.
      if (el.tagName.toLowerCase() === "svg") return
      for (const child of Array.from(el.children)) {
        if (!child.hasAttribute(names.attribute)) visit(child, depth + 1)
      }
    }
    visit(mark, 0)
  }
  return elements
}
