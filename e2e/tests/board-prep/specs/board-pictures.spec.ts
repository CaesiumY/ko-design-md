import { appendFileSync, mkdirSync, rmSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { expect, test } from "@playwright/test"
import {
  EMPTY_TABLE,
  PICTURE_TABLE,
  uploadedFiles,
  withPicture,
} from "../../../../.claude/skills/design-md/scripts/board-prep/pictures"
import { renderArtboard } from "../../../../.claude/skills/design-md/scripts/board-prep/render-page"
import {
  isClean,
  judgeRender,
} from "../../../../.claude/skills/design-md/scripts/board-prep/render-report"

// Whether a local render shows the pictures uploaded to the board's canvas,
// asked of a real browser: an upload's address opens only on the canvas.

const LOGO = "board-prep/logo/icon-aaaa.svg"
const GONE = "board-prep/logo/gone.svg"
const OUTSIDE = "../outside.svg"
const SIZE = { w: 200, h: 100 }

const board = (body: string) =>
  `<!doctype html><html><head><script src="./support.js"></script></head><body style="margin:0"><x-dc><div style="width:200px;height:100px">${body}</div></x-dc><script type="text/x-dc" data-dc-script>class Component extends DCLogic {}</script></body></html>`

test("draws a picture of the table and reports any other upload address", async ({
  browser,
}, info) => {
  const cache = info.outputPath("cache")
  for (const file of [LOGO, PICTURE_TABLE])
    mkdirSync(dirname(join(cache, file)), { recursive: true })
  writeFileSync(
    join(cache, LOGO),
    "<svg xmlns='http://www.w3.org/2000/svg' width='40' height='40'><rect width='40' height='40'/></svg>"
  )
  const table = withPicture(EMPTY_TABLE, LOGO, "/_blob/aa11")
  writeFileSync(
    join(cache, PICTURE_TABLE),
    withPicture(table, GONE, "/_blob/bb22")
  )
  writeFileSync(
    info.outputPath("outside.svg"),
    "<svg xmlns='http://www.w3.org/2000/svg'/>"
  )
  appendFileSync(join(cache, PICTURE_TABLE), `| ${OUTSIDE} | /_blob/dd44 |\n`)
  const render = async (body: string) =>
    judgeRender(
      await renderArtboard(
        browser,
        board(body),
        SIZE,
        info.outputPath("board.png"),
        uploadedFiles(cache)
      )
    )

  const held = await render(`<img src="/_blob/aa11">`)
  expect(held.brokenImg).toEqual([])
  expect(isClean(held)).toBe(true)

  // An address the table does not hold, one whose local file is gone, one
  // whose file is outside the cache, and a table address with an addition.
  for (const address of [
    "/_blob/cc33",
    "/_blob/bb22",
    "/_blob/dd44",
    "/_blob/aa11?v=2",
  ]) {
    const image = await render(`<img src="${address}">`)
    expect(image.brokenImg.map((i) => i.src)).toEqual([address])
    const background = await render(
      `<div style="height:50px;background-image:url(${address})"></div>`
    )
    expect(background.err.join()).toContain(address)
  }

  // Without a table no address has a picture.
  rmSync(join(cache, PICTURE_TABLE))
  const none = await render(`<img src="/_blob/aa11">`)
  expect(none.brokenImg).toHaveLength(1)
})
