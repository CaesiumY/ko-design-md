import { expect, test } from "@playwright/test"
import { measurePage } from "../../../../.claude/skills/design-md/scripts/board-prep/page"
import { pageRecord } from "../../../../.claude/skills/design-md/scripts/board-prep/tally"
import type { Page } from "@playwright/test"

// Whether the screen collector takes a page for blank, asked of a real browser:
// what shows on a page is read in the page, where `pnpm test` cannot go.

const DOT =
  "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='9' height='9'><rect width='9' height='9'/></svg>"
const BACKGROUND = `background-image: url("${DOT}")`
const BOX = `display:block;height:90px;${BACKGROUND}`

async function collect(page: Page, html: string) {
  await page.setContent(`<!doctype html>${html}`)
  const { raw } = await measurePage(page)
  return pageRecord({
    name: "a",
    requestedUrl: "https://a.test/",
    viewport: 375,
    status: 200,
    raw,
  })
}

const BLANK: Record<string, string> = {
  "an empty app root": "<div id=app></div>",
  "a tracking pixel": `<img src="${DOT}" width=1 height=1>`,
  "text not displayed": "<p style='display:none'>글</p>",
  "text at opacity 0": "<div style='opacity:0'><p>글</p></div>",
  "text off the left edge": "<p style='position:absolute;left:-9999px'>글</p>",
  "text for screen readers":
    "<p style='position:absolute;width:1px;height:1px;overflow:hidden'>글</p>",
  "text in a body still hidden": "<body style='visibility:hidden'>글",
  "text above the page": "<p style='position:absolute;top:-9999px'>글</p>",
  "a background under a root at opacity 0": `<style>html{opacity:0;${BACKGROUND}}</style>`,
  "a gradient":
    "<div style='height:90px;background:linear-gradient(red,blue)'></div>",
  "a picture marker on what is not a list item": `<style>div{height:90px;list-style-image:url("${DOT}")}</style><div></div>`,
  "a pseudo-element's picture not displayed": `<style>div::before{content:url("${DOT}");display:none}</style><div style='height:90px'></div>`,
  "a pseudo-element with no content": `<style>div::before{${BOX}}</style><div style='height:90px'></div>`,
  "a pseudo-element with no size": `<style>div::before{content:"";${BACKGROUND}}</style><div style='height:90px'></div>`,
  "a background under a root not displayed": `<style>html{display:none} body{${BACKGROUND}}</style>`,
  "a background of a body not displayed": `<style>body{display:none;${BACKGROUND}}</style>`,
  "a pseudo-element not displayed": `<style>div::before{content:"";${BOX};display:none}</style><div style='height:90px'></div>`,
  "a pseudo-element with visibility hidden": `<style>div::before{content:"";visibility:hidden;${BOX}}</style><div style='height:90px'></div>`,
  "a pseudo-element at opacity 0": `<style>div::before{content:"";opacity:0;${BOX}}</style><div style='height:90px'></div>`,
}

const SHOWN: Record<string, string> = {
  "one letter": "<p>A</p>",
  "text straight in the body": "글",
  "an image": `<img src="${DOT}" width=90 height=90>`,
  "an SVG": "<svg width=90 height=90><rect width=90 height=90 /></svg>",
  "an object": `<object data="${DOT}" width=90 height=90></object>`,
  "an embed": `<embed src="${DOT}" width=90 height=90>`,
  "an image button": `<input type=image src="${DOT}" width=90 height=90>`,
  "a masked icon": `<style>div{height:90px;background:red;mask-image:url("${DOT}")}</style><div></div>`,
  "a border image": `<style>div{height:90px;border:9px solid;border-image:url("${DOT}") 3}</style><div></div>`,
  "a list's picture marker": `<style>ul{list-style-image:url("${DOT}")} li{height:90px}</style><ul><li></li></ul>`,
  "an element whose content is a picture": `<style>div{height:90px;content:url("${DOT}")}</style><div></div>`,
  "a pseudo-element's picture": `<style>div::before{content:url("${DOT}")}</style><div style='height:90px'></div>`,
  "an element's background": `<style>div{height:90px;${BACKGROUND}}</style><div></div>`,
  "a pseudo-element's background": `<style>div::before{content:"";${BOX}}</style><div></div>`,
  "a pseudo-element sized by its padding": `<style>div::before{content:"";display:block;height:0;padding-bottom:50%;${BACKGROUND}}</style><div></div>`,
  "the body's background": `<style>body{${BACKGROUND}}</style>`,
  // The canvas is painted with it all the same.
  "a hidden body's background": `<style>body{visibility:hidden;${BACKGROUND}}</style>`,
  "the root's background": `<style>html{${BACKGROUND}}</style>`,
}

// Known misses: the element is there, and nothing looks at what it draws.
const PASSES_THOUGH_BLANK: Record<string, string> = {
  "a canvas nothing is drawn on": "<canvas width=90 height=90></canvas>",
  "a video with no source": "<video width=90 height=90></video>",
  "transparent text": "<p style='color:transparent'>글</p>",
  "text its parent clips away":
    "<div style='height:0;overflow:hidden'><p>글</p></div>",
}

test.describe("board-prep screen collection", () => {
  for (const [what, html] of Object.entries(BLANK))
    test(`fails a page showing only ${what}`, async ({ page }) => {
      expect(await collect(page, html)).toMatchObject({
        ok: false,
        error: expect.stringContaining("blank page"),
      })
    })

  for (const [what, html] of Object.entries(SHOWN))
    test(`keeps a page showing only ${what}`, async ({ page }) => {
      expect((await collect(page, html)).ok).toBe(true)
    })

  for (const [what, html] of Object.entries(PASSES_THOUGH_BLANK))
    test(`does not catch ${what}`, async ({ page }) => {
      expect((await collect(page, html)).ok).toBe(true)
    })
})
