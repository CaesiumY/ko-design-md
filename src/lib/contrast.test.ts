import { describe, expect, it } from "vitest"
import { defined } from "./defined"
import {
  compositeOver,
  contrastRatio,
  controlTextSample,
  evaluateNonText,
  evaluateText,
  flattenStack,
  isEmojiOnly,
  judge,
  recoverAlpha,
  textThreshold,
} from "./contrast"
import type {
  Blocker,
  Measurement,
  RawColor,
  RawControl,
  RawLayer,
  RawTextLine,
} from "./contrast"
import type {
  ClipBox,
  CoverAgainst,
  OrderBox,
  RawPseudo,
  StopBox,
} from "./contrast-pseudo"

const WHITE = { r: 255, g: 255, b: 255 }
const BLACK = { r: 0, g: 0, b: 0 }

describe("contrastRatio", () => {
  // Fixtures whose expected values come from outside this file: the WCAG 2.x
  // definition fixes the extremes at 21:1 and 1:1, and the two greys are the
  // ones WebAIM's contrast checker publishes as the thresholds for 4.5:1 and
  // 7:1 on white. Nothing here recomputes the ratio the way the code does.
  it("reaches 21:1 for black on white, the maximum sRGB can express", () => {
    expect(contrastRatio(BLACK, WHITE)).toBeCloseTo(21, 5)
  })

  it("is 1:1 for a colour against itself", () => {
    expect(contrastRatio(WHITE, WHITE)).toBeCloseTo(1, 5)
    expect(
      contrastRatio({ r: 118, g: 118, b: 118 }, { r: 118, g: 118, b: 118 })
    ).toBeCloseTo(1, 5)
  })

  it("puts #767676 on white at the published 4.54:1", () => {
    expect(contrastRatio({ r: 118, g: 118, b: 118 }, WHITE)).toBeCloseTo(
      4.54,
      2
    )
  })

  it("puts #595959 on white at the published 7.00:1", () => {
    expect(contrastRatio({ r: 89, g: 89, b: 89 }, WHITE)).toBeCloseTo(7.0, 2)
  })

  it("does not care which colour is named first", () => {
    const fg = { r: 30, g: 90, b: 200 }
    const bg = { r: 240, g: 240, b: 230 }
    expect(contrastRatio(fg, bg)).toBeCloseTo(contrastRatio(bg, fg), 10)
  })
})

describe("recoverAlpha", () => {
  // The collector cannot read a colour's alpha directly: reading a translucent
  // canvas back through getImageData round-trips premultiplied bytes and loses
  // a few units per channel, which is enough to move a 4.52:1 judgement across
  // its threshold. So it paints the same colour twice, once over white and once
  // over black, and this undoes the two composites.
  //
  // Expected values below are the CSS simple-alpha-compositing formula
  // (result = C*a + B*(1-a)) applied BY HAND in the forward direction, so the
  // assertion does not recompute what the implementation computes.
  it("reports alpha 1 and the colour itself when both paints agree", () => {
    const got = recoverAlpha({ r: 18, g: 52, b: 86 }, { r: 18, g: 52, b: 86 })
    expect(got.a).toBeCloseTo(1, 3)
    expect([got.r, got.g, got.b]).toEqual([18, 52, 86])
  })

  it("reports alpha 0 when white stayed white and black stayed black", () => {
    expect(recoverAlpha(WHITE, BLACK).a).toBeCloseTo(0, 3)
  })

  it("recovers 50% black: over white it reads 128, over black it reads 0", () => {
    const got = recoverAlpha({ r: 128, g: 128, b: 128 }, BLACK)
    expect(got.a).toBeCloseTo(0.5, 2)
    expect([got.r, got.g, got.b]).toEqual([0, 0, 0])
  })

  it("recovers 50% red across channels that rounded differently", () => {
    // #ff0000 at 50%: over white (255, 127.5, 127.5), over black (127.5, 0, 0).
    // The canvas rounds each to 255/128/128 and 128/0/0, so the per-channel
    // differences are 127, 128, 128 — not one number. Averaging them is what
    // keeps the recovered alpha off the rounding of any single channel.
    const got = recoverAlpha({ r: 255, g: 128, b: 128 }, { r: 128, g: 0, b: 0 })
    expect(got.a).toBeCloseTo(0.5, 2)
    expect(got.r).toBeCloseTo(255, 0)
    expect(got.g).toBeCloseTo(0, 0)
    expect(got.b).toBeCloseTo(0, 0)
  })

  it("clamps a recovered channel that rounding pushed past 255", () => {
    const got = recoverAlpha({ r: 255, g: 128, b: 128 }, { r: 128, g: 0, b: 0 })
    expect(got.r).toBeLessThanOrEqual(255)
  })
})

describe("compositeOver", () => {
  // Expected values are the CSS simple-alpha-compositing formula worked by
  // hand: C*a + B*(1-a) per channel.
  it("leaves an opaque foreground alone", () => {
    expect(compositeOver({ r: 10, g: 20, b: 30, a: 1 }, WHITE)).toEqual({
      r: 10,
      g: 20,
      b: 30,
    })
  })

  it("leaves the background alone under a fully transparent foreground", () => {
    expect(compositeOver({ r: 10, g: 20, b: 30, a: 0 }, WHITE)).toEqual(WHITE)
  })

  it("puts 50% black on white halfway between them", () => {
    const got = compositeOver({ r: 0, g: 0, b: 0, a: 0.5 }, WHITE)
    expect(got.r).toBeCloseTo(127.5, 6)
  })

  it("mixes each channel independently", () => {
    // 50% #ff0000 over #0000ff: red keeps half of 255, blue keeps half of 255.
    const got = compositeOver(
      { r: 255, g: 0, b: 0, a: 0.5 },
      { r: 0, g: 0, b: 255 }
    )
    expect(got.r).toBeCloseTo(127.5, 6)
    expect(got.g).toBeCloseTo(0, 6)
    expect(got.b).toBeCloseTo(127.5, 6)
  })
})

describe("flattenStack", () => {
  // Layers arrive topmost first, the order `document.elementsFromPoint` uses.
  it("stops at the first opaque layer", () => {
    const got = flattenStack([
      { r: 12, g: 34, b: 56, a: 1 },
      { r: 255, g: 255, b: 255, a: 1 },
    ])
    expect(got.color).toEqual({ r: 12, g: 34, b: 56 })
    expect(got.rootTransparent).toBe(false)
  })

  it("composites one translucent layer onto the opaque one behind it", () => {
    const got = flattenStack([
      { r: 0, g: 0, b: 0, a: 0.5 },
      { r: 255, g: 255, b: 255, a: 1 },
    ])
    expect(got.color.r).toBeCloseTo(127.5, 6)
    expect(got.rootTransparent).toBe(false)
  })

  it("composites translucent layers in order, back to front", () => {
    // Two 50% blacks over white: white → 127.5 → 63.75. Stacking them in the
    // other order would give the same number here, so the third layer is a
    // different colour to make the order observable.
    const got = flattenStack([
      { r: 0, g: 0, b: 0, a: 0.5 },
      { r: 255, g: 0, b: 0, a: 0.5 },
      { r: 255, g: 255, b: 255, a: 1 },
    ])
    // Back to front: white, then 50% red → (255, 127.5, 127.5), then 50% black
    // → (127.5, 63.75, 63.75).
    expect(got.color.r).toBeCloseTo(127.5, 4)
    expect(got.color.g).toBeCloseTo(63.75, 4)
    expect(got.color.b).toBeCloseTo(63.75, 4)
  })

  it("flags a stack that never reaches an opaque layer", () => {
    const got = flattenStack([{ r: 0, g: 0, b: 0, a: 0.5 }])
    expect(got.rootTransparent).toBe(true)
  })

  it("flags an empty stack rather than inventing a background", () => {
    expect(flattenStack([]).rootTransparent).toBe(true)
  })

  it("falls back to white behind a transparent root, as the light site chrome is", () => {
    // The preview is embedded in an iframe on a page whose chrome is pinned to
    // light, so what shows through is white. The flag is what tells a reader
    // the number rests on that assumption.
    expect(flattenStack([]).color).toEqual(WHITE)
  })
})

describe("textThreshold", () => {
  // WCAG 2.x SC 1.4.3: large text is 18pt, or 14pt when bold. The catalogue's
  // previews are authored in CSS px, and 1pt is 4/3px.
  it("asks 4.5:1 of body text", () => {
    expect(textThreshold(16, 400)).toBe(4.5)
  })

  it("asks 3:1 of text at 18pt and above", () => {
    expect(textThreshold(24, 400)).toBe(3)
  })

  it("still asks 4.5:1 just under 18pt", () => {
    expect(textThreshold(23.9, 400)).toBe(4.5)
  })

  it("asks 3:1 of bold text at 14pt and above", () => {
    expect(textThreshold((14 * 4) / 3, 700)).toBe(3)
  })

  it("does not round 14pt up — 18.66px bold is still small text", () => {
    // 14pt is 18.6666…px. Writing the constant as 18.67 would drop 18.666 into
    // the large-text bucket and quietly relax the threshold on real previews.
    expect(textThreshold(18.66, 700)).toBe(4.5)
  })

  it("treats semibold as small text, because WCAG says bold", () => {
    expect(textThreshold(19, 600)).toBe(4.5)
    expect(textThreshold(19, 700)).toBe(3)
  })
})

describe("judge", () => {
  // Reading a colour back as 8-bit channels quantises the ratio by roughly
  // ±0.02, so a value sitting on its threshold cannot honestly be called pass
  // or fail. The band is wider than that error on purpose.
  it("passes a ratio clear of its threshold", () => {
    expect(judge(4.7, 4.5)).toBe("pass")
  })

  it("fails a ratio clear of its threshold", () => {
    expect(judge(3.01, 4.5)).toBe("fail")
  })

  it("calls the samsung light accent button borderline, not a pass", () => {
    // 4.52:1 — white on the published primary-dark.
    expect(judge(4.52, 4.5)).toBe("borderline")
  })

  it("takes the lower edge into the band and gives the upper edge to pass", () => {
    expect(judge(4.4, 4.5)).toBe("borderline")
    expect(judge(4.6, 4.5)).toBe("pass")
    expect(judge(4.39, 4.5)).toBe("fail")
    expect(judge(4.59, 4.5)).toBe("borderline")
  })

  it("applies the same band to the 3:1 threshold", () => {
    expect(judge(2.9, 3)).toBe("borderline")
    expect(judge(1.64, 3)).toBe("fail")
  })
})

// A colour as the collector reports it: the same paint read over white and
// over black, plus the opacity its ancestors impose. Nothing in the browser
// recovers the alpha — that arithmetic lives in `recoverAlpha` alone.
const opaque = (r: number, g: number, b: number, opacity = 1) => ({
  onWhite: { r, g, b },
  onBlack: { r, g, b },
  opacity,
})

describe("evaluateText", () => {
  it("measures black body text on white at the 4.5:1 threshold", () => {
    const got = evaluateText({
      fontSizePx: 16,
      fontWeight: 400,
      fg: opaque(0, 0, 0),
      lines: [{ stack: [opaque(255, 255, 255)], blockers: [] }],
      blockers: [],
    })
    expect(got.ratio).toBeCloseTo(21, 5)
    expect(got.threshold).toBe(4.5)
    expect(got.verdict).toBe("pass")
  })

  it("applies the large-text threshold from the sample's own size", () => {
    const got = evaluateText({
      fontSizePx: 28,
      fontWeight: 400,
      fg: opaque(0, 0, 0),
      lines: [{ stack: [opaque(255, 255, 255)], blockers: [] }],
      blockers: [],
    })
    expect(got.threshold).toBe(3)
  })

  it("composites a translucent backdrop before measuring", () => {
    // 50% black over white is #808080-ish; black text on that is much weaker
    // than 21:1. Reading the top layer alone would report 21 and pass.
    const got = evaluateText({
      fontSizePx: 16,
      fontWeight: 400,
      fg: opaque(0, 0, 0),
      lines: [
        {
          stack: [
            {
              onWhite: { r: 128, g: 128, b: 128 },
              onBlack: { r: 0, g: 0, b: 0 },
              opacity: 1,
            },
            opaque(255, 255, 255),
          ],
          blockers: [],
        },
      ],
      blockers: [],
    })
    expect(got.ratio).toBeLessThan(6)
    expect(got.ratio).toBeGreaterThan(5)
  })

  it("fades the foreground by the opacity its ancestors impose", () => {
    // A disabled-state demo: black text at 40% over white reads as a mid grey,
    // so its contrast is nowhere near 21:1.
    const got = evaluateText({
      fontSizePx: 16,
      fontWeight: 400,
      fg: opaque(0, 0, 0, 0.4),
      lines: [{ stack: [opaque(255, 255, 255)], blockers: [] }],
      blockers: [],
    })
    expect(got.ratio).toBeLessThan(21)
    expect(got.opacityApprox).toBe(true)
  })

  it("withholds a verdict when something blocks the reading", () => {
    // A filter on the text means the colours read are the ones before it, so a
    // single ratio cannot speak for the run. The number is still reported — a
    // reader wants to see it — but the verdict is not pass or fail.
    const got = evaluateText({
      fontSizePx: 16,
      fontWeight: 400,
      fg: opaque(0, 0, 0),
      lines: [{ stack: [opaque(255, 255, 255)], blockers: [] }],
      blockers: ["filter"],
    })
    expect(got.verdict).toBe("indeterminate")
    expect(got.ratio).toBeCloseTo(21, 5)
  })

  it("reports a stack that never reached an opaque layer as a blocker", () => {
    const got = evaluateText({
      fontSizePx: 16,
      fontWeight: 400,
      fg: opaque(0, 0, 0),
      lines: [
        {
          stack: [
            {
              onWhite: { r: 128, g: 128, b: 128 },
              onBlack: { r: 0, g: 0, b: 0 },
              opacity: 1,
            },
          ],
          blockers: [],
        },
      ],
      blockers: [],
    })
    expect(got.blockers).toContain("root-transparent")
    expect(got.verdict).toBe("indeterminate")
  })
})

describe("evaluateNonText", () => {
  const onWhite = [opaque(255, 255, 255)]

  it("asks 3:1 of a component surface, never 4.5:1", () => {
    const got = evaluateNonText({
      fill: opaque(0, 0, 0),
      border: null,
      outer: onWhite,
      blockers: [],
    })
    expect(got?.threshold).toBe(3)
  })

  it("passes a track that stands clear of the surface behind it", () => {
    // #595959 on white is 7:1 — far above the 3:1 SC 1.4.11 asks.
    const got = evaluateNonText({
      fill: opaque(89, 89, 89),
      border: null,
      outer: onWhite,
      blockers: [],
    })
    expect(got?.verdict).toBe("pass")
    expect(got?.basis).toBe("fill")
  })

  it("fails an off-state track that barely separates from its card", () => {
    // A light grey track on a white card.
    const got = evaluateNonText({
      fill: opaque(213, 213, 213),
      border: null,
      outer: onWhite,
      blockers: [],
    })
    expect(got?.verdict).toBe("fail")
  })

  it("judges a bordered control by its border when it has no fill", () => {
    // The radio's shape: transparent inside, a 2px ring doing the work.
    const got = evaluateNonText({
      fill: null,
      border: opaque(89, 89, 89),
      outer: onWhite,
      blockers: [],
    })
    expect(got?.verdict).toBe("pass")
    expect(got?.basis).toBe("border")
  })

  it("lets a strong border rescue a weak fill", () => {
    // Identification needs one visible boundary, not two. A fill that matches
    // its surround is fine when the ring around it is legible.
    const got = evaluateNonText({
      fill: opaque(250, 250, 250),
      border: opaque(0, 0, 0),
      outer: onWhite,
      blockers: [],
    })
    expect(got?.verdict).toBe("pass")
    expect(got?.basis).toBe("border")
  })

  it("fails a control whose fill and border are both faint", () => {
    const got = evaluateNonText({
      fill: opaque(246, 246, 246),
      border: opaque(238, 238, 238),
      outer: onWhite,
      blockers: [],
    })
    expect(got?.verdict).toBe("fail")
  })

  it("sees a border against the fill inside it, not only the surround", () => {
    // A dark chip on a dark page with a light ring: the ring is invisible
    // against what is behind the chip but separates it from its own fill.
    const got = evaluateNonText({
      fill: opaque(0, 0, 0),
      border: opaque(255, 255, 255),
      outer: [opaque(250, 250, 250)],
      blockers: [],
    })
    expect(got?.verdict).toBe("pass")
  })

  it("has nothing to measure when the element has neither fill nor border", () => {
    expect(
      evaluateNonText({
        fill: null,
        border: null,
        outer: onWhite,
        blockers: [],
      })
    ).toBeNull()
  })

  it("withholds a verdict when something blocks the reading", () => {
    const got = evaluateNonText({
      fill: opaque(213, 213, 213),
      border: null,
      outer: onWhite,
      blockers: ["overlay"],
    })
    expect(got?.verdict).toBe("indeterminate")
  })
})

describe("evaluateText — one stack per line box", () => {
  const run = (stacks: Array<Array<ReturnType<typeof opaque>>>) =>
    evaluateText({
      fontSizePx: 16,
      fontWeight: 400,
      fg: opaque(0, 0, 0),
      lines: stacks.map((stack) => ({ stack, blockers: [] })),
      blockers: [],
    })

  it("reports the weakest line box, not whichever came first", () => {
    // A run that wraps across a red band and a blue one. Black on #ff0000 is
    // 5.25:1 and black on #0000ff is 2.44:1 — but the two backdrops have the
    // SAME raw channel sum, so any comparison by summed channels calls them
    // equal and keeps the first. The expected values come from the WCAG
    // formula, not from this implementation.
    expect(run([[opaque(255, 0, 0)], [opaque(0, 0, 255)]]).ratio).toBeCloseTo(
      2.44,
      1
    )
  })

  it("does not care which line box came first", () => {
    const a = run([[opaque(255, 0, 0)], [opaque(0, 0, 255)]])
    const b = run([[opaque(0, 0, 255)], [opaque(255, 0, 0)]])
    expect(a.ratio).toBeCloseTo(b.ratio, 10)
  })

  it("keeps a single line box's reading unchanged", () => {
    expect(run([[opaque(255, 255, 255)]]).ratio).toBeCloseTo(21, 5)
  })

  it("holds a run whose weakest line never reached an opaque layer", () => {
    // Light grey text: strong on the black line, weak on the line that fell
    // through to the white fallback, so that line's blocker has to survive.
    const got = evaluateText({
      fontSizePx: 16,
      fontWeight: 400,
      fg: opaque(240, 240, 240),
      lines: [
        { stack: [opaque(0, 0, 0)], blockers: [] },
        {
          stack: [
            {
              onWhite: { r: 255, g: 255, b: 255 },
              onBlack: { r: 0, g: 0, b: 0 },
              opacity: 1,
            },
          ],
          blockers: [],
        },
      ],
      blockers: [],
    })
    expect(got.blockers).toContain("root-transparent")
    expect(got.verdict).toBe("indeterminate")
  })

  it("keeps a solid line's verdict when the weak line is the solid one", () => {
    // Here the black-backed line is the weaker reading.
    const got = evaluateText({
      fontSizePx: 16,
      fontWeight: 400,
      fg: opaque(40, 40, 40),
      lines: [
        { stack: [opaque(0, 0, 0)], blockers: [] },
        {
          stack: [
            {
              onWhite: { r: 255, g: 255, b: 255 },
              onBlack: { r: 0, g: 0, b: 0 },
              opacity: 1,
            },
          ],
          blockers: [],
        },
      ],
      blockers: [],
    })
    expect(got.blockers).not.toContain("root-transparent")
    expect(got.verdict).toBe("fail")
  })
})

describe("isEmojiOnly", () => {
  // A colour emoji is painted from its own glyph table (COLR/CBDT), so `color`
  // never reaches it and measuring the inherited value says nothing about what
  // is on screen. Everything else is text and must be measured.
  it("holds plain text", () => {
    for (const t of ["확인", "OK", "74,200", "a 1"]) {
      expect(isEmojiOnly(t), t).toBe(false)
    }
  })

  it("holds text made only of digits", () => {
    // `\p{Emoji_Component}` covers the parts a keycap is built from (0-9, `#`,
    // `*`), so a class built on it would drop every digit-only run.
    for (const t of ["3", "12", "00", "128", "#", "*", "1 2"]) {
      expect(isEmojiOnly(t), t).toBe(false)
    }
  })

  it("skips a run that is only emoji", () => {
    for (const t of ["🎂", "😊😊", "🦁"]) {
      expect(isEmojiOnly(t), t).toBe(true)
    }
  })

  it("skips emoji built from more than one code point", () => {
    // A flag is two regional indicators, a keycap is digit + VS16 + U+20E3,
    // and a skin tone is a modifier — none of them is Extended_Pictographic on
    // its own, so a check for that property alone would measure all three.
    expect(isEmojiOnly("🇰🇷")).toBe(true)
    expect(isEmojiOnly("1️⃣")).toBe(true)
    expect(isEmojiOnly("👍🏽")).toBe(true)
  })

  it("keeps a run that mixes emoji with words", () => {
    // The words are still coloured text, whatever sits beside them.
    expect(isEmojiOnly("🎂 케이크")).toBe(false)
    expect(isEmojiOnly("🦁 사자")).toBe(false)
  })
})

describe("evaluateText — a blocker belongs to the line it came from", () => {
  const twoLines = (
    lines: Array<{
      stack: Array<ReturnType<typeof opaque>>
      blockers: Array<"pseudo-background" | "overlay">
    }>
  ) =>
    evaluateText({
      fontSizePx: 16,
      fontWeight: 400,
      fg: opaque(0, 0, 0),
      lines,
      blockers: [],
    })

  it("does not let a held line's blocker withhold a failure the plain lines already make", () => {
    // The weak first line sits on a plain surface; the stronger second line
    // sits over a painted `::before`, which says nothing about the first.
    const got = twoLines([
      { stack: [opaque(80, 80, 80)], blockers: [] },
      { stack: [opaque(255, 255, 255)], blockers: ["pseudo-background"] },
    ])
    expect(got.verdict).toBe("fail")
    expect(got.blockers).toEqual([])
  })

  it("holds a run on a held line's blocker when the plain lines pass", () => {
    const got = twoLines([
      { stack: [opaque(80, 80, 80)], blockers: ["pseudo-background"] },
      { stack: [opaque(255, 255, 255)], blockers: [] },
    ])
    expect(got.verdict).toBe("indeterminate")
    expect(got.blockers).toContain("pseudo-background")
  })

  it("keeps a blocker that belongs to the whole node, whichever line wins", () => {
    // `text-fill` and a filter on the text element itself are properties of
    // the run, not of one line box.
    const got = evaluateText({
      fontSizePx: 16,
      fontWeight: 400,
      fg: opaque(0, 0, 0),
      blockers: ["text-fill"],
      lines: [
        { stack: [opaque(80, 80, 80)], blockers: [] },
        { stack: [opaque(255, 255, 255)], blockers: [] },
      ],
    })
    expect(got.verdict).toBe("indeterminate")
    expect(got.blockers).toContain("text-fill")
  })

  it("does not report the same blocker twice", () => {
    const got = evaluateText({
      fontSizePx: 16,
      fontWeight: 400,
      fg: opaque(0, 0, 0),
      blockers: ["pseudo-background"],
      lines: [{ stack: [opaque(80, 80, 80)], blockers: ["pseudo-background"] }],
    })
    expect(got.blockers).toEqual(["pseudo-background"])
  })
})

// An element in the paint order: a `position: relative` block with no
// `z-index` and nothing else that makes a stacking context, unless a case
// says otherwise.
const orderBox = (over: Partial<OrderBox> = {}): OrderBox => ({
  position: "relative",
  zIndex: "auto",
  parentDisplay: "block",
  contextProps: [],
  pointerEvents: "auto",
  visibility: "visible",
  canvas: false,
  draws: false,
  hit: true,
  ...over,
})

// A painted `::before`/`::after` as the collector hands it over. By default it
// fills its containing block: the padding box starts at (100, 200) and the
// pseudo-element is 300x120 from there, so it spans x 100..400 and y 200..320
// and covers the line box x 200..300, y 248..272. Each case moves one value
// and says where the box lands, worked out from the CSS rather than by the
// code.
const pseudo = (over: Partial<RawPseudo> = {}): RawPseudo => ({
  position: "absolute",
  transform: "none",
  translate: "none",
  rotate: "none",
  scale: "none",
  boxSizing: "content-box",
  top: "0px",
  left: "0px",
  width: "300px",
  height: "120px",
  marginTop: "0px",
  marginLeft: "0px",
  paddingTop: "0px",
  paddingRight: "0px",
  paddingBottom: "0px",
  paddingLeft: "0px",
  borderTopWidth: "0px",
  borderRightWidth: "0px",
  borderBottomWidth: "0px",
  borderLeftWidth: "0px",
  borders: [
    { style: "none", colour: opaque(0, 0, 0) },
    { style: "none", colour: opaque(0, 0, 0) },
    { style: "none", colour: opaque(0, 0, 0) },
    { style: "none", colour: opaque(0, 0, 0) },
  ],
  boxShadow: "none",
  backdropFilter: "none",
  containingBlock: {
    left: 100,
    top: 200,
    display: "block",
    transforms: [],
  },
  unsure: [],
  area: { left: 200, top: 248, right: 300, bottom: 272 },
  ownerBox: { left: 100, top: 200, right: 400, bottom: 320 },
  ownerRadii: ["0px", "0px", "0px", "0px"],
  ownerBackgroundClip: "border-box",
  unhitPaint: false,
  nearBoxes: [],
  nearPseudos: [],
  ownerCornerShapes: ["round", "round", "round", "round"],
  cornerShapes: ["round", "round", "round", "round"],
  which: "before",
  content: '""',
  zIndex: "auto",
  paint: opaque(0, 0, 0),
  radii: ["0px", "0px", "0px", "0px"],
  backgroundClip: "border-box",
  clipPath: "none",
  maskImage: "none",
  mixBlendMode: "normal",
  outline: {
    style: "none",
    width: "0px",
    offset: "0px",
    colour: opaque(0, 0, 0),
  },
  owner: orderBox(),
  // Where it paints against the text is unknown unless a case says so, so a
  // box that covers the line holds it.
  chain: null,
  ...over,
})

// A 2px rule 100px down the containing block: y 300..302, under the line.
const rule = (over: Partial<RawPseudo> = {}): RawPseudo =>
  pseudo({ top: "100px", height: "2px", ...over })

// A colour the canvas reads back as nothing: white over white, black over
// black — `transparent`, or a background that is not set.
const CLEAR: RawColor = {
  onWhite: { r: 255, g: 255, b: 255 },
  onBlack: { r: 0, g: 0, b: 0 },
  opacity: 1,
}

// Four border sides, top first and clockwise: each width as computed style
// writes it, drawn `style` in `colour` wherever the width is not 0px.
const edges = (
  widths: [string, string, string, string],
  colours: [RawColor, RawColor, RawColor, RawColor] = [
    opaque(0, 0, 0),
    opaque(0, 0, 0),
    opaque(0, 0, 0),
    opaque(0, 0, 0),
  ],
  style = "solid"
): Partial<RawPseudo> => ({
  borderTopWidth: widths[0],
  borderRightWidth: widths[1],
  borderBottomWidth: widths[2],
  borderLeftWidth: widths[3],
  borders: [0, 1, 2, 3].map((i) => ({
    style: widths[i] === "0px" ? "none" : style,
    colour: colours[i],
  })) as RawPseudo["borders"],
})

describe("a pseudo-element holds only a reading it can reach", () => {
  // Black text on white, 21:1 — a pass whenever nothing holds it.
  const textOver = (pseudos: Array<RawPseudo>, blockers: Array<Blocker> = []) =>
    evaluateText({
      fontSizePx: 16,
      fontWeight: 400,
      fg: opaque(0, 0, 0),
      lines: [{ stack: [{ ...opaque(255, 255, 255), pseudos }], blockers }],
      blockers: [],
    })
  const held = { verdict: "indeterminate", blockers: ["pseudo-background"] }
  const judged = { verdict: "pass", blockers: [] }

  it("holds a line whose box the pseudo-element's box covers", () => {
    expect(textOver([pseudo()])).toMatchObject(held)
  })

  it("judges a line beside a decoration whose box misses it", () => {
    const got = textOver([rule()])
    expect(got).toMatchObject(judged)
    expect(got.ratio).toBeCloseTo(21, 5)
  })

  it("works the box out for a fixed pseudo-element the same way", () => {
    expect(textOver([rule({ position: "fixed" })])).toMatchObject(judged)
    expect(textOver([pseudo({ position: "fixed" })])).toMatchObject(held)
  })

  it("holds a pseudo-element in normal flow, whose box is not in its values", () => {
    expect(textOver([rule({ position: "static" })])).toMatchObject(held)
    expect(textOver([rule({ position: "relative" })])).toMatchObject(held)
  })

  it("moves the box by a translation of its own", () => {
    // `translate(-50%, -50%)` and the like come back from computed style as a
    // matrix in pixels. Moved 50px up, the rule is y 250..252, across the
    // line; moved 200px down, the wash is y 400..520, clear of it.
    expect(
      textOver([rule({ transform: "matrix(1, 0, 0, 1, 0, -50)" })])
    ).toMatchObject(held)
    expect(
      textOver([pseudo({ transform: "matrix(1, 0, 0, 1, 0, 200)" })])
    ).toMatchObject(judged)
  })

  it("holds a transformed pseudo-element, by any of the four properties", () => {
    expect(
      textOver([rule({ transform: "matrix(1, 0, 0, 1.5, 0, -100)" })])
    ).toMatchObject(held)
    // The `translate` property keeps a percentage as written, so it is not
    // read as an offset.
    expect(textOver([rule({ translate: "0px -100px" })])).toMatchObject(held)
    expect(textOver([rule({ rotate: "90deg" })])).toMatchObject(held)
    expect(textOver([rule({ scale: "1 60" })])).toMatchObject(held)
  })

  it("holds a line the box covers only in part", () => {
    // A highlighter under the lower part of the line: y 266..276 against a
    // line box of y 248..272. It misses the line's centre (y 260), and the
    // glyphs' lower part still sits on it.
    expect(textOver([pseudo({ top: "66px", height: "10px" })])).toMatchObject(
      held
    )
  })

  it("judges a line whose box the pseudo-element only touches", () => {
    // y 272..274 starts where the line box ends: no row of the line is on it.
    expect(textOver([pseudo({ top: "72px", height: "2px" })])).toMatchObject(
      judged
    )
  })

  it("places the box from `left`, never from `right`", () => {
    // `left: 0; right: 0; width: 40px` is over-constrained and `right` gives
    // way: x 100..140, missing a line at x 360..400. This pins only the
    // arithmetic; that the browser reports `left` as the value that holds is
    // the self-check's `.side` panel (scripts/fixtures/pseudo-background.html).
    expect(
      textOver([
        pseudo({
          width: "40px",
          area: { left: 360, top: 248, right: 400, bottom: 272 },
        }),
      ])
    ).toMatchObject(judged)
  })

  it("adds the margin to `left` and `top`", () => {
    // 40x20 with a 200px left margin and a 40px top margin: x 300..340,
    // y 240..260 — over a line at x 310..330, y 245..255. Without the
    // margins it would be x 100..140, y 200..220, and miss it.
    const box = {
      width: "40px",
      height: "20px",
      area: { left: 310, top: 245, right: 330, bottom: 255 },
    }
    expect(
      textOver([pseudo({ ...box, marginLeft: "200px", marginTop: "40px" })])
    ).toMatchObject(held)
  })

  it("adds padding and border to a content-box width, not to a border-box one", () => {
    // A 40px width with 20px padding and 5px border each side: x 100..190 as
    // content-box, over a line at x 160..180; x 100..140 as border-box,
    // beside it.
    const box = {
      width: "40px",
      paddingLeft: "20px",
      paddingRight: "20px",
      borderLeftWidth: "5px",
      borderRightWidth: "5px",
      area: { left: 160, top: 248, right: 180, bottom: 272 },
    }
    expect(textOver([pseudo(box)])).toMatchObject(held)
    expect(
      textOver([pseudo({ ...box, boxSizing: "border-box" })])
    ).toMatchObject(judged)
  })

  it("holds when a value is not in pixels, rather than reading it as a miss", () => {
    expect(textOver([rule({ width: "auto" })])).toMatchObject(held)
    expect(textOver([rule({ top: "" })])).toMatchObject(held)
  })

  it("holds when the containing block is not a plain block box", () => {
    const cb = (over: Partial<RawPseudo["containingBlock"]>) =>
      rule({
        containingBlock: {
          left: 100,
          top: 200,
          display: "block",
          transforms: [],
          ...over,
        },
      })
    // An inline containing block is its fragments' box, not one rect.
    expect(textOver([cb({ display: "inline" })])).toMatchObject(held)
    // A scale on it, or on anything above it, changes the units of its rect.
    expect(
      textOver([cb({ transforms: ["matrix(1.05, 0, 0, 1.05, 0, 0)"] })])
    ).toMatchObject(held)
    expect(textOver([cb({ transforms: ["2"] })])).toMatchObject(held)
    // A translation only moves it, and its rect is read after the move.
    expect(
      textOver([cb({ transforms: ["matrix(1, 0, 0, 1, 12, -4.5)"] })])
    ).toMatchObject(judged)
  })

  it("holds when something leaves the box, or where it paints, a guess", () => {
    // A property that may capture the box somewhere the walk did not stop —
    // here a promised transform — leaves its origin a guess.
    expect(
      textOver([rule({ unsure: ["will-change: transform"] })])
    ).toMatchObject(held)
    // A blur paints past the box it is worked out from, onto a line beside it.
    expect(textOver([rule({ unsure: ["filter: blur(12px)"] })])).toMatchObject(
      held
    )
  })

  it("holds when any one of several pseudo-elements may reach the line", () => {
    expect(textOver([rule(), pseudo()])).toMatchObject(held)
  })

  it("keeps a line's other reasons after its pseudo-element is released", () => {
    expect(textOver([rule()], ["overlay"])).toMatchObject({
      verdict: "indeterminate",
      blockers: ["overlay"],
    })
  })

  describe("behind a non-text surface", () => {
    // A mid-grey dot, channels 118, on white: 4.54:1, over 3:1 when judged.
    const dotOver = (pseudos: Array<RawPseudo>) =>
      evaluateNonText({
        fill: opaque(118, 118, 118),
        border: null,
        outer: [{ ...opaque(255, 255, 255), pseudos }],
        blockers: [],
      })

    it("holds when the box reaches the surface", () => {
      expect(dotOver([pseudo()])).toMatchObject(held)
    })

    it("judges the surface when the box misses it", () => {
      expect(dotOver([rule()])).toMatchObject(judged)
    })
  })

  describe("one that paints only its border", () => {
    // No background: what it paints is the band of each side it draws, so
    // the box covering the line is not enough to hold it.
    const frame = (over: Partial<RawPseudo> = {}): RawPseudo =>
      pseudo({
        paint: CLEAR,
        boxSizing: "border-box",
        ...edges(["4px", "4px", "4px", "4px"]),
        ...over,
      })

    it("judges a line inside a hollow frame its bands do not reach", () => {
      // Border box x 100..400, y 200..320 with 4px sides: the bands are
      // y 200..204 and 316..320, x 100..104 and 396..400. The line box,
      // x 200..300 and y 248..272, touches none of them.
      const got = textOver([frame()])
      expect(got).toMatchObject(judged)
      expect(got.ratio).toBeCloseTo(21, 5)
    })

    it("holds a line a band reaches", () => {
      // A 30px top side: y 200..230. Moved 30px down, it is y 230..260,
      // across the line's top half.
      expect(
        textOver([
          frame({ ...edges(["30px", "0px", "0px", "0px"]), top: "30px" }),
        ])
      ).toMatchObject(held)
    })

    it("judges a line only a transparent side reaches", () => {
      // The same 30px top side, now transparent: nothing is painted there.
      // The 4px left side, x 100..104, misses the line.
      const black = opaque(0, 0, 0)
      expect(
        textOver([
          frame({
            ...edges(
              ["30px", "0px", "0px", "4px"],
              [CLEAR, black, black, black]
            ),
            top: "30px",
          }),
        ])
      ).toMatchObject(judged)
    })

    it("places the band of a border triangle drawn on a box of no size", () => {
      // A speech-bubble tail: `width: 0; height: 0` and a 10px top side
      // between two transparent 10px sides, at `left: 140px; top: 30px`. The
      // box is 20x10, x 240..260 and y 230..240, and the top band is all of
      // it — clear of the line at y 248..272.
      const clear = CLEAR
      const black = opaque(0, 0, 0)
      const tail = (top: string) =>
        pseudo({
          paint: CLEAR,
          width: "0px",
          height: "0px",
          left: "140px",
          top,
          ...edges(
            ["10px", "10px", "0px", "10px"],
            [black, clear, clear, clear]
          ),
        })
      expect(textOver([tail("30px")])).toMatchObject(judged)
      // 10px further down it is y 240..250, over the line's top two rows.
      expect(textOver([tail("40px")])).toMatchObject(held)
    })

    it("holds as before when the box paints a background as well", () => {
      // The bands miss the line, but the background fills the box under it.
      expect(textOver([frame({ paint: opaque(0, 0, 0) })])).toMatchObject(held)
    })

    it("holds where something else of it may paint inside the frame", () => {
      // Glyphs or an image by its `content`.
      expect(textOver([frame({ content: '"→"' })])).toMatchObject(held)
      // A backdrop filter, with `unsure` left empty: the frame's own check
      // holds it, as it must for a pseudo-element read only for where it lies.
      expect(textOver([frame({ backdropFilter: "blur(4px)" })])).toMatchObject(
        held
      )
      // An inset shadow 60px deep, or an outline drawn 50px inside the box,
      // reaches the line past the bands.
      expect(
        textOver([frame({ boxShadow: "rgb(0, 0, 0) 0px 0px 0px 60px inset" })])
      ).toMatchObject(held)
      expect(
        textOver([
          frame({
            outline: {
              style: "solid",
              width: "2px",
              offset: "-50px",
              colour: opaque(0, 0, 0),
            },
          }),
        ])
      ).toMatchObject(held)
      // A corner shape other than round, whose curve is not worked out.
      expect(
        textOver([
          frame({
            radii: ["8px", "0px", "0px", "0px"],
            cornerShapes: ["bevel", "round", "round", "round"],
          }),
        ])
      ).toMatchObject(held)
    })

    it("counts a rounded corner's paint inside a square of its radius", () => {
      // The inner curve brings the paint in past the bands, but never past
      // the radius from the corner. An 8px top-left corner: x 100..108,
      // y 200..208, clear of the line.
      expect(
        textOver([frame({ radii: ["8px", "0px", "0px", "0px"] })])
      ).toMatchObject(judged)
      // A 120px top-right corner: x 280..400, y 200..320, over the line's
      // right end at x 280..300.
      expect(
        textOver([frame({ radii: ["0px", "120px", "0px", "0px"] })])
      ).toMatchObject(held)
      // As a percentage of the 300x120 box: 40% is 120px wide and 48px
      // tall, x 280..400 and y 200..248 — it ends where the line starts.
      expect(
        textOver([frame({ radii: ["0px", "40%", "0px", "0px"] })])
      ).toMatchObject(judged)
      expect(
        textOver([frame({ radii: ["0px", "41%", "0px", "0px"] })])
      ).toMatchObject(held)
    })

    it("judges a form control's text inside the frame the same way", () => {
      const field = (pseudos: Array<RawPseudo>) => {
        const shown = controlTextSample({
          path: "div.field > input",
          tag: "input",
          type: "text",
          value: "홍길동",
          placeholder: "",
          placeholderShown: false,
          selectedText: "",
          listbox: false,
          own: {
            fg: opaque(0, 0, 0),
            fontSizePx: 16,
            fontWeight: 400,
            textFill: false,
          },
          placeholderStyle: {
            fg: opaque(0, 0, 0),
            fontSizePx: 16,
            fontWeight: 400,
            textFill: false,
          },
          lines: [
            { stack: [{ ...opaque(255, 255, 255), pseudos }], blockers: [] },
          ],
          blockers: [],
        })
        if (shown === null) throw new Error("the field shows its value")
        return evaluateText(shown.sample)
      }
      expect(field([frame()])).toMatchObject(judged)
      expect(
        field([frame({ ...edges(["30px", "0px", "0px", "0px"]), top: "30px" })])
      ).toMatchObject(held)
    })

    it("judges a non-text surface inside the frame the same way", () => {
      // The surface is the line box, grown by 2px for the colour just outside
      // it: x 198..302, y 246..274. The 4px frame still misses it; a 50px
      // top side, y 200..250, reaches it.
      const dotOver = (pseudos: Array<RawPseudo>) =>
        evaluateNonText({
          fill: opaque(118, 118, 118),
          border: null,
          outer: [{ ...opaque(255, 255, 255), pseudos }],
          blockers: [],
        })
      expect(dotOver([frame()])).toMatchObject(judged)
      expect(
        dotOver([frame(edges(["50px", "0px", "0px", "0px"]))])
      ).toMatchObject(held)
    })
  })

  describe("one that paints a shadow or an outline (#702)", () => {
    // No background and no border: what it paints is its shadows and its
    // outline, so the box covering the line is not enough to hold it.
    const bare = (over: Partial<RawPseudo> = {}): RawPseudo =>
      pseudo({ paint: CLEAR, ...over })
    // The 2px rule at y 300..302 with nothing but a shadow.
    const shadowed = (boxShadow: string, over: Partial<RawPseudo> = {}) =>
      rule({ paint: CLEAR, boxShadow, ...over })
    const ring = (style: string, width: string, offset: string) => ({
      outline: { style, width, offset, colour: opaque(0, 0, 0) },
    })

    it("judges a line inside a hairline ring an inset shadow draws", () => {
      // zigbang's buttons: `inset: 0` and `inset 0 0 0 1px`. The box,
      // x 100..400 and y 200..320, covers the line, but the ring is the
      // outermost pixel of it.
      const got = textOver([
        bare({ boxShadow: "rgb(0, 0, 0) 0px 0px 0px 1px inset" }),
      ])
      expect(got).toMatchObject(judged)
      expect(got.ratio).toBeCloseTo(21, 5)
    })

    it("holds a line an inset shadow reaches in to", () => {
      // The line is 48px in from the top and the bottom, 100px from the
      // sides. A 48px spread ends where it starts; 49px is over it.
      const inset = (shadow: string) => textOver([bare({ boxShadow: shadow })])
      expect(inset("rgb(0, 0, 0) 0px 0px 0px 48px inset")).toMatchObject(judged)
      expect(inset("rgb(0, 0, 0) 0px 0px 0px 49px inset")).toMatchObject(held)
      // A blur paints half again as far as its radius: 20px of spread and a
      // 20px blur reach 50px in, a 10px blur 35px.
      expect(inset("rgb(0, 0, 0) 0px 0px 20px 20px inset")).toMatchObject(held)
      expect(inset("rgb(0, 0, 0) 0px 0px 10px 20px inset")).toMatchObject(
        judged
      )
      // An offset moves the hole, so the deepest side is spread plus it:
      // 20 + 20 = 40px clears the line, 20 + 30 = 50px does not.
      expect(inset("rgb(0, 0, 0) 0px 20px 0px 20px inset")).toMatchObject(
        judged
      )
      expect(inset("rgb(0, 0, 0) -30px 0px 0px 20px inset")).toMatchObject(held)
    })

    it("counts an inset shadow's corners by how the browser rounds them", () => {
      // A diagonal offset of 30px each way moves the hole 42.4px, past a
      // 40px negative spread: at a rounded corner a sliver of paint is left,
      // so 2.4px deep and the corner squares of 60 + 40px are counted, and
      // the top-left one, x 102..202 and y 202..302, reaches the line.
      const inset = (shadow: string, radius: string) =>
        textOver([
          bare({
            boxShadow: shadow,
            radii: [radius, radius, radius, radius],
          }),
        ])
      expect(
        inset("rgb(0, 0, 0) 30px 30px 0px -40px inset", "60px")
      ).toMatchObject(held)
      // A square corner stays square however the spread grows the hole:
      // 70px of negative spread under a 70px blur is a ring 35px deep,
      // x 100..135 at its nearest, clear of the line, with no square at
      // the corners.
      expect(
        inset("rgb(0, 0, 0) 0px 0px 70px -70px inset", "0px")
      ).toMatchObject(judged)
    })

    it("counts a rounded inset shadow's corners even when it is no deeper than 0", () => {
      // 30px wide and 70px tall ellipses at the corners (150px by 50px, plus
      // the 20px negative spread). An offset of 14px each way leaves the hole
      // -0.2px deep, but an elliptical corner is not cleared evenly by the
      // spread: paint may be left near the curve, so the corner squares,
      // x 100..270 and y 200..270 at the top left, count and reach the line.
      expect(
        textOver([
          bare({
            boxShadow: "rgb(0, 0, 0) 14px 14px 0px -20px inset",
            radii: ["150px 50px", "150px 50px", "150px 50px", "150px 50px"],
          }),
        ])
      ).toMatchObject(held)
    })

    it("holds a line an outline drawn far inside the box crosses", () => {
      // An offset of -100px folds a 300x120 box past itself: the browser
      // keeps the outline at least twice its width across, centred, so a 2px
      // one is a 104x4 bar at x 198..302 and y 258..262, over the line.
      expect(textOver([bare(ring("solid", "2px", "-100px"))])).toMatchObject(
        held
      )
    })

    it("holds a line an outer shadow reaches by its offset, blur or spread", () => {
      // The rule is y 300..302, 28px under the line's bottom at 272.
      expect(
        textOver([shadowed("rgb(0, 0, 0) 0px -20px 0px 0px")])
      ).toMatchObject(judged)
      expect(
        textOver([shadowed("rgb(0, 0, 0) 0px -30px 0px 0px")])
      ).toMatchObject(held)
      // A 16px blur reaches 24px out, a 20px one 30px.
      expect(
        textOver([shadowed("rgb(0, 0, 0) 0px 0px 16px 0px")])
      ).toMatchObject(judged)
      expect(
        textOver([shadowed("rgb(0, 0, 0) 0px 0px 20px 0px")])
      ).toMatchObject(held)
      // A 28px spread ends where the line does; 29px is over it.
      expect(
        textOver([shadowed("rgb(0, 0, 0) 0px 0px 0px 28px")])
      ).toMatchObject(judged)
      expect(
        textOver([shadowed("rgb(0, 0, 0) 0px 0px 0px 29px")])
      ).toMatchObject(held)
      // A negative spread shrinks the shadow, but is not counted: the blur
      // alone still reaches 30px out.
      expect(
        textOver([shadowed("rgb(0, 0, 0) 0px 0px 20px -10px")])
      ).toMatchObject(held)
    })

    it("counts nothing for a transparent shadow or an inset one of no size", () => {
      expect(
        textOver([
          bare({ boxShadow: "rgba(0, 0, 0, 0) 0px 0px 0px 60px inset" }),
        ])
      ).toMatchObject(judged)
      expect(
        textOver([
          bare({ boxShadow: "oklch(0 0 0 / 0) 0px 0px 0px 60px inset" }),
        ])
      ).toMatchObject(judged)
      expect(
        textOver([bare({ boxShadow: "rgb(0, 0, 0) 0px 0px 0px 0px inset" })])
      ).toMatchObject(judged)
      // A colour whose alpha is not read is counted as paint.
      expect(
        textOver([
          bare({ boxShadow: "oklch(0 0 0 / var) 0px 0px 0px 60px inset" }),
        ])
      ).toMatchObject(held)
    })

    it("holds when any one of several shadows reaches the line", () => {
      expect(
        textOver([
          bare({
            boxShadow:
              "rgb(0, 0, 0) 0px 0px 0px 1px inset, rgb(0, 0, 0) 0px 0px 0px 60px inset",
          }),
        ])
      ).toMatchObject(held)
      expect(
        textOver([
          shadowed(
            "rgba(0, 0, 0, 0.5) 0px 2px 4px 0px, rgb(0, 0, 0) 0px -30px 0px 0px"
          ),
        ])
      ).toMatchObject(held)
    })

    it("holds a line an outline reaches past the box, or inside it", () => {
      // A 2px ring 20px out from the rule runs y 278..324; 28px out, 270..332.
      expect(
        textOver([rule({ paint: CLEAR, ...ring("solid", "2px", "20px") })])
      ).toMatchObject(judged)
      expect(
        textOver([rule({ paint: CLEAR, ...ring("solid", "2px", "28px") })])
      ).toMatchObject(held)
      // Drawn inside the covering box: 10px in it runs y 208..210 and
      // x 108..110, clear of the line; 50px in, y 248..250, over it.
      expect(textOver([bare(ring("solid", "2px", "-10px"))])).toMatchObject(
        judged
      )
      expect(textOver([bare(ring("solid", "2px", "-50px"))])).toMatchObject(
        held
      )
    })

    it("holds where the shadow or the outline cannot be read", () => {
      // Far from the line, but how far it paints is not known.
      expect(
        textOver([shadowed("rgb(0, 0, 0) 1em 0px 0px 0px")])
      ).toMatchObject(held)
      expect(textOver([shadowed("rgb(0, 0, 0) 0px")])).toMatchObject(held)
      expect(
        textOver([shadowed("rgb(0, 0, 0) red 0px 0px 0px 0px")])
      ).toMatchObject(held)
      expect(
        textOver([rule({ paint: CLEAR, ...ring("solid", "0.1em", "0px") })])
      ).toMatchObject(held)
      // The browser's own focus ring, drawn where its width does not say.
      expect(
        textOver([rule({ paint: CLEAR, ...ring("auto", "1px", "0px") })])
      ).toMatchObject(held)
    })

    it("counts a rounded corner's paint into the hole of a ring", () => {
      // The ring's hole is x 101..399, y 201..319. A bottom-left radius
      // brings the paint in as far as its radius from the hole's corner:
      // 98px reaches x 199, short of the line at 200; 100px reaches 201.
      const rounded = (radius: string, shape = "round") =>
        textOver([
          bare({
            boxShadow: "rgb(0, 0, 0) 0px 0px 0px 1px inset",
            radii: ["0px", "0px", "0px", radius],
            cornerShapes: ["round", "round", "round", shape],
          }),
        ])
      expect(rounded("98px")).toMatchObject(judged)
      expect(rounded("100px")).toMatchObject(held)
      // A corner of another shape stays inside the same square.
      expect(rounded("8px", "bevel")).toMatchObject(judged)
      // Radii past the box are scaled down to fit first: 1000px on all four
      // corners of the 300x120 box comes to 60px, so x 101..161 and
      // 339..399 at the sides, clear of the line.
      expect(
        textOver([
          bare({
            boxShadow: "rgb(0, 0, 0) 0px 0px 0px 1px inset",
            radii: ["1000px", "1000px", "1000px", "1000px"],
          }),
        ])
      ).toMatchObject(judged)
      // A radius not read leaves no hole: the whole box is counted.
      expect(rounded("1em")).toMatchObject(held)
    })

    it("judges a form control's text inside the ring the same way", () => {
      const field = (pseudos: Array<RawPseudo>) => {
        const shown = controlTextSample({
          path: "div.field > input",
          tag: "input",
          type: "text",
          value: "홍길동",
          placeholder: "",
          placeholderShown: false,
          selectedText: "",
          listbox: false,
          own: {
            fg: opaque(0, 0, 0),
            fontSizePx: 16,
            fontWeight: 400,
            textFill: false,
          },
          placeholderStyle: {
            fg: opaque(0, 0, 0),
            fontSizePx: 16,
            fontWeight: 400,
            textFill: false,
          },
          lines: [
            { stack: [{ ...opaque(255, 255, 255), pseudos }], blockers: [] },
          ],
          blockers: [],
        })
        if (shown === null) throw new Error("the field shows its value")
        return evaluateText(shown.sample)
      }
      expect(
        field([bare({ boxShadow: "rgb(0, 0, 0) 0px 0px 0px 1px inset" })])
      ).toMatchObject(judged)
      expect(
        field([bare({ boxShadow: "rgb(0, 0, 0) 0px 0px 0px 49px inset" })])
      ).toMatchObject(held)
    })

    it("judges a non-text surface inside the ring the same way", () => {
      // The surface is grown by 2px, y 246..274: 46px in from the top. A
      // 46px spread ends there; 47px is over it.
      const dotOver = (pseudos: Array<RawPseudo>) =>
        evaluateNonText({
          fill: opaque(118, 118, 118),
          border: null,
          outer: [{ ...opaque(255, 255, 255), pseudos }],
          blockers: [],
        })
      expect(
        dotOver([bare({ boxShadow: "rgb(0, 0, 0) 0px 0px 0px 46px inset" })])
      ).toMatchObject(judged)
      expect(
        dotOver([bare({ boxShadow: "rgb(0, 0, 0) 0px 0px 0px 47px inset" })])
      ).toMatchObject(held)
    })
  })
})

// A colour the canvas reads back at alpha a: `onWhite` is what it shows over
// white and `onBlack` over black, so `recoverAlpha` gets a and the colour back
// exactly. Black at 128 over white is alpha 127/255, the wash below.
const halfBlack = (opacity = 1): RawColor => ({
  onWhite: { r: 128, g: 128, b: 128 },
  onBlack: { r: 0, g: 0, b: 0 },
  opacity,
})

describe("a pseudo-element is judged on the side of the text it paints", () => {
  // Black 16px text on a white owner, 21:1 alone. The default pseudo-element
  // box covers the line box whole, and its owner is `position: relative` with
  // no `z-index`.
  const textOver = (
    pseudos: Array<RawPseudo>,
    line: Partial<RawTextLine> = {}
  ) =>
    evaluateText({
      fontSizePx: 16,
      fontWeight: 400,
      fg: opaque(0, 0, 0),
      lines: [
        {
          stack: [{ ...opaque(255, 255, 255), pseudos }],
          blockers: [],
          ...line,
        },
      ],
      blockers: [],
    })
  // The text is the owner's own, in normal flow: an absolute pseudo-element
  // with no `z-index` paints over it, whichever of the two it is.
  const ownText = { chain: [] }

  describe("over the text", () => {
    it("composes a translucent wash onto the text and its backdrop both", () => {
      // The wash turns the white behind into #808080, and the black text
      // stays black under it: #808080 on black is 5.32:1 (relative luminance
      // 0.2159, so (0.2159 + 0.05) / 0.05). Composed onto the backdrop alone
      // it would leave the text black on #808080 all the same, so the pair
      // is what tells the two apart below.
      const got = textOver([
        pseudo({ ...ownText, which: "after", paint: halfBlack() }),
      ])
      expect(got).toMatchObject({ verdict: "pass", blockers: [] })
      expect(got.ratio).toBeCloseTo(5.32, 2)
      expect([got.fg, got.bg]).toEqual(["#000000", "#808080"])
    })

    it("composes a wash whose shadow or outline misses the text", () => {
      // A hairline ring inside the box, or an outline round it, paints clear
      // of the line: the wash alone is over it, 5.32:1 as above.
      const wash = (over: Partial<RawPseudo>) =>
        textOver([
          pseudo({ ...ownText, which: "after", paint: halfBlack(), ...over }),
        ])
      for (const over of [
        { boxShadow: "rgb(0, 0, 0) 0px 0px 0px 1px inset" },
        {
          outline: {
            style: "solid",
            width: "2px",
            offset: "4px",
            colour: opaque(0, 0, 0),
          },
        },
      ]) {
        const got = wash(over)
        expect(got).toMatchObject({ verdict: "pass", blockers: [] })
        expect(got.ratio).toBeCloseTo(5.32, 2)
      }
      // One that reaches the line is not part of a flat wash: held, never
      // composed. An outer shadow is counted over the whole box it grows from.
      for (const boxShadow of [
        "rgb(0, 0, 0) 0px 0px 0px 60px inset",
        "rgba(0, 0, 0, 0.2) 0px 2px 4px 0px",
      ]) {
        expect(wash({ boxShadow })).toMatchObject({
          verdict: "indeterminate",
          blockers: ["pseudo-background"],
        })
      }
    })

    it("holds a wash beside something else of its owner that draws unread", () => {
      // A sibling pseudo-element draws glyphs, or filters what is behind it,
      // with no background, so it is not read — and with `pointer-events:
      // none` the hit test never puts the owner in front to say so. Composing
      // the wash alone would leave that out.
      const got = evaluateText({
        fontSizePx: 16,
        fontWeight: 400,
        fg: opaque(0, 0, 0),
        lines: [
          {
            stack: [
              {
                ...opaque(255, 255, 255),
                pseudos: [pseudo({ ...ownText, paint: halfBlack() })],
                unreadPseudo: true,
              },
            ],
            blockers: [],
          },
        ],
        blockers: [],
      })
      expect(got).toMatchObject({
        verdict: "indeterminate",
        blockers: ["pseudo-background"],
      })
    })

    it("holds a wash over something inside its owner that paints unhit", () => {
      // A sibling's `::before` with `pointer-events: none` paints under the
      // text and under the wash: no stack shows it, so the wash is not over
      // the white read.
      expect(
        textOver([
          pseudo({
            ...ownText,
            which: "after",
            paint: halfBlack(),
            unhitPaint: true,
          }),
        ])
      ).toMatchObject({
        verdict: "indeterminate",
        blockers: ["pseudo-background"],
      })
    })

    it("holds a wash over an ancestor between that paints unhit", () => {
      // A wrapper between the owner and the text paints a background and
      // takes no pointer events: no stack shows it under the wash.
      expect(
        textOver([
          pseudo({
            which: "after",
            paint: halfBlack(),
            chain: [orderBox({ pointerEvents: "none", draws: true })],
          }),
        ])
      ).toMatchObject({
        verdict: "indeterminate",
        blockers: ["pseudo-background"],
      })
    })

    it("holds a wash over an ancestor between that draws where this point's hit list leaves it out", () => {
      // A wrapper between takes pointer events, but its own pseudo-element
      // does not, or its box does not hold the point: what it draws is in no
      // stack here.
      expect(
        textOver([
          pseudo({
            which: "after",
            paint: halfBlack(),
            chain: [orderBox({ draws: true, hit: false })],
          }),
        ])
      ).toMatchObject({
        verdict: "indeterminate",
        blockers: ["pseudo-background"],
      })
    })

    it("composes a wash over an ancestor between that draws in sight of the hit list", () => {
      // What it draws is in the stack, read as any layer is.
      expect(
        textOver([
          pseudo({
            which: "after",
            paint: halfBlack(),
            chain: [orderBox({ draws: true })],
          }),
        ])
      ).toMatchObject({ blockers: [] })
    })

    it("holds a wash that also draws content of its own", () => {
      // `content: "NEW"`: its glyphs are drawn over the text too, in a colour
      // and place not read.
      expect(
        textOver([
          pseudo({
            ...ownText,
            which: "after",
            paint: halfBlack(),
            content: '"NEW"',
          }),
        ])
      ).toMatchObject({
        verdict: "indeterminate",
        blockers: ["pseudo-background"],
      })
    })

    it("holds a wash whose owner is hidden and so paints no background", () => {
      // The owner's computed white is in the stack only because the hit
      // test meets it by its visible pseudo-element: none of that white is
      // painted, so the wash is over whatever lies below, unread.
      const got = textOver([
        pseudo({
          ...ownText,
          which: "after",
          paint: halfBlack(),
          owner: orderBox({ visibility: "hidden" }),
        }),
      ])
      expect(got).toMatchObject({
        verdict: "indeterminate",
        blockers: ["pseudo-background"],
      })
    })

    it("composes onto the glyphs too, not only behind them", () => {
      // White text under the same wash turns #808080 as well: 1:1, a
      // certain fail. Composed onto the backdrop alone, white on #808080
      // would read 3.95.
      const got = evaluateText({
        fontSizePx: 16,
        fontWeight: 400,
        fg: opaque(255, 255, 255),
        lines: [
          {
            stack: [
              {
                ...opaque(255, 255, 255),
                pseudos: [pseudo({ ...ownText, paint: halfBlack() })],
              },
            ],
            blockers: [],
          },
        ],
        blockers: [],
      })
      expect(got.verdict).toBe("fail")
      expect(got.ratio).toBeCloseTo(1, 5)
    })

    it("folds the wash's own opacity into its alpha", () => {
      // Opaque black at `opacity: 0.5` turns white into rgb(127.5): relative
      // luminance 0.2140, so (0.2140 + 0.05) / 0.05 = 5.28.
      const got = textOver([
        pseudo({ ...ownText, paint: opaque(0, 0, 0, 0.5) }),
      ])
      expect(got).toMatchObject({ verdict: "pass", opacityApprox: true })
      expect(got.ratio).toBeCloseTo(5.28, 2)
    })

    it("holds an opaque wash, which hides the text", () => {
      expect(
        textOver([pseudo({ ...ownText, paint: opaque(0, 0, 0) })])
      ).toMatchObject({
        verdict: "indeterminate",
        blockers: ["pseudo-background"],
      })
    })

    it("holds a gradient or an image wash, a blended one, and two at once", () => {
      const held = { verdict: "indeterminate", blockers: ["pseudo-background"] }
      const fade = painted("linear-gradient(transparent, rgba(0, 0, 0, 0.5))")
      expect(textOver([pseudo({ ...ownText, paint: fade })])).toMatchObject(
        held
      )
      expect(
        textOver([pseudo({ ...ownText, paint: painted("url(x.png)") })])
      ).toMatchObject(held)
      expect(
        textOver([
          pseudo({ ...ownText, paint: halfBlack(), mixBlendMode: "multiply" }),
        ])
      ).toMatchObject(held)
      expect(
        textOver([
          pseudo({ ...ownText, paint: halfBlack() }),
          pseudo({ ...ownText, which: "after", paint: halfBlack() }),
        ])
      ).toMatchObject(held)
    })

    it("holds a wash that covers the line only in part", () => {
      // Over the lower half of the line box, y 260..320: the glyphs above it
      // are not under it.
      expect(
        textOver([pseudo({ ...ownText, paint: halfBlack(), top: "60px" })])
      ).toMatchObject({
        verdict: "indeterminate",
        blockers: ["pseudo-background"],
      })
    })
  })

  describe("an ancestor in front of the text", () => {
    it("is its own wash, not a cover, when it has one over the text", () => {
      // The hit test returned the owner — stack index 0 — in front of the
      // text, as it does for a pseudo-element painted over it.
      const got = textOver([pseudo({ ...ownText, paint: halfBlack() })], {
        ahead: [0],
      })
      expect(got).toMatchObject({ verdict: "pass", blockers: [] })
    })

    it("is a cover when it also draws by a pseudo-element not read", () => {
      // Its `::after` draws glyphs on no background, so it is not among the
      // pseudo-elements read, and it may be what the hit test met in front:
      // the wash does not explain it, nor is it composed.
      const got = evaluateText({
        fontSizePx: 16,
        fontWeight: 400,
        fg: opaque(0, 0, 0),
        lines: [
          {
            stack: [
              {
                ...opaque(255, 255, 255),
                pseudos: [pseudo({ ...ownText, paint: halfBlack() })],
                unreadPseudo: true,
              },
            ],
            blockers: [],
            ahead: [0],
          },
        ],
        blockers: [],
      })
      expect(got).toMatchObject({
        verdict: "indeterminate",
        blockers: ["overlay", "pseudo-background"],
      })
    })

    it("is a cover when nothing of its own paints over the text", () => {
      // Its pseudo-element paints under the text, so something else of it is
      // in front.
      const under = pseudo({
        chain: [orderBox({ zIndex: "1" })],
        paint: halfBlack(),
      })
      expect(textOver([under], { ahead: [0] })).toMatchObject({
        verdict: "indeterminate",
        blockers: ["overlay"],
      })
      // Or it is in front but not behind, where its pseudo-elements are read.
      expect(
        textOver([pseudo({ ...ownText, paint: halfBlack() })], { ahead: [-1] })
      ).toMatchObject({ verdict: "indeterminate", blockers: ["overlay"] })
    })
  })

  describe("under the text", () => {
    // The text sits in a `position: relative; z-index: 1` span over a white
    // owner, as socar's calendar date does over its circle. The span paints
    // nothing itself, so the stack is that span and then the owner.
    const SPAN = { onWhite: WHITE, onBlack: BLACK, opacity: 1 }
    const raised = { chain: [orderBox({ zIndex: "1" })] }
    const textOn = (
      fg: RawColor,
      pseudos: Array<RawPseudo>,
      between: Array<RawLayer> = []
    ) =>
      evaluateText({
        fontSizePx: 16,
        fontWeight: 400,
        fg,
        lines: [
          {
            stack: [SPAN, ...between, { ...opaque(255, 255, 255), pseudos }],
            blockers: [],
          },
        ],
        blockers: [],
      })

    it("holds when unhit paint outside an owner that is no stacking context reaches the line", () => {
      // The owner is `position: relative` with `z-index: auto`: its wash paints in
      // the context around it, where a later sibling taking no pointer events
      // can paint over the wash and under the raised text.
      expect(
        textOn(opaque(0, 0, 0), [
          pseudo({
            ...raised,
            paint: halfBlack(),
            nearBoxes: [{ left: 250, top: 250, right: 260, bottom: 260 }],
          }),
        ])
      ).toMatchObject({
        verdict: "indeterminate",
        blockers: ["pseudo-background"],
      })
    })

    it("composes when unhit paint outside the owner misses the line", () => {
      expect(
        textOn(opaque(0, 0, 0), [
          pseudo({
            ...raised,
            paint: halfBlack(),
            nearBoxes: [{ left: 250, top: 300, right: 260, bottom: 310 }],
          }),
        ])
      ).toMatchObject({ verdict: "pass", blockers: [] })
    })

    it("holds when an unhit pseudo-element outside the owner reaches the line", () => {
      // Placed `absolute`, it can paint outside its containing block: its own
      // box is worked out as any pseudo-element's is.
      expect(
        textOn(opaque(0, 0, 0), [
          pseudo({ ...raised, paint: halfBlack(), nearPseudos: [pseudo()] }),
        ])
      ).toMatchObject({
        verdict: "indeterminate",
        blockers: ["pseudo-background"],
      })
    })

    it("composes when an unhit border frame outside the owner only surrounds the line (#699)", () => {
      // Its box covers the line, its 4px bands miss it. An inset shadow 1px
      // deep inside the bands misses it too; one 60px deep reaches it,
      // and a backdrop filter, which a box read only for where it lies leaves
      // out of `unsure`, may paint anywhere inside: both hold.
      const frame = (over: Partial<RawPseudo> = {}) =>
        pseudo({
          paint: CLEAR,
          boxSizing: "border-box",
          ...edges(["4px", "4px", "4px", "4px"]),
          ...over,
        })
      const near = (nearPseudos: Array<RawPseudo>) =>
        textOn(opaque(0, 0, 0), [
          pseudo({ ...raised, paint: halfBlack(), nearPseudos }),
        ])
      expect(near([frame()])).toMatchObject({ verdict: "pass", blockers: [] })
      expect(
        near([frame({ boxShadow: "rgb(0, 0, 0) 0px 0px 0px 1px inset" })])
      ).toMatchObject({ verdict: "pass", blockers: [] })
      expect(
        near([frame({ boxShadow: "rgb(0, 0, 0) 0px 0px 0px 60px inset" })])
      ).toMatchObject({
        verdict: "indeterminate",
        blockers: ["pseudo-background"],
      })
      expect(near([frame({ backdropFilter: "blur(4px)" })])).toMatchObject({
        verdict: "indeterminate",
        blockers: ["pseudo-background"],
      })
    })

    it("composes when an unhit pseudo-element outside the owner misses the line", () => {
      expect(
        textOn(opaque(0, 0, 0), [
          pseudo({
            ...raised,
            paint: halfBlack(),
            nearPseudos: [pseudo({ top: "500px" })],
          }),
        ])
      ).toMatchObject({ verdict: "pass", blockers: [] })
    })

    it("composes when the owner is a stacking context, whatever paints outside it", () => {
      // Its wash and the text paint inside it, so nothing outside comes between.
      expect(
        textOn(opaque(0, 0, 0), [
          pseudo({
            ...raised,
            paint: halfBlack(),
            nearBoxes: [{ left: 250, top: 250, right: 260, bottom: 260 }],
            owner: orderBox({ zIndex: "0" }),
          }),
        ])
      ).toMatchObject({ verdict: "pass", blockers: [] })
    })

    it("holds when the element read draws by a pseudo-element not read", () => {
      // The raised span's own `::before` at `z-index: -1` draws a border in
      // its own negative layer: over the wash below, under the text.
      expect(
        evaluateText({
          fontSizePx: 16,
          fontWeight: 400,
          fg: opaque(0, 0, 0),
          lines: [
            {
              stack: [
                { ...SPAN, unreadPseudo: true },
                {
                  ...opaque(255, 255, 255),
                  pseudos: [pseudo({ ...raised, paint: halfBlack() })],
                },
              ],
              blockers: [],
            },
          ],
          blockers: [],
        })
      ).toMatchObject({
        verdict: "indeterminate",
        blockers: ["pseudo-background"],
      })
    })

    it("holds when a layer between draws by a pseudo-element not read", () => {
      // The layer between paints no background of its own, but its
      // `::before` draws a border over the line: not read, so where it is
      // against the paint below is not known.
      expect(
        textOn(
          opaque(0, 0, 0),
          [pseudo({ ...raised, paint: halfBlack() })],
          [{ ...SPAN, onWhite: WHITE, onBlack: BLACK, unreadPseudo: true }]
        )
      ).toMatchObject({
        verdict: "indeterminate",
        blockers: ["pseudo-background"],
      })
    })

    it("holds when something else inside the owner paints out of sight", () => {
      // A sibling of the text, or its pseudo-element, paints with
      // `pointer-events: none`: no stack shows it, and it may lie between
      // the wash and the text.
      expect(
        textOn(opaque(0, 0, 0), [
          pseudo({ ...raised, paint: halfBlack(), unhitPaint: true }),
        ])
      ).toMatchObject({
        verdict: "indeterminate",
        blockers: ["pseudo-background"],
      })
    })

    it("reads the text on the pseudo-element's paint", () => {
      // Black on rgb(118): 4.62:1 (luminance 0.1811), the grid's "plain 118".
      const got = textOn(opaque(0, 0, 0), [
        pseudo({ ...raised, zIndex: "0", paint: opaque(118, 118, 118) }),
      ])
      expect(got).toMatchObject({
        verdict: "pass",
        blockers: [],
        bg: "#767676",
      })
      expect(got.ratio).toBeCloseTo(4.62, 2)
    })

    it("lays a translucent one over the owner's background", () => {
      // The wash over white is #808080, and white text on it reads 3.95.
      const got = textOn(opaque(255, 255, 255), [
        pseudo({ ...raised, paint: halfBlack() }),
      ])
      expect(got).toMatchObject({ verdict: "fail", blockers: [] })
      expect(got.ratio).toBeCloseTo(3.95, 2)
    })

    it("judges a gradient one by every colour it can paint", () => {
      const ramp = (from: number, to: number) =>
        painted(
          `linear-gradient(rgb(${from}, ${from}, ${from}), rgb(${to}, ${to}, ${to}))`
        )
      // rgb(255) to rgb(130): 21 to 5.46, a pass everywhere.
      expect(
        textOn(opaque(0, 0, 0), [pseudo({ ...raised, paint: ramp(255, 130) })])
      ).toMatchObject({ verdict: "pass", blockers: [] })
      // rgb(255) to rgb(100): a pass at one end, a fail at the other.
      expect(
        textOn(opaque(0, 0, 0), [pseudo({ ...raised, paint: ramp(255, 100) })])
      ).toMatchObject({ verdict: "indeterminate", blockers: ["gradient"] })
      expect(
        textOn(opaque(0, 0, 0), [
          pseudo({ ...raised, paint: painted("url(x.png)") }),
        ])
      ).toMatchObject({ verdict: "indeterminate", blockers: ["image"] })
    })

    it("holds one whose owner the hit test meets again further down", () => {
      // The owner's layer here is where its pseudo-element was hit, not its
      // background: something that paints sat between the two, and the
      // stack may have stopped before reaching it.
      const got = evaluateText({
        fontSizePx: 16,
        fontWeight: 400,
        fg: opaque(0, 0, 0),
        lines: [
          {
            stack: [
              SPAN,
              {
                ...opaque(255, 255, 255),
                again: true,
                pseudos: [pseudo({ ...raised, paint: halfBlack() })],
              },
            ],
            blockers: [],
          },
        ],
        blockers: [],
      })
      expect(got).toMatchObject({
        verdict: "indeterminate",
        blockers: ["pseudo-background"],
      })
    })

    it("holds one whose owner's own box does not hold the line", () => {
      // The text runs out of a 0px-tall owner. Its layer is then only where
      // its pseudo-element was hit, and the white it carries is not there.
      const got = textOn(opaque(0, 0, 0), [
        pseudo({
          ...raised,
          paint: halfBlack(),
          ownerBox: { left: 100, top: 200, right: 400, bottom: 200 },
        }),
      ])
      expect(got).toMatchObject({
        verdict: "indeterminate",
        blockers: ["pseudo-background"],
      })
    })

    it("holds one whose owner's rounded corner leaves the line", () => {
      // The owner is an ellipse over x 100..400, y 200..320. A line box at
      // x 105..150, y 205..225 is inside its rectangle but its top-left
      // corner, 145 and 55 from the centre, is outside the curve
      // ((145 / 150)² + (55 / 60)² > 1): no owner background there.
      const got = textOn(opaque(0, 0, 0), [
        pseudo({
          ...raised,
          paint: halfBlack(),
          ownerRadii: ["50%", "50%", "50%", "50%"],
          area: { left: 105, top: 205, right: 150, bottom: 225 },
        }),
      ])
      expect(got).toMatchObject({
        verdict: "indeterminate",
        blockers: ["pseudo-background"],
      })
    })

    it("holds one whose owner's corners are cut to a shape other than round", () => {
      // `corner-shape: bevel` turns a 50% radius into a diamond: the ellipse
      // the radii describe is not the shape the background fills.
      const got = textOn(opaque(0, 0, 0), [
        pseudo({
          ...raised,
          paint: halfBlack(),
          ownerRadii: ["50%", "50%", "50%", "50%"],
          ownerCornerShapes: ["bevel", "bevel", "bevel", "bevel"],
        }),
      ])
      expect(got).toMatchObject({
        verdict: "indeterminate",
        blockers: ["pseudo-background"],
      })
      // Round — `superellipse(1)` as Chromium writes it — or unknown to the
      // browser (an empty value), is the ellipse, which holds this line:
      // black on the wash over white, #808080, 5.32.
      for (const shape of ["round", "superellipse(1)", ""]) {
        expect(
          textOn(opaque(0, 0, 0), [
            pseudo({
              ...raised,
              paint: halfBlack(),
              ownerRadii: ["50%", "50%", "50%", "50%"],
              ownerCornerShapes: [shape, shape, shape, shape],
            }),
          ]).verdict
        ).toBe("pass")
      }
    })

    it("holds one with a painted element between it and the text that the hit test skips", () => {
      // A wrapper that paints and takes no pointer events is under the
      // pseudo-element and over the owner, and in no stack.
      const got = textOn(opaque(0, 0, 0), [
        pseudo({
          chain: [
            orderBox({ zIndex: "1" }),
            orderBox({
              position: "static",
              pointerEvents: "none",
              draws: true,
            }),
          ],
          paint: halfBlack(),
        }),
      ])
      expect(got).toMatchObject({
        verdict: "indeterminate",
        blockers: ["pseudo-background"],
      })
    })

    it("holds when a layer between it and the text paints", () => {
      // Which of the grey layer and the pseudo-element is on top is not read.
      expect(
        textOn(
          opaque(0, 0, 0),
          [pseudo({ ...raised, paint: opaque(118, 118, 118) })],
          [opaque(200, 200, 200)]
        )
      ).toMatchObject({
        verdict: "indeterminate",
        blockers: ["pseudo-background"],
      })
    })

    it("holds two of them, whose order is not read", () => {
      expect(
        textOn(opaque(0, 0, 0), [
          pseudo({ ...raised, paint: opaque(118, 118, 118) }),
          pseudo({ ...raised, which: "after", paint: opaque(200, 200, 200) }),
        ])
      ).toMatchObject({
        verdict: "indeterminate",
        blockers: ["pseudo-background"],
      })
    })

    it("holds one under and one over, two on the same line", () => {
      // Two pseudo-elements covering one line hold it, whichever sides they
      // paint on.
      expect(
        textOn(opaque(0, 0, 0), [
          pseudo({ ...raised, paint: opaque(118, 118, 118) }),
          pseudo({
            chain: [orderBox({ position: "static" })],
            paint: halfBlack(),
          }),
        ])
      ).toMatchObject({
        verdict: "indeterminate",
        blockers: ["pseudo-background"],
      })
    })
  })

  describe("under its owner's background", () => {
    // `z-index: -1` on a pseudo-element of an owner that is no stacking
    // context: the owner's background paints over it.
    const sunk = (owner: RawLayer) =>
      evaluateText({
        fontSizePx: 16,
        fontWeight: 400,
        fg: opaque(0, 0, 0),
        lines: [
          {
            stack: [
              {
                ...owner,
                pseudos: [
                  pseudo({ ...ownText, zIndex: "-1", paint: opaque(0, 0, 0) }),
                ],
              },
            ],
            blockers: [],
          },
        ],
        blockers: [],
      })

    it("is left out when the owner's background is opaque", () => {
      const got = sunk(opaque(255, 255, 255))
      expect(got).toMatchObject({ verdict: "pass", blockers: [] })
      expect(got.ratio).toBeCloseTo(21, 5)
    })

    it("holds when the owner is hidden and so paints no background", () => {
      // `visibility: hidden` on the owner, `visible` on its pseudo-element:
      // the hit test still meets the owner, by its pseudo-element, and its
      // computed background is white, but none of it is painted.
      const got = evaluateText({
        fontSizePx: 16,
        fontWeight: 400,
        fg: opaque(0, 0, 0),
        lines: [
          {
            stack: [
              {
                ...opaque(255, 255, 255),
                pseudos: [
                  pseudo({
                    ...ownText,
                    zIndex: "-1",
                    paint: opaque(0, 0, 0),
                    owner: orderBox({ visibility: "hidden" }),
                  }),
                ],
              },
            ],
            blockers: [],
          },
        ],
        blockers: [],
      })
      expect(got).toMatchObject({
        verdict: "indeterminate",
        blockers: ["pseudo-background"],
      })
    })

    it("holds when the owner's background is clipped short of its box", () => {
      // `background-clip: text`: the white is painted inside the glyphs only,
      // and the wash below shows everywhere else.
      const got = evaluateText({
        fontSizePx: 16,
        fontWeight: 400,
        fg: opaque(0, 0, 0),
        lines: [
          {
            stack: [
              {
                ...opaque(255, 255, 255),
                pseudos: [
                  pseudo({
                    ...ownText,
                    zIndex: "-1",
                    paint: opaque(0, 0, 0),
                    ownerBackgroundClip: "text",
                  }),
                ],
              },
            ],
            blockers: [],
          },
        ],
        blockers: [],
      })
      expect(got).toMatchObject({
        verdict: "indeterminate",
        blockers: ["pseudo-background"],
      })
    })

    it("holds when the owner's background is the canvas's, not its own", () => {
      // The root element, or a `body` whose background passes to the canvas:
      // its computed white is not painted on its box, and a negative-z
      // pseudo-element of it paints over the canvas, in sight.
      const got = evaluateText({
        fontSizePx: 16,
        fontWeight: 400,
        fg: opaque(0, 0, 0),
        lines: [
          {
            stack: [
              {
                ...opaque(255, 255, 255),
                pseudos: [
                  pseudo({
                    ...ownText,
                    zIndex: "-1",
                    paint: opaque(0, 0, 0),
                    owner: orderBox({ canvas: true }),
                  }),
                ],
              },
            ],
            blockers: [],
          },
        ],
        blockers: [],
      })
      expect(got).toMatchObject({
        verdict: "indeterminate",
        blockers: ["pseudo-background"],
      })
    })

    it("holds when the owner's background lets it through", () => {
      expect(sunk(halfBlack())).toMatchObject({
        verdict: "indeterminate",
        blockers: ["pseudo-background", "root-transparent"],
      })
    })
  })

  it("ranks a washed line against the run's other lines by its composed contrast", () => {
    // Opaque black at `opacity: 0.6` over white is rgb(102): luminance 0.1329,
    // black on it 3.66:1, a fail. The other line is black on white, 21:1. The
    // run reads as its weakest line.
    const washed = pseudo({ ...ownText, paint: opaque(0, 0, 0, 0.6) })
    const got = evaluateText({
      fontSizePx: 16,
      fontWeight: 400,
      fg: opaque(0, 0, 0),
      lines: [
        { stack: [opaque(255, 255, 255)], blockers: [] },
        {
          stack: [{ ...opaque(255, 255, 255), pseudos: [washed] }],
          blockers: [],
        },
      ],
      blockers: [],
    })
    expect(got).toMatchObject({ verdict: "fail", blockers: [], bg: "#666666" })
    expect(got.ratio).toBeCloseTo(3.66, 2)
  })

  describe("over a non-text surface", () => {
    // A grey dot, rgb(118), on a white owner: 4.54:1 alone. The dot is a
    // static span, so a positioned wash of its owner paints over it.
    const dotUnder = (pseudos: Array<RawPseudo>, ahead?: Array<number>) =>
      evaluateNonText({
        fill: opaque(118, 118, 118),
        border: null,
        outer: [{ ...opaque(255, 255, 255), pseudos }],
        blockers: [],
        ahead,
      })
    const dot = { chain: [orderBox({ position: "static" })] }

    it("holds a wash that covers the surface but not what is just around it", () => {
      // The surface is read against the colour beside its edge, outside its
      // box. A wash exactly the surface's box, x 200..300, y 248..272, leaves
      // that colour unwashed.
      expect(
        dotUnder([
          pseudo({
            ...dot,
            paint: halfBlack(),
            top: "48px",
            left: "100px",
            width: "100px",
            height: "24px",
          }),
        ])
      ).toMatchObject({
        verdict: "indeterminate",
        blockers: ["pseudo-background"],
      })
    })

    it("composes the wash onto the surface and what is behind it", () => {
      // The wash (alpha 127/255, black) turns the dot rgb(59.2), luminance
      // 0.0441, and the white behind it #808080, 0.2159: (0.2159 + 0.05) /
      // (0.0441 + 0.05) = 2.83, under 3:1.
      const got = dotUnder([pseudo({ ...dot, paint: halfBlack() })], [0])
      expect(got).toMatchObject({ verdict: "fail", blockers: [] })
      expect(got?.ratio).toBeCloseTo(2.83, 2)
    })

    it("holds when unhit paint outside the owner lies only in the band around the surface", () => {
      // The band x 300..302 is part of what the surface is read against.
      expect(
        dotUnder([
          pseudo({
            ...dot,
            paint: halfBlack(),
            nearBoxes: [{ left: 300, top: 248, right: 302, bottom: 272 }],
          }),
        ])
      ).toMatchObject({
        verdict: "indeterminate",
        blockers: ["pseudo-background"],
      })
    })

    it("holds when an unhit pseudo-element outside the owner lies only in that band", () => {
      // Its box is x 300..302 from the containing block at (100, 200).
      expect(
        dotUnder([
          pseudo({
            ...dot,
            paint: halfBlack(),
            nearPseudos: [
              pseudo({
                left: "200px",
                top: "48px",
                width: "2px",
                height: "24px",
              }),
            ],
          }),
        ])
      ).toMatchObject({
        verdict: "indeterminate",
        blockers: ["pseudo-background"],
      })
    })

    it("lays one under the surface over the owner's background", () => {
      // The dot raised over a wash: it reads against #808080, 1.15:1 — rgb(118)
      // is luminance 0.1811, so (0.2159 + 0.05) / (0.1811 + 0.05).
      const got = dotUnder([
        pseudo({ chain: [orderBox({ zIndex: "1" })], paint: halfBlack() }),
      ])
      expect(got).toMatchObject({ verdict: "fail", blockers: [] })
      expect(got?.ratio).toBeCloseTo(1.15, 2)
    })
  })
})

describe("a painted element out of the hit test's sight", () => {
  // Black on white, 21:1, where the stack stopped at an opaque white bar with
  // `z-index: 2`. An empty absolute scrim before it in the document takes no
  // pointer events and holds the point read.
  const bar: StopBox = {
    box: { left: 100, top: 200, right: 400, bottom: 320 },
    borders: ["0px", "0px", "0px", "0px"],
    radii: ["0px", "0px", "0px", "0px"],
    cornerShapes: ["round", "round", "round", "round"],
    backgroundClip: "border-box",
    clipPath: "none",
    maskImage: "none",
    canvas: false,
    clips: [],
  }
  const against = (over: Partial<CoverAgainst> = {}): CoverAgainst => ({
    cover: [orderBox({ position: "absolute" })],
    layer: [orderBox({ position: "absolute", zIndex: "2" })],
    coverFirst: true,
    orders: [],
    transformStyles: [],
    displays: ["block", "flex"],
    animated: false,
    holdsMore: false,
    stop: bar,
    ...over,
  })
  const line = { left: 200, top: 248, right: 300, bottom: 272 }
  const textUnder = (
    cover: CoverAgainst | null,
    layer: Partial<RawLayer> = {}
  ) =>
    evaluateText({
      fontSizePx: 16,
      fontWeight: 400,
      fg: opaque(0, 0, 0),
      lines: [
        {
          stack: [{ ...opaque(255, 255, 255), ...layer }],
          blockers: [],
          covers: [{ area: line, against: cover }],
        },
      ],
      blockers: [],
    })
  const held = { verdict: "indeterminate", blockers: ["overlay"] }

  it("judges a line whose opaque layer hides it", () => {
    const got = textUnder(against())
    expect(got).toMatchObject({ verdict: "pass", blockers: [] })
    expect(got.ratio).toBeCloseTo(21, 5)
  })

  it("holds a line with no opaque layer to weigh it against", () => {
    expect(textUnder(null)).toMatchObject(held)
  })

  const flow = [orderBox({ position: "static" })]
  const raised = [orderBox({ zIndex: "auto" })]
  const sunk = [orderBox({ zIndex: "-1" })]

  it("judges a line by the order the two paint in", () => {
    const under: Array<Partial<CoverAgainst>> = [
      { cover: flow, layer: raised },
      { cover: sunk, layer: flow },
      { cover: raised, layer: raised },
      { cover: sunk, layer: sunk },
    ]
    for (const over of under) {
      expect(textUnder(against(over))).toMatchObject({ verdict: "pass" })
    }
    const notUnder: Array<Partial<CoverAgainst>> = [
      // Over it by its layer, or by coming later on the same one.
      { cover: raised, layer: flow },
      { cover: [orderBox({ zIndex: "3" })] },
      { cover: raised, layer: raised, coverFirst: false },
      // Two in the normal flow, where a float or an inline box is painted
      // after a block that follows it.
      { cover: flow, layer: flow },
      // First in the document, moved after it by `order`.
      { cover: raised, layer: raised, orders: ["1"] },
      // Inside a raised wrapper: the wrapper's place is the one that counts.
      { cover: [...raised, orderBox({ zIndex: "3" })] },
    ]
    for (const over of notUnder) {
      expect(textUnder(against(over))).toMatchObject(held)
    }
  })

  it("holds where the order is not known", () => {
    const unknown: Array<Partial<CoverAgainst>> = [
      { cover: [orderBox({ contextProps: ["will-change: opacity"] })] },
      { layer: [orderBox({ zIndex: "2", contextProps: ["contain: paint"] })] },
      { cover: [orderBox({ contextProps: ["top-layer: yes"] })] },
      { transformStyles: ["preserve-3d"] },
      { animated: true },
      { displays: ["block", "contents"] },
      { displays: ["block", "inline"] },
      // A row's background leaves the gaps between its cells.
      { displays: ["block", "table-row"] },
    ]
    for (const over of unknown) {
      expect(textUnder(against(over))).toMatchObject(held)
    }
  })

  it("holds when something inside the cover may paint at its own place", () => {
    expect(textUnder(against({ holdsMore: true }))).toMatchObject(held)
    // A stacking context keeps all of it at the cover's place.
    expect(
      textUnder(
        against({ holdsMore: true, cover: [orderBox({ zIndex: "1" })] })
      )
    ).toMatchObject({ verdict: "pass" })
  })

  it("holds when the layer may not hide what is under it", () => {
    const shows: Array<Partial<CoverAgainst>> = [
      { layer: [orderBox({ zIndex: "2", visibility: "hidden" })] },
      {
        layer: [
          orderBox({ zIndex: "2" }),
          orderBox({ contextProps: ["filter: opacity(0.5)"], zIndex: "2" }),
        ],
      },
      {
        layer: [
          orderBox({
            zIndex: "2",
            contextProps: ["mix-blend-mode: multiply"],
          }),
        ],
      },
      // Its right edge is left of the line's.
      { stop: { ...bar, box: { ...bar.box, right: 290 } } },
      { stop: { ...bar, canvas: true } },
      { stop: { ...bar, clips: [{ ...bar, shaped: true }] } },
    ]
    for (const over of shows) {
      expect(textUnder(against(over))).toMatchObject(held)
    }
    // Hit again further down: the background is not where the box says.
    expect(textUnder(against(), { again: true })).toMatchObject(held)
  })

  it("weighs a surface against the band around it as well", () => {
    // A dot over the bar, its box 1px inside the bar's right edge: the pixels
    // its boundary is seen against run past the bar.
    const dot = (right: number) =>
      evaluateNonText({
        fill: opaque(0, 0, 0),
        border: null,
        outer: [opaque(255, 255, 255)],
        blockers: [],
        covers: [{ area: { ...line, right }, against: against({ stop: bar }) }],
      })
    expect(dot(300)).toMatchObject({ verdict: "pass", blockers: [] })
    expect(dot(399)).toMatchObject(held)
  })
})

describe("a pseudo-element past where the stack stops", () => {
  // The stack stops at an opaque white layer between the text and an
  // ancestor whose pseudo-element takes no pointer events, so no stack holds
  // its owner. Black on white, 21:1, whenever nothing holds it.
  const textPast = (past: Array<RawPseudo>) =>
    evaluateText({
      fontSizePx: 16,
      fontWeight: 400,
      fg: opaque(0, 0, 0),
      lines: [{ stack: [opaque(255, 255, 255)], blockers: [], past }],
      blockers: [],
    })
  const held = { verdict: "indeterminate", blockers: ["pseudo-background"] }

  it("holds a line it covers, whichever side it paints on", () => {
    // Over the opaque layer, under the raised text: the line is on its paint,
    // not on the white the stack stopped at.
    expect(
      textPast([pseudo({ chain: [orderBox({ position: "relative" })] })])
    ).toMatchObject(held)
    // Over the text as well: a wash the stack never reached.
    expect(textPast([pseudo({ paint: halfBlack() })])).toMatchObject(held)
  })

  it("holds a line it reaches only in part", () => {
    expect(textPast([pseudo({ top: "66px", height: "10px" })])).toMatchObject(
      held
    )
  })

  it("judges a line it misses", () => {
    const got = textPast([rule()])
    expect(got).toMatchObject({ verdict: "pass", blockers: [] })
    expect(got.ratio).toBeCloseTo(21, 5)
  })

  describe("one that paints only its border", () => {
    // The 4px hollow frame used above: its box covers the line, its bands
    // miss it.
    const frame = (over: Partial<RawPseudo> = {}): RawPseudo =>
      pseudo({
        paint: CLEAR,
        boxSizing: "border-box",
        ...edges(["4px", "4px", "4px", "4px"]),
        ...over,
      })

    it("judges a line its bands miss", () => {
      expect(textPast([frame()])).toMatchObject({
        verdict: "pass",
        blockers: [],
      })
    })

    it("counts a rounded corner's paint inside a square of its radius", () => {
      // 8px top-left: x 100..108, y 200..208, clear. 120px top-right:
      // x 280..400, y 200..320, over the line's right end.
      expect(
        textPast([frame({ radii: ["8px", "0px", "0px", "0px"] })])
      ).toMatchObject({ verdict: "pass", blockers: [] })
      expect(
        textPast([frame({ radii: ["0px", "120px", "0px", "0px"] })])
      ).toMatchObject(held)
    })

    it("holds where an inset shadow or a backdrop filter may paint inside", () => {
      // Read past the stack only for where it lies, so neither is in
      // `unsure`: the record's own values are what keep the frame whole. An
      // inset shadow is worked out: 1px deep, inside the bands, it
      // misses the line; 60px deep it reaches it.
      expect(
        textPast([frame({ boxShadow: "rgb(0, 0, 0) 0px 0px 0px 1px inset" })])
      ).toMatchObject({ verdict: "pass", blockers: [] })
      expect(
        textPast([frame({ boxShadow: "rgb(0, 0, 0) 0px 0px 0px 60px inset" })])
      ).toMatchObject(held)
      expect(textPast([frame({ backdropFilter: "blur(4px)" })])).toMatchObject(
        held
      )
    })
  })

  it("keeps the shape a line had without one", () => {
    expect(textPast([])).toMatchObject({ verdict: "pass", blockers: [] })
  })

  describe("under the opaque layer the stack stopped at", () => {
    // A raised white card, `position: relative`, over an absolute wash of
    // its ancestor's that precedes it in document order: the wash paints
    // under the card, out of sight. The card's box holds the line.
    const card: StopBox = {
      box: { left: 100, top: 200, right: 400, bottom: 320 },
      borders: ["0px", "0px", "0px", "0px"],
      radii: ["0px", "0px", "0px", "0px"],
      cornerShapes: ["round", "round", "round", "round"],
      backgroundClip: "border-box",
      clipPath: "none",
      maskImage: "none",
      canvas: false,
      clips: [],
    }
    const sunkWash = pseudo({ chain: [orderBox()] })
    const lineOver = (
      line: Partial<RawTextLine>,
      past: Array<RawPseudo> = [sunkWash]
    ) =>
      evaluateText({
        fontSizePx: 16,
        fontWeight: 400,
        fg: opaque(0, 0, 0),
        lines: [
          { stack: [opaque(255, 255, 255)], blockers: [], past, ...line },
        ],
        blockers: [],
      })

    it("judges a line whose layer hides it", () => {
      const got = lineOver({ stop: card })
      expect(got).toMatchObject({ verdict: "pass", blockers: [] })
      expect(got.ratio).toBeCloseTo(21, 5)
    })

    it("holds a line whose layer it paints over", () => {
      // The card in normal flow: a positioned wash paints after its
      // background.
      expect(
        lineOver({ stop: card }, [
          pseudo({ chain: [orderBox({ position: "static" })] }),
        ])
      ).toMatchObject(held)
    })

    it("holds when the layer's background is the canvas's", () => {
      // The root, or a `body` whose background passes on to the canvas: its
      // colour is painted under the whole document, so a pseudo-element of
      // the root in its negative layer paints over it, not under it.
      expect(lineOver({ stop: { ...card, canvas: true } })).toMatchObject(held)
    })

    it("holds when an element between the layer and the owner clips it", () => {
      // An `overflow: hidden` wrapper narrower than the card shows its white
      // inside the wrapper only; the line's ends sit on the wash.
      // A 40px window, x 230..270, inside the line's x 200..300.
      const window: ClipBox = {
        box: { left: 230, top: 200, right: 270, bottom: 320 },
        borders: ["0px", "0px", "0px", "0px"],
        radii: ["0px", "0px", "0px", "0px"],
        cornerShapes: ["round", "round", "round", "round"],
        shaped: false,
      }
      expect(lineOver({ stop: { ...card, clips: [window] } })).toMatchObject(
        held
      )
      // The card's own box as the clip holds the line: still judged.
      expect(
        lineOver({ stop: { ...card, clips: [{ ...window, box: card.box }] } })
      ).toMatchObject({ verdict: "pass", blockers: [] })
    })

    it("holds when the stack did not stop at an opaque layer", () => {
      expect(lineOver({})).toMatchObject(held)
    })

    it("holds when the layer is hit again, its first place not its background", () => {
      expect(
        lineOver({
          stop: card,
          stack: [{ ...opaque(255, 255, 255), again: true }],
        })
      ).toMatchObject(held)
    })

    it("holds a surface whose edge the layer does not reach", () => {
      // The surface is read against the 2px around its box: a card exactly
      // its box, x 200..300, y 248..272, leaves that edge to the wash.
      const got = evaluateNonText({
        fill: opaque(118, 118, 118),
        border: null,
        outer: [opaque(255, 255, 255)],
        blockers: [],
        past: [sunkWash],
        stop: {
          ...card,
          box: { left: 200, top: 248, right: 300, bottom: 272 },
        },
      })
      expect(got).toMatchObject(held)
    })

    it("judges a surface whose layer hides it", () => {
      expect(
        evaluateNonText({
          fill: opaque(118, 118, 118),
          border: null,
          outer: [opaque(255, 255, 255)],
          blockers: [],
          past: [sunkWash],
          stop: card,
        })
      ).toMatchObject({ verdict: "pass", blockers: [] })
    })
  })

  describe("behind a non-text surface", () => {
    // A mid-grey dot, rgb(118), on white: 4.54:1, a pass when judged.
    const dotPast = (past: Array<RawPseudo>) =>
      evaluateNonText({
        fill: opaque(118, 118, 118),
        border: null,
        outer: [opaque(255, 255, 255)],
        blockers: [],
        past,
      })

    it("holds a surface it reaches", () => {
      expect(dotPast([pseudo()])).toMatchObject(held)
    })

    it("holds a surface whose edge it reaches, though it misses the box", () => {
      // y 272..274 starts where the surface's box ends, inside the 2px a
      // boundary is seen against.
      expect(dotPast([pseudo({ top: "72px", height: "2px" })])).toMatchObject(
        held
      )
    })

    it("judges a surface it misses", () => {
      expect(dotPast([rule()])).toMatchObject({
        verdict: "pass",
        blockers: [],
      })
    })
  })
})

// The pair a verdict rests on, reported so a reading can be checked against
// the colours the entry publishes. Only ever read: the dedupe key does not see
// it, because the ratio already stands in for the pair.
describe("the colour pair a measurement reports", () => {
  it("is the one the weakest line sits on, not the last one read", () => {
    const got = evaluateText({
      fontSizePx: 16,
      fontWeight: 400,
      fg: opaque(0, 0, 0),
      lines: [
        { stack: [opaque(255, 255, 255)], blockers: [] },
        { stack: [opaque(64, 64, 64)], blockers: [] },
      ],
      blockers: [],
    })
    expect(got.bg).toBe("#404040")
    expect(got.fg).toBe("#000000")
  })

  it("is the text composited over its backdrop, not the paint as declared", () => {
    // Half-transparent black on white reads as mid grey. Reporting #000000
    // would name a colour nobody sees and would not match any published token.
    const got = evaluateText({
      fontSizePx: 16,
      fontWeight: 400,
      fg: {
        onWhite: { r: 128, g: 128, b: 128 },
        onBlack: { r: 0, g: 0, b: 0 },
        opacity: 1,
      },
      lines: [{ stack: [opaque(255, 255, 255)], blockers: [] }],
      blockers: [],
    })
    expect(got.fg).toBe("#808080")
    expect(got.bg).toBe("#ffffff")
  })
})

describe("the colour pair a non-text measurement reports", () => {
  it("is the fill against what is behind it when the fill decides", () => {
    const got = evaluateNonText({
      fill: opaque(0, 0, 0),
      border: null,
      outer: [opaque(255, 255, 255)],
      blockers: [],
    })
    expect(got?.basis).toBe("fill")
    expect(got?.fg).toBe("#000000")
    expect(got?.bg).toBe("#ffffff")
  })

  it("is the border against the side it actually won on", () => {
    // A white ring around a black chip on a mid-grey page. The ring separates
    // from the chip far better than from the page, so the ratio comes from
    // ring-against-fill — and naming ring-against-page beside it would point a
    // fix at the colour that did not decide anything.
    const got = evaluateNonText({
      fill: opaque(0, 0, 0),
      border: opaque(255, 255, 255),
      outer: [opaque(60, 60, 60)],
      blockers: [],
    })
    expect(got?.basis).toBe("border")
    expect(got?.fg).toBe("#ffffff")
    expect(got?.bg).toBe("#000000")
  })
})

describe("controlTextSample — the text a form control shows", () => {
  // The text pass does not measure a form control's text: a placeholder and a
  // value are attributes and form state, and a select's option text node has
  // no client rects. The collector reads all of it raw and this decides which, if any,
  // is on screen and in which colour — the same split as `isEmojiOnly`.
  const grey: RawColor = {
    onWhite: { r: 128, g: 128, b: 128 },
    onBlack: { r: 128, g: 128, b: 128 },
    opacity: 1,
  }
  const ink: RawColor = {
    onWhite: { r: 20, g: 20, b: 20 },
    onBlack: { r: 20, g: 20, b: 20 },
    opacity: 1,
  }
  const paper: RawColor = {
    onWhite: { r: 255, g: 255, b: 255 },
    onBlack: { r: 255, g: 255, b: 255 },
    opacity: 1,
  }
  const control = (over: Partial<RawControl>): RawControl => ({
    path: "div.field > input",
    tag: "input",
    type: "text",
    value: "",
    placeholder: "",
    placeholderShown: false,
    selectedText: "",
    listbox: false,
    own: { fg: ink, fontSizePx: 16, fontWeight: 400, textFill: false },
    placeholderStyle: {
      fg: grey,
      fontSizePx: 16,
      fontWeight: 400,
      textFill: false,
    },
    lines: [{ stack: [paper], blockers: [] }],
    blockers: [],
    ...over,
  })

  it("reads a shown placeholder in the ::placeholder colour, not the field's", () => {
    const got = controlTextSample(
      control({ placeholder: "이메일", placeholderShown: true })
    )
    expect(got?.source).toBe("placeholder")
    expect(got?.text).toBe("이메일")
    expect(got?.sample.fg).toBe(grey)
  })

  it("reads the value once there is one, whatever the placeholder says", () => {
    const got = controlTextSample(
      control({ value: "홍길동", placeholder: "이름", placeholderShown: false })
    )
    expect(got?.source).toBe("value")
    expect(got?.text).toBe("홍길동")
    expect(got?.sample.fg).toBe(ink)
  })

  it("has nothing to read in an empty field without a placeholder", () => {
    expect(controlTextSample(control({}))).toBeNull()
  })

  it("does not read a placeholder the browser is not showing", () => {
    // `placeholderShown` is the browser's own answer; a placeholder attribute
    // on a field it hides (a textarea with content) is not on screen.
    expect(
      controlTextSample(
        control({ placeholder: "메모", placeholderShown: false })
      )
    ).toBeNull()
  })

  it("has no text to read in a checkbox, a radio or a range", () => {
    for (const type of ["checkbox", "radio", "range", "button", "submit"]) {
      expect(
        controlTextSample(
          control({
            type,
            value: "on",
            placeholder: "x",
            placeholderShown: true,
          })
        ),
        type
      ).toBeNull()
    }
  })

  it("reads a password as the dots it shows, never the value", () => {
    const got = controlTextSample(
      control({ type: "password", value: "hunter2" })
    )
    expect(got?.source).toBe("value")
    expect(got?.text).toBe("•••••••")
    expect(got?.text).not.toContain("hunter2")
  })

  it("reads a closed select's chosen option in the select's own colour", () => {
    const got = controlTextSample(
      control({ tag: "select", type: "", selectedText: "서울특별시" })
    )
    expect(got?.source).toBe("option")
    expect(got?.text).toBe("서울특별시")
    expect(got?.sample.fg).toBe(ink)
  })

  it("reads a textarea by the same rule as an input", () => {
    expect(
      controlTextSample(
        control({
          tag: "textarea",
          type: "",
          placeholder: "내용",
          placeholderShown: true,
        })
      )?.source
    ).toBe("placeholder")
  })

  it("judges a large placeholder against the large-text bar", () => {
    // 24px is large text at any weight, so the bar is 3:1 — and it is the
    // PLACEHOLDER's size that counts, which can differ from the field's.
    const small = controlTextSample(
      control({ placeholder: "검색", placeholderShown: true })
    )
    const large = controlTextSample(
      control({
        placeholder: "검색",
        placeholderShown: true,
        own: { fg: ink, fontSizePx: 16, fontWeight: 400, textFill: false },
        placeholderStyle: {
          fg: grey,
          fontSizePx: 24,
          fontWeight: 400,
          textFill: false,
        },
      })
    )
    expect(small && evaluateText(small.sample).threshold).toBe(4.5)
    expect(large && evaluateText(large.sample).threshold).toBe(3)
  })

  it("does not read a select that shows a list rather than one closed choice", () => {
    // A `multiple` or `size > 1` select shows every option at once, the chosen
    // one on a highlight; one reading in the select's colours would not
    // describe it. Not measured, and recorded as a Known gap.
    expect(
      controlTextSample(
        control({
          tag: "select",
          type: "",
          selectedText: "서울",
          listbox: true,
        })
      )
    ).toBeNull()
  })

  it("does not read a control whose text is emoji only", () => {
    // Colour emoji are not painted with `color`, so the text pass skips an
    // emoji-only run (`isEmojiOnly`); a control's text gets the same test.
    expect(
      controlTextSample(control({ placeholder: "🔍", placeholderShown: true }))
    ).toBeNull()
    expect(
      controlTextSample(
        control({ tag: "select", type: "", selectedText: "🇰🇷" })
      )
    ).toBeNull()
    expect(
      controlTextSample(
        control({ placeholder: "🔍 검색", placeholderShown: true })
      )?.source
    ).toBe("placeholder")
  })

  it("has nothing to read in a value of spaces only", () => {
    // The text pass skips a whitespace-only node; a field showing only
    // spaces shows no glyph either.
    expect(controlTextSample(control({ value: "   " }))).toBeNull()
  })

  it("does not read a placeholder faded out entirely", () => {
    // `::placeholder { opacity: 0 }` is the floating-label idiom: the hint is
    // there in the DOM and nowhere on screen.
    const hidden = { ...grey, opacity: 0 }
    expect(
      controlTextSample(
        control({
          placeholder: "x",
          placeholderShown: true,
          placeholderStyle: {
            fg: hidden,
            fontSizePx: 16,
            fontWeight: 400,
            textFill: false,
          },
        })
      )
    ).toBeNull()
  })

  it("holds the reading when the text it reads is painted by fill colour", () => {
    const got = controlTextSample(
      control({
        placeholder: "x",
        placeholderShown: true,
        placeholderStyle: {
          fg: grey,
          fontSizePx: 16,
          fontWeight: 400,
          textFill: true,
        },
      })
    )
    expect(got?.sample.blockers).toContain("text-fill")
    // The field's own fill does not reach the placeholder it is not drawing.
    const value = controlTextSample(
      control({
        value: "a",
        placeholderStyle: {
          fg: grey,
          fontSizePx: 16,
          fontWeight: 400,
          textFill: true,
        },
      })
    )
    expect(value?.sample.blockers).not.toContain("text-fill")
  })
})

// A layer whose only paint is its `background-image`: a transparent
// `background-color` reads back as white over white and black over black.
const painted = (value: string, repeat = "repeat", opacity = 1) => ({
  onWhite: WHITE,
  onBlack: BLACK,
  opacity,
  image: { value, repeat, clip: "border-box", blend: "normal" },
})

const textOn = (
  ...lines: Array<Array<ReturnType<typeof opaque> | ReturnType<typeof painted>>>
) =>
  evaluateText({
    fontSizePx: 16,
    fontWeight: 400,
    fg: opaque(0, 0, 0),
    lines: lines.map((stack) => ({ stack, blockers: [] })),
    blockers: [],
  })

describe("a background image is judged by every colour it can paint", () => {
  it("passes when every colour of the gradient passes", () => {
    // Black on #ffffff…#c8c8c8: the weakest end is still 12.8:1.
    const got = textOn([
      painted("linear-gradient(rgb(255, 255, 255), rgb(200, 200, 200))"),
      opaque(255, 255, 255),
    ])
    expect(got.verdict).toBe("pass")
    expect(got.blockers).toEqual([])
    // The ratio and the pair are the WEAKEST colour's, not the first stop's.
    expect(got.bg).toBe("#c8c8c8")
    expect(got.ratio).toBeCloseTo(
      contrastRatio(BLACK, { r: 200, g: 200, b: 200 }),
      5
    )
  })

  it("fails when every colour of the gradient fails", () => {
    const got = textOn([
      painted("linear-gradient(rgb(60, 60, 60), rgb(30, 30, 30))"),
      opaque(255, 255, 255),
    ])
    expect(got.verdict).toBe("fail")
    expect(got.blockers).toEqual([])
  })

  it("holds when the colours disagree — where the text sits is not known", () => {
    const got = textOn([
      painted("linear-gradient(rgb(0, 0, 0), rgb(255, 255, 255))"),
      opaque(255, 255, 255),
    ])
    expect(got.verdict).toBe("indeterminate")
    expect(got.blockers).toEqual(["gradient"])
  })

  it("holds a mix of pass and borderline as well, rather than picking one", () => {
    // Black on white (21:1) through black on #737373 (4.43:1, inside the
    // ±0.1 band around 4.5).
    const got = textOn([
      painted("linear-gradient(rgb(255, 255, 255), rgb(115, 115, 115))"),
      opaque(255, 255, 255),
    ])
    expect(got.verdict).toBe("indeterminate")
    expect(got.blockers).toEqual(["gradient"])
  })

  it("ranks a gradient line by its weakest colour, so it cannot hide behind a plain one", () => {
    // Ranked by `background-color` alone, the gradient line would read as the
    // white under it (21:1), and the run would pass on the plain line while one
    // of its lines sits on dark grey.
    const got = textOn(
      [opaque(255, 255, 255)],
      [
        painted("linear-gradient(rgb(60, 60, 60), rgb(40, 40, 40))"),
        opaque(255, 255, 255),
      ]
    )
    expect(got.verdict).toBe("fail")
    expect(got.bg).toBe("#282828")
  })

  it("does not let a split gradient line hold a run another line already fails", () => {
    // Black on #6c6c6c is 4.00:1 — a certain failure. The second line's
    // gradient runs from white (21:1) to #646464 (3.55:1), so that line alone
    // is split. However the split falls, the run's weakest line is at most
    // 4.00, which fails either way: the run fails, and on the plain line's
    // pair, since that is the one the verdict is certain of.
    const got = textOn(
      [opaque(108, 108, 108)],
      [
        painted("linear-gradient(rgb(255, 255, 255), rgb(100, 100, 100))"),
        opaque(255, 255, 255),
      ]
    )
    expect(got.verdict).toBe("fail")
    expect(got.blockers).toEqual([])
    expect(got.bg).toBe("#6c6c6c")
  })

  it("keeps the reasons of every line that could be the weakest", () => {
    // The gradient line runs from 21:1 down to 4.62:1 and something covers it;
    // the plain line reads 5.46:1. Both ends pass, but the covered line could
    // be the weaker one, so its `overlay` still holds the run.
    const got = evaluateText({
      fontSizePx: 16,
      fontWeight: 400,
      fg: opaque(0, 0, 0),
      lines: [
        {
          stack: [
            painted("linear-gradient(rgb(255, 255, 255), rgb(118, 118, 118))"),
            opaque(255, 255, 255),
          ],
          blockers: ["overlay"],
        },
        { stack: [opaque(130, 130, 130)], blockers: [] },
      ],
      blockers: [],
    })
    expect(got.verdict).toBe("indeterminate")
    expect(got.blockers).toEqual(["overlay"])
    expect(got.bg).toBe("#767676")
  })

  it("lets a certain failure stand whatever holds a line that could be weaker", () => {
    // The run reads as its weakest line, so a plain line failing at 4.00 caps
    // it below the threshold. A covered line that might be weaker can only
    // pull it lower, never lift it to a pass: the `overlay` on it changes
    // nothing about the verdict.
    const got = evaluateText({
      fontSizePx: 16,
      fontWeight: 400,
      fg: opaque(0, 0, 0),
      lines: [
        { stack: [opaque(108, 108, 108)], blockers: [] },
        {
          stack: [
            painted("linear-gradient(rgb(255, 255, 255), rgb(100, 100, 100))"),
            opaque(255, 255, 255),
          ],
          blockers: ["overlay"],
        },
      ],
      blockers: [],
    })
    expect(got.verdict).toBe("fail")
    expect(got.blockers).toEqual([])
    expect(got.bg).toBe("#6c6c6c")
  })

  it("reports a pass at the weakest the run could be, not at its cap", () => {
    // The gradient line runs from 21:1 down to about 7:1, the plain line
    // reads 10:1. Both ends pass, so the run passes — but it could read as low
    // as the gradient line's weakest colour, and that is the number a pass is
    // certain of. (A failing cap is the opposite: there the cap is certain.)
    const got = textOn(
      [
        painted("linear-gradient(rgb(255, 255, 255), rgb(150, 150, 150))"),
        opaque(255, 255, 255),
      ],
      [opaque(170, 170, 170)]
    )
    expect(got.verdict).toBe("pass")
    expect(got.bg).toBe("#969696")
  })

  it("holds a run whose plain line passes when a split line might be weaker", () => {
    const got = textOn(
      [opaque(255, 255, 255)],
      [
        painted("linear-gradient(rgb(255, 255, 255), rgb(100, 100, 100))"),
        opaque(255, 255, 255),
      ]
    )
    expect(got.verdict).toBe("indeterminate")
    expect(got.blockers).toEqual(["gradient"])
    // The number a held reading carries is the weakest it could be.
    expect(got.bg).toBe("#646464")
  })

  it("counts the layer painting nothing where its image is clipped short", () => {
    // `content-box` leaves a band the image does not reach, and the layer's own
    // colour is clipped with it — so the band can show whatever is beneath,
    // here black under black text.
    const got = textOn([
      {
        onWhite: { r: 255, g: 255, b: 255 },
        onBlack: { r: 255, g: 255, b: 255 },
        opacity: 1,
        image: {
          value: "linear-gradient(rgb(255, 255, 255), rgb(255, 255, 255))",
          repeat: "repeat",
          clip: "content-box",
          blend: "normal",
        },
      },
      opaque(0, 0, 0),
    ])
    expect(got.verdict).toBe("indeterminate")
    expect(got.blockers).toEqual(["gradient"])
  })

  it("names the image when a stack holds for an image under an unreadable gradient", () => {
    // The top layer blends, which holds it as `gradient`; an ancestor under it
    // paints an image. An image is the stronger reason wherever in the stack it
    // sits, not only within one element.
    const blended = {
      ...painted("linear-gradient(rgb(0, 0, 0), rgb(255, 255, 255))"),
      image: {
        value: "linear-gradient(rgb(0, 0, 0), rgb(255, 255, 255))",
        repeat: "repeat",
        clip: "border-box",
        blend: "multiply",
      },
    }
    const got = textOn([
      blended,
      painted('url("a.png")'),
      opaque(255, 255, 255),
    ])
    expect(got.verdict).toBe("indeterminate")
    expect(got.blockers).toEqual(["image"])
  })

  it("holds an image as `image` and still reports the colour beneath it", () => {
    const got = textOn([painted('url("a.png")'), opaque(255, 255, 255)])
    expect(got.verdict).toBe("indeterminate")
    expect(got.blockers).toEqual(["image"])
    expect(got.ratio).toBeCloseTo(21, 5)
  })

  it("counts the bare box too when the tile does not repeat over it", () => {
    // Every colour of the tile passes under black text, but outside a
    // non-repeating tile the text sits on the black below.
    const got = textOn([
      painted(
        "linear-gradient(rgb(255, 255, 255), rgb(255, 255, 255))",
        "no-repeat"
      ),
      opaque(0, 0, 0),
    ])
    expect(got.verdict).toBe("indeterminate")
    expect(got.blockers).toEqual(["gradient"])
  })

  it("holds rather than enumerate a stack of gradients past the cap", () => {
    const ramp = (r: number) =>
      painted(`linear-gradient(rgba(${r}, 0, 0, 0.5), rgba(0, ${r}, 255, 0.5))`)
    const got = textOn([ramp(250), ramp(200), ramp(150), opaque(255, 255, 255)])
    expect(got.verdict).toBe("indeterminate")
    expect(got.blockers).toEqual(["gradient"])
    // Held at the cap, not by a split: the reported number is the stack read
    // with its images left out, which an enumerated weakest colour is not.
    expect(got.ratio).toBeCloseTo(21, 5)
  })

  it("fades the image with the layer's opacity, as it fades the colour", () => {
    // Black at 50% opacity over white is a mid grey: black text on it fails
    // where the unfaded black would have been a different failure entirely.
    const got = textOn([
      painted("linear-gradient(rgb(0, 0, 0), rgb(0, 0, 0))", "repeat", 0.5),
      opaque(255, 255, 255),
    ])
    expect(got.bg).toBe("#808080")
    expect(got.opacityApprox).toBe(true)
  })

  it("judges a non-text surface over a gradient by every colour behind it", () => {
    const chip = (
      outer: Array<ReturnType<typeof painted> | ReturnType<typeof opaque>>
    ) =>
      evaluateNonText({
        fill: opaque(0, 0, 0),
        border: null,
        outer,
        blockers: [],
      })
    const light = chip([
      painted("linear-gradient(rgb(255, 255, 255), rgb(220, 220, 220))"),
      opaque(255, 255, 255),
    ])
    expect(light?.verdict).toBe("pass")
    expect(light?.bg).toBe("#dcdcdc")
    const mixed = chip([
      painted("linear-gradient(rgb(255, 255, 255), rgb(0, 0, 0))"),
      opaque(255, 255, 255),
    ])
    expect(mixed?.verdict).toBe("indeterminate")
    expect(mixed?.blockers).toEqual(["gradient"])
  })

  it("judges a non-text surface that IS the gradient by each of its colours", () => {
    const got = evaluateNonText({
      fill: painted("linear-gradient(rgb(0, 0, 255), rgb(0, 0, 140))"),
      border: null,
      outer: [opaque(255, 255, 255)],
      blockers: [],
    })
    expect(got?.verdict).toBe("pass")
    expect(got?.basis).toBe("fill")
    expect(got?.fg).toBe("#0000ff")
  })
})

// A run reads as its weakest line, so adding a line can lower its contrast or
// leave it, never raise it. These tests check that on every small bundle of
// lines from a fixed grid, with every other line of the grid added to it.
const grey = (v: number) => opaque(v, v, v)
const fade = (from: number, to: number): Array<RawLayer> => [
  painted(
    `linear-gradient(rgb(${from}, ${from}, ${from}), rgb(${to}, ${to}, ${to}))`
  ),
  grey(255),
]

// Opaque black at this `opacity`, painted by the owner's pseudo-element over
// its own text on white.
const washOver = (opacity: number): Array<RawLayer> => [
  {
    ...grey(255),
    pseudos: [pseudo({ chain: [], paint: opaque(0, 0, 0, opacity) })],
  },
]
// This paint under text raised in a `z-index: 1` span that paints nothing,
// over a white owner.
const discUnder = (paint: RawLayer): Array<RawLayer> => [
  {
    onWhite: { r: 255, g: 255, b: 255 },
    onBlack: { r: 0, g: 0, b: 0 },
    opacity: 1,
  },
  {
    ...grey(255),
    pseudos: [pseudo({ chain: [orderBox({ zIndex: "1" })], paint })],
  },
]

const rootless = (level: number): Array<RawLayer> => [
  { onWhite: grey(level).onWhite, onBlack: { r: 0, g: 0, b: 0 }, opacity: 1 },
]

/**
 * Lines named by what black body text reads on them alone: plain and gradient
 * lines, around each side of the 4.5:1 bar and inside its band. The "covered"
 * ones are held, as listed in `HELD`, and the "rootless" ones by their own
 * stack; the rest have no reason of their own.
 */
const GRID: Record<string, Array<RawLayer>> = {
  "plain 108": [grey(108)],
  "plain 112": [grey(112)],
  "plain 116": [grey(116)],
  "plain 118": [grey(118)],
  "plain 130": [grey(130)],
  "plain 255": [grey(255)],
  "gradient 60→30": fade(60, 30),
  "gradient 108→115": fade(108, 115),
  "gradient 115→117": fade(115, 117),
  "gradient 255→118": fade(255, 118),
  "gradient 255→100": fade(255, 100),
  // A pseudo-element's paint, composed where it paints: a wash over
  // the text, and a disc under it in a raised span.
  "wash 0.5 over": washOver(0.5),
  "wash 0.6 over": washOver(0.6),
  "disc 116 under": discUnder(grey(116)),
  "disc 255→100 under": discUnder(
    painted("linear-gradient(rgb(255, 255, 255), rgb(100, 100, 100))")
  ),
  // Lines held for a reason of their own, something over them: what they read
  // is not their value, so one reading weak and one reading strong.
  "covered 90": [grey(90)],
  "covered 200": [grey(200)],
  // Lines whose stack never reaches an opaque layer, reading the same two over
  // the white it falls back to.
  "rootless 90": rootless(90),
  "rootless 200": rootless(200),
}

const HELD: Record<string, Array<Blocker>> = {
  "covered 90": ["overlay"],
  "covered 200": ["overlay"],
}

const runOf = (
  lines: Array<{ name: string; blockers: Array<Blocker> }>,
  stacks: Record<string, Array<RawLayer>>
) =>
  evaluateText({
    fontSizePx: 16,
    fontWeight: 400,
    fg: grey(0),
    lines: lines.map(({ name, blockers }) => ({
      stack: defined(stacks[name], `the stack of ${name}`),
      blockers,
    })),
    blockers: [],
  })

const gridRun = (names: Array<string>) =>
  runOf(
    names.map((name) => ({ name, blockers: HELD[name] ?? [] })),
    GRID
  )

const reading = (names: Array<string>, m: Measurement) =>
  `{${names.join(" + ")}} ${m.verdict} ${m.ratio.toFixed(2)}` +
  (m.blockers.length > 0 ? ` [${m.blockers.join(", ")}]` : "")

interface Addition {
  bundle: Array<string>
  line: string
  /** The bundle with the line added, in the order the run was read. */
  order: Array<string>
  before: Measurement
  alone: Measurement
  after: Measurement
}

/**
 * Every bundle of up to three grid lines, with each line not in it added — at
 * the end and at the start, since nothing about a run's reading should depend
 * on which line box came first.
 */
function additions(): Array<Addition> {
  const names = Object.keys(GRID)
  const bundles: Array<Array<string>> = []
  for (let mask = 1; mask < 1 << names.length; mask++) {
    const bundle = names.filter((_, i) => mask & (1 << i))
    if (bundle.length <= 3) bundles.push(bundle)
  }
  const alone = new Map(names.map((n) => [n, gridRun([n])]))
  const out: Array<Addition> = []
  for (const bundle of bundles) {
    const before = gridRun(bundle)
    for (const line of names) {
      if (bundle.includes(line)) continue
      for (const order of [
        [...bundle, line],
        [line, ...bundle],
      ]) {
        out.push({
          bundle,
          line,
          order,
          before,
          alone: alone.get(line) as Measurement,
          after: gridRun(order),
        })
      }
    }
  }
  return out
}

describe("adding a line can only lower a run's contrast", () => {
  const all = additions()
  const change = (a: Addition) =>
    `${reading(a.bundle, a.before)}, adding ${reading([a.line], a.alone)} → ` +
    reading(a.order, a.after)

  it("reads every grid line alone as the verdict its value puts it at", () => {
    // Without a fail, a borderline, a pass and a held line among them, one of
    // the properties below would be checked against nothing.
    const verdicts = Object.fromEntries(
      Object.keys(GRID).map((n) => [n, gridRun([n]).verdict])
    )
    expect(verdicts).toEqual({
      "plain 108": "fail", // 4.00:1
      "plain 112": "fail", // 4.24:1, just under the band
      "plain 116": "borderline", // 4.49:1
      "plain 118": "pass", // 4.62:1, just over the band
      "plain 130": "pass", // 5.46:1
      "plain 255": "pass",
      "gradient 60→30": "fail",
      "gradient 108→115": "indeterminate", // fail at one end, borderline at the other
      "gradient 115→117": "borderline",
      "gradient 255→118": "pass",
      "gradient 255→100": "indeterminate", // pass at one end, fail at the other
      "wash 0.5 over": "pass", // 5.28:1, rgb(127.5) behind black
      "wash 0.6 over": "fail", // 3.66:1, rgb(102)
      "disc 116 under": "borderline", // 4.49:1, as "plain 116"
      "disc 255→100 under": "indeterminate", // as "gradient 255→100"
      "covered 90": "indeterminate",
      "covered 200": "indeterminate",
      "rootless 90": "indeterminate",
      "rootless 200": "indeterminate",
    })
  })

  it("keeps a certain failure failing, whatever line is added", () => {
    const failing = all.filter((a) => a.before.verdict === "fail")
    // Checked against something, gradient bundles included.
    expect(
      failing.some((a) => a.bundle.some((n) => n.startsWith("gradient")))
    ).toBe(true)
    const broken = failing.filter((a) => a.after.verdict !== "fail").map(change)
    expect(broken).toEqual([])
  })

  it("passes a run with a line added only when the bundle and the line each passed", () => {
    const passing = all.filter((a) => a.after.verdict === "pass")
    expect(passing.some((a) => a.line.startsWith("gradient"))).toBe(true)
    const broken = passing
      .filter((a) => a.before.verdict !== "pass" || a.alone.verdict !== "pass")
      .map(change)
    expect(broken).toEqual([])
  })

  it("does not rank a held line by the reading it has", () => {
    // A certain failure beside a held line that reads weaker stays a failure:
    // the plain line caps the run whatever is over the other one.
    const capped = gridRun(["plain 108", "covered 90"])
    expect([capped.verdict, capped.blockers]).toEqual(["fail", []])
    expect(capped.ratio).toBeCloseTo(4.0, 2)
    // A pass beside a held line that reads stronger is held: what is under the
    // overlay is not known, so that line could be the weakest.
    const covered = gridRun(["plain 130", "covered 200"])
    expect([covered.verdict, covered.blockers]).toEqual([
      "indeterminate",
      ["overlay"],
    ])
  })

  it("does not rank a line over a transparent root by the reading it has", () => {
    const capped = gridRun(["plain 108", "rootless 90"])
    expect([capped.verdict, capped.blockers]).toEqual(["fail", []])
    expect(capped.ratio).toBeCloseTo(4.0, 2)
    // 5.46:1 beside 12.55:1 over the white the stack falls back to: what is
    // really behind that line is not known, so it could be the weakest.
    const passing = gridRun(["plain 130", "rootless 200"])
    expect([passing.verdict, passing.blockers]).toEqual([
      "indeterminate",
      ["root-transparent"],
    ])
  })
})
