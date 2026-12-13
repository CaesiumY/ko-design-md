// Board prep, design board: where each artboard goes on the canvas.
// The rules are the board reference's canvas section
// (`references/board-prep-board.md`); this file computes them so no agent
// places frames by hand. Pure, so the placement is testable without files.

import { defined } from "../../../../../src/lib/defined"

/** An artboard's file name is its name and this. */
export const BOARD_SUFFIX = ".dc.html"
export const MAIN_FILE = `Main${BOARD_SUFFIX}`

/** Gaps and offsets of the placement rules, in px. */
export const GAP_X = 80
export const ROW_GAP = 160
export const TITLED_ROW_GAP = 420
export const TITLE_ABOVE_ROW = 260
export const INTRO_W = 440

export interface Frame {
  x: number
  y: number
  w: number
  h: number
  title?: string
  is_interactive?: boolean
  [key: string]: unknown
}
export interface Note {
  x: number
  y: number
  text: string
  kind?: string
  maxW?: number
  w?: number
  fill?: string
  [key: string]: unknown
}
export interface CanvasIndex {
  v: number
  createdOnFiles: { v: number; at: string }
  title: string
  launch: { view: string }
  pages: Array<unknown>
  boards: Record<string, Frame>
  order: Array<string>
  notes: Record<string, Note>
  designSystems: Array<unknown>
  [key: string]: unknown
}

export interface PlannedBoard {
  file: string
  /** The board's number; frame titles read "N. title" and `order` follows it. */
  n: number
  title: string
  is_interactive?: boolean
}
export interface PlannedRow {
  /** The row title note, shown only when the row holds two boards or more. */
  title?: string
  boards: Array<PlannedBoard>
}
export interface CanvasPlan {
  /** The canvas title. */
  title: string
  /** The sticky note beside `Main`: what the board is and how to read it. */
  intro: string
  /** The first row is `Main` alone. */
  rows: Array<PlannedRow>
}
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

/**
 * A plan read from JSON, or an error naming what is missing. Only the
 * shape is checked here; `placeCanvas` holds it to the placement rules.
 */
export function readPlan(json: unknown): CanvasPlan {
  if (!isRecord(json)) throw new Error("the plan is not a JSON object")
  const plan = json as Partial<CanvasPlan>
  if (typeof plan.title !== "string") throw new Error("the plan has no title")
  if (typeof plan.intro !== "string") throw new Error("the plan has no intro")
  if (!Array.isArray(plan.rows)) throw new Error("the plan has no rows")
  plan.rows.forEach((row: Partial<PlannedRow> | null, i) => {
    if (typeof row !== "object" || row === null || !Array.isArray(row.boards))
      throw new Error(`row ${i + 1} has no boards`)
    if (row.title !== undefined && typeof row.title !== "string")
      throw new Error(`row ${i + 1} has a title that is not text`)
    for (const board of row.boards as Array<Partial<PlannedBoard> | null>)
      if (
        typeof board !== "object" ||
        board === null ||
        typeof board.file !== "string" ||
        typeof board.n !== "number" ||
        typeof board.title !== "string"
      )
        throw new Error(`row ${i + 1} has a board without file, n and title`)
      else if (
        board.is_interactive !== undefined &&
        typeof board.is_interactive !== "boolean"
      )
        throw new Error(`${board.file}: is_interactive is not true or false`)
  })
  return plan as CanvasPlan
}

/**
 * A canvas index already written, read from JSON so its texts and titles can
 * be kept, or an error when it has no boards and notes to keep them from.
 */
export function readIndex(json: unknown): CanvasIndex {
  if (!isRecord(json) || !isRecord(json.boards) || !isRecord(json.notes))
    throw new Error("the index has no boards and notes to keep")
  return json as CanvasIndex
}

/** Each artboard file's `$preview` size. A planned board without one is skipped. */
export type Sizes = Record<string, { w: number; h: number }>

/**
 * The canvas index for a plan. With a `previous` index, its note texts and
 * frame titles and `is_interactive` are kept; only places and sizes are new.
 */
export function placeCanvas(
  plan: CanvasPlan,
  sizes: Sizes,
  previous: CanvasIndex | null = null,
  now: Date = new Date()
): CanvasIndex {
  const rows = plan.rows
    .map((row, i) => ({
      ...row,
      id: `row${i}`,
      boards: row.boards.filter((board) => board.file in sizes),
    }))
    .filter((row) => row.boards.length > 0)
  const first = rows[0]?.boards ?? []
  if (first.length !== 1 || first[0]?.file !== MAIN_FILE)
    throw new Error(`the first row must be ${MAIN_FILE} alone, with its size`)
  // Only boards whose file has a size survive the filter above.
  const sizeOf = (file: string) => defined(sizes[file], `a size for ${file}`)

  const boards: Record<string, Frame> = {}
  const notes: Record<string, Note> = {}
  let bottom = 0
  rows.forEach((row, i) => {
    const titled = i > 0 && row.title !== undefined && row.boards.length > 1
    const y = i === 0 ? 0 : bottom + (titled ? TITLED_ROW_GAP : ROW_GAP)
    let x = 0
    for (const board of row.boards) {
      const { w, h } = sizeOf(board.file)
      const kept = previous?.boards[board.file]
      const interactive = kept ? kept.is_interactive : board.is_interactive
      boards[board.file] = {
        x,
        y,
        w,
        h,
        title: kept?.title ?? `${board.n}. ${board.title}`,
        ...(interactive ? { is_interactive: true } : {}),
      }
      x += w + GAP_X
    }
    if (titled)
      notes[row.id] = {
        x: 0,
        y: y - TITLE_ABOVE_ROW,
        text: previous?.notes[row.id]?.text ?? (row.title as string),
        kind: "title1",
        maxW: x - GAP_X,
      }
    bottom = y + Math.max(...row.boards.map((board) => sizeOf(board.file).h))
  })
  // A previous index is read from disk and may have no intro note.
  const previousIntro: Note | undefined = previous?.notes.intro
  notes.intro = {
    x: sizeOf(MAIN_FILE).w + GAP_X,
    y: 0,
    w: INTRO_W,
    fill: "gray",
    text: previousIntro?.text ?? plan.intro,
  }

  const order = rows
    .flatMap((row) => row.boards)
    .sort((a, b) => a.n - b.n)
    .map((board) => board.file)
  return {
    v: 3,
    createdOnFiles: previous?.createdOnFiles ?? {
      v: 1,
      at: now.toISOString().replace(/\.\d{3}Z$/, "Z"),
    },
    title: plan.title,
    launch: { view: "canvas" },
    pages: [],
    boards,
    order,
    notes,
    designSystems: [],
  }
}

/** Gaps and sizes the check holds a finished index to, in px. */
export const MIN_ROW_GAP = 120
export const MIN_TITLED_ROW_GAP = 380
export const MIN_TITLE_ABOVE_ROW = 223
export const MIN_SIZE = 40
export const MAX_SIZE = 8000
const SIZE_RANGE = `${MIN_SIZE} to ${MAX_SIZE}`
const sizeIsOk = (w: number, h: number) =>
  [w, h].every(
    (side) => Number.isInteger(side) && side >= MIN_SIZE && side <= MAX_SIZE
  )
export const NOTE_FILLS = [
  "gray",
  "red",
  "orange",
  "green",
  "teal",
  "blue",
  "purple",
  "pink",
] as const
const NOTE_ID = /^[A-Za-z0-9_-]{1,40}$/
const MIDDLE_DOT = /[\u00b7\u2027\u30fb]/

export interface CanvasProblem {
  rule:
    | "files"
    | "size"
    | "order"
    | "main"
    | "overlap"
    | "gap-x"
    | "gap-y"
    | "title-gap"
    | "title-overlap"
    | "title-width"
    | "title-single"
    | "note-id"
    | "note-width"
    | "note-fill"
    | "note-overlap"
    | "middle-dot"
  message: string
}

interface Box {
  x: number
  y: number
  w: number
  h: number
}
const overlaps = (a: Box, b: Box) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h

/**
 * What a finished index breaks of the format and placement rules. With
 * `sizes` (each artboard file's `$preview`), the boards must be exactly those
 * files at those sizes.
 */
export function checkCanvas(
  index: CanvasIndex,
  sizes?: Sizes
): Array<CanvasProblem> {
  const problems: Array<CanvasProblem> = []
  const add = (rule: CanvasProblem["rule"], message: string) =>
    problems.push({ rule, message })
  const frames = Object.entries(index.boards).map(([file, f]) => ({
    file,
    ...f,
  }))

  if (sizes) {
    const files = Object.keys(sizes).sort()
    const listed = Object.keys(index.boards).sort()
    if (files.join("\n") !== listed.join("\n"))
      add(
        "files",
        `boards list ${listed.join(", ")} but the artboards are ${files.join(", ")}`
      )
    for (const frame of frames) {
      const size = sizes[frame.file]
      if (size && (size.w !== frame.w || size.h !== frame.h))
        add(
          "size",
          `${frame.file} is ${frame.w}x${frame.h} here but ${size.w}x${size.h} in its $preview`
        )
    }
  }
  for (const frame of frames)
    if (!sizeIsOk(frame.w, frame.h))
      add("size", `${frame.file} is ${frame.w}x${frame.h}, not ${SIZE_RANGE}`)

  const numberOf = (title: unknown) =>
    typeof title === "string" && /^(\d+)\. /.test(title)
      ? Number(/^(\d+)/.exec(title)?.[1])
      : null
  const listed = new Set(index.order)
  const frameOf = new Map(Object.entries(index.boards))
  const numbers = index.order.map((file) => numberOf(frameOf.get(file)?.title))
  if (
    index.order.length !== frames.length ||
    listed.size !== frames.length ||
    frames.some((frame) => !listed.has(frame.file)) ||
    index.order[0] !== MAIN_FILE ||
    numbers.some((n, i) => i > 0 && n !== null && (numbers[i - 1] ?? 0) > n)
  )
    add("order", "order must list every board once, Main first, by number")

  const main = index.boards[MAIN_FILE]
  if (!main || main.x !== 0 || main.y !== 0)
    add("main", `${MAIN_FILE} must sit at (0, 0)`)

  for (const [i, a] of frames.entries())
    for (const b of frames.slice(i + 1))
      if (overlaps(a, b)) add("overlap", `${a.file} and ${b.file} overlap`)

  // Frames sharing a y make a row; rows run top to bottom.
  const rows = [...new Set(frames.map((frame) => frame.y))]
    .sort((a, b) => a - b)
    .map((y) => {
      const members = frames
        .filter((frame) => frame.y === y)
        .sort((a, b) => a.x - b.x)
      return {
        y,
        members,
        x: defined(members[0], `a frame at y ${y}`).x,
        right: Math.max(...members.map((f) => f.x + f.w)),
        bottom: y + Math.max(...members.map((f) => f.h)),
      }
    })
  if (rows[0] && rows[0].members.length > 1)
    add("main", `${MAIN_FILE} must be alone in the first row`)
  for (const row of rows)
    for (let k = 1; k < row.members.length; k++) {
      const left = defined(row.members[k - 1], `frame ${k - 1} of a row`)
      const right = defined(row.members[k], `frame ${k} of a row`)
      const gap = right.x - (left.x + left.w)
      if (gap !== GAP_X)
        add(
          "gap-x",
          `${left.file} and ${right.file} are ${gap}px apart, not ${GAP_X}`
        )
    }

  const notes = Object.entries(index.notes)
  // A row title belongs to the first row under it.
  const titles = notes
    .filter(([, note]) => note.kind === "title1")
    .map(([id, note]) => ({ id, note, row: rows.find((r) => r.y > note.y) }))
  rows.forEach((row, k) => {
    if (k === 0) return
    const above = defined(rows[k - 1], `the row above row ${k}`)
    const titled = titles.some((t) => t.row === row)
    const gap = row.y - above.bottom
    const need = titled ? MIN_TITLED_ROW_GAP : MIN_ROW_GAP
    if (gap < need)
      add(
        "gap-y",
        `the row at y ${row.y} is ${gap}px under the row above, under ${need}`
      )
  })
  for (const { id, note, row } of titles) {
    if (!row) {
      add("title-gap", `row title ${id} has no row under it`)
      continue
    }
    if (row.y - note.y < MIN_TITLE_ABOVE_ROW)
      add(
        "title-gap",
        `row title ${id} is ${row.y - note.y}px above its row, under ${MIN_TITLE_ABOVE_ROW}`
      )
    const above = rows[rows.indexOf(row) - 1]
    if (above && note.y < above.bottom)
      add("title-overlap", `row title ${id} reaches into the row above`)
    if (row.members.length < 2)
      add("title-single", `row title ${id} sits over one board only`)
    else if (note.x !== row.x || note.maxW !== row.right - row.x)
      add(
        "title-width",
        `row title ${id} must start at its row and be ${row.right - row.x}px wide`
      )
  }

  // A row title holds the band down to its row; a sticky note grows to 4/3 of
  // its width.
  const noteBoxes: Array<{ id: string; box: Box }> = []
  for (const { id, note, row } of titles)
    if (row)
      noteBoxes.push({
        id,
        box: { x: note.x, y: note.y, w: note.maxW ?? 0, h: row.y - note.y },
      })
  for (const [id, note] of notes) {
    if (!NOTE_ID.test(id))
      add("note-id", `note id ${id} is not 1 to 40 of A-Z a-z 0-9 _ -`)
    if (MIDDLE_DOT.test(note.text))
      add("middle-dot", `note ${id} has a middle dot; list with commas`)
    if (note.kind !== undefined) continue
    if (typeof note.w !== "number" || note.w <= 0) {
      add("note-width", `sticky note ${id} has no width`)
      continue
    }
    if (!(NOTE_FILLS as ReadonlyArray<unknown>).includes(note.fill))
      add("note-fill", `sticky note ${id} has fill ${String(note.fill)}`)
    const box = { x: note.x, y: note.y, w: note.w, h: (note.w * 4) / 3 }
    for (const frame of frames)
      if (overlaps(box, frame))
        add("note-overlap", `sticky note ${id} is over ${frame.file}`)
    for (const other of noteBoxes)
      if (overlaps(box, other.box))
        add("note-overlap", `sticky note ${id} is over note ${other.id}`)
    noteBoxes.push({ id, box })
  }
  return problems
}

const ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&#39;": "'",
  "&quot;": '"',
  "&lt;": "<",
  "&gt;": ">",
}

/**
 * An artboard file's size: the `$preview` in its script's single-quoted
 * `data-props`. Sizes are read from the file, never guessed.
 */
export function previewSize(html: string): { w: number; h: number } {
  const attr =
    /<script\b[^>]*\bdata-dc-script\b[^>]*\bdata-props='([^']*)'/.exec(
      html
    )?.[1]
  let props: unknown
  try {
    if (attr === undefined) throw new Error("missing")
    props = JSON.parse(
      attr.replace(/&(?:amp|#39|quot|lt|gt);/g, (e) =>
        defined(ENTITIES[e], `an entity for ${e}`)
      )
    )
  } catch {
    throw new Error("no readable data-props on the data-dc-script script")
  }
  const preview = (
    props as { $preview?: { width?: unknown; height?: unknown } }
  ).$preview
  const w = preview?.width
  const h = preview?.height
  if (typeof w !== "number" || typeof h !== "number")
    throw new Error("data-props has no $preview width and height")
  if (!sizeIsOk(w, h))
    throw new Error(`$preview is ${w}x${h}, not ${SIZE_RANGE}`)
  return { w, h }
}
