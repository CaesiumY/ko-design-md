// The page-side half of the component value table: what the page the sweep has
// open drew for every element marked with a component name, and for what is
// inside it. `src/lib/component-values.ts` folds the readings of the screens
// into the table.
//
// Functions that run inside the page, so — like the collector — they cannot
// import and must not close over anything outside themselves.

import type { ComponentElement } from "../src/lib/component-values"

/**
 * Names the elements of a page with a mark before a theme is set. The dark
 * theme can put elements in and take others out, so an element's place among
 * its siblings does not name the same element in both themes.
 *
 * The runtime leaves a comment where each dark variant goes, and a swap's
 * comment stands right after its light half, so the half is kept on it.
 */
export function numberElements(attribute: string): void {
  if (document.querySelector(`[${attribute}]`) === null) return
  document
    .querySelectorAll("*")
    .forEach((el, n) => Object.assign(el, { elementNumber: n }))
  const comments = document.createTreeWalker(document, NodeFilter.SHOW_COMMENT)
  while (comments.nextNode() !== null) {
    const anchor = comments.currentNode as Comment
    if (anchor.data !== "theme-dark:swap") continue
    let light = anchor.previousSibling
    while (
      light !== null &&
      (light instanceof Comment ||
        (light instanceof Text && light.data.trim() === ""))
    ) {
      light = light.previousSibling
    }
    if (light instanceof Element) Object.assign(anchor, { lightHalf: light })
  }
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

  const numberOf = (el: Node): number | undefined =>
    (el as { elementNumber?: number }).elementNumber

  // The dark half of a swap takes the number of the light half it stands for,
  // and so do its descendants as far down as the two are built alike.
  const standIn = (dark: Element, light: Element): void => {
    Object.assign(dark, { elementNumber: numberOf(light) })
    const lights = Array.from(light.children)
    const darks = Array.from(dark.children)
    const built = (els: Array<Element>): string =>
      els.map((el) => `${el.tagName} ${el.getAttribute("class") ?? ""}`).join()
    if (built(darks) !== built(lights)) return
    lights.forEach((half, i) => {
      const child = darks[i]
      if (child !== undefined) standIn(child, half)
    })
  }
  const alike = (a: Element, b: Element): boolean =>
    a.tagName === b.tagName &&
    (a.classList.length === 0
      ? b.classList.length === 0
      : Array.from(a.classList).some((name) => b.classList.contains(name)))
  const standIns = new Map<Element, Array<Element>>()
  const comments = document.createTreeWalker(document, NodeFilter.SHOW_COMMENT)
  while (comments.nextNode() !== null) {
    const anchor = comments.currentNode
    const { lightHalf } = anchor as { lightHalf?: Element }
    if (lightHalf === undefined || lightHalf.isConnected) continue
    // What this swap put in ends at its comment and starts after the variant
    // before it, or after an element both themes have.
    const put = standIns.get(lightHalf) ?? []
    standIns.set(lightHalf, put)
    for (
      let at = anchor.previousSibling;
      at !== null && numberOf(at) === undefined;
      at = at.previousSibling
    ) {
      if (at instanceof Comment && at.data.startsWith("theme-dark:")) break
      if (at instanceof Element && alike(at, lightHalf)) put.push(at)
    }
  }
  // With two that could be the one, neither is taken.
  standIns.forEach(([dark, other], light) => {
    if (dark !== undefined && other === undefined) standIn(dark, light)
  })

  // An element of the dark theme that stands for no light one has no number, and
  // is known by place.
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
