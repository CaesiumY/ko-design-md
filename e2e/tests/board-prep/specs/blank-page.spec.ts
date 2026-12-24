import { expect, test } from "@playwright/test"
import { measurePage } from "../../../../.claude/skills/design-md/scripts/board-prep/page"
import { pageRecord } from "../../../../.claude/skills/design-md/scripts/board-prep/tally"
import type { Page } from "@playwright/test"

// Whether the screen collector takes a page for blank, asked of a real browser:
// what shows on a page is read in the page, where `pnpm test` cannot go.

const DOT =
  "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='9' height='9'><rect width='9' height='9'/></svg>"
const BACKGROUND = `background-image: url("${DOT}")`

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
  "a body still hidden": `<body style='visibility:hidden;${BACKGROUND.replaceAll('"', "&quot;")}'>글`,
  "a gradient":
    "<div style='height:90px;background:linear-gradient(red,blue)'></div>",
  "a pseudo-element with no content": `<style>div{height:90px} div::before{${BACKGROUND}}</style><div></div>`,
}

const SHOWN: Record<string, string> = {
  "one letter": "<p>A</p>",
  "text straight in the body": "글",
  "an image": `<img src="${DOT}" width=90 height=90>`,
  "an SVG": "<svg width=90 height=90><rect width=90 height=90 /></svg>",
  "a canvas": "<canvas width=90 height=90></canvas>",
  "a video": "<video width=90 height=90></video>",
  "an element's background": `<style>div{height:90px;${BACKGROUND}}</style><div></div>`,
  "a pseudo-element's background": `<style>div{height:90px} div::before{content:"";${BACKGROUND}}</style><div></div>`,
  "the body's background": `<style>body{${BACKGROUND}}</style>`,
  "the root's background": `<style>html{${BACKGROUND}}</style>`,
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
})
