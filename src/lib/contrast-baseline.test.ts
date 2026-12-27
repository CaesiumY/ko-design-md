import { describe, expect, it } from "vitest"
import {
  BASELINE_WIDTHS,
  MIN_TEXT_ELEMENTS,
  baselineArgConflicts,
  baselineHolds,
  compareToBaseline,
  renderBaselineFailure,
  renderBesideBaseline,
} from "./contrast-baseline"
import { renderTotalsTable } from "./contrast-report"
import type { SlugTotals } from "./contrast-report"

const row = (over: Partial<SlugTotals> = {}): SlugTotals => ({
  slug: "toss",
  theme: "light",
  kind: "text",
  measured: 196,
  elements: 400,
  fail: 52,
  borderline: 1,
  indeterminate: 16,
  ...over,
})

describe("compareToBaseline", () => {
  it("reports nothing when the sweep matches what was recorded", () => {
    const got = compareToBaseline([row()], [row()])
    expect(got).toEqual({
      blocking: [],
      warnings: [],
      unrecorded: [],
      missing: [],
      thin: [],
    })
  })

  it("blocks a text row whose fail count rose", () => {
    const got = compareToBaseline([row({ fail: 53 })], [row()])
    expect(got.blocking).toEqual([
      {
        slug: "toss",
        theme: "light",
        kind: "text",
        field: "fail",
        recorded: 52,
        measured: 53,
      },
    ])
  })

  it("blocks a text row whose fail count fell", () => {
    const got = compareToBaseline([row({ fail: 51 })], [row()])
    expect(got.blocking.map((d) => d.field)).toEqual(["fail"])
  })

  it("blocks a text row whose measured count moved", () => {
    const got = compareToBaseline([row({ measured: 195 })], [row()])
    expect(got.blocking.map((d) => d.field)).toEqual(["measured"])
  })

  it("warns rather than blocks when only elements moved", () => {
    const got = compareToBaseline([row({ elements: 404 })], [row()])
    expect(got.blocking).toEqual([])
    expect(got.warnings).toEqual([
      {
        slug: "toss",
        theme: "light",
        kind: "text",
        field: "elements",
        recorded: 400,
        measured: 404,
      },
    ])
  })
})

describe("compareToBaseline, thin previews", () => {
  // The floor reads what the sweep MEASURED; why is on `MIN_TEXT_ELEMENTS`.
  const thin = row({ elements: MIN_TEXT_ELEMENTS - 1 })

  it("blocks a measured text row under the floor even when the table records the same number", () => {
    const got = compareToBaseline([thin], [thin])
    expect(got.thin).toEqual([thin])
    expect(baselineHolds(got)).toBe(false)
  })

  it("blocks it when the table claims a thicker preview than the sweep found", () => {
    const got = compareToBaseline([thin], [row()])
    expect(got.thin).toEqual([thin])
    expect(baselineHolds(got)).toBe(false)
  })

  it("blocks a new slug's thin row as well as reporting it unrecorded", () => {
    const fresh = row({ slug: "laftel", elements: 51 })
    const got = compareToBaseline([row(), fresh], [row()])
    expect(got.thin).toEqual([fresh])
    expect(got.unrecorded).toEqual([fresh])
  })

  it("leaves a row exactly at the floor alone", () => {
    const edge = row({ elements: MIN_TEXT_ELEMENTS })
    expect(compareToBaseline([edge], [edge]).thin).toEqual([])
  })

  it("does not apply the floor to non-text", () => {
    // Non-text counts painted surfaces, a handful per preview; four is normal.
    const few = row({ kind: "non-text", measured: 4, elements: 4 })
    expect(compareToBaseline([few], [few]).thin).toEqual([])
  })

  it("prints the thin rows and what to do about them", () => {
    const lines = renderBaselineFailure(
      compareToBaseline([thin], [thin]),
      [thin],
      [thin]
    ).join("\n")
    expect(lines).toContain(`FAIL contrast baseline — 1 text row(s)`)
    expect(lines).toContain(`toss | light | text — elements ${thin.elements}`)
    expect(lines).toContain("rubric-preview.md")
    // The count is the text the contrast collector reads, which skips disabled
    // text. Pointing at "states" without saying so sends a reader to add
    // disabled states, which cannot raise it.
    expect(lines).toContain("non-disabled")
    expect(lines).toContain("Disabled, hidden")
  })

  it("does not send a thin-only failure to the table", () => {
    // The closing paragraph is about pasting CI's numbers into the table, and
    // no rewrite of the table clears a floor read from the measured count.
    const lines = renderBaselineFailure(
      compareToBaseline([thin], [thin]),
      [thin],
      [thin]
    ).join("\n")
    expect(lines).not.toContain("rebaseline")
    expect(lines).not.toContain("Take the replacement lines from CI")
    expect(lines).toContain("Rewriting the table does not clear it")
  })

  it("keeps a thin new slug out of the rows to paste", () => {
    // The corpus test refuses a thin row in the table, and its
    // four-rows-per-slug check refuses half a slug, so the non-text rows go too.
    const freshText = row({ slug: "laftel", elements: 51 })
    const freshNonText = row({
      slug: "laftel",
      kind: "non-text",
      measured: 5,
      elements: 17,
    })
    const measured = [row(), freshText, freshNonText]
    const lines = renderBaselineFailure(
      compareToBaseline(measured, [row()]),
      measured,
      [row()]
    ).join("\n")
    expect(lines).not.toContain("the table does not record")
    expect(lines).not.toContain(
      renderTotalsTable([freshNonText]).split("\n")[2]
    )
    expect(lines).not.toContain("Take the replacement lines from CI")
    expect(lines).toContain("only after the preview clears the floor")
  })

  it("still lists a new slug that is not thin beside one that is", () => {
    const thinFresh = row({ slug: "laftel", elements: 51 })
    const fresh = row({ slug: "chzzk" })
    const measured = [row(), thinFresh, fresh]
    const lines = renderBaselineFailure(
      compareToBaseline(measured, [row()]),
      measured,
      [row()]
    ).join("\n")
    expect(lines).toContain("1 row(s) the table does not record")
    expect(lines).toContain(renderTotalsTable([fresh]).split("\n")[2])
    expect(lines).not.toContain(renderTotalsTable([thinFresh]).split("\n")[2])
    // The closing paragraph is printed for the healthy slug, and the
    // rebaseline command it names writes every measured slug — the thin one
    // too — so it has to say which entries to keep out.
    expect(lines).toContain("Take the replacement lines from CI")
    expect(lines).toContain("laftel is under the floor")
    expect(lines).toContain("Clear the floor first")
    expect(lines).not.toContain("by hand")
  })

  it("does not suggest a partial hand paste when a recorded count also moved", () => {
    // A moved count of a classified slug is tied to the pair and hold-reason
    // tables, which only a whole-run rebaseline rewrites. A hand paste while a
    // thin slug blocks the rebaseline fails the corpus test, so the advice is to
    // clear the floor first and then rebaseline.
    const thinFresh = row({ slug: "laftel", elements: 51 })
    const measured = [row({ fail: 53 }), thinFresh]
    const lines = renderBaselineFailure(
      compareToBaseline(measured, [row()]),
      measured,
      [row()]
    ).join("\n")
    expect(lines).toContain("fail 52 → 53")
    expect(lines).toContain("Clear the floor first")
    expect(lines).not.toContain("by hand")
  })

  it("still prints the closing paragraph when a count also moved", () => {
    const moved = { ...thin, fail: thin.fail + 1 }
    const lines = renderBaselineFailure(
      compareToBaseline([moved], [thin]),
      [moved],
      [thin]
    ).join("\n")
    expect(lines).toContain("Take the replacement lines from CI")
  })
})

describe("compareToBaseline, rows that do not pair", () => {
  it("reports a slug the baseline has no row for", () => {
    const fresh = row({ slug: "remember" })
    const got = compareToBaseline([row(), fresh], [row()])
    expect(got.unrecorded).toEqual([fresh])
    expect(got.missing).toEqual([])
  })

  it("reports a baseline row the sweep produced nothing for", () => {
    const got = compareToBaseline([row()], [row(), row({ slug: "retired" })])
    expect(got.missing).toEqual([
      { slug: "retired", theme: "light", kind: "text" },
    ])
    expect(got.unrecorded).toEqual([])
  })

  it("does not read an unrecorded slug as a count that moved", () => {
    const got = compareToBaseline([row({ slug: "remember" })], [row()])
    expect(got.blocking).toEqual([])
    expect(got.warnings).toEqual([])
  })
})

// The non-text half is a floor on `measured`, not a ratchet; why is on
// `compareToBaseline`.
const nonText = (over: Partial<SlugTotals> = {}): SlugTotals =>
  row({ kind: "non-text", measured: 27, elements: 36, fail: 13, ...over })

describe("compareToBaseline, non-text", () => {
  it("warns rather than blocks when a fail count moved", () => {
    const got = compareToBaseline([nonText({ fail: 19 })], [nonText()])
    expect(got.blocking).toEqual([])
    expect(got.warnings.map((d) => d.field)).toEqual(["fail"])
  })

  it("blocks a row that lost even one measurement", () => {
    // No give: give here is indistinguishable from a coverage loss nobody sees.
    const got = compareToBaseline([nonText({ measured: 26 })], [nonText()])
    expect(got.blocking).toEqual([
      {
        slug: "toss",
        theme: "light",
        kind: "non-text",
        field: "measured",
        recorded: 27,
        measured: 26,
      },
    ])
  })

  it("does not also warn about the count it blocked", () => {
    const got = compareToBaseline([nonText({ measured: 26 })], [nonText()])
    expect(got.warnings.map((d) => d.field)).toEqual([])
  })

  it("does not block a row that measured more than was recorded", () => {
    const got = compareToBaseline([nonText({ measured: 30 })], [nonText()])
    expect(got.blocking).toEqual([])
    expect(got.warnings.map((d) => d.field)).toEqual(["measured"])
  })
})

describe("renderBaselineFailure", () => {
  const measured = [row({ fail: 53 })]
  const baseline = [row()]
  const text = (): string =>
    renderBaselineFailure(
      compareToBaseline(measured, baseline),
      measured,
      baseline
    ).join("\n")

  it("names the count that moved and both of its values", () => {
    expect(text()).toContain("fail 52 → 53")
  })

  it("prints a line that pastes into the recorded table", () => {
    // Generated by the writer itself, not re-spelled here: a hand-built line
    // that drifted from `renderTotalsTable` would paste into a table the
    // parser then refuses.
    expect(text()).toContain(renderTotalsTable(measured).split("\n")[2])
    expect(text()).toContain(renderTotalsTable(baseline).split("\n")[2])
  })

  it("prints the line to delete for a row the sweep did not produce", () => {
    const retired = row({ slug: "retired" })
    const lines = renderBaselineFailure(
      compareToBaseline(measured, [...baseline, retired]),
      measured,
      [...baseline, retired]
    ).join("\n")
    expect(lines).toContain(renderTotalsTable([retired]).split("\n")[2])
  })

  it("says where the replacement numbers have to come from", () => {
    // A local run on another OS legitimately differs, so the most available
    // action after a red local gate is to paste the local numbers in.
    expect(text()).toMatch(/CI/)
  })

  it("says nothing at all when the sweep matches", () => {
    expect(
      renderBaselineFailure(
        compareToBaseline(baseline, baseline),
        baseline,
        baseline
      )
    ).toEqual([])
  })
})

describe("baselineHolds", () => {
  it("holds when nothing blocks", () => {
    expect(baselineHolds(compareToBaseline([row()], [row()]))).toBe(true)
  })

  it("still holds when only a warning was reported", () => {
    expect(
      baselineHolds(compareToBaseline([row({ elements: 404 })], [row()]))
    ).toBe(true)
  })

  it("does not hold when a count blocked", () => {
    expect(baselineHolds(compareToBaseline([row({ fail: 53 })], [row()]))).toBe(
      false
    )
  })

  it("does not hold when a slug has no recorded row", () => {
    expect(
      baselineHolds(compareToBaseline([row({ slug: "remember" })], [row()]))
    ).toBe(false)
  })

  it("does not hold when a recorded row was not measured", () => {
    expect(
      baselineHolds(compareToBaseline([row()], [row(), row({ slug: "x" })]))
    ).toBe(false)
  })
})

describe("baselineArgConflicts", () => {
  const full = {
    widths: [...BASELINE_WIDTHS],
    theme: "both" as const,
    online: false,
    selfCheck: false,
  }

  it("allows the sweep the table was recorded from", () => {
    expect(baselineArgConflicts(full)).toEqual([])
  })

  it("does not let a caller rewrite the widths it compares against", () => {
    // The CLI takes its default from this array. Handed out by reference, one
    // in-place sort anywhere downstream would edit the constant itself — and
    // the widths check would then be comparing it to itself and passing.
    expect(() => {
      ;(BASELINE_WIDTHS as Array<number>).push(2560)
    }).toThrow()
  })

  it("still allows it when the run also writes its artifacts", () => {
    expect(
      baselineArgConflicts({
        ...full,
        jsonOut: "out.json",
        reportOut: "out.md",
        verbose: true,
      })
    ).toEqual([])
  })

  it("refuses a single slug", () => {
    expect(baselineArgConflicts({ ...full, slug: "toss" })).toHaveLength(1)
  })

  it("refuses widths the table was not recorded at", () => {
    expect(baselineArgConflicts({ ...full, widths: [375] })).toHaveLength(1)
  })

  it("refuses one theme", () => {
    expect(baselineArgConflicts({ ...full, theme: "light" })).toHaveLength(1)
  })

  it("refuses a run that lets the font CDN through", () => {
    expect(baselineArgConflicts({ ...full, online: true })).toHaveLength(1)
  })

  it("refuses being asked for the self-check at the same time", () => {
    expect(baselineArgConflicts({ ...full, selfCheck: true })).toHaveLength(1)
  })

  it("names every conflict rather than the first", () => {
    expect(
      baselineArgConflicts({ ...full, slug: "toss", online: true })
    ).toHaveLength(2)
  })
})

describe("renderBesideBaseline", () => {
  const conditions = {
    slug: "toss",
    widths: [375, 768, 976, 1440],
    theme: "both" as const,
    online: false,
    selfCheck: false,
  }
  const recorded = [
    row({ theme: "dark" }),
    row({ theme: "light" }),
    row({ slug: "socar", measured: 7 }),
  ]

  it("prints the slug's recorded rows with recorded and measured in a cell that differs", () => {
    const got = renderBesideBaseline(
      conditions,
      [row({ theme: "dark" }), row({ measured: 199, elements: 403 })],
      recorded
    )
    expect(got).toContain("| toss | dark | text | 196 | 400 | 52 | 1 | 16 |")
    expect(got).toContain(
      "| toss | light | text | 196 → 199 | 400 → 403 | 52 | 1 | 16 |"
    )
    expect(got.join("\n")).not.toContain("socar")
  })

  it("says so when no cell differs", () => {
    const same = [row({ theme: "dark" }), row({ theme: "light" })]
    expect(renderBesideBaseline(conditions, same, recorded).join("\n")).toMatch(
      /every count matches/i
    )
    expect(
      renderBesideBaseline(conditions, [row({ fail: 1 })], recorded).join("\n")
    ).not.toMatch(/every count matches/i)
  })

  it("says the numbers are this machine's and CI's are the reference", () => {
    const got = renderBesideBaseline(conditions, [row()], recorded).join("\n")
    expect(got).toMatch(/local/i)
    expect(got).toMatch(/CI/)
    expect(got).toMatch(/font/i)
  })

  it.each([
    ["a slug the baseline lacks", { slug: "new-brand" }],
    ["a run measured another way", { online: true }],
  ])("says so for %s too", (_, over) => {
    const got = renderBesideBaseline({ ...conditions, ...over }, [], recorded)
    expect(got.at(-1)).toMatch(/^Local numbers/)
  })

  it("says the baseline has no row for a slug it does not record", () => {
    const got = renderBesideBaseline(
      { ...conditions, slug: "new-brand" },
      [row({ slug: "new-brand" })],
      recorded
    ).join("\n")
    expect(got).toContain("no row for new-brand")
    expect(got).not.toContain("|")
    expect(got).not.toMatch(/every count matches/i)
  })

  it("names a row only one side has instead of calling it a match", () => {
    const got = renderBesideBaseline(
      conditions,
      [row({ theme: "dark" }), row({ theme: "dark", kind: "non-text" })],
      recorded
    ).join("\n")
    expect(got).toContain("not measured in this run: toss | light | text")
    expect(got).toContain("not in the baseline: toss | dark | non-text")
    expect(got).not.toMatch(/every count matches/i)
  })

  it.each([
    ["other widths", { widths: [375] }, "375,768,976,1440"],
    ["one theme", { theme: "dark" as const }, "both themes"],
    ["the font CDN let through", { online: true }, "--online"],
  ])("compares nothing for a run with %s, and says why", (_, over, why) => {
    const got = renderBesideBaseline(
      { ...conditions, ...over },
      [row({ fail: 99 })],
      recorded
    )
    expect(got.join("\n")).toMatch(/not compared/i)
    expect(got.join("\n")).toContain(why)
    expect(got.join("\n")).not.toContain("99")
    // The flag this run did not pass would send the reader to the wrong command.
    expect(got.join("\n")).not.toContain("--check-baseline")
  })
})
