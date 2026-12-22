// The page-side half of the component value table: what the page the sweep has
// open drew for every element marked with a component name, and for what is
// inside it. `src/lib/component-values.ts` folds the readings of the screens
// into the table.
//
// Functions that run inside the page, so — like the collector — they cannot
// import and must not close over anything outside themselves.

import type { ComponentElement } from "../src/lib/component-values"

/** What `numberElements` leaves on each element. */
interface Numbered {
  elementNumber?: number
  /** The children it had before a theme was set. */
  firstChildren?: Array<Element>
}

/**
 * Numbers the elements of a page with a mark before a theme is set. The dark
 * theme can put elements in and take others out, so an element's place among
 * its siblings does not name the same element in both themes.
 */
export function numberElements(attribute: string): void {
  if (document.querySelector(`[${attribute}]`) === null) return
  document.querySelectorAll("*").forEach((el, n) => {
    const numbered: Numbered = {
      elementNumber: n,
      firstChildren: Array.from(el.children),
    }
    Object.assign(el, numbered)
  })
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

  const numberOf = (el: Element | null): number | undefined =>
    (el as Numbered | null)?.elementNumber

  // The dark half of a swap takes the number of the light half it stands for,
  // and so do its descendants, place by place.
  const standIn = (dark: Element, light: Element): void => {
    Object.assign(dark, { elementNumber: numberOf(light) })
    const lights = Array.from(light.children)
    Array.from(dark.children).forEach((child, i) => {
      const half = lights[i]
      if (half?.tagName === child.tagName) standIn(child, half)
    })
  }
  const alike = (a: Element, b: Element): boolean =>
    a.tagName === b.tagName &&
    (a.classList.length === 0
      ? b.classList.length === 0
      : Array.from(a.classList).some((name) => b.classList.contains(name)))
  for (const parent of Array.from(document.querySelectorAll("*"))) {
    const { firstChildren = [] } = parent as Numbered
    firstChildren.forEach((light, i) => {
      if (light.isConnected) return
      // The dark half sits where the light one did: among the elements put in
      // after the sibling it followed.
      const before = firstChildren
        .slice(0, i)
        .filter((el) => el.isConnected)
        .at(-1)
      let at =
        before === undefined
          ? parent.firstElementChild
          : before.nextElementSibling
      while (at !== null && numberOf(at) === undefined && !alike(at, light)) {
        at = at.nextElementSibling
      }
      if (at !== null && numberOf(at) === undefined) standIn(at, light)
    })
  }

  // An element only the dark theme draws has no number, and is known by place.
  const keyOf = (el: Element): string => {
    const n = numberOf(el)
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
