import { describe, expect, it } from "vitest"
import { entryDataMarkers, findMarkers } from "./entry-code-check"

// What `pnpm test:http` looks for in the code a built page loads (#330, #900):
// the marks of entry content. The chunks come from `upFrontChunks`
// (client-bundle.ts); these cases feed chunks shaped like the build's output.

describe("findMarkers", () => {
  it("counts each marker in each chunk that carries it, sorted by file", () => {
    const found = findMarkers(
      [
        { file: "/assets/side-E.js", code: "var y=`[src:3]`;" },
        { file: "/assets/index-A.js", code: "var x=1;" },
        {
          file: "/assets/data-D.js",
          code: "export const a=`본문 [src:1] [src:2]`,t={note:`토큰 메모 하나`};",
        },
      ],
      ["[src:", "토큰 메모 하나"]
    )
    expect(found).toEqual([
      { file: "/assets/data-D.js", marker: "[src:", count: 2 },
      { file: "/assets/data-D.js", marker: "토큰 메모 하나", count: 1 },
      { file: "/assets/side-E.js", marker: "[src:", count: 1 },
    ])
  })

  it("finds nothing in chunks without a marker", () => {
    expect(
      findMarkers([{ file: "/assets/a.js", code: "var a=1;" }], ["[src:"])
    ).toEqual([])
  })
})

describe("entryDataMarkers", () => {
  // The about page explains citations by showing `[src:N]`; that is site
  // copy, not an entry's body.
  it("does not take the citation form shown as site copy for entry content", () => {
    const code = "children:`[src:N]`}),` 인용이 붙고`"
    expect(
      findMarkers(
        [{ file: "/assets/about-Aa1_b-2c.js", code }],
        entryDataMarkers({})
      )
    ).toEqual([])
  })

  // A short note ("SOCAR Business") can also be an entry's design system
  // name, which the home rightly shows; only a long one is the sidecar's own.
  it("names the citation mark and a long note from each token sidecar", () => {
    const markers = entryDataMarkers({
      "toss.tokens.json": JSON.stringify({
        colors: [
          { name: "primary", value: "oklch(0.6 0.19 258)" },
          {
            name: "blue-500",
            value: "oklch(0.6 0.19 258)",
            note: "#3182F6 — TDS 발행값 blue500, 카노니컬 Toss Blue",
          },
        ],
      }),
      "krds.tokens.json": JSON.stringify({
        colors: [{ name: "a", value: "b", note: "SOCAR Business" }],
        typography: [
          {
            name: "display",
            note: "Pretendard GOV 로 쓰는 큰 제목, 본문보다 굵게",
          },
        ],
      }),
    })
    expect(markers).toEqual([
      "[src:1]",
      "#3182F6 — TDS 발행값 blue500, 카노니컬 Toss Blue",
      "Pretendard GOV 로 쓰는 큰 제목, 본문보다 굵게",
    ])
  })

  // seed-design's notes are all short hex codes: without a fallback its
  // sidecar would add no marker and could slip back into page code unseen.
  it("falls back to another long value when a sidecar has no long note", () => {
    const markers = entryDataMarkers({
      "seed-design.tokens.json": JSON.stringify({
        colors: [{ name: "gray-00", value: "oklch(1 0 0)", note: "#ffffff" }],
        elevation: [
          {
            name: "s1",
            value: "0px 1px 4px 0px oklch(0 0 0 / 0.078)",
            note: "#00000014",
          },
        ],
      }),
    })
    expect(markers).toEqual(["[src:1]", "0px 1px 4px 0px oklch(0 0 0 / 0.078)"])
  })

  // A quote or backslash may come out escaped in the bundle, so a note
  // carrying one could be in the code and still not match.
  it("skips values a bundler may escape", () => {
    const markers = entryDataMarkers({
      "a.tokens.json": JSON.stringify({
        colors: [
          {
            name: "x",
            value: "y",
            note: 'a "quoted" note that is long enough',
          },
          { name: "z", value: "w", note: "a plain note that is long enough" },
        ],
      }),
    })
    expect(markers).toEqual(["[src:1]", "a plain note that is long enough"])
  })

  it("lists a marker shared by two sidecars once", () => {
    const sidecar = JSON.stringify({
      colors: [{ name: "x", value: "y", note: "the same long note in both" }],
    })
    expect(
      entryDataMarkers({ "a.tokens.json": sidecar, "b.tokens.json": sidecar })
    ).toEqual(["[src:1]", "the same long note in both"])
  })

  it("fails loudly when a sidecar has nothing long enough to mark it by", () => {
    expect(() =>
      entryDataMarkers({
        "short.tokens.json": JSON.stringify({
          colors: [{ name: "a", value: "#fff", note: "short" }],
        }),
      })
    ).toThrow(/short\.tokens\.json: no value of 24 or more characters/)
  })
})
