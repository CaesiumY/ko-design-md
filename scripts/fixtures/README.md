# audit-contrast fixtures

## `samsung-one-ui-2ead71d-parent.html`

`public/preview/samsung-one-ui/preview.html` exactly as it stood before commit
`2ead71d` ("fix(samsung-one-ui): 프리뷰 대비·접근성 결함을 고친다"), i.e. still
carrying the contrast defects issue #359 tabulates.

It is committed rather than read out of git history on demand, because **it is
not reachable from this repository's history**: the catalogue merges pull
requests with squash, so `2ead71d` — a commit on PR #291's branch — never became
an ancestor of `main`. `git show 2ead71d^:…` works only in a clone that happens
to still hold the branch's objects, which made `pnpm audit:contrast --self-check`
pass locally and fail everywhere else.

Do not edit it. Its value is that nobody wrote it for this test: the numbers
`scripts/audit-contrast-oracle.ts` checks against come from issue #359 and from
`2ead71d`'s own commit message, and this file is the input they were measured
from.

## `nontext-behind-paint-blockers.html`

A synthetic document, written for the self-check alone (#399). It is the one
exception to the rule above that a fixture's value is that nobody wrote it for
the test, and the two files are kept apart because their authority is not the
same kind:

- the samsung file is a **record**: its expected numbers come from an issue and
  a commit message, written before anyone pointed this audit at it;
- this file is **coverage**: it exists so the collector's walk over the layers
  BEHIND a non-text surface — where a filtered panel's pre-filter colour was
  once judged as the colour on screen — runs under the self-check at all. No
  shipped preview has the shape (a small text-free surface over a `filter` or a
  wide inset `box-shadow`), and the samsung file cannot be edited to gain one.

A synthetic fixture is acceptable only while every expectation on it is derived
from its CSS by hand. The derivations sit next to the anchors in
`scripts/audit-contrast-oracle.ts` (`SYNTHETIC_ANCHORS`). Editing this file
means re-deriving those, never copying the measurer's new output into them —
that would turn the check into a test that the measurer agrees with itself.

## `form-control-text.html`

A second synthetic document under the same rule as the one above (#400). It
covers text that is on screen but that the text pass does not measure — a
placeholder and a typed value, which are not text nodes, and a closed
`<select>`'s chosen option, whose text node has no client rects — which the
collector reads from the control itself. No previous fixture has a form control, and the samsung file
cannot gain one.

Every expectation on it is derived by hand in `FORM_ANCHORS`
(`scripts/audit-contrast-oracle.ts`) from achromatic OKLCH, whose relative
luminance is L³. The same condition holds: edit this file, and re-derive
those; never paste the measurer's new output into them.

## `gradient-backdrop.html`

Another synthetic document under the same rule (#402). It covers text and a
non-text surface over a `background-image`, which the sweep judges by every
colour the image can paint rather than holding outright. No text in the
samsung file sits on a gradient, and the file cannot gain one.

Every expectation on it is derived by hand in `GRADIENT_ANCHORS`
(`scripts/audit-contrast-oracle.ts`): each gradient runs between two
achromatic OKLCH colours, so it is grey in either interpolation space, its
luminance runs monotonically from one end to the other, and the weakest colour
is an end stop with luminance L³. The same condition holds: edit this file,
and re-derive those; never paste the measurer's new output into them.

## `pseudo-background.html`

Another synthetic document under the same rule (#691, #692). It covers text
next to, under and over a painted `::before` or `::after`. The sweep releases
such a reading only when the pseudo-element's box, worked out from its
computed geometry, certainly misses the box of the line read — and nothing it
paints reaches past that box — or when its paint covers that box whole and
its side of the text is known from the paint order, in which case it is
composed on that side. A pseudo-element of an ancestor the stack never
reaches — past the opaque layer it stops at, or taking no pointer events —
holds the reading wherever it paints or draws over the line, unless it paints under the
opaque layer the stack stopped at and that layer's background holds the
line. No text in the samsung file sits beside a positioned pseudo-element,
and the file cannot gain one.

Every expectation on it is derived by hand in `PSEUDO_ANCHORS`
(`scripts/audit-contrast-oracle.ts`): black text on a white panel, the
colours a wash or a disc turns that panel into, and boxes placed from the
fixture's own pixel values. The same condition holds: edit this file, and
re-derive those; never paste the measurer's new output into them.

## `pseudo-canvas-body.html` and `pseudo-canvas-root.html`

Two one-line documents under the same rule (#692), each with a 60% black
`::before` at `z-index: -1` over a white canvas, under black text: in one the
`body`'s background passes on to the canvas, in the other the root's is the
canvas's. Each needs a document of its own, since the canvas belongs to the
whole document. The expectations, in `CANVAS_BODY_ANCHORS` and
`CANVAS_ROOT_ANCHORS`, are a hold: an owner whose background is the canvas's
carries a computed colour its box does not paint. The same condition holds.

## `pseudo-canvas-stop.html`

One more one-line document under the same rule (#692). The root has no
background, so `body`'s white passes on to the canvas, and the root's opaque
`::before` at `z-index: -1` lies over the canvas, under black text. The hit
test stops at `body`'s computed white, past which the root is never read.
The expectation, in `CANVAS_STOP_ANCHORS`, is a hold: a layer whose
background is the canvas's hides nothing under it. The same condition holds.

## `unhit-cover.html`

A synthetic document under the same rule (#1040). Each panel puts an opaque
dark scrim that takes no pointer events over or under the white bar the hit
test stops at. Under the bar for certain, the scrim is out of sight and the
reading is judged on white; anywhere else, or where the order or the bar's
hold on the line is not certain, the reading is held as `overlay`. The
expectations are in `COVER_ANCHORS`, and what each panel shows on screen is in
the file's header. The same condition holds.

## `font-usage.html`

A synthetic document under the same rule as the ones above (#875). It declares
seven font families at a host the sweep blocks. Three are set by something the
text meets: its `body`, a `:hover` rule (asked for only once the hover pass
forces the state), and a dark-theme rule (asked for only on the dark screen).
Four are set by nothing, each in a different place a reader could fail to look:
the document's own `<style>`, inside an `@media` group, in a sheet pulled in
with `@import` (`font-usage-imported.css`, served at `/__oracle/fonts.css`), and
in a sheet loaded with `<link>` (`font-usage-linked.css`, served at
`/__oracle/linked.css`). It covers the unused-font reading, which no shipped
preview can pin by itself — while the catalogue has no unused family, a reader
that never walks into a conditional group, an `@import` or a `<link>` sheet,
that looks before a hover or dark rule has asked, or that returns nothing at
all, would still look right on the catalogue run.

The expectation is derived from the file by hand and sits in the self-check
(`scripts/audit-contrast-oracle.ts`): the three set ones read `used` (the
browser went to fetch them and was refused, status `error`), the four unset
ones `unused` (status `unloaded`), and exactly these seven families are read. Edit this file, and re-derive
that; never paste the reader's new output into it.

## `page-overflow/`

Two synthetic previews under the same rule (#770), laid out as a site root
(`public/preview/{slug}/preview.html`) so the self-check can run the sweep's own
loop on them. `oracle-wide` holds a 500px box that only a dark screen of 500px
or less gets, so exactly one of the swept screens is too wide: dark at 375px, by
125px. `oracle-fits` holds what must not count: a row that scrolls by itself, a
link parked off the left edge, and a box one pixel past the right edge. The row
and the link are in `oracle-wide` too, where they must not be named as the
cause. No shipped preview can pin this, since a reader that finds nothing prints
what a clean catalogue prints.

## `cell-overflow.html`

A synthetic document under the same rule (#769), one 300px wide cell per case.
What must count: a part 18px past the right border, one 6px past the left, an
absolute menu 16px past the right whose `overflow-x: hidden` parent does not hold
it, so does not cut it, and a part whose `clip-path` parent is given a shape wider
than itself. What must not: a part that ends in the cell's padding, one
exactly 1px past the border, one inside a row that scrolls, one cut off by
`overflow-x: hidden`, by paint containment or by a mask, the same menu in a parent that does
hold it or that cuts it by a `clip-path`, and one whose shadow and outline alone
leave. The first part's child
reaches just as far, so naming it instead of its parent fails too. The CI sweep
does not judge cells; the self-check holds the reading the onboarding loop relies
on.

## `component-values.html`

A synthetic document for the component value table (#763), read in both themes. One
marked bar holds a cell with a spacing and a radius of its own, a `display: none` box,
a drawing with a shape in it, and a second marked component inside a plain wrapper.
The dark theme puts a look-alike in ahead of the cell and ahead of the first tag, and
swaps all three tags, the second for one with another child and the third for two alike. The self-check holds what is
listed (not the hidden box, the line break, the shape or the text outside a mark, and the
inner component under its own name only), that the padding is the one at rest and not
the `:hover` one, and that each cell and tag has its own dark colour, but for two. The child
inside the second tag has none, because its two halves are not built alike, and the third
tag has none, because either of two could be it.
