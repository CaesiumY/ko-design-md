import { describe, expect, it } from "vitest"
import {
  PUBLISHED_PAIR_TOLERANCE,
  pairClass,
  paletteFingerprint,
  paletteOf,
  parsePairTable,
  readArtifactPalettes,
  readingClass,
  renderPairTable,
  renderReadings,
  splitColourPairs,
  tallyPairs,
  toleranceBand,
} from "./contrast-pairs"
import { hexToOklab, parseOklch } from "./oklch-convert"
import type {
  ObservedColours,
  PairTally,
  Palette,
  TokenTheme,
} from "./contrast-pairs"
import type { DedupedFinding, Finding } from "./contrast-report"

// #808080 is oklch(0.6 0 0) to well inside the tolerance (achromatic, so the
// lightness is the cube root of the luminance): the pair every case below
// builds on.
const GREY = "#808080"
const greyLab = hexToOklab(GREY)!.lab

const entry = (
  name: string,
  L: number,
  observed = false,
  theme: TokenTheme = "both"
): Palette["entries"][number] => ({
  name,
  lab: { L, a: 0, b: 0 },
  observed,
  theme,
})

const palette = (...entries: Palette["entries"]): Palette => ({
  entries,
  translucent: [],
  unreadable: [],
})

// Black at 128/255 — what the browser paints for `oklch(0 0 0 / 50%)` — over
// white is 255 × (1 − 128/255) = 127 per channel: `#7f7f7f`. Over `#eeeeee`
// it is 238 × 127/255 = 118.5…, which rounds to `#777777`.
const VEIL: Palette["translucent"][number] = {
  name: "veil",
  paint: { r: 0, g: 0, b: 0, a: 128 / 255 },
  observed: false,
  theme: "both",
}

describe("parseOklch", () => {
  it("reads lightness, chroma and hue into Oklab", () => {
    const got = parseOklch("oklch(0.6 0 0)")
    expect(got?.alpha).toBeNull()
    expect(got?.lab.L).toBeCloseTo(0.6, 10)
    expect(got?.lab.a).toBeCloseTo(0, 10)
  })

  it("agrees with the hex the catalogue annotates", () => {
    const got = parseOklch("oklch(0.6 0 0)")!.lab
    expect(Math.abs(got.L - greyLab.L)).toBeLessThan(0.001)
  })

  it("reports a written alpha, as a fraction or a percentage", () => {
    expect(parseOklch("oklch(0 0 0 / 5%)")?.alpha).toBeCloseTo(0.05, 10)
    expect(parseOklch("oklch(0 0 0 / 0.3)")?.alpha).toBeCloseTo(0.3, 10)
  })

  it("refuses what it cannot read rather than guessing", () => {
    expect(parseOklch("oklch(none 0 0)")).toBeNull()
    expect(parseOklch("#808080")).toBeNull()
  })
})

describe("paletteOf", () => {
  const md = [
    "---",
    "name: 예시",
    "spacing:",
    "  ## 관측(미발행)",
    "  gap: 8px",
    "colors:",
    "  ## 발행 팔레트",
    "  ink: oklch(0.6 0 0)   # #808080",
    "  ## 관측(미발행)",
    "  muted: oklch(0.4 0 0)   # #555555",
    "  veil: oklch(0 0 0 / 5%)   # #0000000D",
    "typography:",
    "  ## 관측(미발행)",
    "---",
    "본문",
  ].join("\n")

  it("marks the tokens under a listed group as observed and the rest as published", () => {
    const got = paletteOf(md, { groups: ["관측(미발행)"] })
    expect(got.entries.map((e) => [e.name, e.observed])).toEqual([
      ["ink", false],
      ["muted", true],
    ])
  })

  it("keeps a translucent token as paint, not as a colour to match directly", () => {
    // 5% × 255 = 12.75, which the browser paints as 13/255.
    const got = paletteOf(md, { groups: ["관측(미발행)"] })
    expect(got.entries.map((e) => e.name)).not.toContain("veil")
    expect(got.translucent).toEqual([
      {
        name: "veil",
        paint: { r: 0, g: 0, b: 0, a: 13 / 255 },
        observed: true,
        theme: "both",
      },
    ])
  })

  it("reads a light- name as the light side of the dark- twin it prefixes", () => {
    // codeit's palette pairs `light-gray-00` with `dark-gray-00`; a `light-`
    // name with no such twin is just a name.
    const doc = [
      "---",
      "colors:",
      "  light-ink: oklch(0.6 0 0)",
      "  dark-ink: oklch(0.8 0 0)",
      "  light-blue: oklch(0.7 0.1 250)",
      "---",
    ].join("\n")
    expect(paletteOf(doc, {}).entries.map((e) => [e.name, e.theme])).toEqual([
      ["light-ink", "light"],
      ["dark-ink", "dark"],
      ["light-blue", "both"],
    ])
  })

  it("pairs a token with a dark- twin that is a reference row", () => {
    const doc = [
      "---",
      "colors:",
      "  veil: oklch(0 0 0 / 5%)",
      "  ink: oklch(0.2 0 0)",
      '  dark-veil: "{colors.ink}"',
      "---",
    ].join("\n")
    expect(paletteOf(doc, {}).translucent.map((t) => t.theme)).toEqual([
      "light",
    ])
  })

  it("does not pair a token with a dark- twin that refers back to it", () => {
    // `dark-veil` says the dark theme paints `veil` as well — directly, or
    // through another reference row — so `veil` serves both themes.
    const direct = [
      "---",
      "colors:",
      "  veil: oklch(0 0 0 / 5%)",
      '  dark-veil: "{colors.veil}"',
      "---",
    ].join("\n")
    const chained = [
      "---",
      "colors:",
      "  veil: oklch(0 0 0 / 5%)",
      '  overlay: "{colors.veil}"',
      '  dark-veil: "{colors.overlay}"',
      "---",
    ].join("\n")
    for (const doc of [direct, chained]) {
      expect(paletteOf(doc, {}).translucent.map((t) => t.theme)).toEqual([
        "both",
      ])
    }
    const lightPrefixed = [
      "---",
      "colors:",
      "  light-ink: oklch(0.6 0 0)",
      '  dark-ink: "{colors.light-ink}"',
      "---",
    ].join("\n")
    expect(paletteOf(lightPrefixed, {}).entries.map((e) => e.theme)).toEqual([
      "both",
    ])
  })

  it("stops following references where a cycle closes", () => {
    // `dark-veil` and `loop` point at each other and never reach `veil`, so
    // the twin still paints something else in the dark theme.
    const cycle = [
      "---",
      "colors:",
      "  veil: oklch(0 0 0 / 5%)",
      '  dark-veil: "{colors.loop}"',
      '  loop: "{colors.dark-veil}"',
      "---",
    ].join("\n")
    expect(paletteOf(cycle, {}).translucent.map((t) => t.theme)).toEqual([
      "light",
    ])
  })

  it("pairs a token only with a dark- twin in the colors map", () => {
    // A `dark-` row outside the colors map — a gradient stop here — is not a
    // token, so it does not make `ink` the light side of anything.
    const doc = [
      "---",
      "colors:",
      "  ink: oklch(0.6 0 0)",
      "gradients:",
      "  dark-ink: oklch(0.2 0 0)",
      "---",
    ].join("\n")
    expect(paletteOf(doc, {}).entries.map((e) => e.theme)).toEqual(["both"])
  })

  it("reads dark- as dark, a token with a declared dark- twin as light, and any other as both", () => {
    const themed = [
      "---",
      "colors:",
      "  ink: oklch(0.6 0 0)",
      "  dark-ink: oklch(0.8 0 0)",
      "  rule: oklch(0.4 0 0)",
      "  veil: oklch(0 0 0 / 5%)",
      "  dark-veil: oklch(1 0 0 / 5%)",
      "  dark-glow: oklch(1 0 0 / 10%)",
      "---",
    ].join("\n")
    const got = paletteOf(themed, {})
    expect(got.entries.map((e) => [e.name, e.theme])).toEqual([
      ["ink", "light"],
      ["dark-ink", "dark"],
      ["rule", "both"],
    ])
    expect(got.translucent.map((t) => [t.name, t.theme])).toEqual([
      ["veil", "light"],
      ["dark-veil", "dark"],
      ["dark-glow", "dark"],
    ])
  })

  it("does not carry a group from another map into colors", () => {
    // `spacing:` opens with the same group title; `ink` sits under its own.
    const got = paletteOf(md, { groups: ["관측(미발행)"] })
    expect(got.entries.find((e) => e.name === "ink")?.observed).toBe(false)
  })

  it("throws when a listed group is not in the colors map", () => {
    // A renamed heading would otherwise reclassify every token under it in
    // silence — the observed column would just shrink.
    expect(() => paletteOf(md, { groups: ["없는 그룹"] })).toThrow(/없는 그룹/)
  })

  it("marks a listed token as observed wherever its group says otherwise", () => {
    // gs-shop marks single tokens — "라이브 실측 · 공식 문서와 불일치" —
    // inside groups that are otherwise published.
    const got = paletteOf(md, { tokens: ["ink"] })
    expect(got.entries.map((e) => [e.name, e.observed])).toEqual([
      ["ink", true],
      ["muted", false],
    ])
  })

  it("throws when a listed token is not in the colors map", () => {
    expect(() => paletteOf(md, { tokens: ["gap"] })).toThrow(/gap/)
  })

  it("names a definition it could not read instead of dropping it", () => {
    const odd = md.replace("oklch(0.4 0 0)", "oklch(none 0 0)")
    expect(paletteOf(odd, {}).unreadable).toEqual(["muted"])
  })

  it("reads only the colors map, not a gradient's first stop elsewhere", () => {
    // `readDefinitions` matches any `name: oklch(` line in the frontmatter, and
    // a `gradients:` row starts with one — nol's are observed CSS values the
    // colors map never declared.
    const withGradient = md.replace(
      "typography:",
      "gradients:\n  sheen: oklch(0.3 0 0) 0%, oklch(0.9 0 0) 100%\ntypography:"
    )
    expect(paletteOf(withGradient, {}).entries.map((e) => e.name)).toEqual([
      "ink",
      "muted",
    ])
  })

  it("places a colour whose value opens with blanks, as the sidecar publishes it", () => {
    // `"  oklch(…)"` is the colour `oklch(…)` to the sidecar, the drift check
    // and `audit:oklch`; the palette places it the same, under its group.
    const padded = md.replace("ink: oklch(0.6 0 0)", 'ink: "  oklch(0.6 0 0)"')
    const groups = { groups: ["관측(미발행)"] }
    expect(paletteOf(padded, groups).entries).toEqual(
      paletteOf(md, groups).entries
    )
    expect(
      paletteOf(padded, { tokens: ["ink"] }).entries.map((e) => [
        e.name,
        e.observed,
      ])
    ).toEqual([
      ["ink", true],
      ["muted", false],
    ])
  })

  it("reads a CRLF checkout the same as an LF one", () => {
    // CLAUDE.md records `w/crlf` working trees on Windows; a heading regex
    // anchored at `$` would keep the `\r` and miss every listed group.
    const crlf = md.replace(/\n/g, "\r\n")
    expect(paletteOf(crlf, { groups: ["관측(미발행)"] })).toEqual(
      paletteOf(md, { groups: ["관측(미발행)"] })
    )
  })
})

describe("readingClass", () => {
  it("is published when a published token is within the tolerance", () => {
    expect(readingClass(GREY, palette(entry("ink", greyLab.L)))).toBe(
      "published"
    )
  })

  it("holds the line at the tolerance", () => {
    const inside = palette(entry("ink", greyLab.L + 0.0019))
    const outside = palette(entry("ink", greyLab.L + 0.0021))
    expect(PUBLISHED_PAIR_TOLERANCE).toBe(0.002)
    expect(readingClass(GREY, inside)).toBe("published")
    expect(readingClass(GREY, outside)).toBeNull()
  })

  it("is observed when only an observed token matches", () => {
    expect(readingClass(GREY, palette(entry("muted", greyLab.L, true)))).toBe(
      "observed"
    )
  })

  it("prefers published when the same value is both", () => {
    // NOL's observed `membership-dia-main` is the published `nol-blue`.
    const both = palette(
      entry("dia", greyLab.L, true),
      entry("blue", greyLab.L, false)
    )
    expect(readingClass(GREY, both)).toBe("published")
  })

  it("is null for a colour no token matches", () => {
    expect(readingClass(GREY, palette(entry("ink", 0.2)))).toBeNull()
  })

  it("is null for a hex it cannot read", () => {
    expect(readingClass("transparent", palette(entry("ink", 0.2)))).toBeNull()
  })
})

describe("pairClass", () => {
  const p = palette(
    entry("white", 1),
    entry("grey", greyLab.L),
    entry("seen", hexToOklab("#555555")!.lab.L, true)
  )

  it("is both-published when both sides are published tokens", () => {
    expect(pairClass(GREY, "#ffffff", p)).toBe("both-published")
  })

  it("is observed-pair when both are tokens and one is observed", () => {
    expect(pairClass("#555555", "#ffffff", p)).toBe("observed-pair")
  })

  it("is one-token when only one side is a token of either kind", () => {
    expect(pairClass("#555555", "#123456", p)).toBe("one-token")
    expect(pairClass(GREY, "#123456", p)).toBe("one-token")
  })

  it("is no-token when neither side is a token", () => {
    expect(pairClass("#123456", "#654321", p)).toBe("no-token")
  })
})

describe("pairClass with a translucent token", () => {
  const withVeil = (veil = VEIL, ...entries: Palette["entries"]): Palette => ({
    ...palette(entry("white", 1), ...entries),
    translucent: [veil],
  })

  it("counts text painted in a published translucent token over a published background as published", () => {
    // The shape of toss's input placeholder — a published translucent text
    // colour (there `fg-quaternary`, navy-900 at 28%) laid over a published
    // fill and read as one opaque colour — with a plain 50% black here.
    expect(pairClass("#7f7f7f", "#ffffff", withVeil())).toBe("both-published")
  })

  it("counts a translucent token the entry observed as observed", () => {
    expect(
      pairClass("#7f7f7f", "#ffffff", withVeil({ ...VEIL, observed: true }))
    ).toBe("observed-pair")
  })

  it("counts an observed background under a published token as observed", () => {
    const p: Palette = {
      ...palette(entry("seen", 1, true)),
      translucent: [VEIL],
    }
    expect(pairClass("#7f7f7f", "#ffffff", p)).toBe("observed-pair")
  })

  it("leaves a mix the palette cannot explain derived", () => {
    // Black at some other alpha — a preview's own `opacity` or `color-mix`.
    expect(pairClass("#999999", "#ffffff", withVeil())).toBe("one-token")
  })

  it("does not lift text over a background that is not a token", () => {
    // The translucent token over `#eeeeee` is exactly `#777777`, but `#eeeeee`
    // is the preview's own colour: the reading is not the brand's.
    expect(pairClass("#777777", "#eeeeee", withVeil())).toBe("no-token")
  })

  it("composites a background over an opaque token of the palette", () => {
    // A translucent fill has no reading behind it in the pair, so what it
    // was laid over can only be one of the entry's opaque tokens.
    expect(pairClass("#ffffff", "#7f7f7f", withVeil())).toBe("both-published")
  })

  it("does not composite text over a palette token other than its own background", () => {
    // The collector composites text over the backdrop it read, nothing else.
    // `#777777` is the veil over `#eeeeee`, a published token here, but the
    // text sits on the published white, where the veil reads `#7f7f7f`.
    const p = withVeil(VEIL, entry("mist", hexToOklab("#eeeeee")!.lab.L))
    expect(pairClass("#777777", "#ffffff", p)).toBe("one-token")
  })

  it("holds the composite to the same tolerance as a direct match", () => {
    // `#808080` sits one unit off the composite `#7f7f7f`: 0.003381… in Oklab
    // (lightness only, both grey). Outside the default 0.002, and the line
    // falls between 0.00338 and 0.00339.
    expect(pairClass("#808080", "#ffffff", withVeil())).toBe("one-token")
    expect(pairClass("#808080", "#ffffff", withVeil(), 0.00338)).toBe(
      "one-token"
    )
    expect(pairClass("#808080", "#ffffff", withVeil(), 0.00339)).toBe(
      "both-published"
    )
  })

  it("prefers published when a reading is an observed token and a published composite", () => {
    const p = withVeil(VEIL, entry("seen", hexToOklab("#7f7f7f")!.lab.L, true))
    expect(pairClass("#7f7f7f", "#ffffff", p)).toBe("both-published")
  })
})

describe("pairClass in a theme", () => {
  // The veil over white reads `#7f7f7f` (see above). Where the veil is one
  // theme's token, a row of the other theme cannot have been painted with it.
  const veiled = (veil: TokenTheme, white: TokenTheme = "both"): Palette => ({
    ...palette(entry("white", 1, false, white)),
    translucent: [{ ...VEIL, theme: veil }],
  })

  it("composites a token of the row's own theme, or of both", () => {
    expect(
      pairClass("#ffffff", "#7f7f7f", veiled("dark"), undefined, "dark")
    ).toBe("both-published")
    expect(
      pairClass("#ffffff", "#7f7f7f", veiled("light"), undefined, "light")
    ).toBe("both-published")
    expect(
      pairClass("#ffffff", "#7f7f7f", veiled("both"), undefined, "dark")
    ).toBe("both-published")
  })

  it("does not composite a translucent token of the other theme", () => {
    expect(
      pairClass("#ffffff", "#7f7f7f", veiled("light"), undefined, "dark")
    ).toBe("one-token")
    expect(
      pairClass("#7f7f7f", "#ffffff", veiled("dark"), undefined, "light")
    ).toBe("one-token")
  })

  it("does not lay a background over an opaque base of the other theme", () => {
    // White here is a light-only token: a dark row's fill cannot sit on it.
    expect(
      pairClass(
        "#000000",
        "#7f7f7f",
        veiled("both", "light"),
        undefined,
        "dark"
      )
    ).toBe("no-token")
    expect(
      pairClass(
        "#000000",
        "#7f7f7f",
        veiled("both", "light"),
        undefined,
        "light"
      )
    ).toBe("one-token")
  })

  it("still matches a reading to a token of the other theme directly", () => {
    // Only composites are narrowed: a dark row that paints a light-only
    // token's exact value is a choice the preview made, not a coincidence of
    // alpha and base.
    const p = palette(
      entry("white", 1, false, "light"),
      entry("grey", greyLab.L, false, "light")
    )
    expect(pairClass(GREY, "#ffffff", p, undefined, "dark")).toBe(
      "both-published"
    )
  })

  it("narrows an observed token the same way", () => {
    const p: Palette = {
      ...palette(entry("white", 1)),
      translucent: [{ ...VEIL, observed: true, theme: "light" }],
    }
    expect(pairClass("#ffffff", "#7f7f7f", p, undefined, "light")).toBe(
      "observed-pair"
    )
    expect(pairClass("#ffffff", "#7f7f7f", p, undefined, "dark")).toBe(
      "one-token"
    )
  })

  it("looks at every token when no theme is given", () => {
    expect(pairClass("#ffffff", "#7f7f7f", veiled("light"))).toBe(
      "both-published"
    )
  })
})

const row = (over: Partial<DedupedFinding>): DedupedFinding => ({
  slug: "toss",
  theme: "light",
  state: "default",
  kind: "text",
  path: "p",
  sample: "글",
  ratio: 3,
  threshold: 4.5,
  verdict: "fail",
  blockers: [],
  opacityApprox: false,
  fg: GREY,
  bg: "#ffffff",
  widths: [375],
  occurrences: 1,
  ...over,
})

describe("tallyPairs", () => {
  const p = palette(entry("white", 1), entry("grey", greyLab.L))

  it("counts the rows of one verdict by slug and kind, across themes", () => {
    const got = tallyPairs(
      [
        row({}),
        row({ theme: "dark" }),
        row({ fg: "#123456" }),
        row({ kind: "non-text" }),
        row({ verdict: "borderline" }),
        row({ slug: "baemin", fg: "#123456", bg: "#654321" }),
      ],
      () => p,
      "fail"
    )
    expect(got).toEqual<Array<PairTally>>([
      {
        slug: "baemin",
        kind: "text",
        bothPublished: 0,
        observedPair: 0,
        oneToken: 0,
        noToken: 1,
        total: 1,
      },
      {
        slug: "toss",
        kind: "text",
        bothPublished: 2,
        observedPair: 0,
        oneToken: 1,
        noToken: 0,
        total: 3,
      },
      {
        slug: "toss",
        kind: "non-text",
        bothPublished: 1,
        observedPair: 0,
        oneToken: 0,
        noToken: 0,
        total: 1,
      },
    ])
  })
})

describe("tallyPairs in a theme", () => {
  it("classifies each row in its own theme", () => {
    const veiled: Palette = {
      ...palette(entry("white", 1)),
      translucent: [{ ...VEIL, theme: "light" }],
    }
    const got = tallyPairs(
      [
        row({ fg: "#ffffff", bg: "#7f7f7f" }),
        row({ theme: "dark", fg: "#ffffff", bg: "#7f7f7f" }),
      ],
      () => veiled,
      "fail"
    )
    expect(got.map((t) => [t.bothPublished, t.oneToken])).toEqual([[1, 1]])
  })
})

describe("renderReadings", () => {
  it("names each count apart: readings, the two bands, the rows a wider tolerance publishes", () => {
    // `#ffffff` is a token. `#808080` is 0.003 from `grey`, so in the band
    // both times it is read; the light-only veil over white is 0.00338 from
    // it, so in the composite band once. `#7f7f7f` is that composite exactly.
    // At the wider tolerance all three rows are published pairs.
    const p: Palette = {
      ...palette(entry("white", 1), entry("grey", greyLab.L + 0.003)),
      translucent: [{ ...VEIL, theme: "light" }],
    }
    const rows = [
      row({ fg: "#808080" }),
      row({ fg: "#808080", theme: "dark" }),
      row({ fg: "#7f7f7f" }),
    ]
    expect(renderReadings(rows, () => p, "fail")).toBe(
      "readings 6, nearest token in (0.002, 0.005]: 2 · nearest composite there, no token matched: 1 · both-published at 0.005: 3"
    )
  })
})

describe("toleranceBand", () => {
  const p = palette(entry("grey", greyLab.L))

  it("counts the readings of one verdict and those whose nearest token sits in the band", () => {
    const near = palette(entry("grey", greyLab.L + 0.003))
    const got = toleranceBand(
      [row({}), row({ verdict: "borderline" })],
      () => near,
      "fail",
      [0.002, 0.005]
    )
    // One fail row, two readings: #808080 at 0.003 (in), #ffffff far (out).
    expect(got).toEqual({ readings: 2, inBand: 1, compositeInBand: 0 })
  })

  it("leaves out a reading that matches a token, and one with no token near", () => {
    expect(toleranceBand([row({})], () => p, "fail", [0.002, 0.005])).toEqual({
      readings: 2,
      inBand: 0,
      compositeInBand: 0,
    })
  })

  it("counts a reading whose nearest translucent composite sits in the band", () => {
    // The veil over white is `#7f7f7f`; `#808080` is 0.00338 from it (see the
    // composite tolerance test above) and matches no opaque token here. A
    // reading the composite does match (`#7f7f7f`) is not in the band.
    const veiled: Palette = {
      ...palette(entry("white", 1)),
      translucent: [VEIL],
    }
    const got = toleranceBand(
      [row({ fg: "#808080" }), row({ fg: "#7f7f7f" })],
      () => veiled,
      "fail",
      [0.002, 0.005]
    )
    expect(got).toEqual({ readings: 4, inBand: 0, compositeInBand: 1 })
  })

  it("counts a composite in the band only in the row's own theme", () => {
    // `#808080` sits 0.00338 from the light-only veil over white: in the band
    // for a light row, not looked for at all in a dark one.
    const veiled: Palette = {
      ...palette(entry("white", 1)),
      translucent: [{ ...VEIL, theme: "light" }],
    }
    const band = (theme: "light" | "dark") =>
      toleranceBand(
        [row({ theme, fg: "#808080" })],
        () => veiled,
        "fail",
        [0.002, 0.005]
      ).compositeInBand
    expect(band("light")).toBe(1)
    expect(band("dark")).toBe(0)
  })

  it("decides which readings no token matches with the band's own lower edge", () => {
    // `#808080` is 0.0015 from `grey` here and 0.00338 from the veil over
    // white. With the band at 0.002 the token matches it, so neither count
    // takes it; with the band at 0.001 it is in both.
    const nearGrey: Palette = {
      ...palette(entry("white", 1), entry("grey", greyLab.L + 0.0015)),
      translucent: [VEIL],
    }
    const band = (lo: number) =>
      toleranceBand([row({})], () => nearGrey, "fail", [lo, 0.005])
    expect(band(0.002)).toEqual({ readings: 2, inBand: 0, compositeInBand: 0 })
    expect(band(0.001)).toEqual({ readings: 2, inBand: 1, compositeInBand: 1 })
  })
})

describe("the pair table", () => {
  const tally: Array<PairTally> = [
    {
      slug: "toss",
      kind: "text",
      bothPublished: 2,
      observedPair: 1,
      oneToken: 1,
      noToken: 0,
      total: 4,
    },
  ]

  it("round-trips through its writer", () => {
    expect(parsePairTable(renderPairTable(tally))).toEqual(tally)
  })

  it("refuses a row whose columns do not add up to its total", () => {
    const bad = renderPairTable(tally).replace("| 4 |", "| 5 |")
    expect(() => parsePairTable(bad)).toThrow(/toss text/)
  })

  it("refuses a slug and kind written twice", () => {
    // A merge that keeps both the old and the new row: folded into a map, the
    // last one would win and the totals check would compare only it.
    const twice = `${renderPairTable(tally)}\n| toss | text | 1 | 0 | 0 | 0 | 1 |`
    expect(() => parsePairTable(twice)).toThrow(/toss text.*twice/)
  })

  it("refuses a kind that is not text or non-text", () => {
    const bad = renderPairTable(tally).replace(
      "| toss | text |",
      "| toss | txt |"
    )
    expect(() => parsePairTable(bad)).toThrow(/kind/)
  })

  it("refuses a blank count rather than reading it as zero", () => {
    const bad = renderPairTable(tally).replace(
      "| toss | text | 2 |",
      "| toss | text |  |"
    )
    expect(() => parsePairTable(bad)).toThrow(/whole number/)
  })

  it("refuses a row with the wrong number of cells", () => {
    const bad = renderPairTable(tally).replace("| 4 |", "| 4 | 9 |")
    expect(() => parsePairTable(bad)).toThrow(/cells/)
  })

  it("refuses a header it does not know", () => {
    const bad = renderPairTable(tally).replace("one-token", "one")
    expect(() => parsePairTable(bad)).toThrow(/header/)
  })
})

describe("splitColourPairs", () => {
  const raw = (width: number, over: Partial<Finding> = {}): Finding => {
    const { widths: _w, occurrences: _o, ...rest } = row({})
    return { ...rest, width, ...over }
  }

  it("is empty when every folded row kept one colour pair", () => {
    expect(splitColourPairs([raw(375), raw(768)])).toEqual([])
  })

  it("names a row whose widths read different pairs at the same ratio", () => {
    // `keyOf` leaves the pair out of the fold, so this would otherwise be
    // classified by whichever width came first.
    const got = splitColourPairs([raw(375), raw(768, { bg: "#fefefe" })])
    expect(got).toHaveLength(1)
    expect(got[0]).toContain("toss")
  })
})

describe("readArtifactPalettes", () => {
  const raw = (over: Partial<Finding>): Finding => {
    const { widths: _w, occurrences: _o, ...rest } = row({})
    return { ...rest, width: 375, ...over }
  }

  it("refuses a classified slug with no entry in the words the rebaseline command uses", () => {
    // Both commands print this reason; the rebaseline command also gives it
    // for a measured slug with nothing classified (contrast-rebaseline.ts).
    expect(
      readArtifactPalettes([raw({ slug: "gone", verdict: "fail" })], {})
        .problems
    ).toEqual([
      "the artifact measured gone, which has no services/gone.md in this checkout",
    ])
  })
})

describe("paletteFingerprint", () => {
  // A pair table classified against one fingerprint is stale once the entry
  // gives another. Each case below edits one line of this entry and asks only
  // whether the fingerprint moved — not what it is.
  const md = [
    "---",
    "name: 예시",
    "colors:",
    "  ## 발행 팔레트",
    "  ink: oklch(0.6 0 0)   # #808080",
    "  paper: oklch(0.98 0.01 250)   # #f5f8fc",
    "  ## 관측(미발행)",
    "  muted: oklch(0.4 0 0)   # #555555",
    "  veil: oklch(0 0 0 / 5%)   # #0000000D",
    "typography:",
    "  body: 16px",
    "---",
    "본문",
  ].join("\n")
  const observed = { groups: ["관측(미발행)"] }
  const fp = (m: string, o: ObservedColours = observed): string =>
    paletteFingerprint(paletteOf(m, o))
  const edit = (from: string, to: string): string => {
    expect(md, `the fixture has no line ${from}`).toContain(from)
    return md.replace(from, to)
  }

  it("is the same for the same entry and differs when a colour's value does", () => {
    expect(fp(md)).toBe(fp(md))
    expect(fp(edit("ink: oklch(0.6 0 0)", "ink: oklch(0.62 0 0)"))).not.toBe(
      fp(md)
    )
  })

  it("stays put for an edit the classification cannot see", () => {
    const same = {
      "tokens in another order": md.replace(
        "  ink: oklch(0.6 0 0)   # #808080\n  paper: oklch(0.98 0.01 250)   # #f5f8fc",
        "  paper: oklch(0.98 0.01 250)   # #f5f8fc\n  ink: oklch(0.6 0 0)   # #808080"
      ),
      "a renamed token": edit("ink:", "text-strong:"),
      "trailing zeros": edit("oklch(0.6 0 0)", "oklch(0.600 0 0)"),
      "a hue on a colour with no chroma": edit(
        "oklch(0.4 0 0)",
        "oklch(0.4 0 120)"
      ),
      // One turn on, the same colour: its Oklab comes out a float's last bits
      // apart, which is why the digest rounds. These values round together; a
      // pair straddling a rounding edge would not (`paletteFingerprint`).
      "a hue a full turn on": edit("0.01 250)", "0.01 610)"),
      "an alpha as a fraction": edit("/ 5%)", "/ 0.05)"),
      "the hex comment": edit("# #808080", "# #818181"),
      "the prose": edit("본문", "다른 본문"),
      "a field outside colors": edit("body: 16px", "body: 17px"),
      "a gradient's first stop": edit(
        "typography:",
        "gradients:\n  sheen: oklch(0.3 0 0) 0%, oklch(0.9 0 0) 100%\ntypography:"
      ),
    }
    const moved = Object.entries(same)
      .filter(([, m]) => fp(m) !== fp(md))
      .map(([what]) => what)
    expect(moved).toEqual([])
  })

  it("moves for an edit that changes what a pair is classified as", () => {
    const changed = {
      // The same colours, `ink` now observed too. One opaque token only: a
      // case that also moved `veil` would pass on the translucent half alone.
      "the observed list": fp(md, { ...observed, tokens: ["ink"] }),
      // `muted` still observed by name, so only `veil` leaves the list.
      "a translucent token observed no more": fp(md, { tokens: ["muted"] }),
      // A reference row makes `paper` the light side of a twin — the dark
      // theme paints `ink` there — with no colour added or changed.
      "a token's theme": fp(
        edit(
          "  ## 관측(미발행)",
          '  dark-paper: "{colors.ink}"\n  ## 관측(미발행)'
        )
      ),
      "a translucent token's alpha": fp(edit("/ 5%)", "/ 8%)")),
      // A name is not in the digest, but `paletteOf` reads a theme from it:
      // `ink` renamed `dark-ink` is painted in the dark theme only.
      "a rename that changes a theme": fp(edit("ink:", "dark-ink:")),
      "a token added": fp(
        edit("  ## 관측(미발행)", "  line: oklch(0.8 0 0)\n  ## 관측(미발행)")
      ),
    }
    const still = Object.entries(changed)
      .filter(([, f]) => f === fp(md))
      .map(([what]) => what)
    expect(still).toEqual([])
  })

  it("moves when a dark token's value does", () => {
    // Against an entry that already has the twin, so only the value differs.
    const withDark = edit(
      "  ## 관측(미발행)",
      "  dark-paper: oklch(0.2 0.01 250)\n  ## 관측(미발행)"
    )
    expect(
      fp(withDark.replace("oklch(0.2 0.01 250)", "oklch(0.25 0.01 250)"))
    ).not.toBe(fp(withDark))
  })
})
