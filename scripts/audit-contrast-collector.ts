// The function that runs INSIDE the page.
//
// It is serialised into the browser by `page.evaluate`, so it can import
// nothing: every helper it needs is defined in its own body. That constraint
// shapes what it returns. It does NOT recover alpha or compute a ratio — it
// paints each computed colour over white and over black and hands both
// readings back, leaving `src/lib/contrast.ts` the only place that arithmetic
// lives. A second copy in here could not be reached by `pnpm test`.

import type {
  Blocker,
  RawColor,
  RawControl,
  RawLayer,
  RawNonTextSample,
  RawTextLine,
} from "../src/lib/contrast"
import type {
  ClipBox,
  Corners,
  OrderBox,
  RawPseudo,
  Rect,
  StopBox,
} from "../src/lib/contrast-pseudo"

export interface CollectedText {
  path: string
  /**
   * The run's text in full.
   *
   * Not truncated here: the sweep decides from it whether the run is emoji
   * (and therefore not measurable through `color`) and truncates afterwards.
   * Judging a truncated sample would drop a run whose first 60 units happen to
   * be emoji — the same shape of defect as counting digits as emoji, reporting
   * a real failure as nothing at all.
   */
  text: string
  fontSizePx: number
  fontWeight: number
  fg: RawColor
  /**
   * One entry per line box, each with the backdrop behind it AND the reasons
   * that line alone cannot be read. `evaluateText` judges the run from every
   * line's range of possible backdrops and keeps only the reasons of the lines
   * its verdict could rest on.
   */
  lines: Array<RawTextLine>
  /** Reasons that hold for the whole run, whichever line is judged. */
  blockers: Array<Blocker>
}

/**
 * A surface, read raw: the judge's own input with a path. Extending it, not
 * restating it, keeps a field the judge reads — `ahead` (#692) — from being
 * dropped on its way there.
 */
export interface CollectedNonText extends RawNonTextSample {
  path: string
}

/** A form control, read raw; see `RawControl` for why nothing is decided here. */
export type CollectedControl = RawControl

export interface Collected {
  text: Array<CollectedText>
  nonText: Array<CollectedNonText>
  /**
   * Form controls, whose text the text pass does not measure (#400). Optional so a
   * collection built without it — #412 asked that `Collected` be extended,
   * never replaced — still reads as before.
   */
  controls?: Array<CollectedControl>
  /** How many candidate overlays the page carries, for the run's own report. */
  overlayCandidates: number
}

/**
 * The selectors a `:hover` rule targets, with the `:hover` taken off.
 *
 * Hover is where one of the samsung defects lived — the accent button's hover
 * background sat at 3.60:1 in both themes — and a static render cannot see it.
 * The caller forces the state through CDP, which needs to be told WHICH
 * elements, so the sheets are read for the answer.
 *
 * Only a `:hover` that ends a compound is returned. `.card:hover .label` names
 * an element that is not the one hovered, and forcing the state on the wrong
 * node would change nothing while looking like it had worked; that shape is a
 * known gap rather than a guess.
 */
export function collectHoverSelectors(): Array<string> {
  const found = new Set<string>()
  const walk = (rules: CSSRuleList): void => {
    for (const rule of rules) {
      // A rule is read for its own selector AND walked for nested rules, not
      // one or the other. Since CSS Nesting shipped, an ordinary
      // `CSSStyleRule` also exposes `cssRules` — an empty list — so treating
      // "has cssRules" as "is a group rule" sorted EVERY rule into the group
      // branch and never looked at a selector. Measured: zero hover selectors
      // found on a file with eight of them.
      const selector = (rule as CSSStyleRule).selectorText
      if (typeof selector === "string" && selector.includes(":hover")) {
        for (const part of selector.split(",")) {
          const trimmed = part.trim()
          if (!trimmed.endsWith(":hover")) continue
          const base = trimmed.slice(0, -":hover".length).trim()
          if (base !== "") found.add(base)
        }
      }
      // `@media`, `@supports` and `@layer` hold their own rules, and so does a
      // nesting parent.
      const nested = (rule as CSSGroupingRule).cssRules as
        CSSRuleList | undefined
      if (nested !== undefined && nested.length > 0) walk(nested)
    }
  }
  for (const sheet of document.styleSheets) {
    try {
      walk(sheet.cssRules)
    } catch {
      // A cross-origin sheet — the jsDelivr font CSS under `--online` — refuses
      // `cssRules`. Font sheets carry no hover rules, so skipping is exact.
    }
  }
  return [...found]
}

/**
 * Written as one self-contained function because that is the only shape
 * `page.evaluate` accepts. Read it as the browser half of the audit.
 */
export function collectContrast(): Collected {
  // Two pixels, one backed by white and one by black. Reading a colour twice is
  // what makes its alpha recoverable: a single read of a translucent paint
  // comes back premultiplied and rounded, off by units the audit cannot afford
  // when it is judging 4.52 against 4.5.
  const canvas = document.createElement("canvas")
  canvas.width = 2
  canvas.height = 1
  const maybeCtx = canvas.getContext("2d", { willReadFrequently: true })
  if (maybeCtx === null) throw new Error("no 2d context")
  // Bound again so the narrowing survives into the closures below; TypeScript
  // does not carry a null check into a function declared after it.
  const ctx = maybeCtx

  const colourCache = new Map<string, RawColor>()

  function readColour(css: string): RawColor {
    const hit = colourCache.get(css)
    if (hit !== undefined) return hit
    ctx.clearRect(0, 0, 2, 1)
    ctx.fillStyle = "#ffffff"
    ctx.fillRect(0, 0, 1, 1)
    ctx.fillStyle = "#000000"
    ctx.fillRect(1, 0, 1, 1)
    // Every string reaching here comes from `getComputedStyle`, so it is one
    // the engine itself produced and assigning it cannot silently fail.
    ctx.fillStyle = css
    ctx.fillRect(0, 0, 2, 1)
    const d = ctx.getImageData(0, 0, 2, 1).data
    const value: RawColor = {
      onWhite: { r: d[0], g: d[1], b: d[2] },
      onBlack: { r: d[4], g: d[5], b: d[6] },
      opacity: 1,
    }
    colourCache.set(css, value)
    return value
  }

  const isTransparent = (css: string): boolean => {
    const c = readColour(css)
    return (
      c.onWhite.r === 255 &&
      c.onWhite.g === 255 &&
      c.onWhite.b === 255 &&
      c.onBlack.r === 0 &&
      c.onBlack.g === 0 &&
      c.onBlack.b === 0
    )
  }

  const isOpaque = (c: RawColor): boolean =>
    c.onWhite.r === c.onBlack.r &&
    c.onWhite.g === c.onBlack.g &&
    c.onWhite.b === c.onBlack.b

  // CSS `opacity` applies to a whole subtree, so what fades an element is the
  // product down its ancestor chain. Cached because that chain is walked once
  // per sample and the same ancestors recur constantly.
  const opacityCache = new WeakMap<Element, number>()
  function opacityOf(el: Element): number {
    const hit = opacityCache.get(el)
    if (hit !== undefined) return hit
    const raw = Number.parseFloat(getComputedStyle(el).opacity)
    // `parseFloat("0") || 1` would turn a fully faded element into an opaque
    // one, so the fallback tests for a number rather than for truthiness.
    const own = Number.isFinite(raw) ? raw : 1
    const parent = el.parentElement
    const value = parent === null ? own : own * opacityOf(parent)
    opacityCache.set(el, value)
    return value
  }

  // A layer's `background-image` and the longhands that decide where and how it
  // paints, handed across as computed style writes them. Nothing is decided
  // about them here — whether it is a gradient that can be enumerated or an
  // image that cannot is `contrast-gradient.ts`'s to say, where that answer
  // can be tested (#402).
  const imageOf = (cs: CSSStyleDeclaration): Pick<RawLayer, "image"> =>
    cs.backgroundImage === "none"
      ? {}
      : {
          image: {
            value: cs.backgroundImage,
            repeat: cs.backgroundRepeat,
            clip: cs.backgroundClip,
            blend: cs.backgroundBlendMode,
          },
        }

  function pathOf(node: Element): string {
    const parts: Array<string> = []
    let cur: Element | null = node
    while (cur !== null && cur !== document.body && parts.length < 4) {
      const classes = [...cur.classList].slice(0, 3)
      parts.unshift(
        classes.length > 0
          ? `${cur.localName}.${classes.join(".")}`
          : cur.localName
      )
      cur = cur.parentElement
    }
    return parts.join(" > ")
  }

  // Whether an element paints a background of its own on screen: a colour
  // that is not transparent, or an image, and it is visible (`collapse`
  // hides as `hidden` does, outside a table's rows and columns).
  const paintsBackground = (cs: CSSStyleDeclaration): boolean =>
    cs.visibility === "visible" &&
    cs.display !== "none" &&
    (cs.backgroundImage !== "none" || !isTransparent(cs.backgroundColor))

  // A computed `opacity` as a number; 1 where it does not read as one. Tested
  // for a number, not for truthiness: `0` must stay 0.
  const ownOpacity = (cs: CSSStyleDeclaration): number => {
    const raw = Number.parseFloat(cs.opacity)
    return Number.isFinite(raw) ? raw : 1
  }

  // The four sides of a border, top first and clockwise, as computed style
  // names them.
  const BORDER_SIDES = ["top", "right", "bottom", "left"] as const

  // Whether a box paints a side of its border on screen: wider than 0, a
  // style other than `none` or `hidden`, a colour that is not transparent,
  // and it is visible.
  const paintsBorder = (cs: CSSStyleDeclaration): boolean =>
    cs.visibility === "visible" &&
    cs.display !== "none" &&
    BORDER_SIDES.some(
      (at) =>
        Number.parseFloat(cs.getPropertyValue(`border-${at}-width`)) > 0 &&
        !["none", "hidden"].includes(
          cs.getPropertyValue(`border-${at}-style`)
        ) &&
        !isTransparent(cs.getPropertyValue(`border-${at}-color`))
    )

  // Whether a box has a `box-shadow` and is visible. Whether a layer's
  // colour is transparent is `reach`'s to read from the value as written.
  const paintsShadow = (cs: CSSStyleDeclaration): boolean =>
    cs.visibility === "visible" &&
    cs.display !== "none" &&
    cs.boxShadow !== "none"

  // Whether a box paints its outline on screen: a style other than `none`,
  // wider than 0, a colour that is not transparent, and it is visible.
  const paintsOutline = (cs: CSSStyleDeclaration): boolean =>
    cs.visibility === "visible" &&
    cs.display !== "none" &&
    cs.outlineStyle !== "none" &&
    Number.parseFloat(cs.outlineWidth) > 0 &&
    !isTransparent(cs.outlineColor)

  // Whether a `::before` or `::after`, by its computed style, paints a
  // background, or — with nothing in its `content` — a side of its border,
  // a shadow or an outline: a box `reach` (src/lib/contrast-pseudo.ts) can
  // place, the border by its bands (#699), a shadow or an outline by where
  // it paints (#702). One that draws with glyphs or an image as well stays
  // unread: the glyphs can spill past a small box onto the line while the
  // box misses it. `none` is what an undeclared pseudo-element reports for
  // `content` too, so that one test covers both; see `paintedPseudos` for why
  // each of the others is there.
  const pseudoPaints = (cs: CSSStyleDeclaration): boolean => {
    if (cs.content === "none") return false
    if (ownOpacity(cs) === 0) return false
    if (paintsBackground(cs)) return true
    return (
      cs.content === '""' &&
      (paintsBorder(cs) || paintsShadow(cs) || paintsOutline(cs))
    )
  }

  // `document.elementsFromPoint` never returns a `pointer-events: none`
  // element, and a decorative scrim is exactly that. Collecting the candidates
  // once and testing each sample against their live rects is what keeps a scrim
  // from being invisible to the audit. Their rects are read at sample time
  // rather than cached, because the page scrolls between samples and a
  // `position: fixed` candidate does not move with it.
  const overlayCandidates = [...document.querySelectorAll("*")].filter((el) => {
    const cs = getComputedStyle(el)
    return cs.pointerEvents === "none" && paintsBackground(cs)
  })

  // `from` is the element being measured. Its own ancestors are excluded: an
  // ancestor that paints is the BACKDROP, not something covering the text, and
  // `pointer-events: none` is inherited, so a decorative wrapper around live
  // content would otherwise put an `overlay` hold on every reading inside it —
  // withholding real failures instead of reporting them.
  const coveredByOverlay = (x: number, y: number, from: Element): boolean =>
    overlayCandidates.some((el) => {
      if (el.contains(from)) return false
      const r = el.getBoundingClientRect()
      return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom
    })

  // The properties on an element that make, or may make, a stacking context,
  // as `name: value`, where they are not at their initial value. Which ones
  // do, and when, is `paintOrder`'s to say (src/lib/contrast-pseudo.ts).
  const contextPropsOf = (c: CSSStyleDeclaration): Array<string> =>
    [
      ["opacity", c.opacity, "1"],
      ["transform", c.transform, "none"],
      ["translate", c.translate, "none"],
      ["rotate", c.rotate, "none"],
      ["scale", c.scale, "none"],
      ["filter", c.filter, "none"],
      ["backdrop-filter", c.backdropFilter, "none"],
      ["perspective", c.perspective, "none"],
      ["clip-path", c.clipPath, "none"],
      ["mask-image", c.maskImage, "none"],
      // A mask border and a reflection make one too, in Chromium as by the
      // spec. Read by name: the prefixed ones have no camel-case field.
      ["mask-border-source", c.getPropertyValue("mask-border-source"), "none"],
      [
        "-webkit-mask-box-image-source",
        c.getPropertyValue("-webkit-mask-box-image-source"),
        "none",
      ],
      [
        "-webkit-box-reflect",
        c.getPropertyValue("-webkit-box-reflect"),
        "none",
      ],
      ["mix-blend-mode", c.mixBlendMode, "normal"],
      ["isolation", c.isolation, "auto"],
      ["view-transition-name", c.viewTransitionName, "none"],
      ["transform-style", c.transformStyle, "flat"],
      ["offset-path", c.offsetPath, "none"],
      ["will-change", c.willChange, "auto"],
      ["contain", c.contain, "none"],
      ["container-type", c.containerType, "normal"],
      ["content-visibility", c.contentVisibility, "visible"],
    ]
      // An empty value is a property this browser does not know.
      .filter(([, value, initial]) => value !== initial && value !== "")
      .map(([name, value]) => `${name}: ${value}`)

  const radiiOf = (c: CSSStyleDeclaration): Corners => [
    c.borderTopLeftRadius,
    c.borderTopRightRadius,
    c.borderBottomRightRadius,
    c.borderBottomLeftRadius,
  ]

  // `corner-*-shape`, read by name; which values are round is
  // `roundedHolds`'s to say.
  const CORNERS = ["top-left", "top-right", "bottom-right", "bottom-left"]
  const cornerShapesOf = (c: CSSStyleDeclaration): Corners =>
    CORNERS.map((at) => c.getPropertyValue(`corner-${at}-shape`)) as Corners

  // The owner's border box, read at sample time like the rest.
  const ownerBoxOf = (e: Element): RawPseudo["ownerBox"] => {
    const r = e.getBoundingClientRect()
    return { left: r.left, top: r.top, right: r.right, bottom: r.bottom }
  }

  // The `body` whose background the root passes on to the canvas: the root
  // paints no background of its own, so `body`'s is drawn there instead of
  // on its box (CSS Backgrounds 3, "The Canvas Background").
  const bodyOnCanvas = (e: Element): boolean => {
    if (e !== document.body) return false
    const root = getComputedStyle(document.documentElement)
    return (
      root.backgroundImage === "none" && isTransparent(root.backgroundColor)
    )
  }

  // Whether a box draws anything besides its background: a border, a
  // shadow, an outline, or a backdrop filter over what is behind it.
  const drawsEdgeOrFilter = (cs: CSSStyleDeclaration): boolean => {
    const edged = BORDER_SIDES.some(
      (at) =>
        Number.parseFloat(cs.getPropertyValue(`border-${at}-width`)) > 0 &&
        !["none", "hidden"].includes(cs.getPropertyValue(`border-${at}-style`))
    )
    const outlined =
      !["none", "hidden"].includes(cs.outlineStyle) &&
      Number.parseFloat(cs.outlineWidth) > 0
    return (
      edged ||
      outlined ||
      cs.boxShadow !== "none" ||
      cs.backdropFilter !== "none"
    )
  }

  // Whether an element is on screen at all: not hidden, not `display: none`,
  // not faded out. What it draws is not asked.
  const elementShown = (cs: CSSStyleDeclaration): boolean =>
    cs.visibility === "visible" && cs.display !== "none" && ownOpacity(cs) !== 0

  // Whether an element draws anything on screen: a background, or a border,
  // shadow, outline or backdrop filter, and it is not hidden or faded out.
  const elementDraws = (cs: CSSStyleDeclaration): boolean =>
    paintsBackground(cs) ||
    (cs.visibility === "visible" &&
      cs.display !== "none" &&
      ownOpacity(cs) !== 0 &&
      drawsEdgeOrFilter(cs))

  // Whether a `::before` or `::after` draws anything on screen: a
  // background, glyphs or an image by its `content`, or a border, shadow,
  // outline or backdrop filter. `""` is Chromium's `content: ""`, quotes
  // included (`EMPTY_CONTENT` in src/lib/contrast-pseudo.ts).
  const pseudoDraws = (cs: CSSStyleDeclaration): boolean => {
    if (cs.content === "none" || cs.content === "normal") return false
    if (cs.visibility !== "visible" || cs.display === "none") return false
    if (ownOpacity(cs) === 0) return false
    return pseudoPaints(cs) || cs.content !== '""' || drawsEdgeOrFilter(cs)
  }

  // Whether anything inside `owner` that is not `from` or one of its
  // ancestors is shown with `pointer-events: none`, or has a pseudo-element
  // that draws with it: no hit list shows it (#692). Each owner's painters are
  // listed once per page.
  const unhitPainters = new Map<Element, Array<Element>>()
  const unhitPaintIn = (owner: Element, from: Element): boolean => {
    let painters = unhitPainters.get(owner)
    if (painters === undefined) {
      painters = [...owner.querySelectorAll("*")].filter((d) => {
        const cs = getComputedStyle(d)
        // Any element shown at all, not only one that paints: its glyphs,
        // an image or a canvas draw as surely as a background does, and
        // listing what draws leaves a kind out.
        if (cs.pointerEvents === "none" && elementShown(cs)) return true
        return (["::before", "::after"] as const).some((ps) => {
          const pcs = getComputedStyle(d, ps)
          return pcs.pointerEvents === "none" && pseudoDraws(pcs)
        })
      })
      unhitPainters.set(owner, painters)
    }
    return painters.some((d) => !d.contains(from))
  }

  // The elements on the page that draw out of the hit test's sight: shown
  // with `pointer-events: none` themselves (`own`), or with a pseudo-element
  // that draws with it, in flow (`inflow`, inside the element's box) or
  // placed (`placed`, anywhere its own geometry puts it). Listed once per
  // page; boxes are read at sample time (#692).
  interface Painter {
    el: Element
    own: boolean
    inflow: boolean
    placed: boolean
  }
  let pagePainters: Array<Painter> | null = null
  const painters = (): Array<Painter> => {
    if (pagePainters !== null) return pagePainters
    const list: Array<Painter> = []
    for (const d of document.querySelectorAll("*")) {
      const cs = getComputedStyle(d)
      const own = cs.pointerEvents === "none" && elementShown(cs)
      const kinds = (["::before", "::after"] as const)
        .map((ps) => getComputedStyle(d, ps))
        .filter((pcs) => pcs.pointerEvents === "none" && pseudoDraws(pcs))
        .map((pcs) => pcs.position)
      const placed = kinds.some((k) => k === "absolute" || k === "fixed")
      const inflow = kinds.some((k) => k !== "absolute" && k !== "fixed")
      if (own || inflow || placed) list.push({ el: d, own, inflow, placed })
    }
    pagePainters = list
    return list
  }
  // Whether `d` is on the chain from `from` up to `owner`, the owner
  // included: what is read and the layers it is read through, which the hit
  // test sees or `chain` reads. Every other element is off it — the owner's
  // ancestors too, whose placed pseudo-elements can paint between the
  // owner's and the text in the context around the owner (#692).
  const onChain = (d: Element, owner: Element, from: Element): boolean =>
    d.contains(from) && owner.contains(d)

  // The boxes of the elements off the chain that draw unhit by their own box,
  // or by a pseudo-element in flow, whose box is theirs. Every one on the
  // page is handed over: the area is grown around a surface where it is
  // judged, so which of them meet it is decided there.
  const nearBoxesOf = (owner: Element, from: Element): Array<Rect> =>
    painters()
      .filter((p) => (p.own || p.inflow) && !onChain(p.el, owner, from))
      .map((p) => {
        const r = p.el.getBoundingClientRect()
        return { left: r.left, top: r.top, right: r.right, bottom: r.bottom }
      })

  // The placed pseudo-elements off the chain that draw unhit, read as any
  // painted pseudo-element is, for `reach` to place.
  const nearPseudosOf = (
    owner: Element,
    from: Element,
    area: DOMRect
  ): Array<RawPseudo> =>
    painters()
      .filter((p) => p.placed && !onChain(p.el, owner, from))
      .flatMap((p) =>
        paintedPseudos(p.el, area, from, {
          accept: (pcs) =>
            pcs.pointerEvents === "none" &&
            pseudoDraws(pcs) &&
            (pcs.position === "absolute" || pcs.position === "fixed"),
          nested: true,
        })
      )

  // Whether an element is in the top layer — a modal dialog, an open
  // popover, a fullscreen element — which always makes a stacking context,
  // whatever its styles say. A selector this browser does not know answers
  // nothing.
  const TOP_LAYER = [":modal", ":popover-open", ":fullscreen"]
  const inTopLayer = (e: Element): boolean =>
    TOP_LAYER.some((sel) => {
      try {
        return e.matches(sel)
      } catch {
        return false
      }
    })

  // `hit` is the hit list at the point read, where there is one: see
  // `OrderBox.hit`.
  const orderBoxOf = (e: Element, hit?: Array<Element>): OrderBox => {
    const c = getComputedStyle(e)
    const parent = e.parentElement
    return {
      position: c.position,
      zIndex: c.zIndex,
      parentDisplay:
        parent === null ? "block" : getComputedStyle(parent).display,
      contextProps: [
        ...contextPropsOf(c),
        ...(inTopLayer(e) ? ["top-layer: yes"] : []),
      ],
      pointerEvents: c.pointerEvents,
      visibility: c.visibility,
      canvas: e === document.documentElement || bodyOnCanvas(e),
      // Its own pseudo-elements too: they take its `pointer-events`, so no
      // hit list shows them either.
      draws:
        elementDraws(c) ||
        ["::before", "::after"].some((ps) =>
          pseudoDraws(getComputedStyle(e, ps))
        ),
      hit: hit === undefined || hit.includes(e),
    }
  }

  // The element read and its ancestors up to, not including, `owner`, or
  // null when `owner` is not one of them.
  function chainTo(
    from: Element,
    owner: Element,
    hit?: Array<Element>
  ): Array<OrderBox> | null {
    if (!owner.contains(from)) return null
    const chain: Array<OrderBox> = []
    for (let e: Element | null = from; e !== owner && e !== null;) {
      chain.push(orderBoxOf(e, hit))
      e = e.parentElement
    }
    return chain
  }

  // A pseudo-element paints as part of its originating element — under its
  // text or over it, depending on how it is positioned — and a hit test
  // reports it as that element. Each painted one is handed over with its
  // computed geometry and its containing block's box, its paint, and the
  // values that place it in the paint order against `from`, the element
  // read. `reach` and `paintOrder` (src/lib/contrast-pseudo.ts) decide
  // whether it reaches `area`, the box of what is read (#691), and on which
  // side of it it paints (#692).
  function paintedPseudos(
    el: Element,
    area: DOMRect,
    from: Element,
    opts: {
      accept?: (cs: CSSStyleDeclaration) => boolean
      nested?: boolean
      /** The hit list at the point read, for the chain's `hit`. */
      hit?: Array<Element>
    } = {}
  ): Array<RawPseudo> {
    const out: Array<RawPseudo> = []
    const ownerStyle = getComputedStyle(el)
    for (const pseudo of ["::before", "::after"] as const) {
      const cs = getComputedStyle(el, pseudo)
      // `pseudoPaints` tests `content` against `none`, never against an EMPTY
      // value: Chromium serialises `content: ""` as the two characters `""`,
      // quotes included — measured — so comparing against the empty string is
      // a test that can never pass. It would also be the wrong test if it did:
      // vapor-ui's `.vp-btn::before` is `content: ""` WITH a background, and
      // skipping on empty content would step over a layer that really paints.
      // What makes that one harmless is the opacity test: a declared
      // pseudo-element that paints nothing is not in the way. vapor-ui's
      // buttons carry `::before { background: …; opacity: 0 }` for a hover
      // wash, so without the hidden, opacity and background tests every
      // vapor-ui button reading was held for a layer that is not on screen.
      if (!(opts.accept ?? pseudoPaints)(cs)) continue
      out.push({
        position: cs.position,
        transform: cs.transform,
        translate: cs.translate,
        rotate: cs.rotate,
        scale: cs.scale,
        boxSizing: cs.boxSizing,
        top: cs.top,
        left: cs.left,
        width: cs.width,
        height: cs.height,
        marginTop: cs.marginTop,
        marginLeft: cs.marginLeft,
        paddingTop: cs.paddingTop,
        paddingRight: cs.paddingRight,
        paddingBottom: cs.paddingBottom,
        paddingLeft: cs.paddingLeft,
        borderTopWidth: cs.borderTopWidth,
        borderRightWidth: cs.borderRightWidth,
        borderBottomWidth: cs.borderBottomWidth,
        borderLeftWidth: cs.borderLeftWidth,
        borders: BORDER_SIDES.map((at) => ({
          style: cs.getPropertyValue(`border-${at}-style`),
          colour: readColour(cs.getPropertyValue(`border-${at}-color`)),
        })) as RawPseudo["borders"],
        boxShadow: cs.boxShadow,
        backdropFilter: cs.backdropFilter,
        containingBlock: containingBlockOf(el, cs.position === "fixed"),
        unsure: unsureFor(el, cs, opts.nested === true),
        area: {
          left: area.left,
          top: area.top,
          right: area.right,
          bottom: area.bottom,
        },
        which: pseudo === "::before" ? "before" : "after",
        content: cs.content,
        zIndex: cs.zIndex,
        paint: {
          ...readColour(cs.backgroundColor),
          // Its own `opacity` and its owner's chain: a pseudo-element is its
          // owner's child, faded with it.
          opacity: ownOpacity(cs) * opacityOf(el),
          ...imageOf(cs),
        },
        radii: radiiOf(cs),
        backgroundClip: cs.backgroundClip,
        clipPath: cs.clipPath,
        maskImage: cs.maskImage,
        mixBlendMode: cs.mixBlendMode,
        outline: {
          style: cs.outlineStyle,
          width: cs.outlineWidth,
          offset: cs.outlineOffset,
          colour: readColour(cs.outlineColor),
        },
        ownerBox: ownerBoxOf(el),
        ownerRadii: radiiOf(ownerStyle),
        ownerCornerShapes: cornerShapesOf(ownerStyle),
        ownerBackgroundClip: ownerStyle.backgroundClip,
        cornerShapes: cornerShapesOf(cs),
        owner: orderBoxOf(el),
        chain: chainTo(from, el, opts.hit),
        unhitPaint: opts.nested === true ? false : unhitPaintIn(el, from),
        nearBoxes: opts.nested === true ? [] : nearBoxesOf(el, from),
        nearPseudos: opts.nested === true ? [] : nearPseudosOf(el, from, area),
      })
    }
    return out
  }

  // Whether a `::before` or `::after` that `pseudoPaints` does not read still
  // draws: glyphs or an image by its `content` (with a border, a shadow or
  // an outline, or without), a backdrop filter over what is behind it, or a
  // border or an outline nothing of which shows.
  // Such a one is not read, but the hit test can meet it (#692).
  const pseudoDrawsUnread = (cs: CSSStyleDeclaration): boolean =>
    pseudoDraws(cs) && !pseudoPaints(cs)

  // Whether a `::before` or `::after` paints a background or draws without
  // one — glyphs, a border, a shadow, an outline, a backdrop filter. Past the
  // stack either can cover the line, and where it lands is all that is asked.
  const pseudoShows = (cs: CSSStyleDeclaration): boolean =>
    pseudoPaints(cs) ||
    pseudoDraws(cs) ||
    (cs.content !== "none" &&
      cs.content !== "normal" &&
      cs.borderImageSource !== "none")

  // Whether an element has such a `::before` or `::after` at all, asked
  // once per element: the walk below asks it of every ancestor of every
  // point read.
  const showsPseudo = new Map<Element, boolean>()
  const hasShownPseudo = (e: Element): boolean => {
    let known = showsPseudo.get(e)
    if (known === undefined) {
      known = ["::before", "::after"].some((ps) =>
        pseudoShows(getComputedStyle(e, ps))
      )
      showsPseudo.set(e, known)
    }
    return known
  }

  // The pseudo-elements that paint or draw, of every ancestor of `from`,
  // from `start` up to the root, whose own layer is not among `walked` — the
  // elements a stack was read from — nor in front of `from` in `hit`, which
  // `aheadOf` hands over. One past the opaque layer a stack stopped at is
  // never read, and one that takes no pointer events is in no hit list at
  // all, yet either can paint or draw over the line. Whether it reaches the line, or paints under
  // `stopped` — the opaque layer the stack stopped at, if it did — is
  // `pseudoEffect`'s to say, so each one's chain runs from `stopped`, and
  // that layer's box goes with them.
  function pastOf(
    from: Element,
    start: Element | null,
    walked: Array<Element>,
    hit: Array<Element>,
    index: number,
    area: DOMRect,
    stopped: Element | null
  ): { past?: Array<RawPseudo>; stop?: StopBox } {
    const ahead = new Set(hit.slice(0, index))
    const read = new Set(walked)
    const past: Array<RawPseudo> = []
    const owners: Array<{ owner: Element; position: string }> = []
    for (let up = start; up !== null; up = up.parentElement) {
      if (ahead.has(up) || !hasShownPseudo(up)) continue
      // A layer the stack read had its painting pseudo-elements read with it;
      // one that only draws — glyphs, a backdrop filter — was not, and can
      // cover the line all the same, so it goes here too.
      const accept = read.has(up)
        ? (cs: CSSStyleDeclaration) => pseudoShows(cs) && !pseudoPaints(cs)
        : pseudoShows
      // Where it lands and its paint order are all that is asked of it, so
      // the unhit paint around it is not read (`nested`).
      const found = paintedPseudos(up, area, stopped ?? from, {
        accept,
        nested: true,
      })
      for (const p of found) owners.push({ owner: up, position: p.position })
      past.push(...found)
    }
    if (past.length === 0) return {}
    return stopped === null
      ? { past }
      : { past, stop: stopBoxOf(stopped, owners) }
  }

  // The element a box whose parent is `parent` is placed in: `parent` for
  // one in flow, `relative` or `sticky`; for an `absolute` or `fixed` one the
  // nearest element from `parent` up that places it, or null for the
  // initial containing block or the viewport. `containingBlockOf` walks the
  // same way.
  const placerOf = (parent: Element, position: string): Element | null => {
    const fixed = position === "fixed"
    if (!fixed && position !== "absolute") return parent
    return placingAncestor(parent, fixed, true)
  }

  // Whether an element clips its descendants' paint to its padding box:
  // `contain: paint`, `strict` or `content`, or a `content-visibility` other
  // than `visible`.
  const containsPaint = (c: CSSStyleDeclaration): boolean =>
    c.contentVisibility !== "visible" ||
    /\b(paint|strict|content)\b/.test(c.contain)

  // Whether an element places its descendants' `absolute` and `fixed` boxes
  // by containment: paint containment, or `contain: layout`.
  const placesByContainment = (c: CSSStyleDeclaration): boolean =>
    containsPaint(c) || /\blayout\b/.test(c.contain)

  // Whether a clip on `e` cuts a box placed in `box`. An overflow clip cuts
  // what is placed, box by box, in the element or inside it: the walk goes
  // up each box's own containing block, and the clip cuts only if it meets
  // `e` before leaving it. The root's clip, and the `body`'s it passes to the
  // viewport, cut everything.
  const cutsIn = (e: Element, box: Element | null): boolean => {
    if (e === document.documentElement) return true
    if (
      e === document.body &&
      getComputedStyle(document.documentElement).overflow === "visible"
    ) {
      return true
    }
    let at = box
    while (at !== null) {
      if (at === e) return true
      if (!e.contains(at) || at.parentElement === null) return false
      at = placerOf(at.parentElement, getComputedStyle(at).position)
    }
    return false
  }

  // Whether an element cuts its own paint and its descendants' by a shape
  // its box does not say: a `clip-path`, a mask or a mask border, or the
  // legacy `clip`, which cuts an absolute or fixed box to a rectangle.
  const cutsByShape = (c: CSSStyleDeclaration): boolean =>
    c.clipPath !== "none" ||
    c.maskImage !== "none" ||
    // Read by name: a property this browser does not know reads as "".
    !["", "none"].includes(c.getPropertyValue("mask-border-source")) ||
    !["", "none"].includes(
      c.getPropertyValue("-webkit-mask-box-image-source")
    ) ||
    ((c.position === "absolute" || c.position === "fixed") && c.clip !== "auto")

  // Whether an element turns, skews or scales what it paints, which leaves
  // its rect, and every rect inside it, a box round a shape that is not
  // that box, or a radius and a border read in other units than the rect's.
  // A translation only moves it, which the rect keeps up with — unless a
  // perspective above turns a move in depth into a scale. A motion path
  // turns it without a `transform`, and `zoom` scales it.
  const bendsBox = (c: CSSStyleDeclaration): boolean => {
    const t = c.transform
    const moved =
      t === "none" ||
      /^matrix\(1, 0, 0, 1, [^,]+, [^,]+\)$/.test(t) ||
      /^matrix3d\(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, [^,]+, [^,]+, [^,]+, 1\)$/.test(
        t
      )
    return (
      !moved ||
      c.rotate !== "none" ||
      c.scale !== "none" ||
      c.perspective !== "none" ||
      !["", "none"].includes(c.getPropertyValue("offset-path")) ||
      !["", "1", "normal"].includes(c.getPropertyValue("zoom"))
    )
  }

  // How an element cuts what its descendants paint short, if it does: to
  // its padding box (`overflow`, `contain: paint`), or by a shape its box
  // does not say (`clip-path`, a mask), one entry for each.
  const clipsOf = (e: Element): Array<{ cut: ClipBox; scoped: boolean }> => {
    const c = getComputedStyle(e)
    const shaped = cutsByShape(c)
    const contained = containsPaint(c)
    const overflows = c.overflowX !== "visible" || c.overflowY !== "visible"
    const cut = (isShaped: boolean): ClipBox => ({
      box: ownerBoxOf(e),
      borders: [
        c.borderTopWidth,
        c.borderRightWidth,
        c.borderBottomWidth,
        c.borderLeftWidth,
      ],
      radii: radiiOf(c),
      cornerShapes: cornerShapesOf(c),
      shaped: isShaped,
    })
    // A shape or paint containment cuts whatever is inside the element,
    // wherever it is placed; an overflow clip only what is placed in it. An
    // element may do both, and each is weighed on its own.
    const out: Array<{ cut: ClipBox; scoped: boolean }> = []
    if (shaped || contained) out.push({ cut: cut(shaped), scoped: true })
    if (overflows) out.push({ cut: cut(false), scoped: false })
    return out
  }

  // What the background of the layer a stack stopped at covers. A clip on
  // one of its ancestors that cuts the layer short hides a pseudo-element
  // under the layer only where it cuts that pseudo-element too, so every
  // clip that cuts the layer and leaves one of `owners`' pseudo-elements
  // whole is handed over.
  const stopBoxOf = (
    e: Element,
    owners: Array<{ owner: Element; position: string }>
  ): StopBox => {
    const c = getComputedStyle(e)
    const layerIn =
      e.parentElement === null ? null : placerOf(e.parentElement, c.position)
    const pseudosIn = owners.map(({ owner, position }) =>
      placerOf(owner, position)
    )
    const clips: Array<ClipBox> = []
    for (let up = e.parentElement; up !== null; up = up.parentElement) {
      for (const clip of clipsOf(up)) {
        // A scoped clip cuts the layer, inside it, and a pseudo-element only
        // when its owner is `up` or inside it.
        const cutsLayer = clip.scoped || cutsIn(up, layerIn)
        const leaves = clip.scoped
          ? owners.some(({ owner }) => owner !== up && !up.contains(owner))
          : pseudosIn.some((box) => !cutsIn(up, box))
        if (cutsLayer && leaves) clips.push(clip.cut)
      }
    }
    // The layer's own shape cut — a legacy `clip` or a mask border, besides
    // the `clip-path` and mask `underStop` reads — cuts its background and
    // never a pseudo-element of an ancestor. And a turn, a skew or a scale
    // on the layer or above it leaves every rect here a box round some other
    // shape. Either way its box does not say what of its background shows:
    // handed over as a shaped clip, as `clip-path` is.
    let bent = false
    for (let up: Element | null = e; up !== null; up = up.parentElement) {
      if (bendsBox(getComputedStyle(up))) {
        bent = true
        break
      }
    }
    // An inline box broken over lines paints its background fragment by
    // fragment, and its rect is the box round all of them.
    const broken = e.getClientRects().length > 1
    // A pseudo-element of the layer itself, when the layer is a stacking
    // context, paints over its background even in its negative layer: "under"
    // there is still above the colour the stack read. Not weighed, held.
    const own = owners.some(({ owner }) => owner === e)
    if (cutsByShape(c) || bent || broken || own) {
      clips.push({
        box: ownerBoxOf(e),
        borders: ["0px", "0px", "0px", "0px"],
        radii: ["0px", "0px", "0px", "0px"],
        cornerShapes: ["round", "round", "round", "round"],
        shaped: true,
      })
    }
    return {
      box: ownerBoxOf(e),
      borders: [
        c.borderTopWidth,
        c.borderRightWidth,
        c.borderBottomWidth,
        c.borderLeftWidth,
      ],
      radii: radiiOf(c),
      cornerShapes: cornerShapesOf(c),
      backgroundClip: c.backgroundClip,
      clipPath: c.clipPath,
      maskImage: c.maskImage,
      canvas: e === document.documentElement || bodyOnCanvas(e),
      clips,
    }
  }

  // As a layer's optional fields: absent, not empty, when nothing is painted —
  // the shape `imageOf` gives an element with no image.
  const pseudosOf = (
    el: Element,
    area: DOMRect,
    from: Element,
    hit: Array<Element>
  ): { pseudos?: Array<RawPseudo>; unreadPseudo?: true } => {
    const pseudos = paintedPseudos(el, area, from, { hit })
    const unread = (["::before", "::after"] as const).some((ps) =>
      pseudoDrawsUnread(getComputedStyle(el, ps))
    )
    return {
      ...(pseudos.length === 0 ? {} : { pseudos }),
      ...(unread ? { unreadPseudo: true as const } : {}),
    }
  }

  // The ancestors of `from` that a hit list puts in front of it, each as the
  // index of the same element in the stack read from `start` of that list,
  // or -1 where the stack stops before it. An ancestor is in front of its
  // descendant by a pseudo-element of its own drawn over it, or by its own
  // background over a descendant with a negative `z-index`. These are not
  // called an `overlay` here: `pseudoEffect` lets the first through when that
  // pseudo-element is judged to paint over the area whole, whether it is then
  // composed or held, and calls anything else an `overlay` (#692).
  const aheadOf = (
    hit: Array<Element>,
    end: number,
    from: Element,
    start: number,
    depth: number
  ): Array<number> =>
    hit
      .slice(0, end)
      .filter((front) => front !== from && front.contains(from))
      .map((front) => {
        const at = hit.indexOf(front, start)
        return at === -1 || at - start >= depth ? -1 : at - start
      })

  // `again` for the layer hit at `at`, when the same element is hit again
  // further down — see `RawLayer.again`. Absent otherwise.
  const againOf = (hit: Array<Element>, at: number): { again?: true } =>
    hit.indexOf(hit[at], at + 1) === -1 ? {} : { again: true }

  // Whether an element is the containing block of a FIXED descendant, by the
  // rules this walk models: a transform of any kind or a filter. An ABSOLUTE
  // descendant is captured by those and by any `position` but `static`. With
  // none of them above it, a fixed box belongs to the viewport. These are the
  // rules the #402 survey released 103 rows with and got none wrong.
  //
  // A containing block found one ancestor too near is as wrong as one too far
  // — either moves the origin, and a box that covers the line read can come
  // out beside it. So the rarer ways to capture a box are not added here as more
  // stops; `unsureOf` lists them, and they hold the reading instead.
  const capturesFixed = (c: CSSStyleDeclaration): boolean =>
    c.transform !== "none" ||
    c.translate !== "none" ||
    c.rotate !== "none" ||
    c.scale !== "none" ||
    c.filter !== "none"

  // The properties on an element that leave a positioned box below it a
  // guess, as `name: value`: the ones that can capture or move it under a rule
  // the walk above does not model, and `zoom`. A preview that sets one has
  // the readings under it held, not guessed at.
  const unsureOf = (c: CSSStyleDeclaration): Array<string> =>
    [
      ["will-change", c.willChange, "auto"],
      ["contain", c.contain, "none"],
      ["container-type", c.containerType, "normal"],
      ["content-visibility", c.contentVisibility, "visible"],
      ["backdrop-filter", c.backdropFilter, "none"],
      ["perspective", c.perspective, "none"],
      ["transform-style", c.transformStyle, "flat"],
      ["offset-path", c.offsetPath, "none"],
      // Not a capture but a change of units: a zoomed box's rect is read in
      // zoomed pixels and a pseudo-element's own lengths may not be.
      ["zoom", c.zoom, "1"],
      // Over-constrained, a box gives way on its inline-end side: `right` in
      // left-to-right horizontal text, but `left` in right-to-left text, and
      // another axis altogether in vertical text. The box is placed from
      // `left` and `top`, so only the first is certain.
      ["direction", c.direction, "ltr"],
      ["writing-mode", c.writingMode, "horizontal-tb"],
    ]
      .filter(([, value, initial]) => value !== initial)
      .map(([name, value]) => `${name}: ${value}`)

  // What leaves a pseudo-element of `el`'s box, or where it paints, a guess.
  // Read over the whole chain, not only up to the containing block: one of
  // these above it could still be what really captures the box. The
  // pseudo-element's own count too — a motion path moves it while its
  // `transform` still reads `none` — and so do any paint of its own that
  // reaches past its box, a legacy `clip` that paints only part of it, a grid
  // placement, which makes a grid area its
  // containing block, and self-alignment or anchor positioning, which move it
  // past what `left` and `top` say.
  //
  // `placeOnly` asks only where the box lies, not what it paints there (the
  // placed pseudo-elements of `nearPseudosOf`): its own `backdrop-filter`
  // then counts for nothing — it filters what is behind inside the box and
  // makes a containing block only for descendants a pseudo-element has none
  // of. An ancestor's still does.
  //
  // Its own shadows and outline are not here at all: `reach` works out where
  // they paint from the record (#702).
  function unsureFor(
    el: Element,
    pseudo: CSSStyleDeclaration,
    placeOnly = false
  ): Array<string> {
    const unsure = unsureOf(pseudo).filter(
      (u) => !placeOnly || !u.startsWith("backdrop-filter:")
    )
    for (const [name, value, initial] of [
      // Paint that reaches past the box where it is not worked out.
      ["filter", pseudo.filter, "none"],
      ["border-image-source", pseudo.borderImageSource, "none"],
      // A copy of the whole box painted beside it. Read by name: the
      // prefixed property has no camel-case field to rely on.
      [
        "-webkit-box-reflect",
        pseudo.getPropertyValue("-webkit-box-reflect"),
        "none",
      ],
      // A grid placement makes the box's containing block one grid area of a
      // grid container, not its padding box, while `left` and `top` still
      // read as offsets from that area.
      ["grid-column-start", pseudo.gridColumnStart, "auto"],
      ["grid-column-end", pseudo.gridColumnEnd, "auto"],
      ["grid-row-start", pseudo.gridRowStart, "auto"],
      ["grid-row-end", pseudo.gridRowEnd, "auto"],
      // Self-alignment and anchor positioning move an absolute box while its
      // computed `left` and `top` still read the offsets as written.
      ["justify-self", pseudo.justifySelf, "auto"],
      ["align-self", pseudo.alignSelf, "auto"],
      ["position-area", pseudo.positionArea, "none"],
      // The legacy `clip` cuts an absolute or fixed box to a rectangle, so
      // what the box covers is not what it paints.
      ["clip", pseudo.clip, "auto"],
    ]) {
      // An empty value is a property this browser does not know, so it
      // cannot be moving anything.
      if (value !== initial && value !== "") {
        unsure.push(`${name}: ${value}`)
      }
    }
    for (let up: Element | null = el; up !== null; up = up.parentElement) {
      unsure.push(...unsureOf(getComputedStyle(up)))
    }
    return unsure
  }

  // The nearest element from `start` up that places an `absolute` box, or a
  // `fixed` one when `fixed`, or null when none does. With `containment`,
  // paint and layout containment place them too; `containingBlockOf` leaves
  // those to `unsureOf`, which holds what is placed under them.
  function placingAncestor(
    start: Element,
    fixed: boolean,
    containment = false
  ): Element | null {
    let cb: Element | null = start
    while (cb !== null) {
      const c = getComputedStyle(cb)
      if (
        capturesFixed(c) ||
        (containment && placesByContainment(c)) ||
        (!fixed && c.position !== "static")
      )
        break
      cb = cb.parentElement
    }
    return cb
  }

  // The box a positioned pseudo-element of `el` is placed in: the padding box
  // of the nearest ancestor that captures it — `el` itself first, since the
  // pseudo-element is its child — or, with none, the viewport for a fixed one
  // and the document's origin for an absolute one. Read at sample time, as the
  // overlay candidates' rects are: the page scrolls between samples.
  function containingBlockOf(
    el: Element,
    fixed: boolean
  ): RawPseudo["containingBlock"] {
    const cb = placingAncestor(el, fixed)
    if (cb === null) {
      const origin = fixed
        ? { left: 0, top: 0 }
        : { left: -window.scrollX, top: -window.scrollY }
      return { ...origin, display: "block", transforms: [] }
    }
    const c = getComputedStyle(cb)
    const r = cb.getBoundingClientRect()
    // A transform anywhere from the containing block up changes the units its
    // rect is in. Listed for `reach`, which lets a translation through.
    const transforms: Array<string> = []
    for (let up: Element | null = cb; up !== null; up = up.parentElement) {
      const u = getComputedStyle(up)
      for (const v of [u.transform, u.rotate, u.scale]) {
        if (v !== "none") transforms.push(v)
      }
    }
    // An absolute box inside a scroll container scrolls with its content, so
    // the origin moves up and left by however far the container has scrolled.
    // Not for the document's own scroller: its scroll offsets are the
    // viewport's, which its rect has already moved by — taking them off again
    // would lift the box by a whole scroll and could put it clear of a line
    // it covers.
    const ownScroller = cb === document.scrollingElement ? null : cb
    return {
      left:
        r.left +
        Number.parseFloat(c.borderLeftWidth) -
        (ownScroller?.scrollLeft ?? 0),
      top:
        r.top +
        Number.parseFloat(c.borderTopWidth) -
        (ownScroller?.scrollTop ?? 0),
      display: c.display,
      transforms,
    }
  }

  /**
   * Blockers that come from the element's own painting, not from what is
   * behind it.
   *
   * Both make `backgroundColor` and `color` describe something other than the
   * pixels: a `filter` transforms them on the way to the screen (toss hovers
   * every button with `brightness(0.96)`, which a computed-style read cannot
   * see at all), and an inset `box-shadow` paints over the background inside
   * the box (`inset 0 0 0 999px <overlay>` replaces the surface outright).
   */
  function paintBlockers(
    cs: CSSStyleDeclaration,
    rect: DOMRect | null
  ): Array<Blocker> {
    const out: Array<Blocker> = []
    if (cs.filter !== "none") out.push("filter")
    if (insetShadowCoversBox(cs, rect)) out.push("inset-shadow")
    return out
  }

  /**
   * An inset shadow WIDE enough to stand in for the background colour.
   *
   * `inset 0 0 0 999px <overlay>` fills the whole box, which is how toss
   * paints a pressed button — `background-color` then describes a surface
   * nobody sees. But `inset 0 0 0 1px` is the ordinary way to draw a hairline
   * border and covers nothing, and treating the two alike held 352 readings
   * on the catalogue. So the spread is read and compared against the box: a
   * shadow reaching half the shorter side has covered the sample point at the
   * centre.
   */
  function insetShadowCoversBox(
    cs: CSSStyleDeclaration,
    rect: DOMRect | null
  ): boolean {
    const shadow = cs.boxShadow
    if (shadow === "none" || !shadow.includes("inset")) return false
    if (rect === null) return true
    const reach = Math.min(rect.width, rect.height) / 2
    // Computed form is `<color> <x> <y> <blur> <spread> inset`, comma
    // separated. Only the spread decides how far in it paints.
    for (const part of shadow.split(/,(?![^(]*\))/)) {
      if (!part.includes("inset")) continue
      const lengths = [...part.matchAll(/(-?[\d.]+)px/g)].map((m) =>
        Number.parseFloat(m[1])
      )
      const spread = lengths.at(3)
      if (spread === undefined || spread >= reach) return true
    }
    return false
  }

  /**
   * The painted layers BEHIND a point, topmost first, and what blocks reading
   * them.
   *
   * `from` is the element the colour belongs to, and the walk starts there
   * rather than at the top of the hit list. Anything in front of it is covering
   * it, not backing it: socar's demo snackbar sits over a price label, and
   * taking the hit list from the top made the snackbar's fill — the same dark
   * navy as the label's text — its background, reporting 1.00:1 for a label
   * that is simply hidden. A covered reading is held, not scored, because the
   * text is not on screen to be read at all. An ancestor in front is the one
   * exception, handed over as `ahead` instead: see `aheadOf`.
   */
  function backdropAt(
    x: number,
    y: number,
    from: Element,
    /** The box of what is read at (x, y), for the pseudo-elements' test. */
    area: DOMRect
  ): {
    stack: Array<RawLayer>
    blockers: Set<Blocker>
    /** See `RawTextLine.ahead`. */
    ahead: Array<number>
    /** See `RawTextLine.past`. */
    past?: Array<RawPseudo>
    /** See `RawTextLine.stop`. */
    stop?: StopBox
    /** Nothing to read here: the point does not reach `from` at all. */
    occluded: boolean
  } {
    const blockers = new Set<Blocker>()
    const stack: Array<RawLayer> = []
    let stopped: Element | null = null
    if (coveredByOverlay(x, y, from)) blockers.add("overlay")
    const hit = document.elementsFromPoint(x, y)
    const index = hit.indexOf(from)
    // Not in its own hit list: covered by something opaque, or inside a
    // `pointer-events: none` subtree. Such a point is dropped rather than held
    // — a hold says "measured, verdict withheld", and this was never on screen
    // to measure. Counting it would also double-count, since an empty stack
    // reads as `root-transparent` too.
    if (index === -1) return { stack, blockers, ahead: [], occluded: true }
    // Something IS in front, but `from` is still reachable, so the cover is
    // translucent or only partial. That is a held reading, not a dropped one.
    // A descendant of `from` in front of it is part of it, not a cover. An
    // ancestor in front is handed over as `ahead` instead, for `pseudoEffect`
    // to call an `overlay` or not: see `aheadOf`.
    const covers = hit
      .slice(0, index)
      .some((front) => !from.contains(front) && !front.contains(from))
    if (covers) blockers.add("overlay")
    for (const [at, el] of hit.entries()) {
      if (at < index) continue
      const cs = getComputedStyle(el)
      for (const b of paintBlockers(cs, el.getBoundingClientRect())) {
        blockers.add(b)
      }
      const colour = readColour(cs.backgroundColor)
      const layer: RawLayer = {
        ...colour,
        opacity: opacityOf(el),
        ...imageOf(cs),
        ...pseudosOf(el, area, from, hit),
        ...againOf(hit, at),
      }
      stack.push(layer)
      // Nothing below an opaque layer contributes. The opacity test matters as
      // much as the colour's: an opaque paint inside a faded subtree still lets
      // what is behind it through.
      if (isOpaque(colour) && layer.opacity >= 1) {
        stopped = el
        break
      }
    }
    const ahead = aheadOf(hit, index, from, index, stack.length)
    // `from` is the stack's first layer, so the walk starts at its parent.
    const walked = hit.slice(index, index + stack.length)
    return {
      stack,
      blockers,
      ahead,
      ...pastOf(from, from.parentElement, walked, hit, index, area, stopped),
      occluded: false,
    }
  }

  // One read point as a line for the judge. `ahead` is absent, not empty,
  // when nothing is ahead: the shape a line had before #692.
  const lineOf = (read: ReturnType<typeof backdropAt>): RawTextLine => ({
    stack: read.stack,
    blockers: [...read.blockers],
    ...(read.ahead.length > 0 ? { ahead: read.ahead } : {}),
    ...(read.past === undefined ? {} : { past: read.past }),
    ...(read.stop === undefined ? {} : { stop: read.stop }),
  })

  // `elementsFromPoint` needs the point to be in the viewport, and a preview is
  // several screens tall. Scrolling only when the element is actually outside
  // keeps the common case — a run of siblings already on screen — from paying
  // for a scroll and a forced layout each.
  const bringIntoView = (el: Element): void => {
    const r = el.getBoundingClientRect()
    // The test is "fully inside", not "not fully outside". An element STRADDLING
    // the bottom edge passes the looser test, and then its centre — the point
    // every sample is taken at — is off-screen, `elementsFromPoint` returns an
    // empty list and the reading comes back as a `root-transparent` hold.
    // Measured: two of samsung's list rows held for exactly that reason.
    if (r.top < 0 || r.bottom > window.innerHeight) {
      // `instant`, never the default `auto`. `auto` follows the document's
      // `scroll-behavior`, and under `smooth` the scroll becomes an animation
      // this synchronous pass never yields to: every rect read after it is the
      // pre-scroll one, and each element below the first screen drops out as
      // off-viewport. Neither the reduced-motion reset previews carry nor the
      // sweep's `NO_TRANSITION` reaches this path — both only touch
      // `animation` and `transition`. It is an option here and not an injected
      // `scroll-behavior: auto !important`, which a preview's own `!important`
      // could outrank. The self-check's smooth-scroll pass holds this (#490).
      el.scrollIntoView({ block: "center", behavior: "instant" })
    }
  }

  // Even after scrolling, a run taller than the viewport keeps line boxes
  // outside it. Sampling those would read an empty stack rather than a colour.
  const inViewport = (x: number, y: number): boolean =>
    x >= 0 && y >= 0 && x <= window.innerWidth && y <= window.innerHeight

  const text: Array<CollectedText> = []
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  while (walker.nextNode() !== null) {
    const node = walker.currentNode
    const raw = node.nodeValue ?? ""
    if (raw.trim() === "") continue
    const parent = node.parentElement
    if (parent === null) continue
    const cs = getComputedStyle(parent)
    if (cs.visibility === "hidden" || cs.display === "none") continue
    if (opacityOf(parent) === 0) continue
    // WCAG 2.x SC 1.4.3 exempts text that is part of an inactive user
    // interface component, and a preview demonstrates disabled states on
    // purpose. Without this, samsung's faded `disabled` button reports 1.26:1
    // and reads as the worst defect in the catalogue.
    if (parent.closest(":disabled, [aria-disabled='true']") !== null) continue

    const range = document.createRange()
    range.selectNodeContents(node)
    // Scrolled into view BEFORE the rects are read: outside the viewport
    // `elementsFromPoint` returns an empty list, and a preview is several
    // screens tall, so skipping this would leave most of the document with no
    // backdrop at all. The viewport is not grown to the document's height
    // instead, because that changes what `vh` and `@media (min-height)` resolve
    // to and would measure a rendering the catalogue never serves.
    bringIntoView(parent)
    // A rect of a pixel or less is the `.sr-only` clip pattern, which is text
    // for a screen reader rather than something a sighted reader contrasts.
    const rects = [...range.getClientRects()].filter(
      (r) => r.width > 1 && r.height > 1
    )
    range.detach()
    if (rects.length === 0) continue

    const blockers = new Set<Blocker>()
    // Gradient text: the glyphs are painted from a background image, so their
    // colour is not `color` and varies along the run.
    if (cs.backgroundClip === "text" || cs.webkitTextFillColor !== cs.color) {
      blockers.add("text-fill")
    }
    for (const b of paintBlockers(cs, parent.getBoundingClientRect())) {
      blockers.add(b)
    }

    // Each line box can sit on a different backdrop, so a run that crosses a
    // light band and a dark one is judged by its weakest line rather than
    // averaged. Every line box is carried across and `evaluateText` judges the
    // run by composed contrast, from each line's range of possible backdrops.
    // Choosing here is not possible: the only thing a cheap in-page comparison
    // has is the raw channels, and black on #ff0000 (5.25:1) and black on
    // #0000ff (2.44:1) have the same channel sum — the failing line would be
    // discarded whenever the passing one came first.
    //
    // Each line keeps its OWN blockers rather than adding them to the node's
    // set. Merging them was the defect: an overlay over a line the verdict
    // cannot rest on would hold a verdict the other lines support, which hides
    // a failure instead of reporting it — the exact outcome `evaluateText`'s
    // comment says it avoids.
    const lines: Array<RawTextLine> = []
    for (const r of rects) {
      const px = r.left + r.width / 2
      const py = r.top + r.height / 2
      if (!inViewport(px, py)) continue
      const read = backdropAt(px, py, parent, r)
      if (read.occluded) continue
      lines.push(lineOf(read))
    }
    if (lines.length === 0) continue

    text.push({
      path: pathOf(parent),
      text: raw.trim(),
      fontSizePx: Number.parseFloat(cs.fontSize),
      fontWeight: Number.parseFloat(cs.fontWeight) || 400,
      fg: { ...readColour(cs.color), opacity: opacityOf(parent) },
      lines,
      blockers: [...blockers],
    })
  }

  // ---- Form-control text (#400) ----------------------------------------------
  //
  // A placeholder, a typed value and a closed select's option are on screen as
  // text the walker above does not measure — the first two are not text nodes,
  // and an option's text node has no client rects, so it is dropped — and
  // the placeholder is the one text designers make faint on purpose. Every
  // candidate is read raw; which text is showing, and in which style, is
  // decided by `controlTextSample` (src/lib/contrast.ts), because a decision
  // made in here could not be reached by a test.
  //
  // The same exclusions as the text pass: hidden, at opacity 0, inactive
  // (SC 1.4.3 exempts a disabled control's text), or clipped to the `.sr-only`
  // pixel. `readonly` is not excluded — its text is on screen to be read.
  const controls: Array<RawControl> = []
  for (const el of document.querySelectorAll("input, textarea, select")) {
    const cs = getComputedStyle(el)
    if (cs.visibility === "hidden" || cs.display === "none") continue
    if (opacityOf(el) === 0) continue
    if (el.closest(":disabled, [aria-disabled='true']") !== null) continue
    bringIntoView(el)
    const rect = el.getBoundingClientRect()
    if (rect.width <= 1 || rect.height <= 1) continue
    const cx = rect.left + rect.width / 2
    const cy = rect.top + rect.height / 2
    if (!inViewport(cx, cy)) continue
    // Starting at the control itself: its own background is the first layer
    // behind its text, exactly as a text node's parent is in the text pass.
    const read = backdropAt(cx, cy, el, rect)
    if (read.occluded) continue

    const shownOption = (s: HTMLSelectElement | null): string => {
      const option = s?.selectedOptions[0]
      return option === undefined ? "" : option.label || option.text
    }
    const ph = getComputedStyle(el, "::placeholder")
    const placeholderOpacity = (s: CSSStyleDeclaration): number => {
      const raw = Number.parseFloat(s.opacity)
      return Number.isFinite(raw) ? raw : 1
    }
    const styleOf = (s: CSSStyleDeclaration, opacity: number) => ({
      fg: { ...readColour(s.color), opacity },
      fontSizePx: Number.parseFloat(s.fontSize),
      fontWeight: Number.parseFloat(s.fontWeight) || 400,
      textFill:
        s.backgroundClip === "text" || s.webkitTextFillColor !== s.color,
    })
    const field = el as HTMLInputElement | HTMLTextAreaElement
    const select = el instanceof HTMLSelectElement ? el : null
    controls.push({
      path: pathOf(el),
      tag: el.localName,
      type: el instanceof HTMLInputElement ? el.type.toLowerCase() : "",
      value: select === null ? field.value : "",
      placeholder: select === null ? field.placeholder : "",
      placeholderShown: el.matches(":placeholder-shown"),
      // What a closed select shows: the option's `label` attribute when it is
      // non-empty, otherwise its text. `label` alone is not that — it returns
      // the attribute as written, so `label=""` reads as nothing while the
      // option's text is on screen; `text` alone ignores the attribute.
      selectedText: shownOption(select),
      listbox: select !== null && (select.multiple || select.size > 1),
      own: styleOf(cs, opacityOf(el)),
      // The pseudo-element's own `opacity` multiplies in: a browser may fade
      // a placeholder that way rather than through its colour. Tested for a
      // number, not for truthiness, for the reason `opacityOf` gives — `0` is
      // the floating-label idiom, and `|| 1` would make it opaque.
      placeholderStyle: styleOf(ph, opacityOf(el) * placeholderOpacity(ph)),
      lines: [lineOf(read)],
      blockers: paintBlockers(cs, rect),
    })
  }

  // ---- Non-text surfaces (WCAG 2.x SC 1.4.11) --------------------------------
  //
  // The obvious selector — interactive elements and their descendants — is the
  // wrong one HERE. This catalogue's previews are deliberately non-semantic
  // mockups: samsung's toggle is `<span class="switch" aria-hidden="true">`
  // with no role at all (the `role="switch"` it used to carry was removed so a
  // `role="img"` mockup would not hold phantom focus targets), and #370 turned
  // yeogi's map buttons into spans for the same reason. An interactive selector
  // would find the toggle in the pre-fix oracle and nothing in the shipped
  // catalogue — passing its own test while measuring none of the real files.
  //
  // So every painted surface is measured and the noise is absorbed by the
  // three-value verdict: a false positive costs a reader one line, a false
  // negative costs the survey its point.
  //
  // That trade survives the gate `--check-baseline` added. The shape heuristic
  // still picks up decoration alongside the real components, and none of it is
  // filtered out — those readings are counted into the recorded baseline as
  // they stand, and what blocks is whether the COUNT moved, never a reading's
  // own verdict. Which is why no exclusion rule was written for them: a filter
  // here would have to decide what is a component, and deciding it wrongly
  // removes a real failure from a gate rather than a line from a report.
  const nonText: Array<CollectedNonText> = []
  const viewportArea = window.innerWidth * window.innerHeight
  const SIDES = ["Top", "Right", "Bottom", "Left"] as const
  const TABLE_BOXES = [
    "table",
    "thead",
    "tbody",
    "tfoot",
    "tr",
    "td",
    "th",
    "caption",
    "colgroup",
    "col",
  ]
  for (const el of document.querySelectorAll("*")) {
    const cs = getComputedStyle(el)
    if (cs.visibility === "hidden" || cs.display === "none") continue
    if (opacityOf(el) === 0) continue
    // SC 1.4.11 exempts inactive components, as 1.4.3 does for their text.
    if (el.closest(":disabled, [aria-disabled='true']") !== null) continue
    // A table's own boxes are a data structure, not components or graphics:
    // a cell's surface differing from the page is how a table is read, and
    // empty cells slip past the "owns text" test above. Only those boxes are
    // excluded — `closest("table")` also removed the real controls inside one,
    // and class101's admin table holds four live checkbox inputs that have no
    // text node for the text pass to reach them through.
    if (TABLE_BOXES.includes(el.localName)) continue
    // Text inside it already answers for it under SC 1.4.3, and a control
    // identified by its own label needs no separate boundary.
    //
    // `textContent`, not the direct child nodes: a label is usually wrapped.
    // `<button class="chip"><span class="chip-label">전체</span></button>` is
    // the ordinary shape in this catalogue and its direct children are one
    // element and no text, so a direct-child test let every such button
    // through as a non-text surface — measured, 128 of 446 collected surfaces
    // across eight slugs carried a label this way. The child-count cut above
    // is what keeps this from swallowing whole cards.
    if (el.textContent.trim() !== "") continue

    const rect = el.getBoundingClientRect()
    if (rect.width < 2 || rect.height < 2) continue
    // A card, a list row, a table cell and a bottom bar are layout, not
    // components or graphics, and their surfaces differ from what is behind
    // them by design. Measured against the samsung fixture with only an area
    // cut at 5%, they were most of what came back and every one of them was a
    // false positive.
    //
    // Two conditions, because these previews give their surfaces no reliable
    // markup to ask instead: a control is SMALL and holds almost nothing. At 1%
    // of the viewport a 38x22 toggle and a 20x20 radio are far under and a list
    // row is over; the child count then drops the containers that are small
    // anyway. Both are survey settings to be re-read against the results, not
    // thresholds anyone has calibrated — the point is a signal a reader can
    // still see.
    if (rect.width * rect.height > viewportArea * 0.01) continue
    if (el.children.length > 2) continue

    const paintsColour = !isTransparent(cs.backgroundColor)
    // A border only draws a boundary where it has width. Computed style still
    // reports a colour for a zero-width border, so the width decides.
    let border: RawColor | null = null
    for (const side of SIDES) {
      const width = Number.parseFloat(cs[`border${side}Width`])
      const colour = cs[`border${side}Color`]
      if (width >= 1 && !isTransparent(colour)) {
        border = { ...readColour(colour), opacity: opacityOf(el) }
        break
      }
    }
    // Which elements are measured is decided by colour and border alone, as it
    // was before images were read: an image-only surface with no border is
    // still not one of them (a Known gap).
    if (!paintsColour && border === null) continue
    // A surface's own image is part of its fill — over a transparent colour,
    // it is the whole fill — and is enumerated with it, as behind text.
    const own = imageOf(cs)
    const fill: RawLayer | null =
      paintsColour || own.image !== undefined
        ? { ...readColour(cs.backgroundColor), opacity: opacityOf(el), ...own }
        : null
    const blockers = new Set<Blocker>()
    for (const b of paintBlockers(cs, rect)) blockers.add(b)

    bringIntoView(el)
    const live = el.getBoundingClientRect()
    const cx = live.left + live.width / 2
    const cy = live.top + live.height / 2
    if (!inViewport(cx, cy)) continue
    const hit = document.elementsFromPoint(cx, cy)
    const index = hit.indexOf(el)
    // Not in its own hit list: something opaque covers it, or it takes no
    // pointer events. Either way what is behind it cannot be read from here.
    if (index === -1) continue
    // Reachable but not on top: a scrim, a sheet backdrop or an overlapping
    // sibling is over it, so its own fill and the layers behind it are not the
    // pixels a viewer sees. Its OWN descendants do not count — a radio's inner
    // dot sits over its centre and is part of the control, not something
    // covering it; counting those held 628 readings on the catalogue. Its
    // ancestors are handed over as `ahead` instead: see `aheadOf`.
    const covered = hit
      .slice(0, index)
      .some((front) => !el.contains(front) && !front.contains(el))
    if (covered) blockers.add("overlay")
    const outer: Array<RawLayer> = []
    let stopped: Element | null = null
    if (coveredByOverlay(cx, cy, el)) blockers.add("overlay")
    for (const [at, behind] of hit.entries()) {
      if (at <= index) continue
      const bcs = getComputedStyle(behind)
      // The same four tests the text path's `backdropAt` runs on every layer.
      // These two were missing here, so a surface sitting over a filtered or
      // shadow-covered ancestor was judged on that ancestor's pre-filter
      // `background-color` — a colour nobody sees, reported as a verdict. It
      // is the defect this audit was built to find, in the audit.
      for (const b of paintBlockers(bcs, behind.getBoundingClientRect())) {
        blockers.add(b)
      }
      const colour = readColour(bcs.backgroundColor)
      const layer: RawLayer = {
        ...colour,
        opacity: opacityOf(behind),
        ...imageOf(bcs),
        ...pseudosOf(behind, live, el, hit),
        ...againOf(hit, at),
      }
      outer.push(layer)
      if (isOpaque(colour) && layer.opacity >= 1) {
        stopped = behind
        break
      }
    }
    const ahead = aheadOf(hit, index, el, index + 1, outer.length)
    // From its parent: the surface's own pseudo-elements are part of it, as
    // a radio's dot is, not behind it.
    const walked = hit.slice(index + 1, index + 1 + outer.length)
    const past = pastOf(el, el.parentElement, walked, hit, index, live, stopped)

    nonText.push({
      path: pathOf(el),
      fill,
      border,
      outer,
      blockers: [...blockers],
      ...(ahead.length > 0 ? { ahead } : {}),
      ...past,
    })
  }

  return {
    text,
    nonText,
    controls,
    overlayCandidates: overlayCandidates.length,
  }
}
