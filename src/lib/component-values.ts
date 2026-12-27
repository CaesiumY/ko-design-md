// What a preview actually drew for each component of its design.md: the
// computed sizes, spacing, radius, border, type and colours of every element
// marked with `COMPONENT_ATTRIBUTE` and of what is inside it. Whether a value is
// the one the document gives is the reviewer's judgement (ADR 0025); this only
// lays the values out.
//
// Everything here is pure, so the contract can be tested where no browser is
// installed. The browser side is `scripts/audit-contrast-component-values.ts`.

import type { Theme } from "./contrast-report"

/** Names, on the element that draws a component, its `###` heading. */
export const COMPONENT_ATTRIBUTE = "data-component"

/** How the `section` of every item about drawn values starts. */
export const RENDER_VALUES_PREFIX = "render values —"

/** The part name of the marked element itself. */
export const OUTER_PART = "outer"

export const NOT_DRAWN = "not drawn"

/**
 * How many rows go into the report. The reviewer holds every row against the
 * document, so a table without end would cost it the rest of the review.
 */
export const MAX_COMPONENT_ROWS = 150

/** One element's computed values, as the browser spells them. */
export interface DrawnValues {
  width: string
  height: string
  padding: string
  radius: string
  border: string
  fontSize: string
  lineHeight: string
  fontWeight: string
  color: string
  background: string
}

export interface ComponentElement {
  component: string
  /** `OUTER_PART`, or the tag and first two classes of an element inside. */
  part: string
  /** Levels below the marked element, which is 0. */
  depth: number
  /** Names the same element on every screen of the document. */
  key: string
  values: DrawnValues
}

/** One screen's reading: every drawn element of every marked component. */
export interface ComponentScreen {
  theme: Theme
  width: number
  elements: Array<ComponentElement>
}

export interface ComponentRow {
  component: string
  part: string
  /** How many elements the row stands for. */
  count: number
  /**
   * Every value at the widest width, or `NOT_DRAWN`. Beside a light colour, a
   * dark one is listed only where it differs from it, here and in `narrow`.
   * An element of the dark theme that stands for no light one has its two dark
   * colours alone.
   */
  wide: string
  /** What the narrowest width changes, or `NOT_DRAWN`. Absent when nothing. */
  narrow?: string
}

export interface ComponentMarks {
  /** How many components the document has. */
  documented: number
  /** How many of them some element drawn at either width is marked with. */
  marked: number
  /** The document's components no element drawn at either width is marked with. */
  unmarked: Array<string>
  /** Marks that name no component of the document. */
  unknown: Array<string>
}

export interface ComponentValues {
  rows: Array<ComponentRow>
  /** Rows past the cap: counted, not listed. */
  omitted: number
  /** Null when the run was given no document to hold the marks against. */
  marks: ComponentMarks | null
}

// A heading's backticks and spacing are not part of the name it is marked by.
export const markName = (written: string): string =>
  written.replace(/`/g, "").replace(/\s+/g, " ").trim()

type RowValues = Partial<
  DrawnValues & { darkColor: string; darkBackground: string }
>

// The order the values are written in, and the words they are written with.
const LABELS: ReadonlyArray<[keyof RowValues, string]> = [
  ["width", "width"],
  ["height", "height"],
  ["padding", "padding"],
  ["radius", "radius"],
  ["border", "border"],
  ["fontSize", "font-size"],
  ["lineHeight", "line-height"],
  ["fontWeight", "font-weight"],
  ["color", "color"],
  ["background", "background"],
  ["darkColor", "dark color"],
  ["darkBackground", "dark background"],
]

// One string a side rather than an object: the report is pretty-printed, and a
// line per value would make the table several times longer to read.
const describeValues = (values: RowValues): string =>
  LABELS.flatMap(([key, label]) =>
    values[key] === undefined ? [] : [`${label} ${values[key]}`]
  ).join("; ")

const withoutSameDark = (values: RowValues): RowValues => ({
  ...values,
  darkColor: values.darkColor === values.color ? undefined : values.darkColor,
  darkBackground:
    values.darkBackground === values.background
      ? undefined
      : values.darkBackground,
})

const isDrawn = (values: RowValues): boolean => Object.keys(values).length > 0

function narrowText(wide: RowValues, narrow: RowValues): string | undefined {
  if (!isDrawn(narrow)) return NOT_DRAWN
  if (!isDrawn(wide)) return describeValues(withoutSameDark(narrow))
  const changed: RowValues = Object.fromEntries(
    Object.entries(narrow).filter(
      ([key, value]) => wide[key as keyof RowValues] !== value
    )
  )
  // A light colour listed alone says the dark one is the same, so a new light
  // colour brings the dark one along even where that did not change.
  if (changed.color !== undefined) changed.darkColor = narrow.darkColor
  if (changed.background !== undefined) {
    changed.darkBackground = narrow.darkBackground
  }
  return isDrawn(changed) ? describeValues(withoutSameDark(changed)) : undefined
}

interface Drawn {
  element: ComponentElement
  wide: RowValues
  narrow: RowValues
}

/** Joins the screens' readings of the same element. */
function joinScreens(screens: ReadonlyArray<ComponentScreen>): Array<Drawn> {
  const widths = screens.map((s) => s.width)
  const sides = { wide: Math.max(...widths), narrow: Math.min(...widths) }
  const drawn = new Map<string, Drawn>()
  for (const side of ["wide", "narrow"] as const) {
    for (const { theme, elements } of screens.filter(
      (s) => s.width === sides[side]
    )) {
      for (const read of elements) {
        const element = { ...read, component: markName(read.component) }
        const { key } = element
        const entry = drawn.get(key) ?? { element, wide: {}, narrow: {} }
        drawn.set(key, entry)
        const { values } = element
        Object.assign(
          entry[side],
          theme === "light"
            ? values
            : { darkColor: values.color, darkBackground: values.background }
        )
      }
    }
  }
  const darkSides = (["wide", "narrow"] as const).filter((side) =>
    screens.some((s) => s.theme === "dark" && s.width === sides[side])
  )
  for (const entry of drawn.values()) {
    for (const side of darkSides) {
      // Without a word, the missing dark colour would read as the light one.
      if (entry[side].width !== undefined) {
        entry[side].darkColor ??= NOT_DRAWN
      }
    }
  }
  return [...drawn.values()]
}

function toRows(
  drawn: ReadonlyArray<Drawn>
): Array<{ row: ComponentRow; depth: number }> {
  const rows = new Map<string, { row: ComponentRow; depth: number }>()
  for (const { element, wide, narrow } of drawn) {
    const { component, part, depth } = element
    const narrowed = narrowText(wide, narrow)
    const row: ComponentRow = {
      component,
      part,
      count: 1,
      wide: isDrawn(wide) ? describeValues(withoutSameDark(wide)) : NOT_DRAWN,
      ...(narrowed === undefined ? {} : { narrow: narrowed }),
    }
    const key = JSON.stringify(row)
    const same = rows.get(key)
    if (same === undefined) rows.set(key, { row, depth })
    else {
      same.row.count += 1
      same.depth = Math.min(same.depth, depth)
    }
  }
  return [...rows.values()]
}

function holdMarks(
  names: ReadonlyArray<string>,
  documented: ReadonlyArray<string>
): ComponentMarks {
  const marked = documented.filter((name) => names.includes(name))
  return {
    documented: documented.length,
    marked: marked.length,
    unmarked: documented.filter((name) => !names.includes(name)),
    unknown: names.filter((name) => !documented.includes(name)),
  }
}

export function foldComponentReadings(
  screens: ReadonlyArray<ComponentScreen>,
  documented: ReadonlyArray<string> | null,
  max: number = MAX_COMPONENT_ROWS
): ComponentValues {
  const drawn = joinScreens(screens)
  const rows = toRows(drawn)
  const inner = rows
    .filter(({ row }) => row.part !== OUTER_PART)
    .sort((a, b) => a.depth - b.depth)
  const room = Math.max(0, max - (rows.length - inner.length))
  const dropped = new Set(inner.slice(room))
  const names = [
    ...new Set(
      drawn
        .filter(({ element }) => element.part === OUTER_PART)
        .map(({ element }) => element.component)
    ),
  ]
  const order = (row: ComponentRow): number => names.indexOf(row.component)
  return {
    rows: rows
      .filter((r) => !dropped.has(r))
      .map(({ row }) => row)
      .sort(
        (a, b) =>
          order(a) - order(b) ||
          Number(b.part === OUTER_PART) - Number(a.part === OUTER_PART)
      ),
    omitted: dropped.size,
    marks: documented === null ? null : holdMarks(names, documented),
  }
}

/** The names a mark may carry: the `###` headings under `## Components`. */
export function documentedComponents(md: string): Array<string> {
  const names: Array<string> = []
  let fenced = false
  let inside = false
  for (const line of md.split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced
    if (fenced) continue
    if (/^#{1,2} /.test(line)) inside = /^## Components\s*$/.test(line)
    const name = /^### (.+)$/.exec(line)?.[1]
    if (inside && name !== undefined) {
      names.push(markName(name))
    }
  }
  return [...new Set(names)]
}
