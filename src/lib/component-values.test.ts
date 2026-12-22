import { describe, expect, it } from "vitest"
import {
  documentedComponents,
  foldComponentReadings,
} from "@/lib/component-values"
import type {
  ComponentElement,
  ComponentScreen,
  DrawnValues,
} from "@/lib/component-values"

const DRAWN: DrawnValues = {
  width: "120px",
  height: "40px",
  padding: "0px 16px",
  radius: "4px",
  border: "1px solid",
  fontSize: "14px",
  lineHeight: "20px",
  fontWeight: "500",
  color: "rgb(0, 0, 0)",
  background: "rgb(255, 255, 255)",
}

const element = (
  over: Partial<Omit<ComponentElement, "values">> = {},
  values: Partial<DrawnValues> = {}
): ComponentElement => ({
  component: "button",
  part: "outer",
  depth: 0,
  key: "0",
  ...over,
  values: { ...DRAWN, ...values },
})

const at = (
  width: number,
  elements: Array<ComponentElement>,
  theme: ComponentScreen["theme"] = "light"
): ComponentScreen => ({ theme, width, elements })

describe("foldComponentReadings — the table", () => {
  it("folds elements that share a component, a part and every value into one row", () => {
    const elements = [
      element({ key: "0" }),
      element({ key: "1" }),
      element({ key: "2" }, { padding: "0px 6px" }),
    ]
    const { rows } = foldComponentReadings(
      [at(1440, elements), at(375, elements)],
      null
    )
    expect(rows.map((r) => [r.count, r.wide.includes("padding 0px 6px")]))
      // Two alike, and the one that differs keeps its own row.
      .toEqual([
        [2, false],
        [1, true],
      ])
  })

  it("gives the narrow width only where it differs from the wide one", () => {
    const { rows } = foldComponentReadings(
      [
        at(1440, [element({ key: "0" }), element({ key: "1" })]),
        at(976, [element({ key: "0" }, { width: "1px" })]),
        at(375, [
          element({ key: "0" }, { width: "90px" }),
          element({ key: "1" }),
        ]),
      ],
      null
    )
    expect(rows.map((r) => r.narrow)).toEqual(["width 90px", undefined])
  })

  it("says so when an element is drawn at one of the two widths only", () => {
    const { rows } = foldComponentReadings(
      [
        at(1440, [element({ component: "gnb", key: "0" })]),
        at(375, [element({ component: "tabbar", key: "1" })]),
      ],
      null
    )
    expect(rows[0]).toMatchObject({ component: "gnb", narrow: "not drawn" })
    expect(rows[1]).toMatchObject({ component: "tabbar", wide: "not drawn" })
    expect(rows[1]?.narrow).toContain("width 120px")
  })

  it("takes sizes and type from the light theme, and a dark colour where it differs", () => {
    const { rows } = foldComponentReadings(
      [
        at(1440, [element()]),
        at(
          1440,
          [element({}, { width: "999px", color: "rgb(9, 9, 9)" })],
          "dark"
        ),
        at(375, [element()]),
        at(375, [element({}, { color: "rgb(9, 9, 9)" })], "dark"),
      ],
      null
    )
    expect(rows).toHaveLength(1)
    expect(rows[0]?.wide).toBe(
      "width 120px; height 40px; padding 0px 16px; radius 4px; border 1px solid; font-size 14px; line-height 20px; font-weight 500; color rgb(0, 0, 0); background rgb(255, 255, 255); dark color rgb(9, 9, 9)"
    )
    expect(rows[0]?.narrow).toBeUndefined()
  })

  it("gives the dark colour beside a light one that alone changed at the narrow width", () => {
    const { rows } = foldComponentReadings(
      [
        at(1440, [element()]),
        at(1440, [element()], "dark"),
        at(375, [element({}, { color: "rgb(255, 0, 0)" })]),
        at(375, [element()], "dark"),
      ],
      null
    )
    expect(rows[0]?.wide).not.toContain("dark")
    expect(rows[0]?.narrow).toBe(
      "color rgb(255, 0, 0); dark color rgb(0, 0, 0)"
    )
  })

  it("says so when one theme alone draws an element", () => {
    const { rows } = foldComponentReadings(
      [
        at(1440, [element({ key: "day" })]),
        at(1440, [element({ key: "night" })], "dark"),
        at(375, [element({ key: "day" })]),
        at(375, [element({ key: "night" })], "dark"),
      ],
      null
    )
    expect(rows.map((r) => r.wide)).toEqual([
      expect.stringMatching(
        /^width .* background rgb\(255, 255, 255\); dark color not drawn$/
      ),
      "dark color rgb(0, 0, 0); dark background rgb(255, 255, 255)",
    ])
  })

  it("drops inner rows past the cap, the deepest first, and never an outer one", () => {
    const elements = [
      element({ component: "a", key: "0" }),
      element({ component: "a", part: "i.deep", depth: 2, key: "0/0/0" }),
      element({ component: "a", part: "div.near", depth: 1, key: "0/0" }),
      element({ component: "b", key: "1" }),
      element({ component: "b", part: "span.near", depth: 1, key: "1/0" }),
    ]
    const parts = (max: number) => {
      const { rows, omitted } = foldComponentReadings(
        [at(1440, elements), at(375, elements)],
        null,
        max
      )
      return [rows.map((r) => `${r.component} ${r.part}`), omitted]
    }
    expect(parts(4)).toEqual([
      ["a outer", "a div.near", "b outer", "b span.near"],
      1,
    ])
    expect(parts(1)).toEqual([["a outer", "b outer"], 3])
  })
})

describe("foldComponentReadings — the marks", () => {
  const screens = [
    at(1440, [
      element({ component: " `button-primary` " }),
      element({ component: "made-up", key: "1" }),
    ]),
    at(375, []),
  ]

  it("holds the marks against the document's components", () => {
    expect(
      foldComponentReadings(screens, ["button-primary", "chip", "toast"]).marks
    ).toEqual({
      documented: 3,
      marked: 1,
      unmarked: ["chip", "toast"],
      unknown: ["made-up"],
    })
  })

  it("has nothing to say about them when no document was given", () => {
    expect(foldComponentReadings(screens, null).marks).toBeNull()
  })
})

describe("documentedComponents", () => {
  it("lists the ### names under ## Components, and no heading from elsewhere", () => {
    const md = [
      "## Layout",
      "### grid",
      "## Components",
      "### button-primary",
      "#### states",
      "```css",
      "### not-a-heading",
      "```",
      "### `chip`  (category   selector)",
      "## Do's and Don'ts",
      "### dont",
    ].join("\n")
    expect(documentedComponents(md)).toEqual([
      "button-primary",
      "chip (category selector)",
    ])
  })

  it("is empty for a document with no Components section", () => {
    expect(documentedComponents("## Colors\n### ink\n")).toEqual([])
  })
})
