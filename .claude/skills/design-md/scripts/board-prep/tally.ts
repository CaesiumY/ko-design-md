// Board prep, screen collection: the pure half. A browser hands over
// raw computed-style samples (`page.ts`); this module counts them into the
// record the collector writes. The record's shape is the one the kbstar
// reference inputs hold (`board-prep/fixtures/kbstar/collect/`), and its
// `collected` block is the shape the nol inputs hold on their own.
//
// Kept apart from the browser so the counting is testable without one, and so
// a later extractor that measures something other than a live URL (a local
// preview) can hand its samples to the same functions.

import { defined } from "../../../../../src/lib/defined"
import type { SheetRow } from "./sheets"

/** The counted kinds, in the order the record lists them. */
export const TALLY_KINDS = [
  "color",
  "bg",
  "border",
  "type",
  "font",
  "radius",
  "shadow",
  "trans",
] as const
export type TallyKind = (typeof TALLY_KINDS)[number]

/** How many lines each kind keeps, most frequent first. */
export const TALLY_LIMIT = 20
/** How many style groups each component role keeps. */
export const COMPONENT_LIMIT = 5
/** Example selectors are cut to this many characters. */
export const SELECTOR_MAX = 60

/**
 * Each component role and the selector that finds it, in matching order: an
 * element counts for the first role it matches (a nav link is not also a
 * link). The one list both halves read — `page.ts` hands it to the page to
 * find the elements, and the tally groups by the same names — so a role
 * cannot be counted here and never looked for there.
 */
export const COMPONENT_SELECTORS = [
  [
    "button",
    'button, [role="button"], input[type="button"], input[type="submit"]',
  ],
  [
    "input",
    'input:not([type="hidden"]):not([type="button"]):not([type="submit"]):not([type="checkbox"]):not([type="radio"]), textarea, select',
  ],
  ["heading", "h1, h2, h3, h4, h5, h6"],
  ["tab", '[role="tab"]'],
  ["nav", "nav a"],
  ["table", "th, td"],
  ["link", "a"],
] as const
export type ComponentRole = (typeof COMPONENT_SELECTORS)[number][0]
/** The component roles a page is sampled for, in the order the record lists them. */
export const COMPONENT_ROLES: ReadonlyArray<ComponentRole> =
  COMPONENT_SELECTORS.map(([role]) => role)

export interface BorderSide {
  color: string
  width: string
  style: string
}

/**
 * One visible element's computed style, as getComputedStyle returns it. A
 * field left out is not counted for that element.
 */
export interface ElementSample {
  /** `tag.class.class`, the element the line names as its example. */
  selector: string
  color?: string
  backgroundColor?: string
  /** Top, right, bottom, left. */
  border?: Array<BorderSide>
  type?: {
    size: string
    lineHeight: string
    weight: string
    letterSpacing: string
  }
  fontFamily?: string
  radius?: string
  shadow?: string
  transition?: { property: string; duration: string; timing: string }
}

export interface ComponentSample {
  role: string
  selector: string
  width: number
  height: number
  /** Top, right, bottom, left. */
  padding: [string, string, string, string]
  radius: string
  background: string
  backgroundImage: string
  color: string
  border: BorderSide
  font: { size: string; lineHeight: string; weight: string }
}

export interface ComponentGroup {
  count: number
  style: string
  example: string
  width: number
}

/** A custom property's value on the root, and the one its rule declares. */
export interface PropSample {
  computed: string
  declared: string
}

/** Everything the in-page function returns for one page at one width. */
export interface RawPage {
  url: string
  vw: number
  rootFontSize: string
  bodyFont: string
  bodyBg: string
  bodyColor: string
  props: Record<string, PropSample>
  elements: Array<ElementSample>
  components: Array<ComponentSample>
  scrollWidth: number
  scrollHeight: number
  bodyMinWidth: string
  viewportMeta: string | null
  loadedFonts: Array<string>
  /** Whether the page itself shows any text, and any picture. */
  shows: { text: boolean; picture: boolean }
}

const hex2 = (n: number) =>
  Math.round(n).toString(16).padStart(2, "0").toUpperCase()

/**
 * `rgb(90, 90, 90)` → `#5A5A5A`, `rgba(0, 0, 0, 0.15)` → `#000000@0.15`.
 * Anything else (a colour space the browser keeps as written) is returned
 * unchanged.
 */
export function normalizeColor(css: string): string {
  const match =
    /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/.exec(
      css.trim()
    )
  if (!match) return css.trim()
  const [, r, g, b] = match
  const a = match.at(4)
  const hex = `#${hex2(Number(r))}${hex2(Number(g))}${hex2(Number(b))}`
  if (a === undefined) return hex
  const alpha = a.endsWith("%") ? Number(a.slice(0, -1)) / 100 : Number(a)
  return alpha === 1 ? hex : `${hex}@${alpha}`
}

/** Every rgb()/rgba() inside a longer value, normalized in place. */
const normalizeColorsIn = (text: string) =>
  text.replace(/rgba?\([^)]*\)/g, (css) => normalizeColor(css))

// Only the default, `rgba(0, 0, 0, 0)`. Another colour at zero alpha is
// counted, because the reference inputs count it (nol's home at 1440 holds a
// `#FFFFFF@0` background row) and the tally gives their rows back as they are.
const isTransparent = (css: string) => normalizeColor(css) === "#000000@0"

const drawnSide = (sides: Array<BorderSide>) =>
  sides.find(
    (side) =>
      side.style !== "none" &&
      side.style !== "hidden" &&
      parseFloat(side.width) > 0
  )

/** Splits on commas that are not inside parentheses. */
function topLevelList(text: string): Array<string> {
  const parts: Array<string> = []
  let depth = 0
  let start = 0
  for (let i = 0; i < text.length; i++) {
    if (text[i] === "(") depth++
    else if (text[i] === ")") depth--
    else if (text[i] === "," && depth === 0) {
      parts.push(text.slice(start, i).trim())
      start = i + 1
    }
  }
  parts.push(text.slice(start).trim())
  return parts
}

/** The counted value of one kind for one element, or undefined to skip it. */
function valueOf(kind: TallyKind, sample: ElementSample): string | undefined {
  switch (kind) {
    case "color":
      return sample.color === undefined
        ? undefined
        : normalizeColor(sample.color)
    case "bg":
      return sample.backgroundColor === undefined ||
        isTransparent(sample.backgroundColor)
        ? undefined
        : normalizeColor(sample.backgroundColor)
    case "border": {
      const side = sample.border && drawnSide(sample.border)
      return side && `${normalizeColor(side.color)} ${side.width}`
    }
    case "type": {
      const t = sample.type
      return (
        t && `${t.size} / ${t.lineHeight} / ${t.weight} / ${t.letterSpacing}`
      )
    }
    case "font":
      return sample.fontFamily
    case "radius":
      return sample.radius === undefined || /^0px(?: 0px)*$/.test(sample.radius)
        ? undefined
        : sample.radius
    case "shadow":
      return sample.shadow === undefined || sample.shadow === "none"
        ? undefined
        : normalizeColorsIn(sample.shadow)
    case "trans": {
      const t = sample.transition
      if (!t) return undefined
      // CSS pairs the lists by position, repeating a shorter duration or
      // timing list and ignoring entries past the property list.
      const properties = topLevelList(t.property)
      const repeat = (list: Array<string>) =>
        properties.map((_, i) =>
          defined(list[i % list.length], `entry ${i} of a transition list`)
        )
      const durations = repeat(topLevelList(t.duration))
      const timings = repeat(topLevelList(t.timing))
      if (durations.every((d) => parseFloat(d) === 0)) return undefined
      // One duration and one timing for all: the reference inputs' form.
      if (
        durations.every((d) => d === durations[0]) &&
        timings.every((f) => f === timings[0])
      )
        return `${t.property} ${durations[0]} ${timings[0]}`
      return properties
        .map((p, i) => `${p} ${durations[i]} ${timings[i]}`)
        .join(", ")
    }
  }
}

const example = (selector: string) => selector.slice(0, SELECTOR_MAX)

/**
 * Counts values by frequency: `count\tvalue\t[example]`, most frequent first,
 * ties in the order first seen, the example being the first element seen with
 * that value.
 */
function countLines(
  values: Array<{ value: string; selector: string }>,
  limit: number
): Array<string> {
  const seen = new Map<string, { count: number; selector: string }>()
  for (const { value, selector } of values) {
    const entry = seen.get(value)
    if (entry) entry.count++
    else seen.set(value, { count: 1, selector })
  }
  return [...seen.entries()]
    .sort(([, a], [, b]) => b.count - a.count)
    .slice(0, limit)
    .map(
      ([value, { count, selector }]) =>
        `${count}\t${value}\t[${example(selector)}]`
    )
}

/** The counted lines of every kind. */
export function tallyElements(
  samples: Array<ElementSample>,
  limit: number = TALLY_LIMIT
): Record<TallyKind, Array<string>> {
  return Object.fromEntries(
    TALLY_KINDS.map((kind) => [
      kind,
      countLines(
        samples.flatMap((sample) => {
          const value = valueOf(kind, sample)
          return value === undefined
            ? []
            : [{ value, selector: sample.selector }]
        }),
        limit
      ),
    ])
  ) as Record<TallyKind, Array<string>>
}

/** CSS shorthand order: `1px 9px 0px 9px` → `1px 9px 0px`. */
function collapseBox([top, right, bottom, left]: ComponentSample["padding"]) {
  if (right === left) {
    if (top === bottom) return top === right ? top : `${top} ${right}`
    return `${top} ${right} ${bottom}`
  }
  return `${top} ${right} ${bottom} ${left}`
}

/** One component's style line, as the kbstar inputs write it. */
function componentStyle(c: ComponentSample): string {
  const image = c.backgroundImage !== "none" ? "+image" : ""
  const bg = isTransparent(c.background) ? "none" : normalizeColor(c.background)
  const side = drawnSide([c.border])
  const bd = side ? `${side.width} ${normalizeColor(side.color)}` : "none"
  return [
    `h=${Math.round(c.height)}`,
    `pad=${collapseBox(c.padding)}`,
    `r=${c.radius}`,
    `bg=${bg}${image}`,
    `fg=${normalizeColor(c.color)}`,
    `bd=${bd}`,
    `font=${c.font.size}/${c.font.lineHeight}/${c.font.weight}`,
  ].join(" | ")
}

/** Like-styled components per role, most frequent first. */
export function groupComponents(
  samples: Array<ComponentSample>,
  limit: number = COMPONENT_LIMIT
): Record<string, Array<ComponentGroup>> {
  return Object.fromEntries(
    COMPONENT_ROLES.map((role) => {
      const groups = new Map<string, ComponentGroup>()
      for (const sample of samples.filter((s) => s.role === role)) {
        const style = componentStyle(sample)
        const group = groups.get(style)
        if (group) group.count++
        else
          groups.set(style, {
            count: 1,
            style,
            example: example(sample.selector),
            width: Math.round(sample.width),
          })
      }
      return [
        role,
        [...groups.values()].sort((a, b) => b.count - a.count).slice(0, limit),
      ]
    })
  )
}

// A stylesheet that is switched off (by a polyfill for old browsers) still lists
// its rules but computes to nothing, so the declared value stands in. That also
// takes a value the page never applies, such as one only a print sheet declares.
const propValues = (props: RawPage["props"]) =>
  Object.fromEntries(
    Object.entries(props).map(([name, { computed, declared }]) => [
      name,
      computed || declared,
    ])
  )

/** The counted block of one page at one width. */
export function countPage(raw: RawPage) {
  return {
    url: raw.url,
    vw: raw.vw,
    elements: raw.elements.length,
    rootFontSize: raw.rootFontSize,
    bodyFont: raw.bodyFont,
    bodyBg: normalizeColor(raw.bodyBg),
    bodyColor: normalizeColor(raw.bodyColor),
    propCount: Object.keys(raw.props).length,
    props: propValues(raw.props),
    ...tallyElements(raw.elements),
  }
}

export interface PageOutcome {
  /** The page's short name, from the collection plan. */
  name: string
  requestedUrl: string
  viewport: number
  /** The navigation's HTTP status, or null when there was no response. */
  status: number | null
  /** What the page handed over; absent when it did not open. */
  raw?: RawPage
  /** Why the page was not counted. */
  error?: string
}

/** Every collection is of the light scheme; the record says so. */
export const SCHEME = "light"

const BLANK =
  "blank page: no visible text or picture (frames and shadow roots are not read)"

/**
 * The record one page at one width is written as. A page that answered but
 * shows nothing is not `ok`: its counts are not the brand's.
 */
export function pageRecord(outcome: PageOutcome) {
  const { raw } = outcome
  const opened =
    raw !== undefined &&
    outcome.status !== null &&
    outcome.status >= 200 &&
    outcome.status < 400
  // Not a count of letters: an intro page may hold a picture and no text.
  const blank = opened && !raw.shows.text && !raw.shows.picture
  const head = {
    name: outcome.name,
    requested_url: outcome.requestedUrl,
    viewport: outcome.viewport,
    scheme: SCHEME,
    ok: opened && !blank,
    status: outcome.status,
  }
  if (!raw) return { ...head, error: outcome.error ?? "not collected" }
  const collected = countPage(raw)
  return {
    ...head,
    ...(blank ? { error: BLANK } : {}),
    final_url: raw.url,
    elements: collected.elements,
    bodyBg: collected.bodyBg,
    bodyColor: collected.bodyColor,
    collected,
    probe: {
      scrollWidth: raw.scrollWidth,
      scrollHeight: raw.scrollHeight,
      bodyMinWidth: raw.bodyMinWidth,
      viewportMeta: raw.viewportMeta,
      components: groupComponents(raw.components),
      loadedFonts: raw.loadedFonts,
    },
  }
}

export type PageRecord = ReturnType<typeof pageRecord> & {
  /** The page's picture, relative to the entry cache. */
  capture?: string
  /** The page's stylesheets: the file that holds each, or why none does. */
  stylesheets?: Array<SheetRow>
}

/**
 * The record of a page once its capture was tried. Without a capture the page
 * is not `ok`, so the next call opens it again, and names no stylesheets.
 */
export function withCapture(
  record: PageRecord,
  taken: { file: string } | { error: string },
  stylesheets: Array<SheetRow>
): PageRecord {
  if ("file" in taken) return { ...record, capture: taken.file, stylesheets }
  return { ...record, ok: false, error: `no capture: ${taken.error}` }
}

/** The line the collector prints for a record it wrote. */
export function outcomeLine(record: PageRecord): string {
  const page = `${record.name} @${record.viewport}`
  if (record.ok) return `ok ${page}`
  const reason = "error" in record ? record.error : `HTTP ${record.status}`
  return `NOT COLLECTED ${page}: ${record.requested_url}: ${reason}`
}
