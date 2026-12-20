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
})
