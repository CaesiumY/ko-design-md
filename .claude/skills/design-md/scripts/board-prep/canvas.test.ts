import { describe, expect, it } from "vitest"
import { defined } from "../../../../../src/lib/defined"
import {
  DESIGN_MD_BOARD_PREP_KB_CANVAS,
  DESIGN_MD_BOARD_PREP_SAMPLE_BOARD,
  readRepoFile,
} from "../../../../../src/lib/skill-asset-paths"
import {
  checkCanvas,
  placeCanvas,
  previewSize,
  readIndex,
  readPlan,
} from "./canvas"
import type { CanvasIndex, CanvasPlan, Sizes } from "./canvas"

// The expected index is the reference input's own (a real board's): its
// frames and notes were placed by hand from the rules this module computes.

const KB: CanvasIndex = JSON.parse(readRepoFile(DESIGN_MD_BOARD_PREP_KB_CANVAS))

// The rows are the plan's (which board sits in which row, and the row titles);
// they are what a board spec hands over, not something the layout decides.
const KB_ROWS = [
  ["Main.dc.html"],
  ["Published.dc.html", "Logos.dc.html", "Voice.dc.html"],
  [
    "ObservedColors.dc.html",
    "Typography.dc.html",
    "Shape.dc.html",
    "Components.dc.html",
  ],
  ["ScreenDesktop.dc.html", "ScreenMobile.dc.html", "Captures.dc.html"],
  ["Open.dc.html", "OpenNotes.dc.html"],
]
const ROW_TITLES = [
  undefined,
  "발행 층: 그룹과 은행의 CI",
  "관측 층: 데스크톱 웹, 모바일 웹, 앱",
  "화면 재현과 원본 캡처",
  "결정할 것과 남은 것",
]

const frameIn = (index: CanvasIndex, file: string) =>
  defined(index.boards[file], `the frame of ${file}`)
const noteIn = (index: CanvasIndex, id: string) =>
  defined(index.notes[id], `the note ${id}`)
const rowOf = (plan: CanvasPlan, at: number) =>
  defined(plan.rows[at], `row ${at} of the plan`)

const boardOf = (file: string) => {
  const frame = frameIn(KB, file)
  const match = defined(
    /^(\d+)\. (.+)$/.exec(frame.title ?? ""),
    `a numbered title on ${file}`
  )
  return {
    file,
    n: Number(match[1]),
    title: defined(match[2], `the title after the number on ${file}`),
    ...(frame.is_interactive ? { is_interactive: true } : {}),
  }
}
const kbPlan = (): CanvasPlan => ({
  title: KB.title,
  intro: noteIn(KB, "intro").text,
  rows: KB_ROWS.map((files, i) => {
    const title = ROW_TITLES[i]
    return {
      ...(title ? { title } : {}),
      boards: files.map(boardOf),
    }
  }),
})
const kbSizes = (): Sizes =>
  Object.fromEntries(
    Object.entries(KB.boards).map(([file, { w, h }]) => [file, { w, h }])
  )
const AT = new Date(KB.createdOnFiles.at)

describe("placeCanvas", () => {
  it("places the KB board's frames and notes where the KB board has them", () => {
    const placed = placeCanvas(kbPlan(), kbSizes(), null, AT)
    expect(placed.boards).toEqual(KB.boards)
    expect(placed.notes).toEqual(KB.notes)
    expect(placed.order).toEqual(KB.order)
    expect(placed).toEqual(KB)
  })

  it("skips a planned board whose file has no size, and a row left empty", () => {
    const sizes = kbSizes()
    delete sizes["Voice.dc.html"]
    delete sizes["Open.dc.html"]
    delete sizes["OpenNotes.dc.html"]
    const placed = placeCanvas(kbPlan(), sizes, null, AT)
    expect(Object.keys(placed.boards)).toHaveLength(10)
    expect(placed.order).not.toContain("Voice.dc.html")
    // Two frames left in the first titled row: 1440 + 80 + 1440.
    expect(noteIn(placed, "row1").maxW).toBe(2960)
    // The second titled row now starts under Logos (7043 high), not Voice.
    expect(frameIn(placed, "ObservedColors.dc.html").y).toBe(3592 + 7043 + 420)
    expect(placed.notes.row4).toBeUndefined()
  })

  it("puts no title note over a row of one board and leaves the plain gap", () => {
    const plan = kbPlan()
    rowOf(plan, 4).boards = rowOf(plan, 4).boards.slice(0, 1)
    const placed = placeCanvas(plan, kbSizes(), null, AT)
    expect(placed.notes.row4).toBeUndefined()
    // Under the third titled row (Captures, 4290 high, is its tallest frame).
    expect(frameIn(placed, "Open.dc.html").y).toBe(20362 + 4290 + 160)
  })

  it("keeps a previous index's note texts, frame titles and is_interactive", () => {
    const previous = structuredClone(KB)
    noteIn(previous, "intro").text = "고쳐 쓴 소개"
    noteIn(previous, "row2").text = "고쳐 쓴 줄 제목"
    frameIn(previous, "Shape.dc.html").title = "6. 손으로 고친 제목"
    delete frameIn(previous, "Components.dc.html").is_interactive
    previous.createdOnFiles.at = "2026-12-01T00:00:00Z"
    const sizes = kbSizes()
    sizes["Main.dc.html"] = { w: 1440, h: 3000 }

    const placed = placeCanvas(kbPlan(), sizes, previous, new Date())
    expect(noteIn(placed, "intro").text).toBe("고쳐 쓴 소개")
    expect(noteIn(placed, "row2").text).toBe("고쳐 쓴 줄 제목")
    expect(frameIn(placed, "Shape.dc.html").title).toBe("6. 손으로 고친 제목")
    expect(frameIn(placed, "Components.dc.html").is_interactive).toBeUndefined()
    expect(placed.createdOnFiles.at).toBe("2026-12-01T00:00:00Z")
    // Places and sizes are computed again: Main is 172px shorter.
    expect(frameIn(placed, "Main.dc.html").h).toBe(3000)
    expect(frameIn(placed, "Published.dc.html").y).toBe(3592 - 172)
  })

  it("refuses a plan whose first row is not Main alone", () => {
    const plan = kbPlan()
    rowOf(plan, 0).boards.push(
      defined(rowOf(plan, 1).boards[0], "the first board of row 1")
    )
    expect(() => placeCanvas(plan, kbSizes(), null, AT)).toThrow(
      /Main.dc.html alone/
    )
    const sizes = kbSizes()
    delete sizes["Main.dc.html"]
    expect(() => placeCanvas(kbPlan(), sizes, null, AT)).toThrow(
      /Main.dc.html alone/
    )
  })
})

// A plan file is read before anything is placed, so a plan of the wrong shape
// is a bad input with a message, not a failure inside the placer.
describe("readPlan", () => {
  it("takes the KB plan as written", () => {
    const plan = JSON.parse(JSON.stringify(kbPlan())) as unknown
    expect(readPlan(plan)).toEqual(kbPlan())
  })

  it("names what a plan of the wrong shape is missing", () => {
    const { title, intro } = kbPlan()
    expect(() => readPlan(null)).toThrow("not a JSON object")
    expect(() => readPlan({ intro, rows: [] })).toThrow("no title")
    expect(() => readPlan({ title, intro })).toThrow("no rows")
    expect(() => readPlan({ title, intro, rows: [{ title: "x" }] })).toThrow(
      "row 1 has no boards"
    )
    expect(() =>
      readPlan({ title, intro, rows: [{ boards: [{ file: "Main.dc.html" }] }] })
    ).toThrow("row 1 has a board without file, n and title")
    expect(() => readPlan([])).toThrow("not a JSON object")
    expect(() => readPlan({ title, rows: [] })).toThrow("no intro")
    expect(() =>
      readPlan({ title, intro, rows: [{ title: 1, boards: [] }] })
    ).toThrow("row 1 has a title that is not text")
    const board = { file: "Main.dc.html", n: 1, title: "m" }
    expect(() =>
      readPlan({
        title,
        intro,
        rows: [{ boards: [{ ...board, is_interactive: "false" }] }],
      })
    ).toThrow("Main.dc.html: is_interactive is not true or false")
  })
})

// The index already on disk is read before it is written over; one that does
// not read as an index stops the placer instead of losing its texts.
describe("readIndex", () => {
  it("takes the KB index as written", () => {
    expect(readIndex(KB)).toBe(KB)
  })

  it("refuses an index without its boards or notes", () => {
    const { boards, notes } = KB
    for (const json of [
      null,
      [],
      "x",
      { boards },
      { notes },
      { boards, notes: [] },
    ])
      expect(() => readIndex(json)).toThrow("no boards and notes to keep")
  })
})

// The placement rules as a check of a finished index: the KB index has to pass
// it (it is the answer key the reference input README names), and each way of
// breaking one rule by hand has to be caught by that rule.
describe("checkCanvas", () => {
  const rulesOf = (index: CanvasIndex, sizes?: Sizes) =>
    checkCanvas(index, sizes).map((problem) => problem.rule)
  const broken = (edit: (index: CanvasIndex) => void) => {
    const index = structuredClone(KB)
    edit(index)
    return rulesOf(index)
  }

  it("passes the KB index, with its artboard sizes", () => {
    expect(checkCanvas(KB, kbSizes())).toEqual([])
  })

  it("passes what placeCanvas places", () => {
    const plan = kbPlan()
    rowOf(plan, 4).boards = rowOf(plan, 4).boards.slice(0, 1)
    expect(checkCanvas(placeCanvas(plan, kbSizes(), null, AT))).toEqual([])
  })

  it("catches a frame moved so the gap beside it is not 80px", () => {
    // Logos sits between two frames, so both of its gaps change.
    expect(broken((i) => (frameIn(i, "Logos.dc.html").x -= 10))).toEqual([
      "gap-x",
      "gap-x",
    ])
    // Captures ends its row, so the row title does not span the row either.
    expect(broken((i) => (frameIn(i, "Captures.dc.html").x += 1))).toEqual([
      "gap-x",
      "title-width",
    ])
  })

  it("catches frames that overlap", () => {
    expect(broken((i) => (frameIn(i, "Logos.dc.html").x -= 200))).toContain(
      "overlap"
    )
  })

  it("catches a row closer than 120px under the row above", () => {
    // The fourth row: titled, so it needs 380px; give it a plain row's 150.
    const rules = broken((i) => {
      delete i.notes.row4
      for (const file of ["Open.dc.html", "OpenNotes.dc.html"])
        frameIn(i, file).y = 24652 + 100
    })
    expect(rules).toEqual(["gap-y"])
  })

  it("catches a titled row closer than 380px under the row above", () => {
    const rules = broken((i) => {
      for (const file of ["Open.dc.html", "OpenNotes.dc.html"])
        frameIn(i, file).y = 24652 + 300
      noteIn(i, "row4").y = 24652 + 300 - 260
    })
    expect(rules).toEqual(["gap-y"])
  })

  it("catches a row title less than 223px above its row or over the row above", () => {
    expect(broken((i) => (noteIn(i, "row2").y = 11942 - 200))).toEqual([
      "title-gap",
    ])
    // Row 1 ends at 3592 + 7930.
    expect(broken((i) => (noteIn(i, "row2").y = 11522 - 10))).toEqual([
      "title-overlap",
    ])
  })

  it("catches a row title that does not span its row or sits over one board", () => {
    expect(broken((i) => (noteIn(i, "row1").maxW = 4400))).toEqual([
      "title-width",
    ])
    expect(
      broken((i) => {
        frameIn(i, "OpenNotes.dc.html").x = 0
        frameIn(i, "OpenNotes.dc.html").y = 25072 + 7795 + 160
        noteIn(i, "row4").maxW = 1440
      })
    ).toEqual(["title-single"])
  })

  it("catches a sticky note over a frame, or one without a width or a known fill", () => {
    expect(broken((i) => (noteIn(i, "intro").x = 1400))).toEqual([
      "note-overlap",
    ])
    // Its box grows to 4/3 of its width: 587px under y 0 reaches row 1 at 520.
    expect(
      broken((i) => {
        noteIn(i, "intro").y = 3592 - 500
        noteIn(i, "intro").x = 0
      })
    ).toContain("note-overlap")
    expect(broken((i) => delete noteIn(i, "intro").w)).toEqual(["note-width"])
    expect(broken((i) => (noteIn(i, "intro").fill = "black"))).toEqual([
      "note-fill",
    ])
  })

  it("catches a note id outside the allowed letters and a middle dot in a note", () => {
    expect(
      broken((i) => {
        i.notes["줄 제목"] = noteIn(i, "row1")
        delete i.notes.row1
      })
    ).toEqual(["note-id"])
    expect(
      broken((i) => (noteIn(i, "row3").text = "화면 재현\u00b7원본 캡처"))
    ).toEqual(["middle-dot"])
  })

  it("catches a board list that is not the artboard files or not their sizes", () => {
    const sizes = kbSizes()
    sizes["Extra.dc.html"] = { w: 1440, h: 900 }
    expect(rulesOf(KB, sizes)).toEqual(["files"])
    const resized = kbSizes()
    resized["Voice.dc.html"] = { w: 1440, h: 7900 }
    expect(rulesOf(KB, resized)).toEqual(["size"])
  })

  it("catches a frame size outside 40 to 8000, a bad order and a misplaced Main", () => {
    expect(
      broken((i) => (frameIn(i, "Components.dc.html").h = 8001))
    ).toContain("size")
    expect(broken((i) => i.order.pop())).toEqual(["order"])
    expect(
      broken(
        (i) =>
          (i.order = [
            ...i.order.slice(1),
            defined(i.order[0], "the first board"),
          ])
      )
    ).toEqual(["order"])
    expect(
      broken((i) => {
        frameIn(i, "Main.dc.html").y = 100
        noteIn(i, "intro").y = 100
      })
    ).toContain("main")
  })
})

describe("previewSize", () => {
  const script = (props: string) =>
    `<script type="text/x-dc" data-dc-script data-props='${props}'>class Component extends DCLogic {}</script>`

  it("reads the hand-drawn sample artboard's $preview", () => {
    expect(
      previewSize(readRepoFile(DESIGN_MD_BOARD_PREP_SAMPLE_BOARD))
    ).toEqual({ w: 1440, h: 900 })
  })

  it("reads data-props with the escapes the format asks for", () => {
    const html = script(
      '{"label":"A &amp; B&#39;s","$preview":{"width":1440,"height":2400}}'
    )
    expect(previewSize(html)).toEqual({ w: 1440, h: 2400 })
  })

  it("refuses a file without a $preview, or with one outside 40 to 8000", () => {
    expect(() => previewSize("<html></html>")).toThrow(/data-props/)
    expect(() => previewSize(script('{"$preview":{"width":1440}}'))).toThrow(
      /\$preview/
    )
    expect(() =>
      previewSize(script('{"$preview":{"width":1440,"height":9000}}'))
    ).toThrow(/40 to 8000/)
    expect(() => previewSize(script("{not json"))).toThrow(/data-props/)
  })
})
