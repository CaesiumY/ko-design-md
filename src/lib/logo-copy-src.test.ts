import { describe, expect, it } from "vitest"
import {
  LOGO_COPY_WIDTHS,
  emptyLogoCopies,
  logoCopyPath,
  pickLogoSrc,
} from "./logo-copy-src"

const COPIES = { 72: ["a.png"], 240: ["a.png"] } as const

describe("emptyLogoCopies", () => {
  it("has an empty list for every copy width, and fresh lists each call", () => {
    const a = emptyLogoCopies()
    expect(Object.keys(a).map(Number)).toEqual([...LOGO_COPY_WIDTHS])
    expect(Object.values(a)).toEqual(LOGO_COPY_WIDTHS.map(() => []))
    a[LOGO_COPY_WIDTHS[0]].push("x.png")
    expect(emptyLogoCopies()[LOGO_COPY_WIDTHS[0]]).toEqual([])
  })
})

describe("logoCopyPath", () => {
  it("puts a PNG's copy under a width folder, as WebP, beside nothing else", () => {
    expect(logoCopyPath("a.png", 72)).toBe("/logos/w72/a.webp")
    expect(logoCopyPath("a-logotype-dark.png", 72)).toBe(
      "/logos/w72/a-logotype-dark.webp"
    )
  })
})

describe("pickLogoSrc", () => {
  it("serves the 72px copy for the 24px home mark", () => {
    expect(pickLogoSrc("/logos/a.png", 24, COPIES)).toBe("/logos/w72/a.webp")
  })
  it("serves the 240px copy for the 80px detail mark", () => {
    expect(pickLogoSrc("/logos/a.png", 80, COPIES)).toBe("/logos/w240/a.webp")
  })
  it("serves the copies of a WebP catalog logo the same way", () => {
    const copies = { 72: ["w.webp"], 240: ["w.webp"] }
    expect(pickLogoSrc("/logos/w.webp", 24, copies)).toBe("/logos/w72/w.webp")
    expect(pickLogoSrc("/logos/w.webp", 80, copies)).toBe("/logos/w240/w.webp")
  })
  it("serves the next larger copy when that logo has none at the smallest wide-enough width", () => {
    expect(pickLogoSrc("/logos/a.png", 24, { 72: [], 240: ["a.png"] })).toBe(
      "/logos/w240/a.webp"
    )
  })
  it("keeps the catalog logo when that logo has no copy wide enough", () => {
    expect(pickLogoSrc("/logos/b.png", 24, COPIES)).toBe("/logos/b.png")
    expect(pickLogoSrc("/logos/a.png", 80, { 72: ["a.png"], 240: [] })).toBe(
      "/logos/a.png"
    )
  })
  it("keeps the catalog logo when no copy width reaches 3x the size", () => {
    expect(pickLogoSrc("/logos/a.png", 100, COPIES)).toBe("/logos/a.png")
  })
  it("never rewrites SVG, foreign, or missing addresses", () => {
    expect(pickLogoSrc("/logos/a.svg", 24, COPIES)).toBe("/logos/a.svg")
    expect(pickLogoSrc("https://x.example/logos/a.png", 24, COPIES)).toBe(
      "https://x.example/logos/a.png"
    )
    expect(pickLogoSrc(undefined, 24, COPIES)).toBeUndefined()
  })
})
