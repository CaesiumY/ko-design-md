// Does the measurement still work?
//
// A sweep that reports no failures is either good news or a broken collector,
// and nothing in the numbers tells the two apart. So the audit is pointed at a
// file whose defects are already known: samsung-one-ui as it stood before
// `2ead71d`, the commit that fixed the rows `ANCHORS` lists. Their numbers are
// that commit's own accounting — its message and its issue's table, not this
// file's output.
//
// Each anchor names WHERE its value has to appear, because "3.01 turned up
// somewhere among a few hundred readings" is not a check anything can fail.
// Collector branches the samsung file does not reach are covered by synthetic
// fixtures, each expectation derived by hand next to the anchor that claims it.
// Why the record and the synthetic fixtures are kept apart:
// `scripts/fixtures/README.md`.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import { defined } from "../src/lib/defined"
import { foldFontReadings } from "../src/lib/font-usage"
import { renderPageOverflow, sweepExitCode } from "../src/lib/page-overflow"
import { foldComponentReadings } from "../src/lib/component-values"
import {
  measureOne,
  newMeasuringContext,
  readScreens,
  serveStatic,
} from "./audit-contrast-sweep"
import type { ComponentScreen } from "../src/lib/component-values"
import type { Blocker, ControlTextSource } from "../src/lib/contrast"
import type { Finding, Judgement, Theme } from "../src/lib/contrast-report"
import type { FontReading } from "../src/lib/font-usage"

// A committed file, because `2ead71d` is not reachable from `main`'s history:
// `scripts/fixtures/README.md`.
const FIXTURE_FILE = join(
  "scripts",
  "fixtures",
  "samsung-one-ui-2ead71d-parent.html"
)
const SYNTHETIC_FILE = join(
  "scripts",
  "fixtures",
  "nontext-behind-paint-blockers.html"
)
const FORM_FILE = join("scripts", "fixtures", "form-control-text.html")
const GRADIENT_FILE = join("scripts", "fixtures", "gradient-backdrop.html")
const PSEUDO_FILE = join("scripts", "fixtures", "pseudo-background.html")
const CANVAS_BODY_FILE = join("scripts", "fixtures", "pseudo-canvas-body.html")
const CANVAS_ROOT_FILE = join("scripts", "fixtures", "pseudo-canvas-root.html")
const CANVAS_STOP_FILE = join("scripts", "fixtures", "pseudo-canvas-stop.html")
const COVER_FILE = join("scripts", "fixtures", "unhit-cover.html")
const FONT_FILE = join("scripts", "fixtures", "font-usage.html")
const FONT_SHEET_FILES = {
  "fonts.css": join("scripts", "fixtures", "font-usage-imported.css"),
  "linked.css": join("scripts", "fixtures", "font-usage-linked.css"),
}
const COMPONENT_FILE = join("scripts", "fixtures", "component-values.html")
const CELL_FILE = join("scripts", "fixtures", "cell-overflow.html")
/** A site root of its own, so the sweep's loop runs on it as on the catalogue. */
const OVERFLOW_ROOT = join("scripts", "fixtures", "page-overflow")
const ORACLE_URL_PATH = "/__oracle/preview.html"
const ORACLE_WIDTH = 976
/** Wide enough to absorb 8-bit quantisation, tight enough to catch a drift. */
const TOLERANCE = 0.05

interface Anchor {
  id: string
  /** The tail of the element path, so a change further up does not break it. */
  pathEnds: string
  theme: Theme
  state: "default" | "hover"
  kind: "text" | "non-text"
  /** What the fixture measured before the fix, per the issue and the commit. */
  before: number
  /** What the same element measures on the shipped file. */
  after: number
  /**
   * Which boundary has to carry the ratio.
   *
   * Fixed from the fixture's CSS, not from a reading: `.switch` declares a
   * background and no border, and `.radio` a 2px border and no background, so
   * `evaluateNonText` has exactly one candidate in each case. Without this the
   * fill and border branches could swap — their two ratios are close on these
   * elements — and every number here would still land inside TOLERANCE.
   */
  basis?: "fill" | "border"
}

const ANCHORS: Array<Anchor> = [
  // The issue's table. Its hover row covers both themes, so it is two anchors.
  {
    id: "dark accent button label",
    pathEnds: "button.btn.btn-contained-high",
    theme: "dark",
    state: "default",
    kind: "text",
    before: 3.01,
    after: 6.39,
  },
  {
    id: "light accent button label, hovered",
    pathEnds: "button.btn.btn-contained-high",
    theme: "light",
    state: "hover",
    kind: "text",
    before: 3.6,
    after: 6.44,
  },
  {
    id: "dark accent button label, hovered",
    pathEnds: "button.btn.btn-contained-high",
    theme: "dark",
    state: "hover",
    kind: "text",
    before: 3.6,
    after: 7.72,
  },
  {
    id: "light action toast action text",
    pathEnds: "span.toast > span.act",
    theme: "light",
    state: "default",
    kind: "text",
    before: 3.76,
    after: 5.26,
  },
  {
    id: "dark action toast action text",
    pathEnds: "span.toast > span.act",
    theme: "dark",
    state: "default",
    kind: "text",
    before: 4.03,
    after: 4.83,
  },
  {
    id: "light secondary text on an inset",
    pathEnds: "div.panes > div.p",
    theme: "light",
    state: "default",
    kind: "text",
    before: 3.84,
    after: 4.65,
  },
  {
    id: "light multi-pane label",
    pathEnds: "div.panes > div.p.first",
    theme: "light",
    state: "default",
    kind: "text",
    before: 3.88,
    after: 17.34,
  },
  {
    id: "light off-state toggle track",
    pathEnds: "div.li > span.switch",
    theme: "light",
    state: "default",
    kind: "non-text",
    before: 1.64,
    after: 3.58,
    basis: "fill",
  },
  // Rows the commit message accounts for and the issue table folds away.
  {
    id: "light radio border",
    pathEnds: "div.li > span.radio",
    theme: "light",
    state: "default",
    kind: "non-text",
    before: 2.63,
    after: 3.6,
    basis: "border",
  },
  {
    id: "dark off-state toggle track",
    pathEnds: "div.li > span.switch",
    theme: "dark",
    state: "default",
    kind: "non-text",
    before: 1.98,
    after: 3.6,
    basis: "fill",
  },
]

/**
 * A claim about the PATH a reading takes, rather than the number it lands on.
 *
 * Every anchor above is a reading that produced a verdict, so the branches that
 * WITHHOLD one — the half of the collector that exists to stop a colour nobody
 * can read from being reported as a pass — are not exercised at all. Nor is the
 * branch where a surface has both a fill and a border and the two have to be
 * compared.
 *
 * Each field below is settled by the fixture's markup and CSS, not by a
 * measurement:
 *
 * - `span.halo` and its sibling `span.th` are both `position: absolute` under
 *   `div.sl` at the same `left` and `top: 18px`, with no `z-index` and no
 *   `pointer-events` anywhere in the file. The thumb comes second in the DOM,
 *   so it paints over the halo's own centre — which is the point the collector
 *   samples — and it is not a descendant of the halo. That is the `overlay`
 *   branch, and an overlay holds the verdict.
 * - The halo's transparency lives in its `background` (`color-mix(…,
 *   transparent)`), not in an `opacity` property, so nothing about it is an
 *   approximation: `opacityApprox` has to be false. No other anchor tells those
 *   two kinds of transparency apart.
 * - `span.radio.on` sets `border-color` and `background` to the same token, so
 *   the border separates from the fill at 1.00 and the fill has to win. It is
 *   the only element here with both.
 *
 * No ratio is claimed. The claim IS the path, and a number would only make the
 * assertion look stronger than the derivation behind it.
 */
interface PathAnchor {
  id: string
  pathEnds: string
  theme: Theme
  state: "default" | "hover"
  kind: "text" | "non-text"
  basis?: "fill" | "border"
  verdict?: Judgement
  blockers?: Array<Blocker>
  opacityApprox?: boolean
  /**
   * A ratio, claimed only where it is derived by hand from the document's own
   * CSS — the derivation sits next to the anchor that claims it.
   */
  ratio?: number
  /** Where a text reading's text came from; see `Finding.source`. */
  source?: ControlTextSource
  /**
   * The claim is that NO reading of this kind exists at the path — an empty
   * field shows no text, and a reading there would be text nobody can see.
   */
  absent?: true
}

const PATH_ANCHORS: Array<PathAnchor> = [
  {
    id: "light slider halo, covered by its own thumb",
    // `div.sl > span.halo` and not `span.halo`: the Click demo is
    // `div.sl.sl-click > span.halo`, which this tail does not match.
    pathEnds: "div.sl > span.halo",
    theme: "light",
    state: "default",
    kind: "non-text",
    basis: "fill",
    verdict: "indeterminate",
    blockers: ["overlay"],
    opacityApprox: false,
  },
  {
    id: "dark slider halo, covered by its own thumb",
    pathEnds: "div.sl > span.halo",
    theme: "dark",
    state: "default",
    kind: "non-text",
    basis: "fill",
    verdict: "indeterminate",
    blockers: ["overlay"],
    opacityApprox: false,
  },
  {
    id: "light selected radio, fill and border on the same token",
    pathEnds: "div.li.sel > span.radio.on",
    theme: "light",
    state: "default",
    kind: "non-text",
    basis: "fill",
  },
  {
    id: "dark selected radio, fill and border on the same token",
    pathEnds: "div.li.sel > span.radio.on",
    theme: "dark",
    state: "default",
    kind: "non-text",
    basis: "fill",
  },
]

/**
 * The synthetic fixture's claims: the same dot over three panels, and
 * only the panel differs.
 *
 * The control is there so the other two cannot pass by the dot not being
 * measured in the way they assume. It claims a ratio, derived by hand: an
 * achromatic OKLCH colour has relative luminance Y = L³, so the dot at
 * `oklch(0.6 0 0)` is 0.6³ = 0.216 and the white panel is 1, giving
 * (1 + 0.05) / (0.216 + 0.05) = 3.947. Quantised to 8 bits the dot is 0x80,
 * Y 0.2159, and the ratio still rounds to 3.95. Over 3:1, so it passes.
 *
 * The other two claim the path and no number, for the reason the samsung path
 * anchors give: what they assert is that the verdict is WITHHELD, and the
 * ratio a withheld reading still carries is computed from the pre-filter
 * colour nobody sees. The blocker each panel must produce is its CSS — a
 * `filter: brightness(0.5)`, and an inset shadow with a 999px spread against a
 * 120px-tall box, past the half-height the collector requires.
 */
const SYNTHETIC_ANCHORS: Array<PathAnchor> = [
  {
    id: "dot on a plain panel (control)",
    pathEnds: "div.plain > span.dot",
    theme: "light",
    state: "default",
    kind: "non-text",
    basis: "fill",
    verdict: "pass",
    blockers: [],
    opacityApprox: false,
    ratio: 3.95,
  },
  {
    id: "dot on a filtered panel",
    pathEnds: "div.filtered > span.dot",
    theme: "light",
    state: "default",
    kind: "non-text",
    verdict: "indeterminate",
    blockers: ["filter"],
  },
  {
    id: "dot on a panel an inset shadow paints over",
    pathEnds: "div.shadowed > span.dot",
    theme: "light",
    state: "default",
    kind: "non-text",
    verdict: "indeterminate",
    blockers: ["inset-shadow"],
  },
]

/**
 * The background-image fixture's claims: a gradient is judged by every
 * colour it can paint, and held when those colours disagree.
 *
 * Every colour is an achromatic OKLCH, so relative luminance is L³, the text
 * is black (luminance 0) and each ratio is (L³ + 0.05) / 0.05 at the weakest
 * stop. A gradient between two greys is grey in either interpolation space and
 * its luminance runs monotonically between them, so the weakest colour is an
 * end stop and no sample point is needed to find it:
 *
 * - `.pass` runs from L 1 to L 0.8: 0.8³ = 0.512, so (0.512 + 0.05) / 0.05 =
 *   11.24 at its weakest — every colour passes 4.5:1.
 * - `.fail` runs from L 0.4 to L 0.3: 0.3³ = 0.027, so 1.54 — every colour
 *   fails.
 * - `.mixed` runs from L 1 (21:1) to L 0.3 (1.54:1), so the colours disagree
 *   and the reading is held. No ratio is claimed: what is asserted is that
 *   the verdict is withheld.
 * - `.image` paints an image, whose colours cannot be listed, so it is held
 *   as `image`. The ratio it still carries is the stack read with the image
 *   left out — the white body, 21:1.
 * - The dot (L 0.6, 0.216) sits on a panel from L 1 to L 0.95: 0.95³ =
 *   0.857, so (0.857 + 0.05) / (0.216 + 0.05) = 3.41 at the weakest end, over
 *   3:1. It is the only anchor on the walk over the layers BEHIND a non-text
 *   surface with an image on one of them.
 */
const GRADIENT_ANCHORS: Array<PathAnchor> = [
  {
    id: "text on a gradient whose every colour passes",
    pathEnds: "div.pass > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "pass",
    blockers: [],
    ratio: 11.24,
  },
  {
    id: "text on a gradient whose every colour fails",
    pathEnds: "div.fail > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "fail",
    blockers: [],
    ratio: 1.54,
  },
  {
    id: "text on a gradient whose colours disagree",
    pathEnds: "div.mixed > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["gradient"],
  },
  {
    id: "text on an image",
    pathEnds: "div.image > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["image"],
    ratio: 21,
  },
  {
    id: "dot on a gradient panel whose every colour passes",
    pathEnds: "div.dots > span.dot",
    theme: "light",
    state: "default",
    kind: "non-text",
    basis: "fill",
    verdict: "pass",
    blockers: [],
    ratio: 3.41,
  },
]

/**
 * The pseudo-element fixture's claims: a painted pseudo-element holds a reading
 * only when it can reach the line read — its box overlaps the line's box, or
 * the box or what it paints cannot be pinned down.
 *
 * Every run is black (luminance 0) on a white panel (luminance 1), so a reading
 * taken from the panel is (1 + 0.05) / (0 + 0.05) = 21. Each line's rect is its
 * font's content area, about y 51..69 of its panel (inside the 24px line, y
 * 48..72), and lies inside x 60..240 (`.grid`'s, inside its column, x
 * 150..300). `.vertical`'s stands upright, a column about 18px wide centred on
 * x 150, still inside x 60..240, but taller than the line and well under the
 * panel's 120px, so the y range is not its.
 *
 * The derivation for each anchor sits on that anchor.
 */
const PSEUDO_ANCHORS: Array<PathAnchor> = [
  // `.side` draws a block level with the line at x 0..60 of the panel, so the
  // block is not in the way and the run is judged — a pass at 21. The block is
  // over-constrained (`left: 0; right: 100px; width: 60px`), and placed from
  // `right` it would sit at x 140..200 over the line: the pass also says the box
  // came from `left`.
  {
    id: "text beside a pseudo-element block that misses it",
    pathEnds: "div.side > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "pass",
    blockers: [],
    ratio: 21,
  },
  // `.cover` washes the whole panel, line included, with 10% black. It is
  // composed where it paints: its `::before` and the run are both positioned
  // with `z-index` auto, so document order puts the wash under the run, over the
  // white panel. The canvas reads 10% black back at alpha 26/255 (25.5 rounded),
  // turning white into rgb(229), luminance 0.7835: black on it is (0.7835 +
  // 0.05) / 0.05 = 16.67.
  {
    id: "text over a pseudo-element wash that covers it",
    pathEnds: "div.cover > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "pass",
    blockers: [],
    ratio: 16.67,
  },
  // `.far` sits 1000px down, under the same wash, whose containing block is the
  // document root (`html` is positioned), placed from the root's origin at x 24,
  // y 1312 — exactly over the panel. The collector scrolls to reach it, and the
  // root's rect has moved with that scroll already, so the box covers the line
  // and the run reads 16.67, as `.cover`'s does. Taking the root's `scrollTop`
  // off a second time would lift the box clear and read 21.
  {
    id: "text over a wash placed from the scrolled document root",
    pathEnds: "div.far > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "pass",
    blockers: [],
    ratio: 16.67,
  },
  // `.mark` lays a band at y 62..76 under the lower part of the line: clear of
  // its centre (y 60), over its rect (down to about y 69). The run is held.
  // Testing the centre alone would release it and read the panel, a pass at 21.
  {
    id: "text over a highlighter that misses the line's centre",
    pathEnds: "div.mark > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
  // `.grid` places both its run and its wash in the second of two 150px grid
  // columns. The wash's `left: 0` is an offset from that grid area, so it covers
  // the run, and a grid placement on a pseudo-element holds the reading. Placed
  // from the panel's padding box, the same values would put the wash at x
  // 0..150, clear of the run, and read it as a pass.
  {
    id: "text under a wash placed in its grid area",
    pathEnds: "div.grid > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
  // `.rtl` is written right to left, under a wash over-constrained as `left:
  // -150px; right: 0; width: 150px`. There `left` gives way, so the wash sits at
  // x 150..300 over the right half of the run, and a writing direction other
  // than left-to-right horizontal holds the reading. Built from `left`, the box
  // would be x -150..0, clear of the run, a pass.
  {
    id: "text under a wash in a right-to-left panel",
    pathEnds: "div.rtl > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
  // `.vertical` is written in vertical lines stacked right to left, under the
  // same wash. Its horizontal axis is the block axis, whose end is the left, so
  // `left` gives way again and the wash covers the right half of the upright run
  // (a column about 18px wide centred on x 150); a writing mode other than
  // horizontal holds the reading. Built from `left`, the box would be x -150..0,
  // clear of the column, a pass.
  {
    id: "text under a wash in a vertical panel",
    pathEnds: "div.vertical > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
  // `.surface` and `.field` lay a band at y 66..90 across the panel, clear of
  // the centre (y 60) of what each reads, over its box: a 40x40 black box at y
  // 40..80 read as a non-text surface, and an input at y 44..76 whose value is
  // read as text over the panel, its own background transparent. Both are held.
  // A test of the centre alone, on either path, would read the white panel
  // behind them, a pass at 21 — the `.mark` test, for the two kinds of reading
  // whose area is an element's box rather than a text line.
  {
    id: "surface over a band that misses its centre",
    pathEnds: "div.surface > span.box",
    theme: "light",
    state: "default",
    kind: "non-text",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
  {
    id: "input value over a band that misses its centre",
    pathEnds: "div.field > input.entry",
    theme: "light",
    state: "default",
    kind: "text",
    source: "value",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
  // `.reflect` puts a wash at y 0..40, clear of the line, and reflects it below
  // itself (`-webkit-box-reflect: below 0`), so a copy lands at y 40..80, over
  // the line. Paint past the box holds the reading; read from the box alone, the
  // run would be a pass.
  {
    id: "text under the reflection of a wash above it",
    pathEnds: "div.reflect > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
  // Those that follow are about which side of the text a pseudo-element covering
  // the line paints on, and what that does to the colours.
  //
  // `.disc` raises its run (`position: relative; z-index: 1`) over a 120px
  // circle of rgb(128) at `z-index: 0`, centred by a translation of its own.
  // Black on rgb(128) (luminance 0.2159) is 5.32, a pass: the circle is under
  // the text. Missed, the run would read 21.
  {
    id: "raised text over a circle centred by a translation",
    pathEnds: "div.disc > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "pass",
    blockers: [],
    ratio: 5.32,
  },
  // `.veil` washes a run in normal flow with 60% black over it. Black stays
  // black and the white turns rgb(102) (luminance 0.1329): 3.66, a fail, with no
  // `overlay` though the wash puts the panel in front of the run.
  {
    id: "text in normal flow under a translucent wash",
    pathEnds: "div.veil > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "fail",
    blockers: [],
    ratio: 3.66,
  },
  // `.opaque` is the same with an opaque wash, which hides the text: held.
  {
    id: "text in normal flow under an opaque wash",
    pathEnds: "div.opaque > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
  // `.unknown`'s run carries `will-change: transform`, and whether that makes a
  // stacking context is not read: held, `pseudo-background` alone.
  {
    id: "text whose order against a wash is not read",
    pathEnds: "div.unknown > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
  // `.under`'s opaque `::before` at `z-index: -1` paints under the panel's own
  // white, since the panel is no stacking context: a pass at 21.
  {
    id: "text over a negative-z pseudo-element under its owner's background",
    pathEnds: "div.under > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "pass",
    blockers: [],
    ratio: 21,
  },
  // `.maskbox` and `.mirror` are `.under` made stacking contexts by a mask
  // border and a reflection: the black paints over the white and under the run,
  // black on black, a fail at 1.00, where read as `.under` it would pass at 21.
  {
    id: "text over a negative-z pseudo-element of an owner a mask border makes a context",
    pathEnds: "div.maskbox > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "fail",
    blockers: [],
    ratio: 1,
  },
  {
    id: "text over a negative-z pseudo-element of an owner a reflection makes a context",
    pathEnds: "div.mirror > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "fail",
    blockers: [],
    ratio: 1,
  },
  // `.split` raises its run over a 50% wash with an unpositioned wrapper of
  // rgb(128) between them. The hit test returns the panel twice, its wash first,
  // so its first place is not its white background: held. Read as white, it
  // would pass at 5.32; on screen it is rgb(64), a fail.
  {
    id: "raised text over a wash with a painted wrapper between",
    pathEnds: "div.split > div.m > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
  // `.unhit` is `.split` with a wrapper that takes no pointer events, so no hit
  // list shows it: held.
  {
    id: "raised text over a wash with a painted wrapper the hit test skips",
    pathEnds: "div.unhit > div.m > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
  // `.spill`'s raised run spills out of a 0px-tall white owner under the owner's
  // centred 50% wash, over a grey panel. The owner is hit only where its wash
  // is, carrying its white there: held. Read as white, it would pass at 5.32; on
  // screen it is rgb(64), a fail.
  {
    id: "text spilling out of the owner its wash belongs to",
    pathEnds: "div.spill > div.o > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
  // `.round`'s raised run sits past the rounded corner of a white owner on a
  // grey panel, under a square wash of the owner's: held.
  {
    id: "text past the rounded corner of the owner its wash belongs to",
    pathEnds: "div.round > div.o > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
  // `.ghost` is `.unhit` whose wrapper paints by its own `::before`: held.
  {
    id: "raised text over a skipped wrapper that paints by its pseudo-element",
    pathEnds: "div.ghost > div.m > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
  // `.bevel` and `.diamond` cut a 50% radius to a diamond with `corner-shape:
  // bevel`, the owner's and the pseudo-element's: held, where an ellipse would
  // read a pass.
  {
    id: "text past the bevelled corner of the owner its wash belongs to",
    pathEnds: "div.bevel > div.o > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
  {
    id: "text past the bevelled corner of a disc under it",
    pathEnds: "div.diamond > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
  // `.unseen`'s white owner has `visibility: hidden`, while its `::before` at
  // `z-index: -1` and its run stay visible: the owner's white is not painted, so
  // its dark wash is not out of sight: held, where it would read 21.
  {
    id: "text over a pseudo-element of a hidden owner",
    pathEnds: "div.unseen > div.o > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
  // `.shroud` puts a 50% wash over a hidden white owner on a grey panel, the run
  // visible in normal flow. The hit test meets the owner only in front of the
  // run, by its wash, and never in the stack under it, so the owner comes over
  // as an ancestor ahead that no stack holds: held as `overlay`. Read as the
  // wash over the owner's unpainted white, it would pass at 5.32; on screen it
  // is over the grey, a fail.
  {
    id: "text under a wash of a hidden owner",
    pathEnds: "div.shroud > div.o > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["overlay"],
  },
  // `.tag` washes a run in normal flow with 40% black, beside an `::after` of
  // the same panel that draws white "NEW" glyphs on no background and is not
  // read: the wash is not composed and the panel in front stays an `overlay`,
  // where the wash alone would read 7.37 (white turns rgb(153), luminance
  // 0.3185).
  {
    id: "text under a wash beside glyphs of the same owner",
    pathEnds: "div.tag > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["overlay", "pseudo-background"],
  },
  // `.mute` is `.tag` with neither pseudo-element taking pointer events, so no
  // panel is in front to explain: held, `pseudo-background`, where it would read
  // 7.37.
  {
    id: "text under a wash beside glyphs the hit test does not see",
    pathEnds: "div.mute > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
  // `.frost` lays the wash beside a backdrop filter of the same panel that
  // darkens what is behind: held, `pseudo-background`, where it would read 7.37.
  {
    id: "text under a wash beside a backdrop filter of the same owner",
    pathEnds: "div.frost > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
  // `.clipped` is `.under` with the panel's white clipped to the glyphs
  // (`background-clip: text`) and a dark grey run: the black wash shows around
  // the glyphs, held, where read as under the white it would pass.
  {
    id: "text over a negative-z wash under an owner background clipped to text",
    pathEnds: "div.clipped > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
  // `.aside` raises its run over its panel's 50% wash, with a sibling taking no
  // pointer events whose dark `::before` fills the panel between the two: held,
  // where read as the wash over white it would pass at 5.32.
  {
    id: "raised text over a wash with an unhit painter between",
    pathEnds: "div.aside > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
  // `.atop` moves that wash over the run, leaving the dark painter under it:
  // held, `overlay` too since the wash puts the panel in front, where read as
  // the wash over white it would pass.
  {
    id: "raised text under a wash with an unhit painter below",
    pathEnds: "div.atop > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["overlay", "pseudo-background"],
  },
  // `.shade` raises its run over the `.cover` wash with a sibling between that
  // takes no pointer events and paints only an inset 60% black shadow: held,
  // where read as the wash over white it would pass at 16.67.
  {
    id: "raised text over a wash with an unhit shadow between",
    pathEnds: "div.shade > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
  // `.glyph` washes a raised run from `::after` over a sibling that takes no
  // pointer events and draws only black glyphs under it: held, `overlay` too
  // since the wash puts the panel in front, where it would read a pass.
  {
    id: "raised text under a wash with unhit glyphs below",
    pathEnds: "div.glyph > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["overlay", "pseudo-background"],
  },
  // `.between` lays the panel's grey wash under a wrapper that paints no
  // background but turns what is behind it black by a `::before` with only a
  // `backdrop-filter`, not read: held, where read as the grey alone it would
  // pass at 5.32. The wrapper is the run's ancestor, so its `::before` is read
  // past the stack too and holds it on its own.
  {
    id: "text over a wash with a layer between drawing unread",
    pathEnds: "div.between > div.x > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
  // `.selfdraw` lays the `.cover` wash under a run whose own `::before` turns
  // what is behind it black by a `backdrop-filter` in its negative layer, not
  // read: held, where read as the wash over white it would pass at 16.67.
  {
    id: "text over a wash with its own pseudo-element drawing unread",
    pathEnds: "div.selfdraw > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
  // `.beyond` raises its run over the grey wash of a panel that is no stacking
  // context, under a black `::before` of a later sibling taking no pointer
  // events: held, where read as the grey over white it would pass.
  {
    id: "raised text over a wash with unhit paint outside its owner",
    pathEnds: "div.beyond > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
  // `.wrapped` washes a run from `::after` over a dark wrapper that takes no
  // pointer events: held, `overlay` too since the wash puts the panel in front,
  // where read as the wash over white it would pass.
  {
    id: "text under a wash with an unhit wrapper between",
    pathEnds: "div.wrapped > div.wr > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["overlay", "pseudo-background"],
  },
  // `.offset` raises its run over a wash with, between them, a black `::after`
  // of the next element placed at `top: -120px`, outside its containing block
  // and over the panel: held, where read as the wash over white it would pass.
  {
    id: "raised text over a wash with an unhit box placed outside its block",
    pathEnds: "div.offset > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
  // `.elder` raises its run over the 10% wash of a white panel whose ancestor,
  // the wrapper, paints a 60% black `::before` before it in the same layer,
  // taking no pointer events: held, where read as the wash over white it would
  // pass.
  {
    id: "raised text over a wash with an ancestor's unhit wash",
    pathEnds: "div.elder > div.o > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
  // `.contents` raises its run over a 50% wash with, between them, the grey
  // `::before` of a `display: contents` wrapper, taking no pointer events: held,
  // where read as the wash over white it would pass 5.32.
  {
    id: "raised text over a wash with a boxless wrapper's unhit grey",
    pathEnds: "div.contents > div.w > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
  // `.rectclip` and `.collapsed` hide a black `::before` under a grey run of
  // oklch(0.6 0 0) (rgb(128), luminance 0.2159) on white: by `clip: rect(0 0 0
  // 0)`, held, and by `visibility: collapse`, left out, so the run reads (1.05)
  // / (0.2659) = 3.95 on white, a fail. Composed as the black under the run
  // either would read 5.32, a pass.
  {
    id: "raised text over a black box clipped to nothing",
    pathEnds: "div.rectclip > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
  {
    id: "raised text over a collapsed black box",
    pathEnds: "div.collapsed > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "fail",
    blockers: [],
    ratio: 3.95,
  },
  // `.badge` is `.tag` with the glyphs drawn on the wash itself: held, `overlay` and
  // `pseudo-background`, where it would read 7.37.
  {
    id: "text under a wash that draws glyphs of its own",
    pathEnds: "div.badge > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["overlay", "pseudo-background"],
  },
  // Those that follow are a pseudo-element the stack never reaches: one of an
  // ancestor of what is read, past the opaque layer the stack stops at, that
  // takes no pointer events. oklch(0.3 0 0) is rgb(46), luminance 0.0273, and
  // black on it is 1.55.
  //
  // `.past` lays an opaque oklch(0.3 0 0) `::before` of the panel over an
  // in-flow white block and under a raised run: on screen 1.55, a fail. The
  // stack stops at the block's white and would read 21: held.
  {
    id: "raised text over a wash of an ancestor past an opaque block",
    pathEnds: "div.past > div.o > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
  // `.pastbox` is `.past` with a black 40x40 surface in place of the run, read
  // on the non-text path: held, where it would read 21.
  {
    id: "surface over a wash of an ancestor past an opaque block",
    pathEnds: "div.pastbox > div.o > span.box",
    theme: "light",
    state: "default",
    kind: "non-text",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
  // `.overblock` puts `.veil`'s 60% black wash over an in-flow white block and a
  // run in normal flow: on screen 3.66, a fail, read as the block's white, 21:
  // held.
  {
    id: "text under a wash of an ancestor past an opaque block",
    pathEnds: "div.overblock > div.o > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
  // `.lifted` raises the white block of `.past` (`position: relative`) with its
  // run in normal flow inside. The panel's `::before` precedes it on the same
  // layer and paints under it, out of sight: a pass at 21, released.
  {
    id: "text in a raised block over a wash of an ancestor under it",
    pathEnds: "div.lifted > div.o > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "pass",
    blockers: [],
    ratio: 21,
  },
  // `.corner` cuts that raised block to a 200x100 ellipse with the run at its
  // top-left corner, past the curve, where the run's ends sit on the dark wash:
  // the block does not hold the line, so held. Released, it would read 21.
  {
    id: "text past the curve of a raised block over a wash of an ancestor",
    pathEnds: "div.corner > div.o > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
  // `.pastedge` is `.past` with a `::before` that paints no background and draws
  // only a 60px oklch(0.3 0 0) border on each side of the panel's 300x120 box,
  // so the borders cover it whole: on screen 1.55, a fail, where the stack reads
  // 21: held.
  {
    id: "raised text over a border of an ancestor past an opaque block",
    pathEnds: "div.pastedge > div.o > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
  // `.pastclip` raises the white block of `.lifted` inside a 40px wrapper with
  // `overflow: hidden`, under an absolute run wider than the wrapper: the run's
  // ends sit on the wash, 1.55, a fail. The block's box holds the line, so
  // released it would read 21; the wrapper's clip holds it.
  {
    id: "raised text over a clipped block over a wash of an ancestor",
    pathEnds: "div.pastclip > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
  // `.pastescape` puts that clip on the owner of the wash, a static 40px wrapper
  // whose absolute `::before` is placed in the panel, outside the clip, as is
  // the absolute run inside the wrapper: the run's ends sit on the wash, 1.55, a
  // fail; released it would read 21. Held.
  {
    id: "raised text over a block clipped at the owner of an escaping wash",
    pathEnds: "div.pastescape > div.f > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
  // `.pastplace` clips an absolute white layer by a static 40px wrapper it is
  // placed inside of only by the `backdrop-filter` of the box between them: the
  // run's ends sit on the wash, 1.55, a fail. Read as placed in the panel, the
  // layer would escape the clip and the run would read 21. Held.
  {
    id: "raised text over a clipped layer a backdrop filter places",
    pathEnds: "div.pastplace > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
  // `.pastimage` is `.past` with a `::before` that paints only a filled 60px
  // `border-image` of flat oklch(0.3 0 0) over the panel: on screen rgb(45) to
  // rgb(46) as the gradient rounds, about 1.55, a fail, where the stack reads
  // 21: held.
  {
    id: "raised text over a border image of an ancestor past an opaque block",
    pathEnds: "div.pastimage > div.o > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
  // `.pastshape` and `.pastcontain` cut an absolute white layer across the panel
  // down to its middle 40px by a static wrapper, with `clip-path` in the one and
  // `contain: paint` in the other, under an absolute run wider than that: the
  // run's ends sit on the wash, 1.55, a fail, where the layer's box holds the
  // line and released it would read 21. Held; `.pastcontain` also by its
  // wrapper's `contain`, which leaves the paint order unknown.
  {
    id: "raised text over a layer cut to a strip by a shape",
    pathEnds: "div.pastshape > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
  {
    id: "raised text over a layer cut to a strip by paint containment",
    pathEnds: "div.pastcontain > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
  // `.pastrect` cuts the absolute white layer itself to that strip with the
  // legacy `clip: rect()`: the run's ends sit on the wash, 1.55, a fail, where
  // released it would read 21. Held.
  {
    id: "raised text over a layer cut to a strip by its own clip",
    pathEnds: "div.pastrect > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
  // `.pastboth` puts an `overflow: hidden` and a `clip-path` that cuts nothing
  // on one static 40px wrapper, over a raised white layer and an absolute wash
  // and run placed in the panel: the overflow cuts the layer and lets the wash
  // through, so the run's ends sit on it, 1.55, a fail, where released it would
  // read 21. Held.
  {
    id: "raised text over a layer an overflow clip cuts beside a shape",
    pathEnds: "div.pastboth > div.w > div.f > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
  // `.pastmaskbox` masks the absolute white layer away with a transparent
  // `-webkit-mask-box-image`, which leaves the hit test alone: the run sits on
  // the wash, 1.55, a fail, where released it would read 21. Held.
  {
    id: "raised text over a layer masked away by a mask border",
    pathEnds: "div.pastmaskbox > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
  // `.pastturn` turns a 200x10 white band 30 degrees: the hit test at the line's
  // centre meets it, the line's ends lie off it on the wash, 1.55, a fail, and
  // its rect round the turned band holds the line, so released it would read 21.
  // Held.
  {
    id: "raised text over a turned band whose rect holds the line",
    pathEnds: "div.pastturn > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
  // `.pastpath` turns the same band by a 30 degree `offset-path` with no
  // `transform`: the same rect and the same 1.55 at the line's ends. Held.
  {
    id: "raised text over a band a motion path turns",
    pathEnds: "div.pastpath > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
  // `.stackedge` has the panel itself, the white layer the stack stops at,
  // darken all behind its own `::after` by `backdrop-filter: brightness(0.18)`,
  // the run with it: black on rgb(46), 1.55, a fail, where the stack reads 21.
  // Held.
  {
    id: "text on a layer whose own pseudo-element draws a border over it",
    pathEnds: "div.stackedge > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
  // `.stackunder` moves that filter to `z-index: -1` in the panel's own stacking
  // context: over the panel's white, under the run, 1.55, a fail. Under the
  // panel's content is not under its background, so held where released it would
  // read 21.
  {
    id: "text over a negative-z border of the layer the stack stops at",
    pathEnds: "div.stackunder > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
  // `.pastinline` stops the stack at a white inline span broken over two lines,
  // x 150..273 and x 0..79, over the panel's negative-layer wash: the run's left
  // end, x 110..150, sits on the wash, 1.55, a fail, where the span's rect holds
  // the line and released it would read 21. Held.
  {
    id: "raised text over an inline layer broken over two lines",
    pathEnds: "div.pastinline > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
  // `.tail` puts a border triangle, no background, on the `::before` of an empty
  // block behind the run that is no ancestor of it: its top band, x 140..160 and
  // y 46..66, crosses the line's centre, so held. Collected for a background
  // alone, the triangle is not seen at all and the run reads 21.
  {
    id: "text a border triangle of a block behind it reaches",
    pathEnds: "div.tail > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
  // `.frame` draws a 4px black border around the whole panel from its own
  // `::before`, no background: the box covers the line, the bands miss it, so a
  // pass at 21. Tested by the box alone, it is held.
  {
    id: "text inside a hollow border frame whose bands miss it",
    pathEnds: "div.frame > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "pass",
    blockers: [],
    ratio: 21,
  },
  // `.inkbox` lays `.cover`'s wash under the run, with an `::after` that draws a
  // border on a small box clear of the line and 80px glyphs that spill from it
  // over the line: not read, so the wash is held. Read by its border, its box
  // misses the line and the run reads 16.67, a pass.
  {
    id: "text under glyphs spilling from a bordered box that misses it",
    pathEnds: "div.inkbox > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
  // `.hairline` draws a 2px black inset shadow round the whole panel from its
  // own `::before`, no background: the box covers the line, the ring misses it,
  // so a pass at 21. Tested by the box alone, it is held.
  {
    id: "text inside a hairline ring an inset shadow draws",
    pathEnds: "div.hairline > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "pass",
    blockers: [],
    ratio: 21,
  },
  // `.cast` puts a grey block clear of the line at the panel's top, with a black
  // shadow 50px down across the line, under the run: held. With no shadow
  // counted, the box misses the line and the run reads 21.
  {
    id: "text a shadow reaches from a block that misses it",
    pathEnds: "div.cast > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
  // `.distant` puts a black block at the panel's foot with a shadow 4px further
  // down, both clear of the line: a pass at 21. Held for any shadow at all, it
  // would not be judged.
  {
    id: "text clear of a block and its shadow",
    pathEnds: "div.distant > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "pass",
    blockers: [],
    ratio: 21,
  },
  // `.smudge` is `.tail` with a black shadow round a small box for the triangle,
  // across the line: held. Not collected for its shadow, the run reads 21.
  {
    id: "text a shadow of a block behind it reaches",
    pathEnds: "div.smudge > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
  // `.lasso` is the same with an outline round the small box: held. Not
  // collected for its outline, the run reads 21.
  {
    id: "text an outline of a block behind it reaches",
    pathEnds: "div.lasso > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
]

/**
 * A negative-z wash of an owner whose background is the canvas's, each in a
 * document of its own (`scripts/fixtures/pseudo-canvas-*.html`), since the
 * canvas belongs to the whole document. In both the wash is 60% black over a
 * white canvas, under black text: rgb(102), 3.66 on screen. Held. Read as
 * under the owner's computed white, the wash would be dropped and the run
 * would pass at 21. The root is always a stacking context, but the collector
 * learns that only from Chromium's UA `view-transition-name: root`; the root
 * document sets it to `none`, so its anchor guards the hold as the body's
 * does.
 */
const CANVAS_BODY_ANCHORS: Array<PathAnchor> = [
  {
    id: "text over a negative-z wash of a body whose background is the canvas's",
    pathEnds: "p.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
]
const CANVAS_ROOT_ANCHORS: Array<PathAnchor> = [
  {
    id: "text over a negative-z wash of the root element",
    pathEnds: "p.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
]
const CANVAS_STOP_ANCHORS: Array<PathAnchor> = [
  {
    id: "text over a negative-z wash of the root past a body on the canvas",
    pathEnds: "p.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["pseudo-background"],
  },
]

/**
 * The covers fixture's claims (`scripts/fixtures/unhit-cover.html`): a dark
 * scrim that takes no pointer events, over or under the white bar the stack
 * stops at. Under it, out of sight, the run reads on white, 21, and the dot
 * 3.95 as in `SYNTHETIC_ANCHORS`. Everywhere else the reading is held: what
 * is on screen is in the fixture's header, 1.55 where the run is on the
 * scrim, and a scrim taken as hidden would pass at 21.
 */
const COVER_ANCHORS: Array<PathAnchor> = [
  {
    id: "text on a bar over a scrim",
    pathEnds: "div.cover-under > div.bar > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    ratio: 21,
    verdict: "pass",
    blockers: [],
  },
  {
    id: "text on a bar in flow over a negative-z scrim",
    pathEnds: "div.cover-sunk > div.bar > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    ratio: 21,
    verdict: "pass",
    blockers: [],
  },
  {
    id: "text on a bar over a stacking context with a raised child",
    pathEnds: "div.cover-context > div.bar > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    ratio: 21,
    verdict: "pass",
    blockers: [],
  },
  {
    id: "text under a raised scrim",
    pathEnds: "div.cover-over > div.bar > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["overlay"],
  },
  {
    id: "text over a scrim over a bar",
    pathEnds: "div.cover-between > div.top > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["overlay"],
  },
  {
    id: "text on a bar before a scrim of the same z-index",
    pathEnds: "div.cover-later > div.bar > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["overlay"],
  },
  {
    id: "text over a float over a block in flow",
    pathEnds: "div.cover-flow > div.bar > div.top > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["overlay"],
  },
  {
    id: "text on a bar under a scrim moved by order",
    pathEnds: "div.cover-order > div.bar > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["overlay"],
  },
  {
    id: "text on a bar under a scrim raised in 3D",
    pathEnds: "div.cover-depth > div.bar > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["overlay"],
  },
  {
    id: "text on a bar whose paint order is not worked out",
    pathEnds: "div.cover-unknown > div.bar > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["overlay"],
  },
  {
    id: "text on a bar under a raised child of a scrim",
    pathEnds: "div.cover-child > div.bar > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["overlay"],
  },
  {
    id: "text on a bar under a raised pseudo-element of a scrim",
    pathEnds: "div.cover-pseudo > div.bar > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["overlay"],
  },
  {
    id: "text on a bar in an animated wrapper under a scrim",
    pathEnds: "div.cover-animated > div.wrap > div.bar > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["overlay"],
  },
  {
    id: "text on a bar in a wrapper with no box under a scrim",
    pathEnds: "div.cover-contents > div.wrap > div.bar > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["overlay"],
  },
  {
    id: "text over a scrim inside the bar",
    pathEnds: "div.cover-inside > div.bar > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["overlay"],
  },
  {
    id: "text over a bar inside a scrim",
    pathEnds: "div.cover-around > div.top > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["overlay"],
  },
  {
    id: "text wider than the bar over a scrim",
    pathEnds: "div.cover-narrow > div.bar > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["overlay"],
  },
  {
    id: "text over a bar cut by a clip on its wrapper",
    pathEnds: "div.cover-clip > div.top > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["overlay"],
  },
  {
    id: "text over a bar faded by a filter on its wrapper",
    pathEnds: "div.cover-filter > div.top > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["overlay"],
  },
  {
    id: "text over a bar blended with the scrim under it",
    pathEnds: "div.cover-blend > div.top > span.t",
    theme: "light",
    state: "default",
    kind: "text",
    verdict: "indeterminate",
    blockers: ["overlay"],
  },
  {
    id: "a dot on a bar over a scrim",
    pathEnds: "div.cover-surface > div.bar > span.dot",
    theme: "light",
    state: "default",
    kind: "non-text",
    ratio: 3.95,
    verdict: "pass",
    blockers: [],
  },
  {
    id: "a dot at the edge of a bar over a scrim",
    pathEnds: "div.cover-edge > div.bar > span.dot",
    theme: "light",
    state: "default",
    kind: "non-text",
    verdict: "indeterminate",
    blockers: ["overlay"],
  },
]

/**
 * The form-control fixture's claims: text that is on screen but that
 * the text pass does not measure, so the collector has to read it from the
 * control.
 *
 * Every control has a white surface on the white page, and every colour is an
 * achromatic OKLCH, whose relative luminance is L³ — so each ratio is derived
 * by hand, as (1 + 0.05) / (L³ + 0.05):
 *
 * - the placeholder, `oklch(0.6 0 0)`: L³ = 0.216 → 3.947, and 3.949 after the
 *   8-bit round to 0x80. Under 4.5 at 16px, so it fails; the value it is
 *   painted in is the field's `oklch(0.5 0 0)` if the `::placeholder` colour
 *   is ignored, which reads 6.00 and passes — the anchor tells the two apart.
 * - the large placeholder: the same colour at a `::placeholder` font-size of
 *   24px, large text at any weight, so the bar is 3:1 and 3.95 passes. The
 *   field itself stays 16px: only the pseudo-element's size can move the bar.
 * - the value and the select's first option, `oklch(0.5 0 0)`: L³ = 0.125 →
 *   6.000, and 6.008 after the round to 0x63.
 * - the second select's only option has no text, only a `label` attribute,
 *   which is what a closed select shows — the same colour, so 6.00 again. It
 *   is what tells an option read by `label` from one read by its empty text.
 * - the third select's option has text under an EMPTY `label=""`, which a
 *   closed select does not show — it shows the text. Same colour, 6.00, and
 *   it is what tells a read of `label || text` from a read of `label` alone.
 * - the empty field has neither, and must produce no reading at all.
 * - the faded field shows its placeholder at `opacity: 0` — the floating-label
 *   idiom — so nothing is on screen and it too must produce no reading. It is
 *   what tells an opacity read as `parseFloat(…) || 1` from one that keeps 0.
 */
const FORM_ANCHORS: Array<PathAnchor> = [
  {
    id: "placeholder, in the ::placeholder colour",
    pathEnds: "input.ph",
    theme: "light",
    state: "default",
    kind: "text",
    source: "placeholder",
    ratio: 3.95,
    verdict: "fail",
    blockers: [],
  },
  {
    id: "large placeholder, judged on its own size",
    pathEnds: "input.ph-large",
    theme: "light",
    state: "default",
    kind: "text",
    source: "placeholder",
    ratio: 3.95,
    verdict: "pass",
    blockers: [],
  },
  {
    id: "value",
    pathEnds: "input.val",
    theme: "light",
    state: "default",
    kind: "text",
    source: "value",
    ratio: 6.0,
    verdict: "pass",
    blockers: [],
  },
  {
    id: "closed select, its chosen option",
    pathEnds: "select.opt",
    theme: "light",
    state: "default",
    kind: "text",
    source: "option",
    ratio: 6.0,
    verdict: "pass",
    blockers: [],
  },
  {
    id: "closed select, an option shown by its label attribute",
    pathEnds: "select.opt-label",
    theme: "light",
    state: "default",
    kind: "text",
    source: "option",
    ratio: 6.0,
    verdict: "pass",
    blockers: [],
  },
  {
    id: "closed select, an empty label attribute falling back to the text",
    pathEnds: "select.opt-empty-label",
    theme: "light",
    state: "default",
    kind: "text",
    source: "option",
    ratio: 6.0,
    verdict: "pass",
    blockers: [],
  },
  {
    id: "empty field",
    pathEnds: "input.empty",
    theme: "light",
    state: "default",
    kind: "text",
    absent: true,
  },
  {
    id: "placeholder faded out by its own opacity",
    pathEnds: "input.ph-hidden",
    theme: "light",
    state: "default",
    kind: "text",
    absent: true,
  },
]

/**
 * The weakest reading at an anchor.
 *
 * An anchor names a kind of element, not one node: samsung renders the accent
 * button more than once. Those readings agree, and the weakest is the one a
 * reader would judge the page by.
 */
function atAnchor(
  findings: Array<Finding>,
  anchor: Pick<Anchor, "kind" | "theme" | "state" | "pathEnds"> & {
    source?: ControlTextSource
  }
): Finding | undefined {
  const matches = findings.filter(
    (f) =>
      f.kind === anchor.kind &&
      f.theme === anchor.theme &&
      f.state === anchor.state &&
      f.path.endsWith(anchor.pathEnds) &&
      (anchor.source === undefined || f.source === anchor.source)
  )
  return matches.sort((a, b) => a.ratio - b.ratio).at(0)
}

/** What a path anchor claims, in the words the check would print. */
function describePath(anchor: PathAnchor, found: Finding): string {
  const parts: Array<string> = []
  if (anchor.source !== undefined)
    parts.push(`from ${found.source ?? "a text node"}`)
  if (anchor.ratio !== undefined) parts.push(found.ratio.toFixed(2))
  if (anchor.basis !== undefined) parts.push(`carried by ${found.basis}`)
  if (anchor.verdict !== undefined) parts.push(found.verdict)
  if (anchor.blockers !== undefined) {
    parts.push(`held for ${found.blockers.join("+") || "nothing"}`)
  }
  if (anchor.opacityApprox !== undefined) {
    parts.push(found.opacityApprox ? "approximated" : "exact")
  }
  return parts.join(", ")
}

/**
 * The same anchors, measured once as the documents stand and once with a
 * declaration added that the catalogue does not use.
 *
 * The collector scrolls an off-screen element into view and reads its rect on
 * the next line. Left to the document's `scroll-behavior`, a preview that asked
 * for `smooth` would turn that scroll into an animation the synchronous
 * collector never waits for, and every reading below the first screen would be
 * taken from where the page was, not where it went. No preview declares it,
 * so the default pass alone cannot tell a collector that ignores the
 * declaration from one that obeys it. The second pass can.
 *
 * Expected values are the same records as the default pass — the issue and the
 * commit, never the default pass's own output — so a collector that broke in
 * both passes alike would still fail here.
 *
 * What it pins is the default-state collection. A collector whose scrolls
 * never land never leaves the top of the page either, where the accent button
 * every hover anchor names is on screen anyway, so the hover anchors pass
 * regardless. The hover re-collection is held only because it runs the same
 * `collectContrast` and the same `bringIntoView`.
 */
interface Variant {
  name: string
  /** Added with `measureOne`'s `extraStyle`; the fixture file is not edited. */
  style?: string
  /** What the root's computed `scroll-behavior` must be once `style` is in. */
  scrollBehavior?: string
}

const VARIANTS: Array<Variant> = [
  { name: "default" },
  {
    name: "smooth-scroll",
    style: "* { scroll-behavior: smooth !important; }",
    scrollBehavior: "smooth",
  },
]

interface CheckResult {
  ok: boolean
  lines: Array<string>
}

export async function selfCheck(root: string): Promise<CheckResult> {
  const { chromium } = await import("playwright")
  const fixture = readFileSync(join(root, FIXTURE_FILE), "utf8")
  const syntheticFixture = readFileSync(join(root, SYNTHETIC_FILE), "utf8")
  const formFixture = readFileSync(join(root, FORM_FILE), "utf8")
  const gradientFixture = readFileSync(join(root, GRADIENT_FILE), "utf8")
  const pseudoFixture = readFileSync(join(root, PSEUDO_FILE), "utf8")
  const canvasBodyFixture = readFileSync(join(root, CANVAS_BODY_FILE), "utf8")
  const canvasRootFixture = readFileSync(join(root, CANVAS_ROOT_FILE), "utf8")
  const canvasStopFixture = readFileSync(join(root, CANVAS_STOP_FILE), "utf8")
  const coverFixture = readFileSync(join(root, COVER_FILE), "utf8")
  const fontFixture = readFileSync(join(root, FONT_FILE), "utf8")
  const componentFixture = readFileSync(join(root, COMPONENT_FILE), "utf8")
  const cellFixture = readFileSync(join(root, CELL_FILE), "utf8")
  const fontSheets = Object.fromEntries(
    Object.entries(FONT_SHEET_FILES).map(([name, file]) => [
      name,
      readFileSync(join(root, file), "utf8"),
    ])
  )
  const server = await serveStatic(`${root}/public`)
  const browser = await chromium.launch()
  const lines: Array<string> = []
  let ok = true
  // Every line names its pass, so a failure says at once whether it is the
  // collector itself or only its handling of the injected declaration.
  let variant: Variant = defined(VARIANTS[0], "the first variant")
  const note = (passed: boolean, text: string): void => {
    if (!passed) ok = false
    lines.push(`${passed ? "ok  " : "FAIL"} [${variant.name}] ${text}`)
  }
  const heading = (text: string): void => {
    lines.push("")
    lines.push(`--- [${variant.name}] ${text} ---`)
  }

  try {
    const context = await newMeasuringContext(browser, {
      width: ORACLE_WIDTH,
      online: false,
    })
    const page = await context.newPage()

    // The fixtures take turns at the one virtual path, so every call says what
    // is served there (`null` empties it, which answers 404) and cannot measure
    // the fixture the previous call left behind. The query string, which the
    // server ignores, keeps a cache from holding one document under another's URL.
    const collect = async (
      url: string,
      slug: string,
      oracle: string | null
    ): Promise<Array<Finding>> => {
      server.setOracle(oracle)
      const out: Array<Finding> = []
      for (const theme of ["light", "dark"] as const) {
        const measured = await measureOne(context, page, url, {
          slug,
          theme,
          width: ORACLE_WIDTH,
          withHover: true,
          extraStyle: variant.style,
        })
        out.push(...measured.findings)
        // Asked after every load, not once per pass: each theme is a fresh
        // `goto`, and an injection that missed one of them would leave that
        // half of the pass a silent copy of the default.
        if (variant.scrollBehavior !== undefined) {
          const got = await page.evaluate(
            () => getComputedStyle(document.documentElement).scrollBehavior
          )
          note(
            got === variant.scrollBehavior,
            `${slug} ${theme} was measured with scroll-behavior ${got}, ` +
              `expected ${variant.scrollBehavior}`
          )
        }
      }
      return out
    }

    // Ratio and basis are judged together rather than in two passes: a reading
    // that lands on the right number through the wrong boundary is one finding,
    // and a fix for it would have to move a different colour than the number
    // alone suggests.
    const checkAnchor = (
      findings: Array<Finding>,
      anchor: Anchor,
      expected: number
    ): void => {
      const found = atAnchor(findings, anchor)
      if (found === undefined) {
        note(false, `${anchor.id}: not measured at all (${anchor.pathEnds})`)
        return
      }
      const delta = Math.abs(found.ratio - expected)
      const basisOk = anchor.basis === undefined || found.basis === anchor.basis
      const why =
        (delta <= TOLERANCE ? "" : ` (off by ${delta.toFixed(2)})`) +
        (basisOk
          ? ""
          : ` (carried by ${found.basis ?? "neither"}, expected ${anchor.basis})`)
      note(
        delta <= TOLERANCE && basisOk,
        `${anchor.id}: ${found.ratio.toFixed(2)} vs ${expected} expected${why}`
      )
    }

    const checkPath = (findings: Array<Finding>, anchor: PathAnchor): void => {
      const found = atAnchor(findings, anchor)
      if (anchor.absent === true) {
        note(
          found === undefined,
          `${anchor.id}: ` +
            (found === undefined
              ? "no reading, as expected"
              : `read as ${found.source ?? "text"} "${found.sample}", expected none`)
        )
        return
      }
      if (found === undefined) {
        note(false, `${anchor.id}: not measured at all (${anchor.pathEnds})`)
        return
      }
      const wrong: Array<string> = []
      if (anchor.source !== undefined && found.source !== anchor.source) {
        wrong.push(
          `source ${found.source ?? "text node"}, expected ${anchor.source}`
        )
      }
      if (anchor.ratio !== undefined) {
        const delta = Math.abs(found.ratio - anchor.ratio)
        if (delta > TOLERANCE) {
          wrong.push(
            `${found.ratio.toFixed(2)} vs ${anchor.ratio} expected (off by ${delta.toFixed(2)})`
          )
        }
      }
      if (anchor.basis !== undefined && found.basis !== anchor.basis) {
        wrong.push(
          `basis ${found.basis ?? "neither"}, expected ${anchor.basis}`
        )
      }
      if (anchor.verdict !== undefined && found.verdict !== anchor.verdict) {
        wrong.push(`verdict ${found.verdict}, expected ${anchor.verdict}`)
      }
      if (anchor.blockers !== undefined) {
        // Both sides spell an empty set `none`: the control claims one, and
        // `""` against `"none"` would fail an anchor that is right.
        const got = [...found.blockers].sort().join("+") || "none"
        const want = [...anchor.blockers].sort().join("+") || "none"
        if (got !== want) wrong.push(`held for ${got}, expected ${want}`)
      }
      if (
        anchor.opacityApprox !== undefined &&
        found.opacityApprox !== anchor.opacityApprox
      ) {
        wrong.push(
          `opacityApprox ${String(found.opacityApprox)}, expected ${String(anchor.opacityApprox)}`
        )
      }
      note(
        wrong.length === 0,
        `${anchor.id}: ${describePath(anchor, found)}` +
          (wrong.length === 0 ? "" : ` — ${wrong.join("; ")}`)
      )
    }

    lines.push(`fixture: ${FIXTURE_FILE} (${fixture.length} bytes)`)
    lines.push(
      `fixture: ${SYNTHETIC_FILE} (${syntheticFixture.length} bytes, synthetic)`
    )
    lines.push(`fixture: ${FORM_FILE} (${formFixture.length} bytes, synthetic)`)
    lines.push(
      `fixture: ${GRADIENT_FILE} (${gradientFixture.length} bytes, synthetic)`
    )
    lines.push(
      `fixture: ${PSEUDO_FILE} (${pseudoFixture.length} bytes, synthetic)`
    )
    lines.push(
      `fixture: ${CANVAS_BODY_FILE} (${canvasBodyFixture.length} bytes, synthetic)`
    )
    lines.push(
      `fixture: ${CANVAS_ROOT_FILE} (${canvasRootFixture.length} bytes, synthetic)`
    )
    lines.push(
      `fixture: ${CANVAS_STOP_FILE} (${canvasStopFixture.length} bytes, synthetic)`
    )
    lines.push(
      `fixture: ${COVER_FILE} (${coverFixture.length} bytes, synthetic)`
    )
    lines.push(`fixture: ${FONT_FILE} (${fontFixture.length} bytes, synthetic)`)
    lines.push(`fixture: ${CELL_FILE} (${cellFixture.length} bytes, synthetic)`)
    lines.push(
      `fixture: ${COMPONENT_FILE} (${componentFixture.length} bytes, synthetic)`
    )
    lines.push(`fixture: ${OVERFLOW_ROOT} (synthetic)`)
    const base = `http://127.0.0.1:${server.port}`
    for (const current of VARIANTS) {
      variant = current
      if (variant.style !== undefined)
        heading(`with ${variant.style.trim()} added`)
      const before = await collect(
        `${base}${ORACLE_URL_PATH}?fixture=samsung`,
        "oracle",
        fixture
      )
      const after = await collect(
        `${base}/preview/samsung-one-ui/preview.html`,
        "samsung-one-ui",
        null
      )

      heading("the defects the fix removed, as the fixture still shows them")
      for (const anchor of ANCHORS) checkAnchor(before, anchor, anchor.before)

      heading("and the same elements on the shipped file")
      for (const anchor of ANCHORS) checkAnchor(after, anchor, anchor.after)

      heading("paths a ratio alone does not pin")
      for (const anchor of PATH_ANCHORS) checkPath(after, anchor)

      heading(
        "a layer behind a non-text surface that paints over its own colour"
      )
      const synthetic = await collect(
        `${base}${ORACLE_URL_PATH}?fixture=synthetic`,
        "oracle-synthetic",
        syntheticFixture
      )
      for (const anchor of SYNTHETIC_ANCHORS) checkPath(synthetic, anchor)

      heading("text a form control shows that the text pass does not measure")
      const form = await collect(
        `${base}${ORACLE_URL_PATH}?fixture=form`,
        "oracle-form",
        formFixture
      )
      for (const anchor of FORM_ANCHORS) checkPath(form, anchor)

      heading("a background image, judged by every colour it can paint")
      const gradient = await collect(
        `${base}${ORACLE_URL_PATH}?fixture=gradient`,
        "oracle-gradient",
        gradientFixture
      )
      for (const anchor of GRADIENT_ANCHORS) checkPath(gradient, anchor)

      heading("a painted pseudo-element, held only where it can reach")
      const pseudo = await collect(
        `${base}${ORACLE_URL_PATH}?fixture=pseudo`,
        "oracle-pseudo",
        pseudoFixture
      )
      for (const anchor of PSEUDO_ANCHORS) checkPath(pseudo, anchor)

      heading("a negative-z pseudo-element of an owner painted on the canvas")
      const canvasBody = await collect(
        `${base}${ORACLE_URL_PATH}?fixture=canvas-body`,
        "oracle-canvas-body",
        canvasBodyFixture
      )
      for (const anchor of CANVAS_BODY_ANCHORS) checkPath(canvasBody, anchor)
      const canvasRoot = await collect(
        `${base}${ORACLE_URL_PATH}?fixture=canvas-root`,
        "oracle-canvas-root",
        canvasRootFixture
      )
      for (const anchor of CANVAS_ROOT_ANCHORS) checkPath(canvasRoot, anchor)
      const canvasStop = await collect(
        `${base}${ORACLE_URL_PATH}?fixture=canvas-stop`,
        "oracle-canvas-stop",
        canvasStopFixture
      )
      for (const anchor of CANVAS_STOP_ANCHORS) checkPath(canvasStop, anchor)

      heading("a painted element no hit test shows, over or under a layer")
      const cover = await collect(
        `${base}${ORACLE_URL_PATH}?fixture=cover`,
        "oracle-cover",
        coverFixture
      )
      for (const anchor of COVER_ANCHORS) checkPath(cover, anchor)

      // Held in both directions: a reader that returns nothing, calls
      // everything requested, skips the `@media` group, an `@import` or a
      // linked sheet, or looks before a hover or dark rule has asked for its
      // face fails one of these, where a check for "no unused font found"
      // would pass on any of them.
      heading("fonts the text uses, and fonts it does not")
      server.setOracle(fontFixture, fontSheets)
      const fontReadings: Array<FontReading> = []
      for (const theme of ["light", "dark"] as const) {
        const measured = await measureOne(
          context,
          page,
          `${base}${ORACLE_URL_PATH}?fixture=font-usage`,
          {
            slug: "oracle-font-usage",
            theme,
            width: ORACLE_WIDTH,
            withHover: true,
            extraStyle: variant.style,
          }
        )
        fontReadings.push(measured.fonts)
      }
      const fontUsage = foldFontReadings(fontReadings, {
        widths: [ORACLE_WIDTH],
        themes: ["light", "dark"],
      }).at(0)
      const verdictOf = (family: string): string =>
        fontUsage?.families.find((f) => f.family === family)?.verdict ??
        "not read"
      const statusesOf = fontReadings
        .flatMap((r) => r.faces)
        .map((f) => `${f.family}=${f.status}`)
        .join(", ")
      for (const [family, want] of [
        ["Oracle Used", "used"],
        ["Oracle Unused", "unused"],
        ["Oracle Nested Unused", "unused"],
        ["Oracle Imported Unused", "unused"],
        ["Oracle Linked Unused", "unused"],
        // Asked for only once a state is applied: a `:hover` rule on the
        // hover pass, a dark-theme rule on the dark screen. A reader that
        // looked before that state, or that meets the request before it has
        // settled, would call these unused or leave them unsettled.
        ["Oracle Hover Only", "used"],
        ["Oracle Dark Only", "used"],
      ] as const) {
        note(
          verdictOf(family) === want,
          `${family} reads ${verdictOf(family)}, expected ${want}` +
            (verdictOf(family) === want ? "" : ` (faces read: ${statusesOf})`)
        )
      }
      note(
        fontUsage?.families.length === 7,
        `exactly the fixture's seven families are read, got ${fontUsage?.families.length ?? 0}`
      )

      // `CSS.forcePseudoState` accepts and ignores a node id that is gone
      // from the document, so a hover pass can look like it ran and measure
      // nothing. The light accent button reads differently at rest and
      // hovered; equal readings mean the forcing did not take.
      lines.push("")
      const accentButton = defined(ANCHORS[1], "the light accent button anchor")
      const rest = atAnchor(before, {
        ...accentButton,
        state: "default",
      })
      const hovered = atAnchor(before, accentButton)
      const restText =
        rest === undefined ? "not measured" : rest.ratio.toFixed(2)
      const hoverText =
        hovered === undefined ? "not measured" : hovered.ratio.toFixed(2)
      note(
        rest !== undefined &&
          hovered !== undefined &&
          Math.abs(rest.ratio - hovered.ratio) > TOLERANCE,
        `hover was really forced: at rest ${restText}, hovered ${hoverText}`
      )

      // The anchors only, not the file as a whole: "the catalogue has no
      // failures" is the sweep's report's claim, and here it would break the
      // self-check every time the sweep found something new.
      const unfixed = ANCHORS.filter((anchor) => {
        const found = atAnchor(after, anchor)
        return found === undefined || found.verdict === "fail"
      })
      note(
        unfixed.length === 0,
        `every anchor clears its threshold on the shipped file` +
          (unfixed.length === 0
            ? ""
            : ` (still failing: ${unfixed.map((a) => a.id).join(", ")})`)
      )
      // And the file still carries the one borderline its own guard comment
      // describes: white on the published primary-dark, a pair that cannot be
      // moved without changing a published colour.
      const guarded = atAnchor(after, {
        ...accentButton,
        theme: "light",
        state: "default",
      })
      note(
        guarded !== undefined && guarded.verdict === "borderline",
        `the guarded light accent button is still borderline: ` +
          (guarded === undefined
            ? "not measured"
            : `${guarded.ratio.toFixed(2)} (${guarded.verdict})`)
      )
    }

    // Once, not per variant: the reading does not scroll.
    variant = defined(VARIANTS[0], "the first variant")
    heading("parts that leave their cell, and parts that do not")
    server.setOracle(cellFixture)
    const { cells } = await measureOne(
      context,
      page,
      `${base}${ORACLE_URL_PATH}?fixture=cell-overflow`,
      {
        slug: "oracle-cells",
        theme: "light",
        width: ORACLE_WIDTH,
        withHover: false,
      }
    )
    const left = cells.overflows.map(
      (o) => `${o.label}: ${o.element} ${o.side} ${o.px}px`
    )
    const wantLeft = [
      "Right: div.seg.past-right right 18px",
      "Left: div.badge.past-left left 6px",
      "Menu: div.menu right 16px",
      "Shaped wide: div.past-right right 18px",
    ]
    note(
      cells.cells === 13 && left.join("; ") === wantLeft.join("; "),
      `of 13 cells, the parts that leave are "${wantLeft.join("; ")}"` +
        ` (read ${cells.cells} cells: ${left.join("; ") || "none"})`
    )

    // Hover is forced on this pass, so a reading taken after it would show the
    // hover padding.
    heading("what each marked component was drawn with")
    server.setOracle(componentFixture)
    const componentScreens: Array<ComponentScreen> = []
    for (const theme of ["light", "dark"] as const) {
      const { components } = await measureOne(
        context,
        page,
        `${base}${ORACLE_URL_PATH}?fixture=component-values`,
        {
          slug: "oracle-components",
          theme,
          width: ORACLE_WIDTH,
          withHover: true,
        }
      )
      componentScreens.push({
        theme,
        width: ORACLE_WIDTH,
        elements: components,
      })
    }
    const { rows } = foldComponentReadings(componentScreens, null)
    const listed = rows.map((r) => `${r.component} > ${r.part}`)
    const wantListed = [
      "menu bar > outer",
      "menu bar > div.cell.on",
      "menu bar > svg.icon",
      "menu bar > span.wrap",
      "menu bar > span.tag",
      "menu bar > span.tag.two",
      "menu bar > i.label",
      "menu bar > span.tag.three",
      "menu bar > div.cell.only-dark",
      "menu bar > span.tag.only-dark",
      "menu bar > i.only-dark",
      "menu bar > span.tag.three",
      "menu bar > span.tag.three",
      "badge > outer",
    ]
    note(
      listed.join("; ") === wantListed.join("; "),
      `the parts listed are "${wantListed.join("; ")}"` +
        ` (read ${listed.join("; ") || "none"})`
    )
    // The dark theme puts look-alikes in ahead of the cell and the first tag,
    // and swaps each tag. A part matched by its place would take a look-alike's
    // dark colour, and one matched by identity alone would have none.
    const drawn = [0, 1, 4].map((i) => rows[i]?.wide ?? "nothing")
    const wantDrawn = [
      "width 200px; height 48px; padding 0px; radius 0px; border 0px none / 0px none / 2px solid / 0px none; font-size 16px; line-height 24px; font-weight 400; color rgb(10, 20, 30); background rgb(1, 2, 3); dark color rgb(200, 210, 220)",
      "width 200px; height 40px; padding 0px 30px; radius 4px; border 0px none; font-size 14px; line-height 20px; font-weight 700; color rgb(10, 20, 30); background rgba(0, 0, 0, 0); dark color rgb(200, 210, 220)",
      "width 200px; height 24px; padding 0px; radius 0px; border 0px none; font-size 16px; line-height 24px; font-weight 400; color rgb(10, 20, 30); background rgba(0, 0, 0, 0); dark color rgb(200, 210, 220)",
    ]
    note(
      drawn.join("\n") === wantDrawn.join("\n"),
      `the bar, its cell and its tag are drawn with "${wantDrawn.join('" and "')}"` +
        ` (read "${drawn.join('" and "')}")`
    )

    // The second swap's halves hold different children, and the third puts in two
    // that could each be the tag. What is not matched says so instead of taking
    // another element's colour.
    const inDark = rows
      .slice(5, 8)
      .map((r) => /dark color .*$/.exec(r.wide)?.[0] ?? "nothing")
    note(
      inDark.join("; ") ===
        "dark color rgb(200, 210, 220); dark color not drawn; dark color not drawn",
      `the second tag keeps its dark colour, and its child and the third tag have none (read ${inDark.join("; ")})`
    )

    heading("a page wider than its viewport, and one that only looks it")
    const { overflows, screens } = await readScreens({
      slugs: ["oracle-fits", "oracle-wide"],
      themes: ["light", "dark"],
      widths: [375, ORACLE_WIDTH],
      root: join(root, OVERFLOW_ROOT),
      online: false,
      verbose: false,
    })
    note(screens === 8, `8 screens are read, got ${screens}`)
    note(
      sweepExitCode(overflows, null) === 3,
      "a run that meets the wide page fails without --check-baseline"
    )
    const want = "oracle-wide | dark @375px | 125px over | div.wide"
    const places = renderPageOverflow(overflows, screens)
      .map((line) => line.trim())
      .filter((line) => line.startsWith("oracle-"))
    note(
      places.length === 1 && places[0] === want,
      `the one place reported is "${want}"` +
        (places.length === 1 && places[0] === want
          ? ""
          : `, got ${places.length === 0 ? "none" : places.join("; ")}`)
    )
  } finally {
    await browser.close()
    await server.close()
  }

  return { ok, lines }
}
