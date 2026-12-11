/**
 * Where a painted `::before` or `::after` is against a reading, read from
 * computed style rather than from pixels (#691 and #692, part of #402).
 *
 * A hit test reports a pseudo-element as its owner, so `elementsFromPoint`
 * cannot say whether one covers what is read, or on which side of it it
 * paints. What the collector can see is the pseudo-element's computed
 * geometry, its containing block's box, its paint, and the values that place
 * it in the paint order. From those, two things are worked out here, on the
 * side that can be tested:
 *
 * - `reach`: whether its paint misses the whole area read — a text line's
 *   box, a surface's box — and so is no reason to hold the reading (a rule
 *   under a heading, a speech-bubble tail beside a badge), or covers that
 *   area whole. The area, not the one point a backdrop is sampled at: a
 *   highlighter under the lower part of a line misses the line's centre
 *   while the glyphs still sit on it.
 * - `paintOrder`: whether it paints over what is read, under it, or under
 *   its own owner's background.
 *
 * Only what can be worked out with certainty releases a reading. Every other
 * shape keeps the hold: a pseudo-element in normal flow (static or
 * relative), one transformed other than by a translation, one whose geometry
 * is not in pixels, one whose containing block, or anything above it, is
 * transformed other than by a translation, one whose containing block is
 * not one box (`inline`, `contents`), one with anything listed in `unsure` —
 * a rarer way to capture or move the box, or paint of its own that reaches
 * past it — and one that reaches the area only in part, or whose side of it
 * is not known. Each of those answers "in the way", which errs toward a
 * person looking at it, never toward a pass.
 */

import type { RawColor, RawLayer } from "./contrast"

/** Four per-corner values, top-left first and clockwise. */
export type Corners = [string, string, string, string]

/** One side of a border: its computed style, and its colour as read back. */
export interface BorderSide {
  style: string
  colour: RawColor
}

/** A box in viewport pixels. */
export interface Rect {
  left: number
  top: number
  right: number
  bottom: number
}

/**
 * One painted pseudo-element as the collector reads it — computed values only,
 * no judgement.
 */
export interface RawPseudo {
  position: string
  transform: string
  translate: string
  rotate: string
  scale: string
  boxSizing: string
  top: string
  left: string
  width: string
  height: string
  marginTop: string
  marginLeft: string
  paddingTop: string
  paddingRight: string
  paddingBottom: string
  paddingLeft: string
  borderTopWidth: string
  borderRightWidth: string
  borderBottomWidth: string
  borderLeftWidth: string
  /**
   * Each side of its border, top first and clockwise: its style as computed
   * style writes it, and its colour as the canvas reads it back, as `paint`
   * is. A side's width is its `border…Width` above.
   */
  borders: [BorderSide, BorderSide, BorderSide, BorderSide]
  /**
   * Its computed `box-shadow` as computed style writes it, every layer: where
   * each paints is worked out here (`edgePaints`, #702).
   */
  boxShadow: string
  /**
   * Its computed `backdrop-filter`, which filters what is behind it inside
   * the box, where its border alone would leave it clear. In `unsure` too,
   * except for one read only for where it lies.
   */
  backdropFilter: string
  containingBlock: {
    /** The padding box's top-left corner, in viewport pixels. */
    left: number
    top: number
    /** Its computed `display`. */
    display: string
    /**
     * Every `transform`, `rotate` and `scale` other than `none` on the
     * containing block and on each of its ancestors, as computed style writes
     * them. Its rect is read after them and the pseudo-element's own values
     * before, so anything but a translation puts the two in different units.
     */
    transforms: Array<string>
  }
  /**
   * Every property that leaves the box, or where it paints, a guess, as
   * `name: value`. On the pseudo-element, its owner or any ancestor: one that
   * can capture or move a positioned box under a rule the collector does not
   * walk — `will-change`, containment, a size container, `backdrop-filter`,
   * perspective, a 3D context, a motion path — or `zoom`, which can put the
   * box and its containing block in different units, or a writing direction
   * other than left-to-right horizontal, in which `left` can be the side
   * that gives way. On the pseudo-element
   * alone: a `filter`, `border-image` or reflection (`-webkit-box-reflect`),
   * which paint past the box — a shadow and an outline are read from
   * `boxShadow` and `outline` instead — a legacy `clip`, which paints only a rectangle
   * of the box, a grid placement, which makes one grid area its
   * containing block, and self-alignment (`justify-self`, `align-self`) or
   * anchor positioning (`position-area`), which move it while `left` and
   * `top` still read as written. None is modelled: any one of them holds the
   * reading.
   */
  unsure: Array<string>
  /**
   * The box of what is read — a text line, a form control, a non-text
   * surface — in viewport pixels, the same frame as the pseudo-element's box.
   */
  area: Rect
  /** Which of its owner's two pseudo-elements this is. */
  which: "before" | "after"
  /**
   * Its computed `content`. Only `""` draws nothing but the box; anything
   * else — a string, an image, a counter — draws inside it as well.
   */
  content: string
  /** Its computed `z-index`: `auto` or an integer. */
  zIndex: string
  /**
   * What it paints: its `background-color` and `background-image`, and the
   * product of its own `opacity` and its owner's chain of them.
   */
  paint: RawLayer
  /**
   * The four corner radii as computed style writes them, top-left first and
   * clockwise: one or two lengths each, in pixels or percentages of the box.
   */
  radii: Corners
  /**
   * Its four `corner-*-shape` values, empty where the browser does not know
   * the property. Anything but `round` (`superellipse(1)` in Chromium) cuts
   * a corner to a shape the radii alone do not describe.
   */
  cornerShapes: Corners
  backgroundClip: string
  clipPath: string
  maskImage: string
  mixBlendMode: string
  /**
   * Its outline: style, width and `outline-offset` as computed style writes
   * them, and its colour as the canvas reads it back, as `paint` is. The ring
   * runs from `offset` past the box's edge out to `offset` plus `width`, in
   * or out (`edgePaints`, #702).
   */
  outline: { style: string; width: string; offset: string; colour: RawColor }
  /**
   * The owner's own border box, in viewport pixels. Where it does not hold
   * the area read, the owner's background is not under all of it.
   */
  ownerBox: Rect
  /** The owner's four corner radii, written as `radii` is. */
  ownerRadii: Corners
  /** The owner's four `corner-*-shape` values, written as `cornerShapes` is. */
  ownerCornerShapes: Corners
  /**
   * The owner's computed `background-clip`, one value per background layer.
   * Its colour is clipped by the last; only `border-box` paints the whole box
   * the owner's background is trusted to fill.
   */
  ownerBackgroundClip: string
  /** The element whose pseudo-element this is. */
  owner: OrderBox
  /**
   * The element read and each of its ancestors up to, not including, the
   * owner — the text's parent, the form control or the surface first. Empty
   * when the owner is the element read. `null` when the owner is not one of
   * its ancestors, which leaves where the two paint against each other
   * unknown. For one handed over in `RawTextLine.past` with a `stop`, the
   * chain runs from that opaque layer instead, so its order is read against
   * the layer (`underStop`).
   */
  chain: Array<OrderBox> | null
  /**
   * Something inside the owner, off the chain, is shown with
   * `pointer-events: none` — whatever it draws: a background, glyphs, an
   * image — or has a `::before` or `::after` that draws with it. No hit list shows
   * it, so it may lie under what is read, over the owner's background or
   * under a wash of the owner's, unread. Where it is is not worked out: the box of a pseudo-element is its
   * containing block's, not its element's.
   */
  unhitPaint: boolean
  /**
   * The boxes of whatever else on the page does the same, outside the owner
   * (its ancestors included) or inside it off the chain: an element, or a
   * pseudo-element in flow, whose box is its element's. Placed
   * pseudo-elements are `nearPseudos`. Kept as boxes, not a yes or no, so the
   * area they are tried against is the one judged — grown around a surface.
   * They matter only when the owner is no stacking context: its
   * pseudo-elements then paint in the context around it, where such a thing
   * can come between them and what is read.
   */
  nearBoxes: Array<Rect>
  /**
   * Each `::before` or `::after` placed `absolute` or `fixed` anywhere on the
   * page, off the chain, the owner's ancestors included, that draws with
   * `pointer-events: none`, read as this one is, so `reach` can tell whether
   * it may lie over the area: such a box can sit outside its containing
   * block. Their own `unhitPaint`, `nearBoxes` and `nearPseudos` are not
   * read, and their `area` is this one's.
   */
  nearPseudos: Array<RawPseudo>
}

/**
 * One element as the paint order needs it: where it sits in the stacking
 * order is decided by these values alone.
 */
export interface OrderBox {
  position: string
  zIndex: string
  /**
   * Its parent's computed `display`: a `z-index` on a flex or grid item
   * makes a stacking context without `position`.
   */
  parentDisplay: string
  /**
   * Every property it sets that makes, or may make, a stacking context, as
   * `name: value` — `opacity` under 1, a transform, a filter, `isolation`,
   * `will-change` and the rest. The collector lists what is not at its
   * initial value; what each one means is decided here.
   */
  contextProps: Array<string>
  /** Its computed `pointer-events`. */
  pointerEvents: string
  /**
   * Its computed `visibility`. A hidden owner paints no background, though
   * its pseudo-elements may be `visible` and still put it in the hit list.
   */
  visibility: string
  /**
   * Its background is drawn on the canvas, not on its own box: it is the
   * root element, or the `body` whose background the root passes on to the
   * canvas because the root has none of its own. A negative-z pseudo-element
   * of such an owner paints over that canvas, in sight, not under a
   * background of the owner's.
   */
  canvas: boolean
  /**
   * Whether it, or its own `::before` or `::after`, draws anything on screen:
   * a background, a border, a shadow, an outline, a backdrop filter, or — a
   * pseudo-element — glyphs or an image by its `content`. With
   * `pointer-events: none` such an element and its pseudo-elements are in no
   * hit list, so no stack shows where that paint is.
   */
  draws: boolean
  /**
   * Whether the hit list at the point read shows it, so that what it and its
   * pseudo-elements draw there is read with the stack. A box on the chain can
   * be left out while it still draws over the line: a pseudo-element of its
   * own with `pointer-events: none`, or a box that does not hold the point —
   * 0px tall, or `display: contents`. True where no hit list was taken.
   */
  hit: boolean
}

// `corner-*-shape` values that are the plain round corner: Chromium writes
// `round` as `superellipse(1)`, and a browser without the property reads it
// as empty.
const ROUND_CORNER = new Set(["", "round", "superellipse(1)"])

/**
 * Whether a pseudo-element placed under the text, or under its owner's
 * background, can be laid against that background with certainty: the
 * owner's own box holds the whole area, so its background is under all of
 * it. Taken from the area as given; a surface's grown area is the caller's
 * to pass. Not an owner whose background is the canvas's: what its box
 * carries is not painted there; nor one whose background colour is clipped
 * short of its border box (`background-clip` of `text`, or the padding or
 * content box). That the owner is visible at all, and that nothing paints
 * out of the hit test's sight between (`unhitPaintBetween`), is
 * `pseudoEffect`'s to check first, for every side.
 */
export function ownerBackgroundUnder(p: RawPseudo, area: Rect): boolean {
  // Its background fills its border box cut by its rounded corners.
  const holds = roundedHolds(
    p.ownerBox,
    p.ownerRadii,
    p.ownerCornerShapes,
    area
  )
  // Its colour fills the border box only when clipped to it: `text` paints
  // it inside glyphs, and the padding and content boxes stop short of the
  // border box the area was held against.
  return (
    holds &&
    !p.owner.canvas &&
    colourClip(p.ownerBackgroundClip) === "border-box"
  )
}

// A computed `background-clip` holds one value per background layer; the
// background colour is clipped as the last one is.
const colourClip = (backgroundClip: string): string | undefined =>
  backgroundClip.split(",").at(-1)?.trim()

/**
 * The opaque layer a stack stopped at, as the collector reads it: what its
 * background covers. Handed over only when the stack stopped there.
 */
export interface StopBox {
  /** Its border box, in viewport pixels. */
  box: Rect
  /** Its four border widths, top first and clockwise, as computed. */
  borders: Corners
  /** Its four corner radii, written as `RawPseudo.radii` is. */
  radii: Corners
  /** Its four `corner-*-shape` values, written as `RawPseudo.cornerShapes` is. */
  cornerShapes: Corners
  backgroundClip: string
  clipPath: string
  maskImage: string
  /**
   * Its background is the canvas's — it is the root, or a `body` whose
   * background passes on to the canvas — so its colour lies under the whole
   * document, under the root's negative layer too, not on its box.
   */
  canvas: boolean
  /**
   * What cuts what it paints short and leaves a pseudo-element past it
   * whole, so that its own box says what of its background shows only where
   * each of these holds the area:
   *
   * - an ancestor's `overflow` other than `visible`, which cuts only boxes
   *   whose containing-block chain passes through that ancestor — cutting
   *   the layer, and missing a pseudo-element placed outside it;
   * - an ancestor's `clip-path`, mask, mask border, legacy `clip` or paint
   *   containment, which cuts everything inside it, so the layer always and
   *   a pseudo-element only when its owner is that ancestor or inside it;
   * - the layer's own `clip-path`, mask, mask border or legacy `clip`, which
   *   cut it and never an ancestor's pseudo-element;
   * - a turn, skew or scale — a non-translating `transform`, `rotate`,
   *   `scale`, a motion path, `zoom`, or a `perspective` — anywhere from the
   *   layer up, which leaves every rect here a box round some other shape;
   * - the layer broken over lines as an inline box, whose rect is the box
   *   round fragments painted one by one;
   * - a pseudo-element past it whose owner is the layer itself: in a layer
   *   that is a stacking context its negative layer still paints over the
   *   layer's background, so its order against the layer is not weighed.
   *
   * The last four, and the ancestors' shape cuts, come `shaped`: none of them
   * is a padding box that can hold the area, so each refuses the release.
   */
  clips: Array<ClipBox>
}

/** An element that cuts what its descendants paint, as `StopBox.clips` holds it. */
export interface ClipBox {
  /** Its border box, in viewport pixels. */
  box: Rect
  /** Its four border widths, top first and clockwise, as computed. */
  borders: Corners
  /** Its four corner radii, written as `RawPseudo.radii` is. */
  radii: Corners
  /** Its four `corner-*-shape` values, written as `RawPseudo.cornerShapes` is. */
  cornerShapes: Corners
  /**
   * What it stands for is not a padding box that can hold the area — a
   * `clip-path`, a mask, a mask border, a legacy `clip`, a box a turn, skew,
   * scale or motion path has bent, an inline box broken over lines, or the
   * layer's own pseudo-element — rather than an `overflow` or paint
   * containment's padding box.
   */
  shaped: boolean
}

/**
 * Whether a pseudo-element no layer of the stack stands for (`past`) paints
 * under the opaque layer the stack stopped at, out of sight over the whole
 * area. `p.chain` runs from that layer, not from the element read, up to the
 * owner, so `paintOrder` places the pseudo-element against the layer: under
 * it (`below`, or `under-owner`, under the owner's background and so under
 * everything the owner holds) or not. The layer's background has to be under
 * the whole area too: its padding box, which every background clip but
 * `content-box` paints, cut by its rounded corners — the outer radii, which
 * cut more than the inner ones do — with no clip or mask over it, and not
 * the canvas's. Each of `stop.clips` holds the area as well: an overflow clip
 * or paint containment by its padding box and rounded corners, a `shaped`
 * one never — a shape cut, whose shape is not read, a turned, skewed or
 * scaled box or a broken inline one, whose rect is not its shape, or a
 * pseudo-element of the layer itself (`StopBox.clips`).
 *
 * A 3D context (`transform-style: preserve-3d` anywhere from the owner up)
 * sorts by depth instead, so it answers no, as does anything `paintOrder`
 * does not know. A `mix-blend-mode` on the layer or above it is not read:
 * a stack is composed by source-over whatever its blend modes, and "out of
 * sight" assumes the same.
 */
export function underStop(p: RawPseudo, stop: StopBox, area: Rect): boolean {
  if (p.unsure.some((s) => s.startsWith("transform-style:"))) return false
  if (stop.canvas) return false
  if (stop.clipPath !== "none" || stop.maskImage !== "none") return false
  const clip = colourClip(stop.backgroundClip)
  if (clip !== "border-box" && clip !== "padding-box") return false
  if (!paddingHolds(stop, area)) return false
  if (stop.clips.some((c) => c.shaped || !paddingHolds(c, area))) return false
  const side = paintOrder(p)
  return side === "below" || side === "under-owner"
}

/**
 * Whether a box's padding box, cut by its rounded corners, holds the whole
 * area: where a background clipped there, or an overflow clip, still covers
 * every point of it.
 */
function paddingHolds(
  b: { box: Rect; borders: Corners; radii: Corners; cornerShapes: Corners },
  area: Rect
): boolean {
  const widths = b.borders.map(px)
  if (widths.some((w) => w === null)) return false
  const [top, right, bottom, left] = widths as Array<number>
  const padding = {
    left: b.box.left + left,
    top: b.box.top + top,
    right: b.box.right - right,
    bottom: b.box.bottom - bottom,
  }
  // A percentage radius is of the border box: resolved there, then laid on
  // the smaller padding box, where the same curve cuts at least as much.
  const w = b.box.right - b.box.left
  const h = b.box.bottom - b.box.top
  const resolved = b.radii.map((r) => radiusOf(r, w, h))
  if (resolved.some((r) => r === null)) return false
  const radii = (resolved as Array<{ rx: number; ry: number }>).map(
    (r) => `${r.rx}px ${r.ry}px`
  ) as Corners
  return roundedHolds(padding, radii, b.cornerShapes, area)
}

/**
 * How far a painted pseudo-element reaches over the area read.
 *
 * - `none`: neither its shadows nor its outline reach the area
 *   (`edgePaints`), and its box misses the area, so it is not in the way at
 *   all; or it paints no background, and the bands of its border miss the
 *   area (`borderBands`).
 * - `all`: what it paints covers the area whole, so every glyph of the line,
 *   or every pixel of the surface, sits under it or over it alike.
 * - `unsure`: anything else — its box cannot be worked out, or it covers
 *   the area only in part, or the shape it paints is not its box (a border,
 *   a shadow, an outline, a clip, a mask). A pseudo-element that reaches
 *   the area this way holds the reading.
 *
 * A shadow or an outline that reaches the area is never `all`: it is no flat
 * wash over the box, so the reading is held, never composed (#702).
 */
export type Reach = "none" | "all" | "unsure"

export function reach(p: RawPseudo): Reach {
  const box = boxOf(p)
  if (box === null) return "unsure"
  const a = p.area
  const edges = edgePaints(p, box)
  if (edges === null || edges.some((e) => turned(e) || touches(e, a))) {
    return "unsure"
  }
  const border = {
    left: box.x,
    top: box.y,
    right: box.x + box.w,
    bottom: box.y + box.h,
  }
  if (!overlaps(border, a)) return "none"
  const bands = borderBands(p, box)
  if (bands !== null) {
    return bands.some((b) => overlaps(b, a)) ? "unsure" : "none"
  }
  return paintCoversArea(p, box) ? "all" : "unsure"
}

// Overlap, not touch: a rectangle that starts where the other ends shares no
// row or column of pixels with it.
const overlaps = (r: Rect, a: Rect): boolean =>
  r.left < a.right && r.right > a.left && r.top < a.bottom && r.bottom > a.top

// `content: ""` as Chromium serialises it, quotes included: a box and no
// more. The collector tests the same literal for the same reason.
export const EMPTY_CONTENT = '""'

/**
 * Where a pseudo-element that paints nothing but its border paints: one band
 * along each side it draws, the width of that side, across the whole box
 * (#699). A side draws when it is wider than 0, its style is not `none` or
 * `hidden`, and its colour is not transparent. Each band runs the full
 * length of its side, past where a corner's diagonal splits it from the next
 * side, so two bands meeting at a corner both hold it.
 *
 * A rounded corner's inner curve brings the paint in past the bands, but
 * never further from the corner than its radius, either way: so a corner
 * with a radius adds the square of that radius at the box's corner, where
 * either side meeting there draws. Radii scaled down to fit only shrink it.
 *
 * Null when anything else of it may paint inside the box, where the bands
 * leave it clear: a background, glyphs or an image by its `content`, or a
 * backdrop filter — or, with a side drawn, a radius that cannot be read, or
 * a corner shape other than round, whose curve is not worked out. Its
 * shadows and its outline are `edgePaints`'s, tried before; one that paints
 * only those draws no side here, and no band (#702).
 */
function borderBands(p: RawPseudo, box: Box): Array<Rect> | null {
  if (p.paint.image !== undefined || !transparent(p.paint)) return null
  if (p.content !== EMPTY_CONTENT) return null
  if (p.backdropFilter !== "none") return null
  const v = box.lengths
  const widths = [
    v.borderTopWidth,
    v.borderRightWidth,
    v.borderBottomWidth,
    v.borderLeftWidth,
  ]
  const draws = p.borders.map(
    (side, i) =>
      widths[i] > 0 &&
      side.style !== "none" &&
      side.style !== "hidden" &&
      !transparent(side.colour)
  )
  if (!draws.some(Boolean)) return []
  const radii = p.radii.map((r) => radiusOf(r, box.w, box.h))
  if (radii.some((r) => r === null)) return null
  const corners = radii as Array<{ rx: number; ry: number }>
  const rounded = corners.some((r) => r.rx !== 0 || r.ry !== 0)
  if (rounded && !p.cornerShapes.every((c) => ROUND_CORNER.has(c))) {
    return null
  }

  const left = box.x
  const top = box.y
  const right = box.x + box.w
  const bottom = box.y + box.h
  const along: Array<(w: number) => Rect> = [
    (w) => ({ left, top, right, bottom: top + w }),
    (w) => ({ left: right - w, top, right, bottom }),
    (w) => ({ left, top: bottom - w, right, bottom }),
    (w) => ({ left, top, right: left + w, bottom }),
  ]
  const bands: Array<Rect> = []
  for (const [i, drawn] of draws.entries()) {
    if (drawn) bands.push(along[i](widths[i]))
  }
  // Corners top-left first and clockwise, each with the two sides that meet
  // there (sides are top, right, bottom, left).
  const [tl, tr, br, bl] = corners
  const squares: Array<[boolean, Rect]> = [
    [
      draws[0] || draws[3],
      { left, top, right: left + tl.rx, bottom: top + tl.ry },
    ],
    [
      draws[0] || draws[1],
      { left: right - tr.rx, top, right, bottom: top + tr.ry },
    ],
    [
      draws[1] || draws[2],
      { left: right - br.rx, top: bottom - br.ry, right, bottom },
    ],
    [
      draws[2] || draws[3],
      { left, top: bottom - bl.ry, right: left + bl.rx, bottom },
    ],
  ]
  for (const [drawn, square] of squares) {
    if (drawn && square.right > square.left && square.bottom > square.top) {
      bands.push(square)
    }
  }
  return bands
}

/**
 * One part of what a pseudo-element paints past its background and its
 * border: everything inside `outer` and outside `hole`. A rounded curve on
 * the hole brings paint in past its straight edges, never further from a
 * corner than the curve's radius, so a square of `corners` at each corner of
 * the hole (top-left first, clockwise) is counted as painted too. A null
 * hole leaves all of `outer` painted.
 */
interface EdgePaint {
  outer: Rect
  hole: Rect | null
  corners: Array<{ rx: number; ry: number }>
}

/**
 * How far past the edge a shadow's blur paints, in blur radii. By the spec
 * the blur is a Gaussian of half the radius that ends at one radius; measured
 * in Chromium, a 20px blur of black still tints white 25px out (254 of 255)
 * and is gone only at 30px. Skia draws the Gaussian to three standard
 * deviations, which is one and a half radii.
 */
const BLUR_REACH = 1.5

/**
 * Where its shadows and its outline paint (#702), each as rectangles that
 * hold the real paint:
 *
 * - an outer shadow: the border box moved by its offsets and grown by its
 *   spread, if more than 0, and by its blur's reach. The box it is cut from
 *   is not taken out.
 * - an inset shadow: a ring inside the padding box, as deep as its spread
 *   and its blur's reach and how far its offsets move it, corner to corner:
 *   at a rounded corner a diagonal move uncovers a sliver the larger offset
 *   alone would not. The hole is cut short at its corners by the box's
 *   radii, plus the spread where that is negative and so widens the curve.
 * - an outline: the ring from `offset` past the border box out to `offset`
 *   plus its width; the hole's corners are the box's radii plus `offset`.
 *
 * A corner of no radius stays square in either, as the browser draws it.
 *
 * A shadow or an outline that is transparent paints nothing, nor does an
 * inset shadow no deeper than 0 in a box with square corners. Radii are
 * scaled down to fit the box first, as the browser does; a radius that
 * cannot be read leaves every ring with no hole. Null when a shadow or the outline cannot be read: a length not in
 * pixels, a value not taken apart, or the browser's own focus ring
 * (`outline-style: auto`), drawn where its width does not say.
 */
function edgePaints(p: RawPseudo, box: Box): Array<EdgePaint> | null {
  const shadows = shadowsOf(p.boxShadow)
  if (shadows === null) return null
  const radii = fittedRadii(box.w, box.h, p.radii)
  const border = {
    left: box.x,
    top: box.y,
    right: box.x + box.w,
    bottom: box.y + box.h,
  }
  const curve = (r: number, radiusGrowth: number): number =>
    r === 0 ? 0 : Math.max(0, r + radiusGrowth)
  const hollow = (
    outer: Rect,
    hole: Rect,
    radiusGrowth: number
  ): EdgePaint => ({
    outer,
    hole:
      radii === null || hole.right <= hole.left || hole.bottom <= hole.top
        ? null
        : hole,
    corners: (radii ?? []).map((r) => ({
      rx: curve(r.rx, radiusGrowth),
      ry: curve(r.ry, radiusGrowth),
    })),
  })
  const square = radii !== null && radii.every((r) => r.rx === 0 && r.ry === 0)
  const out: Array<EdgePaint> = []
  for (const s of shadows) {
    if (s.clear) continue
    const blur = BLUR_REACH * s.blur
    if (!s.inset) {
      const moved = grow(
        {
          left: border.left + s.x,
          top: border.top + s.y,
          right: border.right + s.x,
          bottom: border.bottom + s.y,
        },
        Math.max(s.spread, 0) + blur
      )
      out.push({ outer: moved, hole: null, corners: [] })
      continue
    }
    const depth = s.spread + blur + Math.hypot(s.x, s.y)
    // No deeper than 0, the moved hole holds the padding box whole only
    // where its corners are square: a rounded corner, an elliptical one
    // above all, is not cleared evenly by the spread, so its square is kept.
    // The hole lies inside the moved shape the shadow is cut from, and past
    // that square the shape's side is straight, so nothing else is painted.
    if (depth <= 0 && square) continue
    const v = box.lengths
    const padding = {
      left: border.left + v.borderLeftWidth,
      top: border.top + v.borderTopWidth,
      right: border.right - v.borderRightWidth,
      bottom: border.bottom - v.borderBottomWidth,
    }
    out.push(hollow(padding, grow(padding, -depth), Math.max(0, -s.spread)))
  }

  const o = p.outline
  if (o.style === "none") return out
  if (o.style === "auto") return null
  const width = px(o.width)
  const offset = px(o.offset)
  if (width === null || offset === null) return null
  if (width > 0 && !transparent(o.colour)) {
    // An offset far enough in to fold the box past itself leaves the
    // outline at least twice its width across each way, centred on the box
    // (CSS UI 4 `outline-offset`).
    const across = (length: number): number =>
      Math.max(length + 2 * (offset + width), 2 * width)
    const w = across(box.w)
    const h = across(box.h)
    const cx = box.x + box.w / 2
    const cy = box.y + box.h / 2
    const outer = {
      left: cx - w / 2,
      top: cy - h / 2,
      right: cx + w / 2,
      bottom: cy + h / 2,
    }
    out.push(hollow(outer, grow(outer, -width), offset))
  }
  return out
}

/** A rectangle grown by `by` on every side, or shrunk when it is negative. */
const grow = (r: Rect, by: number): Rect => ({
  left: r.left - by,
  top: r.top - by,
  right: r.right + by,
  bottom: r.bottom + by,
})

/**
 * Whether an `EdgePaint`'s outer rectangle is turned inside out, a left past
 * its right or a top past its bottom (#878). Where it paints then is not
 * worked out: `overlaps` would read it as painting nowhere over an area that
 * lies between the two edges, so the reading is held instead. A hole turned
 * the same way is no such worry: `hollow` counts it as no hole at all.
 */
const turned = (e: EdgePaint): boolean =>
  e.outer.left > e.outer.right || e.outer.top > e.outer.bottom

/** Whether an `EdgePaint` paints anywhere over the area. */
function touches(e: EdgePaint, a: Rect): boolean {
  if (!overlaps(e.outer, a)) return false
  const h = e.hole
  if (h === null) return true
  // Only the part of the area inside the outer rectangle can be painted.
  const i = {
    left: Math.max(a.left, e.outer.left),
    top: Math.max(a.top, e.outer.top),
    right: Math.min(a.right, e.outer.right),
    bottom: Math.min(a.bottom, e.outer.bottom),
  }
  if (i.left < h.left || i.top < h.top || i.right > h.right) return true
  if (i.bottom > h.bottom) return true
  const [tl, tr, br, bl] = e.corners
  return [
    { left: h.left, top: h.top, right: h.left + tl.rx, bottom: h.top + tl.ry },
    {
      left: h.right - tr.rx,
      top: h.top,
      right: h.right,
      bottom: h.top + tr.ry,
    },
    {
      left: h.right - br.rx,
      top: h.bottom - br.ry,
      right: h.right,
      bottom: h.bottom,
    },
    {
      left: h.left,
      top: h.bottom - bl.ry,
      right: h.left + bl.rx,
      bottom: h.bottom,
    },
  ].some((square) => overlaps(square, i))
}

/** One layer of a `box-shadow`, its lengths in pixels. */
interface Shadow {
  inset: boolean
  x: number
  y: number
  blur: number
  spread: number
  /** Its colour reads as transparent, so it paints nothing. */
  clear: boolean
}

/**
 * The layers of a computed `box-shadow`, or null when one is not taken apart
 * whole: two to four lengths, each in pixels, a blur not below 0, at most
 * one colour and one `inset`. Computed style writes the colour first, but
 * the order is not relied on.
 */
function shadowsOf(value: string): Array<Shadow> | null {
  if (value === "none") return []
  const out: Array<Shadow> = []
  for (const layer of splitOutside(value, ",")) {
    let inset = false
    const lengths: Array<number> = []
    const colours: Array<string> = []
    for (const token of splitOutside(layer, " ")) {
      if (token === "") continue
      if (token === "inset") {
        if (inset) return null
        inset = true
        continue
      }
      const length = px(token)
      if (length !== null) {
        lengths.push(length)
        continue
      }
      // A number in any other unit, or none: not a colour either.
      if (/^[-+.\d]/.test(token)) return null
      colours.push(token)
    }
    if (lengths.length < 2 || lengths.length > 4) return null
    if (colours.length > 1) return null
    const [x, y, blur = 0, spread = 0] = lengths
    if (blur < 0) return null
    const clear = colours.length === 1 && clearColour(colours[0])
    out.push({ inset, x, y, blur, spread, clear })
  }
  return out
}

/** `value` split at each `separator` outside parentheses. */
function splitOutside(value: string, separator: string): Array<string> {
  const parts: Array<string> = []
  let depth = 0
  let start = 0
  for (let i = 0; i < value.length; i++) {
    const ch = value[i]
    if (ch === "(") depth++
    else if (ch === ")") depth--
    else if (ch === separator && depth === 0) {
      parts.push(value.slice(start, i).trim())
      start = i + 1
    }
  }
  parts.push(value.slice(start).trim())
  return parts
}

/**
 * Whether a colour as computed style writes it is transparent: `transparent`,
 * `rgba(…)` with an alpha of 0, or a colour function whose alpha after `/`
 * is 0. Anything not read that way is counted as paint.
 */
function clearColour(colour: string): boolean {
  if (colour === "transparent") return true
  const zero = (n: string) => Number(n.replace(/%$/, "")) === 0
  const rgba = /^rgba?\(([^)]*)\)$/.exec(colour)
  if (rgba !== null) {
    const parts = rgba[1].split(",")
    if (parts.length === 4) return zero(parts[3].trim())
  }
  const slash = /\/\s*(-?[\d.]+%?)\s*\)$/.exec(colour)
  return slash !== null && zero(slash[1])
}

/**
 * The four corner radii of a box `w` by `h`, top-left first and clockwise,
 * scaled down together where they add up past a side, by the smallest factor
 * any side needs (CSS Backgrounds 3, "Overlapping Curves"); null when one
 * cannot be read.
 */
function fittedRadii(
  w: number,
  h: number,
  radii: Corners
): Array<{ rx: number; ry: number }> | null {
  const read = radii.map((r) => radiusOf(r, w, h))
  if (read.some((r) => r === null)) return null
  const [tl, tr, br, bl] = read as Array<{ rx: number; ry: number }>
  const fit = (side: number, sum: number) => (sum > side ? side / sum : 1)
  const f = Math.min(
    fit(w, tl.rx + tr.rx),
    fit(w, bl.rx + br.rx),
    fit(h, tl.ry + bl.ry),
    fit(h, tr.ry + br.ry)
  )
  return [tl, tr, br, bl].map((r) => ({ rx: r.rx * f, ry: r.ry * f }))
}

/**
 * Whether the canvas read a colour back as nothing at all: white still over
 * white and black still over black. The collector's own `isTransparent` is
 * the same test.
 */
const transparent = (c: RawColor): boolean =>
  c.onWhite.r === 255 &&
  c.onWhite.g === 255 &&
  c.onWhite.b === 255 &&
  c.onBlack.r === 0 &&
  c.onBlack.g === 0 &&
  c.onBlack.b === 0

// A length exactly as computed style writes a resolved one. Anything else is
// not read at all. `parseFloat` would turn `auto` or an empty string into NaN,
// every comparison against NaN is false, and the line would come out
// "clear of" a box nobody worked out — the one way this could release a reading
// it should hold. A percentage it would read as that many pixels, which is no
// better.
const PX = /^(-?\d+(?:\.\d+)?(?:e-?\d+)?)px$/
const px = (value: string): number | null => {
  const m = PX.exec(value)
  return m === null ? null : Number(m[1])
}

// The computed form of a 2D translation and nothing else, its two offsets
// captured. Any other `transform`, and any `rotate` or `scale` that is not
// `none`, rescales the containing block's rect against the pseudo-element's
// own values, or turns the pseudo-element's own box.
const NUMBER = String.raw`-?\d+(?:\.\d+)?(?:e-?\d+)?`
const TRANSLATION = new RegExp(
  String.raw`^matrix\(1, 0, 0, 1, (${NUMBER}), (${NUMBER})\)$`
)

// Boxes that are not one rectangle: an inline box is as many fragments as it
// has lines, and `display: contents` makes no box at all.
const NOT_ONE_BOX = new Set(["inline", "contents"])

// Every length the box is worked out from, so that each is read by name.
const LENGTHS = [
  "top",
  "left",
  "width",
  "height",
  "marginTop",
  "marginLeft",
  "paddingTop",
  "paddingRight",
  "paddingBottom",
  "paddingLeft",
  "borderTopWidth",
  "borderRightWidth",
  "borderBottomWidth",
  "borderLeftWidth",
] as const

type Lengths = Record<(typeof LENGTHS)[number], number>

/** Those lengths in pixels, or null when any one is not a pixel length. */
function lengthsOf(p: RawPseudo): Lengths | null {
  const out = {} as Lengths
  for (const name of LENGTHS) {
    const value = px(p[name])
    if (value === null) return null
    out[name] = value
  }
  return out
}

interface Box {
  /** The border box, in viewport pixels. */
  x: number
  y: number
  w: number
  h: number
  lengths: Lengths
}

/** The pseudo-element's border box, or null when it cannot be worked out. */
function boxOf(p: RawPseudo): Box | null {
  if (p.position !== "absolute" && p.position !== "fixed") return null
  // A translation of its own only moves the box, by offsets computed style
  // has already resolved to pixels: `translate(-50%, -50%)` on a 30px box
  // comes back as `matrix(1, 0, 0, 1, -15, -15)`. The `translate` property
  // is not read the same way, since its computed value keeps a percentage
  // as written.
  if ([p.translate, p.rotate, p.scale].some((v) => v !== "none")) return null
  let dx = 0
  let dy = 0
  if (p.transform !== "none") {
    const m = TRANSLATION.exec(p.transform)
    if (m === null) return null
    dx = Number(m[1])
    dy = Number(m[2])
  }
  const cb = p.containingBlock
  if (NOT_ONE_BOX.has(cb.display)) return null
  if (cb.transforms.some((t) => !TRANSLATION.test(t))) return null
  if (p.unsure.length > 0) return null

  const v = lengthsOf(p)
  if (v === null) return null

  // `left` and never `right`: when `left`, `right` and `width` are all set in
  // left-to-right horizontal text — the only writing direction that gets this
  // far, see `unsure` — `right` is the one that gives way, yet computed style
  // still reports it as written, so a box built from it lands somewhere the
  // pseudo-element is not.
  const contentBox = p.boxSizing !== "border-box"
  const w =
    v.width +
    (contentBox
      ? v.paddingLeft + v.paddingRight + v.borderLeftWidth + v.borderRightWidth
      : 0)
  const h =
    v.height +
    (contentBox
      ? v.paddingTop + v.paddingBottom + v.borderTopWidth + v.borderBottomWidth
      : 0)
  return {
    x: cb.left + v.left + v.marginLeft + dx,
    y: cb.top + v.top + v.marginTop + dy,
    w,
    h,
    lengths: v,
  }
}

// One corner radius: a horizontal and a vertical length, each in pixels or
// as a percentage of the box's width and height. Computed style writes one
// value when the two are the same.
const RADIUS_PART = String.raw`(${NUMBER})(px|%)`
const RADIUS = new RegExp(String.raw`^${RADIUS_PART}(?: ${RADIUS_PART})?$`)

function radiusOf(
  value: string,
  w: number,
  h: number
): { rx: number; ry: number } | null {
  const m = RADIUS.exec(value)
  if (m === null) return null
  // The second length is an optional group, absent when the two are equal.
  const groups: Array<string | undefined> = [...m]
  const [, n1 = "", u1 = "", n2, u2 = ""] = groups
  const length = (n: string, unit: string, of: number): number =>
    unit === "%" ? (Number(n) / 100) * of : Number(n)
  const rx = length(n1, u1, w)
  const ry = n2 === undefined ? length(n1, u1, h) : length(n2, u2, h)
  return { rx: Math.max(0, rx), ry: Math.max(0, ry) }
}

/**
 * Whether what the pseudo-element paints covers the area whole.
 *
 * Its paint is its background over its border box, cut by its rounded
 * corners. A border paints a colour of its own over that edge, which is not
 * read; a clip or a mask cuts the background to a shape not read either; a
 * background clipped to the content box stops short of the padding. Each of
 * those answers no.
 */
function paintCoversArea(p: RawPseudo, box: Box): boolean {
  const v = box.lengths
  const bordered =
    v.borderTopWidth !== 0 ||
    v.borderRightWidth !== 0 ||
    v.borderBottomWidth !== 0 ||
    v.borderLeftWidth !== 0
  if (bordered) return false
  if (p.clipPath !== "none" || p.maskImage !== "none") return false
  // With no border, the padding box is the border box.
  const clip = colourClip(p.backgroundClip)
  const padded =
    v.paddingTop !== 0 ||
    v.paddingRight !== 0 ||
    v.paddingBottom !== 0 ||
    v.paddingLeft !== 0
  const clipsShort =
    clip !== "border-box" &&
    clip !== "padding-box" &&
    !(clip === "content-box" && !padded)
  if (clipsShort) return false

  // An outline, inside the box or out, is `edgePaints`'s: one that reaches
  // the area has held it before this.
  return roundedHolds(
    { left: box.x, top: box.y, right: box.x + box.w, bottom: box.y + box.h },
    p.radii,
    p.cornerShapes,
    p.area
  )
}

/**
 * Whether a box cut by its rounded corners holds the whole of `area`.
 * `radii` and `shapes` are as computed style writes them; a radius that
 * cannot be read, or a corner shape other than round — a curve this does not
 * work out — answers no.
 */
function roundedHolds(
  shape: Rect,
  radii: Corners,
  shapes: Corners,
  area: Rect
): boolean {
  if (!shapes.every((c) => ROUND_CORNER.has(c))) return false
  const w = shape.right - shape.left
  const h = shape.bottom - shape.top
  const fitted = fittedRadii(w, h, radii)
  if (fitted === null) return false
  const [tl, tr, br, bl] = fitted
  const { left, top, right, bottom } = shape
  // Each corner as the centre of its ellipse, its two radii, and which way
  // from that centre a point has to lie to be in the corner at all.
  const corners = [
    { r: tl, cx: left + tl.rx, cy: top + tl.ry, sx: -1, sy: -1 },
    { r: tr, cx: right - tr.rx, cy: top + tr.ry, sx: 1, sy: -1 },
    { r: br, cx: right - br.rx, cy: bottom - br.ry, sx: 1, sy: 1 },
    { r: bl, cx: left + bl.rx, cy: bottom - bl.ry, sx: -1, sy: 1 },
  ]
  const inside = (x: number, y: number): boolean => {
    if (x < left || x > right || y < top || y > bottom) return false
    for (const c of corners) {
      const { rx, ry } = c.r
      if (rx === 0 || ry === 0) continue
      const ox = (x - c.cx) * c.sx
      const oy = (y - c.cy) * c.sy
      if (ox <= 0 || oy <= 0) continue
      if ((ox / rx) ** 2 + (oy / ry) ** 2 > 1) return false
    }
    return true
  }
  // The shape is convex, so it holds the area once it holds its corners.
  return (
    inside(area.left, area.top) &&
    inside(area.right, area.top) &&
    inside(area.right, area.bottom) &&
    inside(area.left, area.bottom)
  )
}

/**
 * Which side of what is read a pseudo-element paints on, from computed style
 * alone, by the painting order of CSS 2 Appendix E (#692).
 *
 * - `above`: over the text, or over the surface.
 * - `below`: under it, and over its owner's own background.
 * - `under-owner`: under its owner's background as well. A negative
 *   `z-index` sends a pseudo-element to the negative layer of the nearest
 *   stacking context, and when its owner is not one, that layer lies
 *   outside the owner and is painted before it.
 * - `unsure`: anything not modelled here.
 *
 * Each side is placed by a key: its layer in the stacking context the
 * pseudo-element belongs to — negative `z-index`, then the normal flow, then
 * positioned with `z-index` auto or 0, then positive `z-index` — and the
 * `z-index` itself within the first and the last. Equal keys go by document
 * order, in which `::before` precedes everything inside its owner and
 * `::after` follows it.
 */
export type PaintOrder = "above" | "below" | "under-owner" | "unsure"

export function paintOrder(p: RawPseudo): PaintOrder {
  if (p.chain === null) return "unsure"
  if (p.position !== "absolute" && p.position !== "fixed") return "unsure"
  const own = zOf(p.zIndex)
  if (own === null) return "unsure"
  const mine = keyOfZ(own)
  const ownerMakes = makesContext(p.owner)
  if (ownerMakes === null) return "unsure"
  const theirs = subjectKey(p.chain)
  if (theirs === null) return "unsure"
  if (!ownerMakes) {
    // The negative layer is then outside the owner, under its background.
    // What is read cannot be lined up against the owner's background from
    // here, so it holds.
    if (theirs.layer === NEGATIVE) return "unsure"
    if (mine.layer === NEGATIVE) return "under-owner"
  }
  const order = compare(mine, theirs)
  if (order !== 0) return order > 0 ? "above" : "below"
  return p.which === "after" ? "above" : "below"
}

const NEGATIVE = 0
const FLOW = 1
const ZERO = 2
const POSITIVE = 3

interface Key {
  layer: number
  z: number
}

const compare = (a: Key, b: Key): number => a.layer - b.layer || a.z - b.z

/** A `z-index`: `auto`, an integer, or null for anything else. */
function zOf(value: string): "auto" | number | null {
  if (value === "auto") return "auto"
  return /^-?\d+$/.test(value) ? Number(value) : null
}

const keyOfZ = (z: "auto" | number): Key =>
  z === "auto" || z === 0
    ? { layer: ZERO, z: 0 }
    : { layer: z < 0 ? NEGATIVE : POSITIVE, z }

// Properties that make a stacking context or not depending on what they
// name — `will-change: opacity` does, `will-change: scroll-position` does
// not — and which are not read further here.
const MAYBE_CONTEXT = [
  "will-change",
  "contain",
  "container-type",
  "content-visibility",
]

const isPositioned = (b: OrderBox): boolean => b.position !== "static"

/**
 * Whether unhit paint can come between a pseudo-element and what is read:
 * an element from the one read up to the owner that draws and takes no
 * pointer events or is not in the hit list at the point read, anything else inside the owner (`unhitPaint`), or anything
 * over `area` off the chain when the owner is not certainly a stacking
 * context (a box of `nearBoxes` that overlaps it, or a placed pseudo-element
 * of `nearPseudos` that `reach` does not rule out). `area` is what has to be
 * covered: the line, or a surface's box grown by its edge.
 */
export function unhitPaintBetween(p: RawPseudo, area: Rect = p.area): boolean {
  const chain = (p.chain ?? []).some(
    (b) => b.draws && (b.pointerEvents === "none" || !b.hit)
  )
  const near =
    p.nearBoxes.some(
      (b) =>
        b.left < area.right &&
        b.right > area.left &&
        b.top < area.bottom &&
        b.bottom > area.top
    ) || p.nearPseudos.some((np) => reach({ ...np, area }) !== "none")
  return chain || p.unhitPaint || (near && makesContext(p.owner) !== true)
}

/**
 * Whether an element makes a stacking context, or null when that is not
 * known from what was read.
 */
function makesContext(b: OrderBox): boolean | null {
  const maybe = b.contextProps.some((s) =>
    MAYBE_CONTEXT.some((name) => s.startsWith(`${name}:`))
  )
  if (maybe) return null
  if (b.position === "fixed" || b.position === "sticky") return true
  const z = zOf(b.zIndex)
  if (z === null) return null
  if (z !== "auto") {
    const applies = zApplies(b)
    if (applies === null) return null
    if (applies) return true
  }
  return b.contextProps.length > 0
}

/**
 * Whether an element's `z-index` counts at all: on a positioned box, or on a
 * flex or grid item without `position`. Anywhere else it is ignored, and a
 * stacking context made there by something else paints as `z-index: 0`.
 * Under a `display: contents` parent the question passes to an element that
 * was not read, so it is null.
 */
function zApplies(b: OrderBox): boolean | null {
  if (isPositioned(b)) return true
  if (b.parentDisplay === "contents") return null
  return /\b(flex|grid)\b/.test(b.parentDisplay)
}

/**
 * The key what is read is painted at, in the stacking context the owner's
 * pseudo-element belongs to: that of the outermost stacking context in its
 * chain, which paints all of it in one place; with none, the positioned
 * layer if anything in the chain is positioned; otherwise the normal flow.
 */
function subjectKey(chain: Array<OrderBox>): Key | null {
  let key: Key | null = null
  let positioned = false
  for (const b of chain) {
    const makes = makesContext(b)
    if (makes === null) return null
    if (isPositioned(b)) positioned = true
    if (makes) {
      const z = zOf(b.zIndex)
      if (z === null) return null
      // Where its `z-index` does not count, the context paints as
      // `z-index: 0`. An outer one replaces it, so the walk goes on outward.
      key = keyOfZ(zApplies(b) === true ? z : "auto")
    }
  }
  if (key !== null) return key
  // A positioned element with no stacking context around it paints what is
  // inside it at its own place among the positioned layer.
  return positioned ? { layer: ZERO, z: 0 } : { layer: FLOW, z: 0 }
}
