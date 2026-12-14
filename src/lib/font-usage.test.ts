import { describe, expect, it } from "vitest"
import { BASELINE_WIDTHS } from "./contrast-baseline"
import {
  foldFontReadings,
  fontUsageHolds,
  judgeFontUsage,
  renderFontUsageFailure,
  renderFontUsageNotes,
  renderFontUsageSummary,
  unusedFamilies,
} from "./font-usage"
import { defined } from "./defined"
import type { FontReading } from "./font-usage"

const FULL = {
  widths: [...BASELINE_WIDTHS],
  themes: ["light", "dark"],
} as const

/** One screen's reading of a preview's own faces. */
const screen = (
  slug: string,
  faces: FontReading["faces"],
  over: Partial<Pick<FontReading, "width" | "theme">> = {}
): FontReading => ({ slug, width: 976, theme: "light", faces, ...over })

/** The same reading on every screen a full sweep opens. */
const everywhere = (
  slug: string,
  faces: FontReading["faces"]
): Array<FontReading> =>
  FULL.widths.flatMap((width) =>
    FULL.themes.map((theme) => screen(slug, faces, { width, theme }))
  )

const baemin = (airStatus: string): FontReading["faces"] => [
  { family: "BM HANNA Pro", status: "error" },
  { family: "BM HANNA Air", status: airStatus },
]

/** The first slug's usage in a fold, which the tests read one slug at a time. */
const firstUsage = (
  readings: Array<FontReading>,
  sweep: Parameters<typeof foldFontReadings>[1] = FULL
) => defined(foldFontReadings(readings, sweep)[0], "the first slug's usage")

/** The first family of a slug's usage. */
const firstFamily = (usage: ReturnType<typeof firstUsage>) =>
  defined(usage.families[0], "the slug's first family")

describe("foldFontReadings", () => {
  it("calls a family used when any face of it was requested on any screen", () => {
    const readings = [
      screen("kbstar", [{ family: "Sub", status: "unloaded" }], { width: 375 }),
      screen("kbstar", [{ family: "Sub", status: "error" }], { width: 1440 }),
    ]
    const kbstar = firstUsage(readings)
    expect(kbstar.families).toEqual([{ family: "Sub", verdict: "used" }])
  })

  it("counts a loaded face and a failed face alike as requested", () => {
    const a = firstUsage([screen("a", [{ family: "F", status: "loaded" }])])
    const b = firstUsage([screen("b", [{ family: "F", status: "error" }])])
    expect(firstFamily(a).verdict).toBe("used")
    expect(firstFamily(b).verdict).toBe("used")
  })

  it("calls a family unused only when every face stayed unloaded on every screen", () => {
    const baeminUsage = firstUsage(everywhere("baemin", baemin("unloaded")))
    expect(baeminUsage.families).toEqual([
      { family: "BM HANNA Pro", verdict: "used" },
      { family: "BM HANNA Air", verdict: "unused" },
    ])
  })

  it("does not call a family unused while a face is still loading", () => {
    const usage = firstUsage(everywhere("baemin", baemin("loading")))
    expect(
      usage.families.find((f) => f.family === "BM HANNA Air")?.verdict
    ).toBe("unsettled")
  })

  it("lets a request seen elsewhere settle a screen that was still loading", () => {
    const readings = [
      screen("a", [{ family: "F", status: "loading" }], { width: 375 }),
      screen("a", [{ family: "F", status: "error" }], { width: 768 }),
    ]
    expect(firstFamily(firstUsage(readings)).verdict).toBe("used")
  })

  it("reads a status it does not know as unsettled, never as unused", () => {
    const usage = firstUsage([screen("a", [{ family: "F", status: "weird" }])])
    expect(firstFamily(usage).verdict).toBe("unsettled")
  })

  it("names each family once however many faces and screens carry it", () => {
    const readings = everywhere("a", [
      { family: "F", status: "unloaded" },
      { family: "F", status: "unloaded" },
    ])
    expect(firstUsage(readings).families).toHaveLength(1)
  })

  it("reads two spellings of one name as one family, as CSS does", () => {
    const readings = [
      screen("a", [
        { family: "Foo", status: "unloaded" },
        { family: "foo", status: "error" },
      ]),
    ]
    expect(firstUsage(readings).families).toEqual([
      { family: "Foo", verdict: "used" },
    ])
  })

  it("keeps a slug with no declared faces, so its list line can be found stale", () => {
    const usage = firstUsage([screen("banksalad", [])])
    expect(usage).toMatchObject({ slug: "banksalad", families: [] })
  })

  it("marks a slug complete only when every baseline width and both themes were swept", () => {
    const readings = [screen("a", [])]
    expect(firstUsage(readings).complete).toBe(true)
    expect(
      firstUsage(readings, { widths: [976], themes: ["light", "dark"] })
        .complete
    ).toBe(false)
    expect(
      firstUsage(readings, { widths: [...BASELINE_WIDTHS], themes: ["dark"] })
        .complete
    ).toBe(false)
  })
})

describe("judgeFontUsage", () => {
  const usages = (faces: FontReading["faces"], swept = FULL) =>
    foldFontReadings(everywhere("baemin", faces), swept)

  it("passes when the only unused family is the one the list names", () => {
    const j = judgeFontUsage(usages(baemin("unloaded")), {
      baemin: ["BM HANNA Air"],
    })
    expect(j.unlisted).toEqual([])
    expect(j.stale).toEqual([])
    expect(fontUsageHolds(j)).toBe(true)
  })

  it("blocks an unused family the list does not name", () => {
    const j = judgeFontUsage(usages(baemin("unloaded")), {})
    expect(j.unlisted).toEqual([{ slug: "baemin", family: "BM HANNA Air" }])
    expect(fontUsageHolds(j)).toBe(false)
  })

  it("blocks a listed family that is used now", () => {
    const j = judgeFontUsage(usages(baemin("error")), {
      baemin: ["BM HANNA Air"],
    })
    expect(j.stale).toEqual([
      { slug: "baemin", family: "BM HANNA Air", why: "used" },
    ])
    expect(fontUsageHolds(j)).toBe(false)
  })

  it("matches a list line to a family without regard to case", () => {
    const j = judgeFontUsage(usages(baemin("unloaded")), {
      baemin: ["bm hanna air"],
    })
    expect(j.unlisted).toEqual([])
    expect(j.stale).toEqual([])
  })

  it("blocks a name written twice on a slug's line, however it is cased", () => {
    const j = judgeFontUsage(usages(baemin("unloaded")), {
      baemin: ["BM HANNA Air", "bm hanna air"],
    })
    expect(j.unlisted).toEqual([])
    expect(j.stale).toEqual([
      { slug: "baemin", family: "bm hanna air", why: "duplicate" },
    ])
    expect(renderFontUsageFailure(j).join("\n")).toMatch(/already on this line/)
  })

  it("calls a gone name gone once, and the repeat a duplicate", () => {
    const j = judgeFontUsage(
      usages([{ family: "BM HANNA Pro", status: "error" }]),
      { baemin: ["Gone", "Gone"] }
    )
    expect(j.stale).toEqual([
      { slug: "baemin", family: "Gone", why: "duplicate" },
      { slug: "baemin", family: "Gone", why: "undeclared" },
    ])
  })

  it("blocks a listed family whose declaration is gone", () => {
    const j = judgeFontUsage(
      usages([{ family: "BM HANNA Pro", status: "error" }]),
      { baemin: ["BM HANNA Air"] }
    )
    expect(j.stale).toEqual([
      { slug: "baemin", family: "BM HANNA Air", why: "undeclared" },
    ])
  })

  it("blocks a list line for a preview the sweep did not find, on a whole-catalogue run", () => {
    const j = judgeFontUsage(usages(baemin("unloaded")), {
      baemin: ["BM HANNA Air"],
      gone: ["Old"],
    })
    expect(j.stale).toEqual([
      { slug: "gone", family: "Old", why: "no-preview" },
    ])
  })

  it("does not judge a list line for a slug the run was not asked about", () => {
    const j = judgeFontUsage(
      usages(baemin("unloaded")),
      { baemin: ["BM HANNA Air"], gone: ["Old"] },
      { wholeCatalogue: false }
    )
    expect(j.stale).toEqual([])
    expect(fontUsageHolds(j)).toBe(true)
  })

  it("blocks a reading that was still loading, as neither unused nor a list problem", () => {
    const j = judgeFontUsage(usages(baemin("loading")), {
      baemin: ["BM HANNA Air"],
    })
    expect(j.unsettled).toEqual([{ slug: "baemin", family: "BM HANNA Air" }])
    expect(j.unlisted).toEqual([])
    expect(j.stale).toEqual([])
    expect(fontUsageHolds(j)).toBe(false)
  })

  describe("a run that swept only some widths or themes", () => {
    const partial = { widths: [976], themes: ["light"] } as const
    const narrow = (faces: FontReading["faces"]) =>
      foldFontReadings(
        [screen("baemin", faces, { width: 976, theme: "light" })],
        { widths: [...partial.widths], themes: [...partial.themes] }
      )

    it("does not block a family that looks unused only because the sweep was narrow", () => {
      const j = judgeFontUsage(
        narrow(baemin("unloaded")),
        {},
        { wholeCatalogue: false }
      )
      expect(j.unlisted).toEqual([])
      expect(j.provisional).toEqual([
        { slug: "baemin", family: "BM HANNA Air" },
      ])
      expect(fontUsageHolds(j)).toBe(true)
    })

    it("does not call a list line stale for what was not swept", () => {
      // The declaration is not in this reading, but a @font-face inside a
      // width-conditioned @media would not be in a narrow-widths one either.
      const j = judgeFontUsage(
        narrow([{ family: "BM HANNA Pro", status: "error" }]),
        { baemin: ["BM HANNA Air"] },
        { wholeCatalogue: false }
      )
      expect(j.stale).toEqual([])
    })

    it("still calls a listed family stale when this narrow sweep saw it used", () => {
      const j = judgeFontUsage(
        narrow(baemin("error")),
        { baemin: ["BM HANNA Air"] },
        { wholeCatalogue: false }
      )
      expect(j.stale).toEqual([
        { slug: "baemin", family: "BM HANNA Air", why: "used" },
      ])
    })

    it("still reports the reading that did not settle", () => {
      const j = judgeFontUsage(
        narrow(baemin("loading")),
        {},
        { wholeCatalogue: false }
      )
      expect(j.unsettled).toHaveLength(1)
    })
  })
})

describe("unusedFamilies", () => {
  it("lists the unused families of one slug, whatever the list says", () => {
    const usage = foldFontReadings(
      everywhere("baemin", baemin("unloaded")),
      FULL
    )
    expect(unusedFamilies(usage, "baemin")).toEqual(["BM HANNA Air"])
    expect(unusedFamilies(usage, "toss")).toEqual([])
  })
})

describe("renderFontUsageFailure", () => {
  const j = (faces: FontReading["faces"], list = {}) =>
    judgeFontUsage(foldFontReadings(everywhere("baemin", faces), FULL), list)

  it("prints nothing when nothing is wrong", () => {
    expect(
      renderFontUsageFailure(
        j(baemin("unloaded"), { baemin: ["BM HANNA Air"] })
      )
    ).toEqual([])
  })

  it("names the slug and family of an unused declaration and the three ways out", () => {
    const text = renderFontUsageFailure(j(baemin("unloaded"))).join("\n")
    expect(text).toContain("baemin")
    expect(text).toContain("BM HANNA Air")
    expect(text).toMatch(/use it/i)
    expect(text).toMatch(/delete the declaration|remove the declaration/i)
    expect(text).toContain("UNUSED_FONT_DECLARATIONS")
  })

  it("tells a stale line to be deleted, with the reason", () => {
    const used = renderFontUsageFailure(
      j(baemin("error"), { baemin: ["BM HANNA Air"] })
    ).join("\n")
    expect(used).toContain("BM HANNA Air")
    expect(used).toMatch(/now used/i)
    const gone = renderFontUsageFailure(
      j([{ family: "BM HANNA Pro", status: "error" }], {
        baemin: ["BM HANNA Air"],
      })
    ).join("\n")
    expect(gone).toMatch(/no swept screen has this declaration in effect/i)
    const missing = renderFontUsageFailure(
      judgeFontUsage([], { gone: ["Old"] })
    ).join("\n")
    expect(missing).toMatch(/no usable preview/i)
  })

  it("prints a reading that did not settle in its own section, not pointing at the list", () => {
    const text = renderFontUsageFailure(j(baemin("loading"))).join("\n")
    expect(text).toMatch(/still loading/i)
    expect(text).toMatch(/not .*judged|could not/i)
    expect(text).not.toContain("UNUSED_FONT_DECLARATIONS")
  })
})

describe("renderFontUsageSummary", () => {
  it("says how many families were read, how many are unused and how many of those the list names", () => {
    const usages = foldFontReadings(
      [
        ...everywhere("baemin", baemin("unloaded")),
        ...everywhere("kbstar", [{ family: "Sub", status: "error" }]),
      ],
      FULL
    )
    const j = judgeFontUsage(usages, { baemin: ["BM HANNA Air"] })
    expect(renderFontUsageSummary(usages, j)).toBe(
      "font usage — 3 font family(ies) declared by 2 preview(s): 1 unused, 1 of them on UNUSED_FONT_DECLARATIONS."
    )
  })

  it("does not call an unused family listed when the list does not name it", () => {
    const usages = foldFontReadings(
      everywhere("baemin", baemin("unloaded")),
      FULL
    )
    const j = judgeFontUsage(usages, {})
    expect(renderFontUsageSummary(usages, j)).toContain("1 unused, 0 of them")
  })
})

describe("renderFontUsageNotes", () => {
  it("prints the families a narrow run saw unused and says it is not a verdict", () => {
    const usages = foldFontReadings([screen("baemin", baemin("unloaded"))], {
      widths: [976],
      themes: ["light"],
    })
    const j = judgeFontUsage(usages, {}, { wholeCatalogue: false })
    const text = renderFontUsageNotes(j).join("\n")
    expect(text).toContain("baemin | BM HANNA Air")
    expect(text).toMatch(/not a verdict/i)
  })

  it("prints nothing for a full run", () => {
    const usages = foldFontReadings(
      everywhere("baemin", baemin("unloaded")),
      FULL
    )
    expect(renderFontUsageNotes(judgeFontUsage(usages, {}))).toEqual([])
  })
})
