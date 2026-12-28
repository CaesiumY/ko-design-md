import { describe, expect, it } from "vitest"
import { splitMergedPreview } from "./preview-halves"
import { validatePreviewPair } from "./preview-validator"

// Ids and the references to them, judged through the parse the shipping gate
// uses: a merged file is dealt out by `splitMergedPreview` and judged by
// `validatePreviewPair`.

const DESIGN_MD = [
  "---",
  "name: 데모",
  "slug: demo",
  "category: finance",
  'last_updated: "2026-07-03"',
  "lang: ko",
  "logo: https://getdesign.kr/logos/demo.png",
  "colors:",
  "  primary: oklch(0.62 0.18 250)",
  "fonts:",
  "  sans: Pretendard Variable, sans-serif",
  "---",
  "",
  "# 데모",
  "",
  "## Colors",
  "",
  "## Typography",
  "",
  "## Components",
].join("\n")

const ID_RULES = ["id-from-design-tool", "id-duplicated", "id-reference-broken"]

function findings(
  body: string,
  { page = "", dark = "" }: { page?: string; dark?: string } = {}
): Array<{ rule: string; severity: string; fix: string }> {
  const html = [
    "<!doctype html>",
    '<html lang="ko" data-theme="light">',
    "<head>",
    '<meta charset="utf-8">',
    `<style>:root { --bg: white; } ${page}</style>`,
    `<style>[data-theme="dark"] { --bg: black; } ${dark}</style>`,
    "</head>",
    `<body>${body}</body>`,
    "</html>",
  ].join("\n")
  const halves = splitMergedPreview(html, Buffer.byteLength(html))
  return validatePreviewPair({
    slug: "demo",
    lightRaw: halves.light,
    darkRaw: halves.dark,
    lightBytes: halves.lightBytes,
    darkBytes: halves.darkBytes,
    served: halves.served,
    variantAnchors: halves.variantAnchors,
    unringedInputs: halves.unringedInputs,
    designMdRaw: DESIGN_MD,
  }).issues.filter((i) => ID_RULES.includes(i.rule))
}

const rulesIn = (...args: Parameters<typeof findings>): Array<string> =>
  findings(...args).map((i) => i.rule)

describe("an id a design tool wrote", () => {
  it.each([
    "paint0_linear_1_88",
    "paint12_radial_275_984",
    "clip0_12_34",
    "filter0_d_1_2",
    "mask0_1_2",
    "pattern0_1_2",
    "image0_1_2",
    "path-1-inside-1_12_34",
    "mask0_luminance_1_2",
    "paint0_linear",
    "SVGID_1_",
    "XMLID_12_",
  ])("blocks %s", (id) => {
    const found = findings(`<svg><g id="${id}"/></svg>`)
    expect(found.map((i) => [i.rule, i.severity])).toEqual([
      ["id-from-design-tool", "block"],
    ])
    expect(found[0]?.fix).toContain(id)
  })

  it.each([
    "art-phone-paint0_linear_1_88",
    "clip0",
    "image1",
    "step_1_2",
    "mask-1",
    "path-1",
    "paint-box",
    "linear-gradient-2",
    "Layer_1",
  ])("passes %s", (id) => {
    expect(rulesIn(`<svg><g id="${id}"/></svg>`)).toEqual([])
  })

  it("says to put the drawing's name in front and to change the references too", () => {
    const [found] = findings('<svg><g id="clip0_12_34"/></svg>')
    expect(found?.fix).toContain("rocket-clip0_12_34")
    expect(found?.fix).toContain("references")
  })
})

describe("an id written twice", () => {
  it("blocks two elements of one screen with the same id, and names it once", () => {
    const found = findings('<p id="a"></p><svg><g id="a"/><g id="a"/></svg>')
    expect(found.map((i) => [i.rule, i.severity])).toEqual([
      ["id-duplicated", "block"],
    ])
    expect(found[0]?.fix).toContain("1 id(s)")
  })

  it("passes a dark variant that repeats the id of the light node it replaces", () => {
    expect(
      rulesIn(
        '<p id="a">light</p><template data-theme-variant="dark"><p id="a">dark</p></template>'
      )
    ).toEqual([])
  })

  it("blocks a dark variant that repeats an id the dark screen still holds", () => {
    expect(
      rulesIn(
        '<svg><g id="a"/></svg><p>light</p><template data-theme-variant="dark"><p id="a">dark</p></template>'
      )
    ).toEqual(["id-duplicated"])
  })

  it("passes ids that differ in case, an empty id, and one in a comment", () => {
    expect(
      rulesIn(
        '<p id="a"></p><p id="A"></p><p id=""></p><p id=""></p><!-- <p id="a"> -->'
      )
    ).toEqual([])
  })
})

describe("a reference to an id the screen does not hold", () => {
  it("blocks a stroke left behind when its gradient was taken out", () => {
    const found = findings(
      '<svg><path stroke="url(#paint7_linear_275_984)"/></svg>'
    )
    expect(found.map((i) => [i.rule, i.severity])).toEqual([
      ["id-reference-broken", "block"],
    ])
    expect(found[0]?.fix).toContain("paint7_linear_275_984")
  })

  it.each([
    '<svg><use href="#gone"/></svg>',
    '<svg><use xlink:href="#gone"/></svg>',
    "<svg><g clip-path=\"url('#gone')\"/></svg>",
    "<svg><g filter='url( \"#gone\" )'/></svg>",
    "<svg><path fill=\"url('#gone(1)')\"/></svg>",
    '<svg><g style="mask: url(#gone)"/></svg>',
    '<svg><path marker-end="URL(#gone)"/></svg>',
  ])("blocks %s", (body) => {
    expect(rulesIn(body)).toEqual(["id-reference-broken"])
  })

  it.each([
    '<svg><g id="a"/><use href="#a"/><path fill="url(#a)"/></svg>',
    '<svg><g id="a"/><path fill="url(\'#a\') red"/></svg>',
    '<svg><g id="그림"/><use href="#%EA%B7%B8%EB%A6%BC"/></svg>',
    '<svg><use href="/icons.svg#a"/><path fill="url(/icons.svg#a)"/></svg>',
    '<svg><use href="#"/></svg>',
    '<a href="#login">로그인</a>',
    '<img alt="url(#a)" src="/logos/demo.png">',
    '<svg><g id="a"/><path fill="url( #a )"/></svg>',
    '<svg><g id="a.b"/><path fill="url(#a\\.b)"/></svg>',
    '<svg><g id="a&amp;b"/><use href="#a&amp;b"/></svg>',
  ])("passes %s", (body) => {
    expect(rulesIn(body)).toEqual([])
  })

  it("looks for the id on the screen of the theme that holds the reference", () => {
    const swap = (light: string, dark: string): string =>
      `<svg class="s">${light}</svg><template data-theme-variant="dark"><svg class="s">${dark}</svg></template>`
    const drawing = '<g id="a"/><use href="#a"/>'
    expect(rulesIn(swap(drawing, drawing))).toEqual([])
    expect(rulesIn(swap('<g id="a"/>', '<use href="#a"/>'))).toEqual([
      "id-reference-broken",
    ])
  })

  it("reads the page sheet against either screen and the dark sheet against dark", () => {
    const drawing = '<svg><g id="a"/></svg>'
    const gone = ".x { fill: url(#gone); }"
    expect(rulesIn(drawing, { page: gone })).toEqual(["id-reference-broken"])
    expect(
      rulesIn(drawing, { dark: '[data-theme="dark"] .x { fill: url(#gone); }' })
    ).toEqual(["id-reference-broken"])
    expect(
      rulesIn(drawing, { page: ".x { fill: url(#a); } /* url(#gone) */" })
    ).toEqual([])
    expect(
      rulesIn(drawing, { page: '.x::after { content: "url(#gone)"; }' })
    ).toEqual([])
  })

  it("blocks a dark sheet that calls an id only the light screen holds", () => {
    const body =
      '<svg class="s"><g id="sun"/></svg><template data-theme-variant="dark"><svg class="s"></svg></template>'
    expect(
      rulesIn(body, { dark: '[data-theme="dark"] .x { fill: url(#sun); }' })
    ).toEqual(["id-reference-broken"])
  })

  it("lets the page sheet paint a drawing only the dark screen holds", () => {
    const body =
      '<svg class="s"></svg><template data-theme-variant="dark"><svg class="s"><g id="moon"/></svg></template>'
    expect(rulesIn(body, { page: ".night { fill: url(#moon); }" })).toEqual([])
  })
})
