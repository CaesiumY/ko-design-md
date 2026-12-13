import { describe, expect, it } from "vitest"
import { hoverDelta } from "../../scripts/audit-contrast-sweep"
import { defined } from "./defined"
import type { Finding } from "./contrast-report"

// The hover pass re-measures every element on the page, so a key that is too
// narrow throws away the findings the pass exists to produce.

const base: Finding = {
  slug: "toss",
  theme: "light",
  state: "default",
  width: 976,
  kind: "text",
  path: "div.card > button.btn",
  sample: "확인",
  ratio: 4.8,
  threshold: 4.5,
  verdict: "pass",
  blockers: [],
  opacityApprox: false,
  fg: "#ffffff",
  bg: "#3182f6",
}

const hovered = (over: Partial<Finding> = {}): Finding => ({
  ...base,
  state: "hover",
  ...over,
})

describe("hoverDelta", () => {
  it("drops a row hover did not move", () => {
    expect(hoverDelta([base], [hovered()])).toHaveLength(0)
  })

  it("keeps a row whose ratio hover changed", () => {
    expect(hoverDelta([base], [hovered({ ratio: 3.6 })])).toHaveLength(1)
  })

  it("keeps a row hover made unreadable at the same ratio, as a filtered hover does", () => {
    // A hover `filter` (toss: `brightness(0.96)`) changes the painted pixels but
    // not `color` or `background-color`, so only the verdict and blockers move.
    const got = hoverDelta(
      [base],
      [hovered({ verdict: "indeterminate", blockers: ["filter"] })]
    )
    expect(got).toHaveLength(1)
    expect(defined(got[0], "the hover finding").blockers).toEqual(["filter"])
  })

  it("keeps a row whose verdict hover changed without the ratio moving much", () => {
    const got = hoverDelta(
      [{ ...base, ratio: 4.55, verdict: "borderline" }],
      [hovered({ ratio: 4.55, verdict: "pass" })]
    )
    expect(got).toHaveLength(1)
  })

  it("tells two elements apart by path", () => {
    const got = hoverDelta([base], [hovered({ path: "div.card > a.link" })])
    expect(got).toHaveLength(1)
  })

  it("keeps a row whose threshold hover changed, at the same ratio and verdict", () => {
    // A `:hover` rule that enlarges text past 18pt moves the threshold from
    // 4.5:1 to 3:1 while every other field can agree. `contrast-report.ts`'s
    // `keyOf` keeps the threshold too, and the two keys must agree.
    const got = hoverDelta(
      [{ ...base, ratio: 2.0, threshold: 4.5, verdict: "fail" }],
      [hovered({ ratio: 2.0, threshold: 3, verdict: "fail" })]
    )
    expect(got).toHaveLength(1)
  })

  it("keeps a row whose faded-foreground flag hover changed, at the same ratio", () => {
    // Hover rules like `.btn:hover { opacity: 0.7 }` usually move the ratio too;
    // when they don't, `opacityApprox` is the only field that changed.
    // `contrast-report.ts`'s `keyOf` keeps that field, and the two keys must agree.
    const got = hoverDelta(
      [{ ...base, opacityApprox: false }],
      [hovered({ opacityApprox: true })]
    )
    expect(got).toHaveLength(1)
  })
})

describe("hoverDelta and the reported colour pair", () => {
  it("does not call a reading new when only the pair moved", () => {
    // This key and `contrast-report.ts`'s differ about `state` on purpose and
    // agree about everything else. With the pair in, most hover rules, which
    // repaint to the same contrast, would each report a row.
    const got = hoverDelta([base], [hovered({ fg: "#fefefe", bg: "#3181f5" })])
    expect(got).toEqual([])
  })
})
