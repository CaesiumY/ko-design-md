import { describe, expect, it } from "vitest"
import { defined } from "../../../../../src/lib/defined"
import {
  DESIGN_MD_BOARD_PREP_KB_COLLECT_BRANCH_1440,
  DESIGN_MD_BOARD_PREP_KB_COLLECT_BRANCH_375,
  DESIGN_MD_BOARD_PREP_KB_COLLECT_OBANK_1440,
  DESIGN_MD_BOARD_PREP_NOL_COLLECT_1440,
  DESIGN_MD_BOARD_PREP_NOL_COLLECT_375,
  readRepoFile,
} from "../../../../../src/lib/skill-asset-paths"
import {
  TALLY_KINDS,
  countPage,
  groupComponents,
  normalizeColor,
  outcomeLine,
  pageRecord,
  tallyElements,
  withCapture,
} from "./tally"
import type { ComponentSample, ElementSample, RawPage } from "./tally"

// The collector's pure half: computed-style samples in, counted lines out.
// The expected lines are the reference inputs' own (real onboardings'
// collections), not values recomputed here. Each file is turned back into
// the raw samples a browser would have handed over, one value at a time in
// turn rather than grouped, and the tally has to give the file's lines back.

const KB = [
  DESIGN_MD_BOARD_PREP_KB_COLLECT_BRANCH_1440,
  DESIGN_MD_BOARD_PREP_KB_COLLECT_BRANCH_375,
  DESIGN_MD_BOARD_PREP_KB_COLLECT_OBANK_1440,
]
const NOL = [
  DESIGN_MD_BOARD_PREP_NOL_COLLECT_1440,
  DESIGN_MD_BOARD_PREP_NOL_COLLECT_375,
]

type Counted = Record<(typeof TALLY_KINDS)[number], Array<string>> &
  Record<string, unknown>
const json = (path: string) => JSON.parse(readRepoFile(path))
// A kbstar file is the whole record; a nol file is its `collected` block.
const countedOf = (path: string): Counted =>
  KB.includes(path) ? json(path).collected : json(path)

// `#5A5A5A@0.15` back to what getComputedStyle returns.
function cssColor(hex: string): string {
  const parts = hex.split("@")
  const rgb = defined(parts[0], "the colour before the @")
  const alpha = parts.at(1)
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(rgb.slice(i, i + 2), 16))
  return alpha === undefined
    ? `rgb(${r}, ${g}, ${b})`
    : `rgba(${r}, ${g}, ${b}, ${alpha})`
}
const cssColors = (text: string) =>
  text.replace(/#[0-9A-F]{6}(?:@[\d.]+)?/g, (hex) => cssColor(hex))

// One counted value as the field a raw sample carries it in.
function sampleFor(kind: string, value: string): Partial<ElementSample> {
  switch (kind) {
    case "color":
      return { color: cssColor(value) }
    case "bg":
      return { backgroundColor: cssColor(value) }
    case "border": {
      const parts = value.split(" ")
      const hex = defined(parts[0], "a border colour")
      const width = defined(parts[1], "a border width")
      const none = { color: "rgb(0, 0, 0)", width: "0px", style: "none" }
      // On the third side, so the first side drawn is what gets counted.
      return {
        border: [
          none,
          none,
          { color: cssColor(hex), width, style: "solid" },
          none,
        ],
      }
    }
    case "type": {
      const parts = value.split(" / ")
      const size = defined(parts[0], "a font size")
      const lineHeight = defined(parts[1], "a line height")
      const weight = defined(parts[2], "a font weight")
      const letterSpacing = defined(parts[3], "a letter spacing")
      return { type: { size, lineHeight, weight, letterSpacing } }
    }
    case "font":
      return { fontFamily: value }
    case "radius":
      return { radius: value }
    case "shadow":
      return { shadow: cssColors(value) }
    case "trans": {
      const match = defined(
        /^(.+) (\d[\d.]*m?s) (.+)$/.exec(value),
        `a transition in ${value}`
      )
      return {
        transition: {
          property: defined(match[1], "a transition property"),
          duration: defined(match[2], "a transition duration"),
          timing: defined(match[3], "a transition timing"),
        },
      }
    }
  }
  throw new Error(`unknown kind ${kind}`)
}

// Every line of every kind as samples, one value at a time in turn. The first
// sample of a value carries the line's example; the rest carry another
// selector, so the example must be the first one seen, not the last.
function samplesOf(counted: Counted): Array<ElementSample> {
  const queues = TALLY_KINDS.flatMap((kind) =>
    counted[kind].map((line) => {
      const parts = line.split("\t")
      const count = defined(parts[0], "a count")
      const value = defined(parts[1], "a counted value")
      const example = defined(parts[2], "an example selector")
      return {
        left: Number(count),
        make: (first: boolean): ElementSample => ({
          selector: first ? example.slice(1, -1) : "x.later",
          ...sampleFor(kind, value),
        }),
        first: true,
      }
    })
  )
  const out: Array<ElementSample> = []
  while (queues.some((q) => q.left > 0))
    for (const q of queues)
      if (q.left > 0) {
        out.push(q.make(q.first))
        q.first = false
        q.left--
      }
  return out
}

describe("board-prep tally: computed samples to counted lines", () => {
  it.each([...KB, ...NOL])("gives back the lines of %s", (path) => {
    const counted = countedOf(path)
    const lines = tallyElements(samplesOf(counted))
    for (const kind of TALLY_KINDS)
      expect(lines[kind], kind).toEqual(counted[kind])
  })

  it("skips what draws nothing", () => {
    const none = { color: "rgb(0, 0, 0)", width: "0px", style: "none" }
    const lines = tallyElements([
      {
        selector: "div",
        backgroundColor: "rgba(0, 0, 0, 0)",
        border: [none, none, none, { ...none, width: "1px" }],
        radius: "0px",
        shadow: "none",
        transition: { property: "all", duration: "0s", timing: "ease" },
      },
    ])
    for (const kind of TALLY_KINDS) expect(lines[kind], kind).toEqual([])
  })

  // The reference inputs only hold transitions whose durations and timings
  // agree, written once after the property list. When they differ, each
  // property keeps its own, the shorter lists repeating as CSS repeats them.
  it("keeps each property's own duration and timing", () => {
    const trans = (property: string, duration: string, timing: string) =>
      tallyElements([
        { selector: "div", transition: { property, duration, timing } },
      ]).trans
    expect(trans("opacity, transform", "0s, 0.3s", "ease, linear")).toEqual([
      "1\topacity 0s ease, transform 0.3s linear\t[div]",
    ])
    expect(
      trans(
        "opacity, transform, color",
        "0.2s, 0.4s",
        "cubic-bezier(0.4, 0, 0.2, 1)"
      )
    ).toEqual([
      "1\topacity 0.2s cubic-bezier(0.4, 0, 0.2, 1), transform 0.4s cubic-bezier(0.4, 0, 0.2, 1), color 0.2s cubic-bezier(0.4, 0, 0.2, 1)\t[div]",
    ])
    expect(trans("opacity, transform", "0.15s, 0.15s", "ease, ease")).toEqual([
      "1\topacity, transform 0.15s ease\t[div]",
    ])
    // A duration past the property list applies to nothing.
    expect(trans("opacity", "0s, 0.3s", "ease")).toEqual([])
  })

  it("keeps the most frequent values up to the limit", () => {
    const samples = [
      "#111111",
      "#222222",
      "#222222",
      "#333333",
      "#333333",
      "#333333",
    ].map((hex) => ({ selector: "p", color: cssColor(hex) }))
    expect(tallyElements(samples, 2).color).toEqual([
      "3\t#333333\t[p]",
      "2\t#222222\t[p]",
    ])
  })

  it("writes colours the way the reference inputs do", () => {
    expect(normalizeColor("rgb(90, 90, 90)")).toBe("#5A5A5A")
    expect(normalizeColor("rgba(0, 0, 0, 0)")).toBe("#000000@0")
    expect(normalizeColor("rgba(255, 255, 255, 0.8)")).toBe("#FFFFFF@0.8")
    // A colour space getComputedStyle keeps as written stays as written.
    expect(normalizeColor("oklch(0.5 0.1 200)")).toBe("oklch(0.5 0.1 200)")
  })
})

const RAW: RawPage = {
  url: "https://example.test/a",
  vw: 375,
  rootFontSize: "16px",
  bodyFont: "Pretendard, sans-serif",
  bodyBg: "rgb(255, 255, 255)",
  bodyColor: "rgb(17, 17, 17)",
  props: { ":root --brand": { computed: "#0055ff", declared: "#0055ff" } },
  elements: [{ selector: "a.link", color: "rgb(17, 17, 17)" }],
  components: [],
  scrollWidth: 375,
  scrollHeight: 900,
  bodyMinWidth: "0px",
  viewportMeta: "width=device-width",
  loadedFonts: ["Pretendard normal 400"],
  shows: { text: true, picture: true },
}

describe("board-prep tally: the record a collection writes", () => {
  // nol kept only the counted block; kbstar kept the whole record around it.
  // The collector writes the kbstar shape, with the same block inside it.
  it.each(NOL)("counts a page into the block %s holds", (path) => {
    expect(Object.keys(countPage(RAW))).toEqual(Object.keys(json(path)))
  })

  it.each(KB)("wraps the block in the record %s holds", (path) => {
    const fixture = json(path)
    const record = pageRecord({
      name: "a",
      requestedUrl: RAW.url,
      viewport: 375,
      status: 200,
      raw: RAW,
    })
    expect(Object.keys(record)).toEqual(Object.keys(fixture))
    if (!("collected" in record)) throw new Error("expected a counted record")
    expect(Object.keys(record.collected)).toEqual(
      Object.keys(fixture.collected)
    )
    expect(Object.keys(record.probe)).toEqual(Object.keys(fixture.probe))
    expect(Object.keys(record.probe.components)).toEqual(
      Object.keys(fixture.probe.components)
    )
  })

  it("keeps the computed value of a custom property", () => {
    const { props } = countPage({
      ...RAW,
      props: { ":root --brand": { computed: "#0055ff", declared: "#003399" } },
    })
    expect(props).toEqual({ ":root --brand": "#0055ff" })
  })

  it("falls back to the declared value when the computed one is empty", () => {
    const { props, propCount } = countPage({
      ...RAW,
      props: { ":root --brand": { computed: "", declared: "#003399" } },
    })
    expect(props).toEqual({ ":root --brand": "#003399" })
    expect(propCount).toBe(1)
  })

  const shown = (shows: { text: boolean; picture: boolean }, status = 200) =>
    pageRecord({
      name: "a",
      requestedUrl: RAW.url,
      viewport: 375,
      status,
      raw: { ...RAW, shows },
    })

  it("fails a page that shows neither text nor a picture, and says why", () => {
    const record = shown({ text: false, picture: false })
    expect(record.ok).toBe(false)
    expect(record).toHaveProperty(
      "error",
      expect.stringMatching(/no visible text or picture/)
    )
  })

  it.each([
    ["a picture and no text", { text: false, picture: true }],
    ["text and no picture", { text: true, picture: false }],
  ])("keeps a page that shows %s", (_, shows) => {
    const record = shown(shows)
    expect(record.ok).toBe(true)
    expect(record).not.toHaveProperty("error")
  })

  const SHEETS = [
    { kind: "style" as const, url: "https://a.test/", file: "a.css" },
  ]

  it("points a kept page's record at its capture and its stylesheets", () => {
    const record = withCapture(
      shown({ text: true, picture: true }),
      { file: "board-prep/collect/a-375.png" },
      SHEETS
    )
    expect(record).toMatchObject({
      ok: true,
      capture: "board-prep/collect/a-375.png",
      stylesheets: SHEETS,
    })
  })

  it("fails a page whose capture could not be taken, and says why", () => {
    const record = withCapture(
      shown({ text: true, picture: true }),
      { error: "Timeout 30000ms exceeded" },
      SHEETS
    )
    expect(record).toMatchObject({
      ok: false,
      error: "no capture: Timeout 30000ms exceeded",
    })
    expect(record).not.toHaveProperty("capture")
    expect(record).not.toHaveProperty("stylesheets")
  })

  it("prints the address and the reason of a page that failed", () => {
    expect(outcomeLine(shown({ text: false, picture: false }))).toMatch(
      /^NOT COLLECTED a @375: https:\/\/\S+: blank page/
    )
    expect(outcomeLine(shown({ text: true, picture: true }, 404))).toMatch(
      /^NOT COLLECTED a @375: https:\/\/\S+: HTTP 404$/
    )
    expect(outcomeLine(shown({ text: true, picture: true }))).toBe("ok a @375")
  })

  it("records a page that would not open without counting it", () => {
    const record = pageRecord({
      name: "a",
      requestedUrl: RAW.url,
      viewport: 1440,
      status: null,
      error: "net::ERR_NAME_NOT_RESOLVED",
    })
    expect(record).toMatchObject({ ok: false, status: null, viewport: 1440 })
    expect(record).not.toHaveProperty("collected")
  })
})

describe("board-prep tally: component groups", () => {
  const button = (over: Partial<ComponentSample>): ComponentSample => ({
    role: "button",
    selector: "button.primary",
    width: 68.4,
    height: 27,
    padding: ["1px", "9px", "0px", "9px"],
    radius: "0px",
    background: "rgb(255, 255, 255)",
    backgroundImage: "none",
    color: "rgb(78, 71, 63)",
    border: { color: "rgb(175, 175, 175)", width: "1px", style: "solid" },
    font: { size: "12px", lineHeight: "26px", weight: "400" },
    ...over,
  })

  it("groups like-styled components and states them as kbstar did", () => {
    const groups = groupComponents([
      button({}),
      button({ selector: "button.again", width: 80 }),
      button({
        selector: "a.search",
        background: "rgba(0, 0, 0, 0)",
        backgroundImage: 'url("x.png")',
        border: { color: "rgb(0, 0, 0)", width: "0px", style: "none" },
        padding: ["0px", "0px", "0px", "0px"],
      }),
    ])
    // The first line is the fixture's own (render-branch-1440, first button).
    expect(groups.button).toEqual([
      {
        count: 2,
        style:
          "h=27 | pad=1px 9px 0px | r=0px | bg=#FFFFFF | fg=#4E473F | bd=1px #AFAFAF | font=12px/26px/400",
        example: "button.primary",
        width: 68,
      },
      {
        count: 1,
        style:
          "h=27 | pad=0px | r=0px | bg=none+image | fg=#4E473F | bd=none | font=12px/26px/400",
        example: "a.search",
        width: 68,
      },
    ])
    for (const role of ["input", "heading", "tab", "nav", "table", "link"])
      expect(groups[role], role).toEqual([])
  })
})
