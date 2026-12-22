import { describe, expect, it } from "vitest"
import {
  DESIGN_MD_BOARD_PREP_SAMPLE_BOARD,
  readRepoFile,
} from "../../../../../src/lib/skill-asset-paths"
import { checkArtboardFormat } from "./board-format"

// The format check an artboard's author runs before the render: what the
// artboard format forbids and a static read of the file can see, above all
// a font file the brand serves, which the board may not load.

const sample = readRepoFile(DESIGN_MD_BOARD_PREP_SAMPLE_BOARD)
const withHead = (extra: string) =>
  sample.replace("</helmet>", `${extra}\n</helmet>`)

describe("artboard format check", () => {
  it("passes the hand-drawn sample artboard", () => {
    expect(checkArtboardFormat(sample)).toEqual([])
  })

  it("blocks a font face the board declares, wherever its file comes from", () => {
    const html = withHead(
      `<style>@font-face{font-family:"Brand Sans";src:url("https://brand.test/fonts/BrandSans.woff2")}</style>`
    )
    expect(checkArtboardFormat(html)).toEqual([
      "a @font-face rule: the board loads fonts only from Google Fonts css2 links",
      "a font file (https://brand.test/fonts/BrandSans.woff2): the board does not load the brand's font files",
    ])
  })

  it("blocks a link to a brand style sheet and a font file under any address", () => {
    const html = withHead(
      `<link rel="stylesheet" href="https://brand.test/css/fonts.css">\n<link rel="preload" href="/fonts/x.otf">`
    )
    expect(checkArtboardFormat(html)).toEqual([
      "a link to https://brand.test/css/fonts.css: only Google Fonts links are allowed",
      "a link to /fonts/x.otf: only Google Fonts links are allowed",
      "a font file (/fonts/x.otf): the board does not load the brand's font files",
    ])
  })

  it("blocks pictures not at an upload address, data URIs and frames", () => {
    const html = sample.replace(
      "<header",
      `<img src="logo.png" alt=""><img src="data:image/png;base64,AA" alt=""><iframe src="https://a.test"></iframe><header`
    )
    expect(checkArtboardFormat(html)).toEqual([
      'a picture at "logo.png": pictures come from the asset table\'s /_blob/ addresses',
      'a picture at "data:image/png;base64,AA": pictures come from the asset table\'s /_blob/ addresses',
      "a data: URI: the board writes no file contents into the html",
      "an <iframe>: the format allows no iframe, object or embed",
    ])
  })

  it("blocks a file without the runtime line or a readable $preview", () => {
    expect(
      checkArtboardFormat(
        sample.replace('<script src="./support.js"></script>', "")
      )
    ).toEqual(['no <script src="./support.js"></script> line'])
    expect(
      checkArtboardFormat(sample.replace(/data-props='[^']*'/, ""))
    ).toEqual(["no readable data-props on the data-dc-script script"])
  })

  const NETWORK =
    "the board loads only Google Fonts css2 links and the asset table's /_blob/ addresses"

  it("blocks an @import, even of a Google Fonts sheet", () => {
    const html = withHead(
      `<style>@import url("https://fonts.googleapis.com/css2?family=Inter");</style>`
    )
    expect(checkArtboardFormat(html)).toEqual([
      "an @import rule: the board loads fonts only from Google Fonts css2 links",
    ])
  })

  it.each([
    [
      "a style attribute",
      `<div style="background:url('https://brand.test/hero.jpg')"></div>`,
      "https://brand.test/hero.jpg",
    ],
    [
      "a style block",
      `<style>.hero{background-image:url(/img/hero.png)}</style>`,
      "/img/hero.png",
    ],
    [
      "an SVG presentation attribute",
      `<svg aria-hidden="true"><rect mask="url(https://brand.test/m.svg#m)"/></svg>`,
      "https://brand.test/m.svg#m",
    ],
  ])("blocks a url() picture in %s", (_where, markup, address) => {
    const html = sample.replace("<header", `${markup}<header`)
    expect(checkArtboardFormat(html)).toEqual([`a url(${address}): ${NETWORK}`])
  })

  it("passes a url() at an upload address and an SVG fragment", () => {
    const html = sample.replace(
      "<header",
      `<div style="background:url('/_blob/abc')"></div><svg aria-hidden="true"><rect fill="url(#g)"/></svg><header`
    )
    expect(checkArtboardFormat(html)).toEqual([])
  })

  it.each([
    [
      `<img src="/_blob/a" srcset="/_blob/a 1x, https://brand.test/a@2x.png 2x" alt="">`,
      "https://brand.test/a@2x.png",
    ],
    [
      `<picture><source srcset="/img/a.webp"><img src="/_blob/a" alt=""></picture>`,
      "/img/a.webp",
    ],
    [
      `<svg aria-hidden="true"><image href="https://brand.test/a.png"/></svg>`,
      "https://brand.test/a.png",
    ],
    [
      `<svg aria-hidden="true"><image xlink:href="/img/a.png"/></svg>`,
      "/img/a.png",
    ],
    [
      `<video poster="/img/poster.jpg" src="/_blob/v"></video>`,
      "/img/poster.jpg",
    ],
    [`<script src="https://cdn.test/x.js"></script>`, "https://cdn.test/x.js"],
    [
      `<img src="/_blob/a" srcset="/_blob/a 1x,\n  https://brand.test/b.png 2x" alt="">`,
      "https://brand.test/b.png",
    ],
    [
      `<picture><source srcset=https://brand.test/a.webp><img src="/_blob/a" alt=""></picture>`,
      "https://brand.test/a.webp",
    ],
    [
      `<img src="/_blob/a" srcset="/_blob/metadata:x.png 1x, https://evil.example/a.png 2x" alt="">`,
      "https://evil.example/a.png",
    ],
  ])("blocks an address outside /_blob/ in %s", (markup, address) => {
    const html = sample.replace("<header", `${markup}<header`)
    expect(checkArtboardFormat(html)).toEqual([
      `an address ${address}: ${NETWORK}`,
    ])
  })

  it("passes every candidate at an upload address and a link inside the board", () => {
    const html = sample.replace(
      "<header",
      `<img src="/_blob/a" srcset="/_blob/a 1x, /_blob/b 2x" alt=""><a href="https://brand.test/">브랜드</a><svg aria-hidden="true"><use href="#icon"/></svg><header`
    )
    expect(checkArtboardFormat(html)).toEqual([])
  })

  it("blocks a url() written with &quot; and a Google Fonts host outside a link", () => {
    const html = sample.replace(
      "<header",
      `<div style="background:url(&quot;/img/a.png&quot;)"></div><img src="/_blob/a" srcset="https://fonts.gstatic.com/a.png 2x" alt=""><header`
    )
    expect(checkArtboardFormat(html)).toEqual([
      `an address https://fonts.gstatic.com/a.png: ${NETWORK}`,
      `a url(/img/a.png): ${NETWORK}`,
    ])
  })

  it("blocks a bare address in an image-set() and passes an upload there", () => {
    const html = sample.replace(
      "<header",
      `<div style='background:image-set("https://brand.test/a.png" 1x, "/_blob/b" 2x)'></div><header`
    )
    expect(checkArtboardFormat(html)).toEqual([
      `an image-set() address https://brand.test/a.png: ${NETWORK}`,
    ])
  })

  it("reports an image-set() url() once and reads an image-set( that never closes", () => {
    const html = sample.replace(
      "<header",
      `<div style='background:image-set(url("https://brand.test/a.png") 1x)'></div><style>.x{background:image-set("https://brand.test/b.png" 1x</style><header`
    )
    expect(checkArtboardFormat(html)).toEqual([
      `a url(https://brand.test/a.png): ${NETWORK}`,
      `an image-set() address https://brand.test/b.png: ${NETWORK}`,
    ])
  })

  it("blocks an unquoted data: srcset and names an unquoted picture src", () => {
    const html = sample.replace(
      "<header",
      `<picture><source srcset=data:image/png;base64,AAAA><img src=/img/a.png alt=""></picture><header`
    )
    expect(checkArtboardFormat(html)).toEqual([
      `a picture at "/img/a.png": pictures come from the asset table's /_blob/ addresses`,
      "a data: URI: the board writes no file contents into the html",
    ])
  })

  it.each([
    `<img src="/_blob/a" srcset="/_blob/a 1x,data:image/png;base64,AAAA 2x" alt="">`,
    `<img src="/_blob/a" srcset="/_blob/a 1x, data:image/png;base64,AAAA 2x" alt="">`,
    `<img src="/_blob/a" srcset="/_blob/metadata:x.png 1x, data:image/png;base64,AAAA 2x" alt="">`,
  ])("blocks a data: candidate after a comma in the srcset %s", (markup) => {
    const html = sample.replace("<header", `${markup}<header`)
    expect(checkArtboardFormat(html)).toEqual([
      "a data: URI: the board writes no file contents into the html",
    ])
  })

  // An HTML parser reads these as the browser does; a tag regex does not.
  it.each([
    [
      `<video title=">" poster="https://evil.example/a.png"></video>`,
      `an address https://evil.example/a.png: ${NETWORK}`,
    ],
    [
      `<video/poster="https://evil.example/a.png"></video>`,
      `an address https://evil.example/a.png: ${NETWORK}`,
    ],
    [
      `<picture><source/srcset="https://evil.example/a.png"><img src="/_blob/a" alt=""></picture>`,
      `an address https://evil.example/a.png: ${NETWORK}`,
    ],
    [
      `<div style="background:url&#40;https://evil.example/a.png&#41;"></div>`,
      `a url(https://evil.example/a.png): ${NETWORK}`,
    ],
    [
      `<table background="https://evil.example/a.png"></table>`,
      `an address https://evil.example/a.png: ${NETWORK}`,
    ],
    [
      `<div style="background:image-set(&quot;https://evil.example/a.png&quot; 1x)"></div>`,
      `an image-set() address https://evil.example/a.png: ${NETWORK}`,
    ],
  ])("blocks %s as the browser reads it", (markup, message) => {
    const html = sample.replace("<header", `${markup}<header`)
    expect(checkArtboardFormat(html)).toEqual([message])
  })

  // The browser undoes CSS escapes, drops comments, and reads a url( that
  // never closes to the end of its declaration.
  it.each([
    [
      String.raw`<style>@\66ont-face{font-family:B;src:u\72l(https://brand.test/f.woff2)}</style>`,
      [
        "a @font-face rule: the board loads fonts only from Google Fonts css2 links",
        "a font file (https://brand.test/f.woff2): the board does not load the brand's font files",
      ],
    ],
    [
      String.raw`<style>@\69mport "https://x.test/a.css";</style>`,
      [
        "an @import rule: the board loads fonts only from Google Fonts css2 links",
      ],
    ],
    [
      `<div style="background:url(https://x.test/a.png"></div>`,
      [`a url(https://x.test/a.png): ${NETWORK}`],
    ],
    [
      `<style>/* url( */ .a{background:url(https://x.test/a.png)}</style>`,
      [`a url(https://x.test/a.png): ${NETWORK}`],
    ],
    [
      `<style>.a{background:url("https://x.test/a.png</style>`,
      [`a url(https://x.test/a.png): ${NETWORK}`],
    ],
  ])("blocks %s as CSS reads it", (markup, messages) => {
    const html = sample.replace("<header", `${markup}<header`)
    expect(checkArtboardFormat(html)).toEqual(messages)
  })

  it("reads a url() between two strings that hold comment marks", () => {
    const html = withHead(
      `<style>.a{content:"/*"}.b{background:url(https://x.test/a.png)}.c{content:"*/"}</style>`
    )
    expect(checkArtboardFormat(html)).toEqual([
      `a url(https://x.test/a.png): ${NETWORK}`,
    ])
  })

  it("does not read a url() inside a CSS comment", () => {
    const html = withHead(
      `<style>/* was url(https://x.test/old.png) */ .a{color:red}</style>`
    )
    expect(checkArtboardFormat(html)).toEqual([])
  })

  it("says it cannot read a url() whose address is a var()", () => {
    const html = sample.replace(
      "<header",
      `<div style="background:url(var(--hero))"></div><header`
    )
    expect(checkArtboardFormat(html)).toEqual([
      `a url() whose address is a var(): the check cannot read the address, and ${NETWORK}`,
    ])
  })

  it("blocks a url() and a font file a script writes into the page", () => {
    const html = sample.replace(
      "class Component extends DCLogic {",
      'class Component extends DCLogic {\n  paint(el) { el.style.backgroundImage = "url(https://brand.test/a.png)"; el.innerHTML = \'<link href="/f/x.woff2">\' }'
    )
    expect(html).not.toBe(sample)
    expect(checkArtboardFormat(html)).toEqual([
      "a link to /f/x.woff2: only Google Fonts links are allowed",
      `a url(https://brand.test/a.png): ${NETWORK}`,
      "a font file (/f/x.woff2): the board does not load the brand's font files",
    ])
  })

  it("does not read a script's new URL( as a CSS url()", () => {
    const html = sample.replace(
      "class Component extends DCLogic {",
      'class Component extends DCLogic {\n  host() { return new URL("https://brand.test/").host }'
    )
    expect(html).not.toBe(sample)
    expect(checkArtboardFormat(html)).toEqual([])
  })
})
