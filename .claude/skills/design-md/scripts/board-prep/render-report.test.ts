import { describe, expect, it } from "vitest"
import { defined } from "../../../../../src/lib/defined"
import { judgeRender, summaryLine } from "./render-report"
import type { RenderMeasure, TextRun } from "./render-report"

// Small boards drawn by hand as the boxes a browser would measure on them.
// The browser half that measures a real page needs Chromium, which
// `pnpm test` does not launch; what it hands over is judged here.

const ROOT = { x: 0, y: 0, w: 400, h: 300 }

const textAt = (board: RenderMeasure, at: number) =>
  defined(board.texts[at], `text run ${at}`)
const boxAt = (board: RenderMeasure, at: number) =>
  defined(board.boxes[at], `box ${at}`)

/** A clean board: a title, a line of body text and a loaded picture in a card. */
const cleanBoard = (): RenderMeasure => ({
  declared: { w: 400, h: 300 },
  root: { ...ROOT },
  // The root's scroll size: what its content reaches, overflow a hidden
  // ancestor cuts off left out.
  scroll: { w: 400, h: 300 },
  texts: [
    {
      path: "div>h1",
      text: "제목",
      rects: [{ x: 20, y: 20, w: 120, h: 30 }],
      clip: { ...ROOT },
    },
    // Two lines of one paragraph; the line boxes touch by a pixel, as tight
    // line heights make them, which is not an overlap.
    {
      path: "div>section>p",
      text: "본문 두 줄",
      rects: [
        { x: 20, y: 60, w: 300, h: 21 },
        { x: 20, y: 80, w: 180, h: 21 },
      ],
      clip: { x: 10, y: 50, w: 380, h: 200 },
    },
  ],
  boxes: [
    {
      path: "div>section",
      rect: { x: 10, y: 50, w: 380, h: 200 },
      clip: { ...ROOT },
    },
    {
      path: "div>section>img",
      rect: { x: 20, y: 120, w: 120, h: 80 },
      clip: { x: 10, y: 50, w: 380, h: 200 },
    },
  ],
  images: [{ path: "div>section>img", src: "/_blob/abc", loaded: true }],
  holes: [],
  errors: [],
})

const run = (path: string, x: number, y: number, w = 100, h = 20): TextRun => ({
  path,
  text: path,
  rects: [{ x, y, w, h }],
  clip: { ...ROOT },
})

describe("judgeRender", () => {
  it("finds nothing on a clean board", () => {
    const report = judgeRender(cleanBoard())
    expect(report).toMatchObject({
      taller: 0,
      wider: 0,
      clipped: [],
      overlaps: [],
      brokenImg: [],
      unservedImg: [],
      holes: [],
      err: [],
    })
    expect(summaryLine("Sample", report)).toBe(
      "Sample: taller=0 wider=0 clipped=0 overlaps=0 brokenImg=0 holes=0 err=0"
    )
  })

  it("finds text of two elements drawn over each other", () => {
    const board = cleanBoard()
    board.texts.push(run("div>span.badge", 100, 25))
    const report = judgeRender(board)
    expect(report.overlaps).toEqual([
      {
        a: "div>h1",
        b: "div>span.badge",
        texts: ["제목", "div>span.badge"],
        at: { x: 100, y: 25, w: 40, h: 20 },
      },
    ])
  })

  it("does not count text that only touches other text", () => {
    const board = cleanBoard()
    // Ends 2px into the title's box sideways: within the tolerance.
    board.texts.push(run("div>span", 138, 20))
    expect(judgeRender(board).overlaps).toEqual([])
  })

  it("finds text cut by an overflow-hidden card, once for the card", () => {
    const board = cleanBoard()
    // The card hides its overflow: the paragraph's long line runs 40px past
    // its right edge.
    defined(textAt(board, 1).rects[0], "its first line").w = 410
    const report = judgeRender(board)
    expect(report.clipped).toEqual([
      {
        path: "div>section>p",
        text: "본문 두 줄",
        by: { top: 0, right: 40, bottom: 0, left: 0 },
      },
    ])
    expect(report.taller).toBe(0)
    expect(report.wider).toBe(0)
  })

  // The root is the frame every cut is measured against, so its own words
  // running out of it hide nothing nested. (These boards name the root "div".)
  it("keeps the other cuts when the root's own text is cut", () => {
    const board = cleanBoard()
    board.texts.push({
      path: "div",
      text: "루트에 바로 든 긴 글",
      rects: [{ x: 20, y: 260, w: 420, h: 20 }],
      clip: { ...ROOT },
    })
    defined(textAt(board, 1).rects[0], "its first line").w = 410
    expect(judgeRender(board).clipped.map((c) => c.path)).toEqual([
      "div",
      "div>section>p",
    ])
  })

  // Any other element's cut is reported once, for the outermost element; what
  // is cut inside it, by the same block or another, is found by opening it.
  it("counts one cut for an element whose text and contents are cut", () => {
    const board = cleanBoard()
    defined(textAt(board, 1).rects[0], "its first line").w = 410
    board.texts.push({
      ...run("div>section>p>b", 380, 60, 60),
      clip: textAt(board, 1).clip,
    })
    expect(judgeRender(board).clipped.map((c) => c.path)).toEqual([
      "div>section>p",
    ])
  })

  it("finds content running past the root, as clipped and as taller", () => {
    const board = cleanBoard()
    boxAt(board, 0).rect.h = 290 // the card now ends at 340, past 300
    boxAt(board, 1).rect.y = 260 // and the picture in it at 340 too
    board.scroll.h = 340
    const report = judgeRender(board)
    // The picture is cut too, but inside the card that is already reported.
    expect(report.clipped).toEqual([
      {
        path: "div>section",
        by: { top: 0, right: 0, bottom: 40, left: 0 },
      },
    ])
    expect(report.taller).toBe(40)
    expect(summaryLine("Sample", report)).toBe(
      "Sample: taller=40 wider=0 clipped=1 overlaps=0 brokenImg=0 holes=0 err=0"
    )
  })

  it("finds a picture that did not load, and keeps unserved uploads apart", () => {
    const board = cleanBoard()
    board.images = [
      { path: "div>img:nth-child(1)", src: "logo.png", loaded: false },
      { path: "div>img:nth-child(2)", src: "/_blob/0f3a", loaded: false },
    ]
    const report = judgeRender(board)
    expect(report.brokenImg).toEqual([
      { path: "div>img:nth-child(1)", src: "logo.png" },
    ])
    expect(report.unservedImg).toEqual([
      { path: "div>img:nth-child(2)", src: "/_blob/0f3a" },
    ])
  })

  it("reports a root missing or not the $preview size as an error", () => {
    const missing = cleanBoard()
    missing.root = null
    expect(judgeRender(missing).err).toEqual(["no root element inside <x-dc>"])
    const resized = cleanBoard()
    resized.root = { x: 0, y: 0, w: 400, h: 280 }
    expect(judgeRender(resized).err).toEqual([
      "the root is 400x280 but $preview says 400x300",
    ])
  })

  it("passes holes and console errors through", () => {
    const board = cleanBoard()
    board.holes = ["{{ total }}"]
    board.errors = ["Uncaught TypeError: x is undefined"]
    const report = judgeRender(board)
    expect(summaryLine("Sample", report)).toBe(
      "Sample: taller=0 wider=0 clipped=0 overlaps=0 brokenImg=0 holes=1 err=1"
    )
  })
})
