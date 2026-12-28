import { startTagsOf } from "./html-walk"
import { firstFew } from "./preview-standard"
import { stripCssComments, styleContent } from "./preview-validator-css"
import { decodeQuoteEntities } from "./preview-validator-fonts"
import { block } from "./preview-validator-issue"
import type { ValidationIssue } from "./draft-validator"

// The names Figma's SVG export gives (`paint0_linear_1_88`, `clip0_12_34`,
// `path-1-inside-1_12_34`) and the numbered ones Illustrator's Save As gives
// (`SVGID_1_`, `XMLID_1_`), from the first character on, so a name with the
// drawing's own in front passes. Without the node numbers only the `paint` and
// `filter` forms are read: `clip0` or `image1` may be a name someone chose. So
// may `linear-gradient`, `clip-path-2` or `Layer_1`, which Illustrator's Export
// As gives: they pass, as do the names of other tools.
const DESIGN_TOOL_ID =
  /^(?:(?:paint\d+_(?:linear|radial|angular|diamond)|filter\d+_[a-z]+)(?:(?:_\d+){2,})?|(?:clip|mask|pattern|image)\d+(?:_[a-z]+)?(?:_\d+){2,}|path-\d+-(?:inside|outside)-\d+(?:_\d+){2,}|(?:SVG|XML)ID_\d+_)$/

// The attributes where a `url(#…)` is a reference. In `alt` or `title` it is
// text.
const URL_ATTRS = [
  "style",
  "fill",
  "stroke",
  "clip-path",
  "mask",
  "filter",
  "marker",
  "marker-start",
  "marker-mid",
  "marker-end",
]
// The last two arms: a string outside `url(…)` is text (`content`), and is
// passed over whole.
const URL_REFERENCE =
  /url\(\s*(?:"#((?:\\.|[^"\\])+)"|'#((?:\\.|[^'\\])+)'|#((?:\\.|[^"')\\])+))\s*\)|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/gi

/**
 * The ids of the elements one theme's screen holds, in order, repeats included.
 * A `<template>` inside an `<svg>` is a live element to a browser and is left
 * out here like any other: its ids are not judged, and a reference to one is
 * blocked. Move what it holds out of it.
 */
function idsOf(html: string): Array<string> {
  return startTagsOf(html)
    .filter((t) => !t.inTemplate)
    .map((t) => decodeQuoteEntities(t.attrs.get("id") ?? ""))
    .filter((id) => id !== "")
}

/** A browser looks for the fragment as written, then percent-decoded. */
function percentDecoded(id: string): string {
  try {
    return decodeURIComponent(id)
  } catch {
    return id
  }
}

function urlIds(css: string): Array<string> {
  return [...stripCssComments(css).matchAll(URL_REFERENCE)]
    .map((m) =>
      (m[1] ?? m[2] ?? m[3] ?? "").trim().replace(/\\([^0-9a-f])/gi, "$1")
    )
    .filter((id) => id !== "")
}

const calledBySheets = (html: string): Array<string> =>
  urlIds(styleContent(html))

function calledByMarkup(html: string): Array<string> {
  return startTagsOf(html)
    .filter((t) => !t.inTemplate)
    .flatMap(({ tag, attrs }) => {
      const painted = URL_ATTRS.flatMap((attr) =>
        urlIds(decodeQuoteEntities(attrs.get(attr) ?? ""))
      )
      if (tag !== "use") return painted
      const href = decodeQuoteEntities(
        attrs.get("href") ?? attrs.get("xlink:href") ?? ""
      ).trim()
      return /^#./.test(href) ? [...painted, href.slice(1)] : painted
    })
}

/**
 * The ids the two screens call and do not hold. Read: `url(#…)` in
 * `URL_ATTRS` and in the sheets, and the `href` of a `<use>`. An
 * `<a href="#…">` is a link, not a drawing. The other elements that call an id
 * by `href` (a gradient, `<textPath>`) and an id spelled with a CSS hex escape
 * are not read right: the first are passed, the second is blocked. A `<use>`
 * with no id to look for (no `href`, an empty one, `#`) calls none and passes
 * here; `readReferenceFaults` reports it when two previews are compared.
 *
 * The light half carries the page sheet and the dark half the dark sheet
 * alone. The page sheet paints both screens, so an id it calls may be on
 * either: one that only the other theme's screen lacks is not seen. A preview
 * passed as two files is read the same way, though its light file paints the
 * light screen alone.
 */
function missingIds(lightRaw: string, darkRaw: string): Array<string> {
  const light = new Set(idsOf(lightRaw))
  const dark = new Set(idsOf(darkRaw))
  const either = new Set([...light, ...dark])
  const lacking = (called: Array<string>, held: ReadonlySet<string>) =>
    called.filter((id) => !held.has(id) && !held.has(percentDecoded(id)))
  return [
    ...lacking(calledBySheets(lightRaw), either),
    ...lacking(calledBySheets(darkRaw), dark),
    ...lacking(calledByMarkup(lightRaw), light),
    ...lacking(calledByMarkup(darkRaw), dark),
  ]
}

export function checkIds(
  name: string,
  lightRaw: string,
  darkRaw: string,
  issues: Array<ValidationIssue>
): void {
  const screens = [lightRaw, darkRaw].map(idsOf)
  const original = [...new Set(screens.flat())].filter((id) =>
    DESIGN_TOOL_ID.test(id)
  )
  if (original.length > 0) {
    issues.push(
      block(
        "id-from-design-tool",
        name,
        `${name} keeps ${original.length} id(s) as a design tool wrote them: ${firstFew(original)}. ` +
          "Another drawing of the same set brings the same names, and a reference then finds the first one on the page only. " +
          "Put the drawing's name in front (clip0_12_34 → rocket-clip0_12_34), and change the references to it too (url(#…), href)."
      )
    )
  }
  const twice = [
    ...new Set(
      screens.flatMap((ids) => ids.filter((id, i) => ids.indexOf(id) !== i))
    ),
  ]
  if (twice.length > 0) {
    issues.push(
      block(
        "id-duplicated",
        name,
        `${name} writes ${twice.length} id(s) on more than one element of the same theme's screen: ${firstFew(twice)}. ` +
          "A reference finds the first one only, so a second drawing that calls it gets the first one's gradient, clip or symbol. " +
          "Give each its own name, with the drawing's name in front, and change the references to it too (url(#…), href)."
      )
    )
  }
  const missing = [...new Set(missingIds(lightRaw, darkRaw))]
  if (missing.length > 0) {
    issues.push(
      block(
        "id-reference-broken",
        name,
        `${name} calls ${missing.length} id(s) that no element of the same theme's screen has: ${firstFew(missing)}. ` +
          "The drawing comes out without the gradient, clip or symbol it calls, with no error. " +
          "Write the name the id has now, bring over the gradient, clip or symbol it names, or paint the shape with a plain colour."
      )
    )
  }
}
