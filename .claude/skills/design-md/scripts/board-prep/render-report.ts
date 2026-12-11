// Board prep, design board: what a local render of one artboard shows
// wrong. The browser half (`render-page.ts`) measures boxes on the drawn page;
// this half judges them, so the judging is testable without a browser.
//
// The one-line summary is what the artboard author reads after each render;
// the full report goes beside the screenshot.

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}
/** One element's own text: its line boxes and what may show of them. */
export interface TextRun {
  /** Where the element sits, as a selector path from the root. */
  path: string
  text: string
  rects: Array<Rect>
  /**
   * The root, cut down by the element itself and each block up its
   * containing-block chain that hides overflow or contains paint.
   */
  clip: Rect
}
/** One drawn element, the root among them, and what may show of it. */
export interface PaintedBox {
  path: string
  rect: Rect
  /**
   * The root, cut down by each block up its containing-block chain that
   * hides overflow or contains paint.
   */
  clip: Rect
}
export interface ImageSample {
  path: string
  src: string
  /** Whether the browser finished it with a picture to draw. */
  loaded: boolean
}
export interface RenderMeasure {
  /** The file's `$preview` size. */
  declared: { w: number; h: number }
  /** The root element's box, or null without one. */
  root: Rect | null
  /** How far the root's content reaches, past overflow hidden inside it. */
  scroll: { w: number; h: number }
  texts: Array<TextRun>
  boxes: Array<PaintedBox>
  images: Array<ImageSample>
  /** Template holes left as text or in attributes after the render. */
  holes: Array<string>
  /** Console errors, page errors and requests the render refused. */
  errors: Array<string>
}

export interface Clipped {
  path: string
  text?: string
  /** How many px are cut on each side. */
  by: { top: number; right: number; bottom: number; left: number }
}
export interface Overlap {
  a: string
  b: string
  texts: [string, string]
  /** Where the two first meet. */
  at: Rect
}
export interface RenderReport {
  /** How many px the content runs past the root, down and across. */
  taller: number
  wider: number
  clipped: Array<Clipped>
  overlaps: Array<Overlap>
  brokenImg: Array<{ path: string; src: string }>
  /** Pictures at upload addresses (`/_blob/…`), which a local render cannot serve. */
  unservedImg: Array<{ path: string; src: string }>
  holes: Array<string>
  err: Array<string>
}

/** The upload address prefix the artboard format allows for pictures. */
export const UPLOAD_PREFIX = "/_blob/"
// Line boxes of tight line heights and subpixel rounding meet by a pixel or
// two without anything being drawn over anything.
const OVERLAP_TOLERANCE = 2
const CLIP_TOLERANCE = 1

const intersect = (a: Rect, b: Rect): Rect | null => {
  const x = Math.max(a.x, b.x)
  const y = Math.max(a.y, b.y)
  const w = Math.min(a.x + a.w, b.x + b.w) - x
  const h = Math.min(a.y + a.h, b.y + b.h) - y
  return w > 0 && h > 0 ? { x, y, w, h } : null
}
const cut = (rect: Rect, clip: Rect) => ({
  top: Math.max(0, clip.y - rect.y),
  right: Math.max(0, rect.x + rect.w - (clip.x + clip.w)),
  bottom: Math.max(0, rect.y + rect.h - (clip.y + clip.h)),
  left: Math.max(0, clip.x - rect.x),
})
const isInside = (path: string, ancestor: string) =>
  path.startsWith(`${ancestor}>`)
const px = (n: number) => Math.round(n)

/** Judges one artboard's measured render. */
export function judgeRender(measure: RenderMeasure): RenderReport {
  const err: Array<string> = []
  const { declared, root } = measure
  if (!root) err.push("no root element inside <x-dc>")
  else if (px(root.w) !== declared.w || px(root.h) !== declared.h)
    err.push(
      `the root is ${px(root.w)}x${px(root.h)} but $preview says ${declared.w}x${declared.h}`
    )
  err.push(...measure.errors)

  // Outermost first, so a cut element's contents are not reported again. The
  // root's own text is the exception: the root is the frame every cut is
  // measured against, so its words running out hide nothing nested.
  const candidates = [
    ...measure.boxes.map((box) => ({
      path: box.path,
      by: cut(box.rect, box.clip),
    })),
    ...measure.texts.map((run) => {
      const sides = run.rects.map((rect) => cut(rect, run.clip))
      const most = (side: keyof Clipped["by"]) =>
        Math.max(0, ...sides.map((s) => s[side]))
      return {
        path: run.path,
        text: run.text,
        by: {
          top: most("top"),
          right: most("right"),
          bottom: most("bottom"),
          left: most("left"),
        },
      }
    }),
  ].sort((a, b) => a.path.split(">").length - b.path.split(">").length)
  const clipped: Array<Clipped> = []
  for (const item of candidates) {
    const by = {
      top: px(item.by.top),
      right: px(item.by.right),
      bottom: px(item.by.bottom),
      left: px(item.by.left),
    }
    if (Object.values(by).every((side) => side <= CLIP_TOLERANCE)) continue
    if (
      clipped.some(
        (c) =>
          c.path === item.path ||
          (c.path.includes(">") && isInside(item.path, c.path))
      )
    )
      continue
    clipped.push({ ...item, by })
  }

  const overlaps: Array<Overlap> = []
  const { texts } = measure
  for (let i = 0; i < texts.length; i++)
    for (let j = i + 1; j < texts.length; j++) {
      if (texts[i].path === texts[j].path) continue
      let at: Rect | null = null
      for (const a of texts[i].rects) {
        for (const b of texts[j].rects) {
          const meet = intersect(a, b)
          if (
            meet &&
            meet.w > OVERLAP_TOLERANCE &&
            meet.h > OVERLAP_TOLERANCE
          ) {
            at = meet
            break
          }
        }
        if (at) break
      }
      if (at)
        overlaps.push({
          a: texts[i].path,
          b: texts[j].path,
          texts: [texts[i].text, texts[j].text],
          at: { x: px(at.x), y: px(at.y), w: px(at.w), h: px(at.h) },
        })
    }

  const failed = measure.images.filter((image) => !image.loaded)
  const upload = (image: ImageSample) => image.src.startsWith(UPLOAD_PREFIX)
  return {
    taller: Math.max(0, px(measure.scroll.h) - declared.h),
    wider: Math.max(0, px(measure.scroll.w) - declared.w),
    clipped,
    overlaps,
    brokenImg: failed
      .filter((image) => !upload(image))
      .map(({ path, src }) => ({ path, src })),
    unservedImg: failed.filter(upload).map(({ path, src }) => ({ path, src })),
    holes: [...measure.holes],
    err,
  }
}

/** The one line an artboard author reads after a render. */
export function summaryLine(name: string, report: RenderReport): string {
  return (
    `${name}: taller=${report.taller} wider=${report.wider}` +
    ` clipped=${report.clipped.length} overlaps=${report.overlaps.length}` +
    ` brokenImg=${report.brokenImg.length} holes=${report.holes.length}` +
    ` err=${report.err.length}`
  )
}

/** Whether a report shows nothing to fix. Unserved uploads are not counted. */
export function isClean(report: RenderReport): boolean {
  return (
    report.taller === 0 &&
    report.wider === 0 &&
    report.clipped.length === 0 &&
    report.overlaps.length === 0 &&
    report.brokenImg.length === 0 &&
    report.holes.length === 0 &&
    report.err.length === 0
  )
}
