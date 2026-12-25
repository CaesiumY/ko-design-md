// Board prep, design board: the browser half of a local board render.
// `renderArtboard` draws one artboard with the stand-in runtime
// (`standin.ts`), measures its boxes and writes a screenshot; `judgeRender`
// in `render-report.ts` (tested) turns the measurement into the report.
// Not unit tested: it needs a real browser, which `pnpm test` does not launch.
//
// The page is served from a made-up origin so nothing on disk but the one
// artboard and the files `uploads` names is reachable. Its `./support.js` is
// the stand-in runtime; Google Fonts loads as the format allows; an upload
// address (`/_blob/…`) is answered with the local file it was uploaded from;
// any other request is refused and reported as an error, as the format allows
// no other network.

import { UPLOAD_PREFIX } from "./render-report"
import { runBoard } from "./standin"
import type { Browser, Route } from "playwright"
import type { RenderMeasure } from "./render-report"

const ORIGIN = "http://board.local"
const FONT_HOSTS = new Set(["fonts.googleapis.com", "fonts.gstatic.com"])
const NAV_TIMEOUT_MS = 30_000
// After fonts report ready, a short wait for the last layout to settle.
const SETTLE_MS = 300

declare global {
  interface Window {
    __boardErrors?: Array<string>
  }
}

/** Runs inside the page. Self-contained: it is shipped as source text. */
function readRender(): Omit<RenderMeasure, "declared" | "errors"> {
  type Rect = { x: number; y: number; w: number; h: number }
  const rectOf = (r: DOMRect): Rect => ({
    x: r.x,
    y: r.y,
    w: r.width,
    h: r.height,
  })
  const meet = (a: Rect, b: Rect): Rect => {
    const x = Math.max(a.x, b.x)
    const y = Math.max(a.y, b.y)
    return {
      x,
      y,
      w: Math.max(0, Math.min(a.x + a.w, b.x + b.w) - x),
      h: Math.max(0, Math.min(a.y + a.h, b.y + b.h) - y),
    }
  }
  const host = document.querySelector("x-dc")
  const root = host?.firstElementChild ?? null
  const holes: Array<string> = []
  const HOLE = /\{\{[^{}]*\}\}/g
  if (!root || !(root instanceof HTMLElement))
    return {
      root: null,
      scroll: { w: 0, h: 0 },
      texts: [],
      boxes: [],
      images: [],
      holes,
    }
  const rootRect = rectOf(root.getBoundingClientRect())

  const paths = new Map<Element, string>([[root, "root"]])
  const pathOf = (el: Element): string => {
    const known = paths.get(el)
    if (known) return known
    const parent = el.parentElement as Element
    const index = Array.from(parent.children).indexOf(el) + 1
    const path = `${pathOf(parent)}>${el.tagName.toLowerCase()}:nth-child(${index})`
    paths.set(el, path)
    return path
  }
  // Paint containment, which cuts what spills out of the box as overflow
  // does; the same test as the contrast audit's collector.
  const containsPaint = (style: CSSStyleDeclaration): boolean =>
    !["", "visible"].includes(style.getPropertyValue("content-visibility")) ||
    /\b(paint|strict|content)\b/.test(style.getPropertyValue("contain"))
  const TRANSFORMS = ["transform", "translate", "rotate", "scale"]
  const FILTERS = ["filter", "backdrop-filter", "perspective"]
  // Whether an ancestor makes the containing block of absolute and fixed
  // elements inside it although it is not positioned.
  const holdsPositioned = (style: CSSStyleDeclaration): boolean => {
    const value = (name: string) => style.getPropertyValue(name)
    return (
      [...TRANSFORMS, ...FILTERS].some(
        (name) => !["", "none"].includes(value(name))
      ) ||
      value("transform-style") === "preserve-3d" ||
      containsPaint(style) ||
      /\blayout\b/.test(value("contain")) ||
      /^(size|inline-size)$/.test(value("container-type")) ||
      /transform|translate|rotate|scale|filter|perspective|contain/.test(
        value("will-change")
      )
    )
  }
  // An element's containing block, the box whose overflow can cut it: for a
  // fixed element the nearest ancestor that holds positioned ones, for an
  // absolute one the nearest positioned ancestor or one of those, the parent
  // otherwise. Past them all is the root, whose box bounds every clip anyway.
  const containerOf = (el: Element): Element | null => {
    const position = getComputedStyle(el).position
    let node = el.parentElement
    if (position === "fixed" || position === "absolute")
      while (node && node !== root) {
        const style = getComputedStyle(node)
        if (
          holdsPositioned(style) ||
          (position === "absolute" && style.position !== "static")
        )
          break
        node = node.parentElement
      }
    return node
  }
  const cutBy = (clip: Rect, node: Element): Rect => {
    const style = getComputedStyle(node)
    const cuts =
      style.overflowX !== "visible" ||
      style.overflowY !== "visible" ||
      containsPaint(style)
    return cuts ? meet(clip, rectOf(node.getBoundingClientRect())) : clip
  }
  // What may show of an element: the root, cut by each block up the
  // containing-block chain (and, for text, the element itself) that cuts.
  const clipOf = (el: Element, withSelf: boolean): Rect => {
    if (el === root) return rootRect
    let clip = withSelf ? cutBy(rootRect, el) : rootRect
    let node = containerOf(el)
    while (node && node !== root) {
      clip = cutBy(clip, node)
      node = containerOf(node)
    }
    return clip
  }

  const texts: RenderMeasure["texts"] = []
  const boxes: RenderMeasure["boxes"] = []
  const images: RenderMeasure["images"] = []
  for (const el of [root, ...Array.from(root.querySelectorAll("*"))]) {
    const style = getComputedStyle(el)
    if (
      style.display === "none" ||
      (el.closest("svg") !== null && el.tagName.toLowerCase() !== "svg")
    )
      continue
    for (const attr of Array.from(el.attributes))
      for (const hole of attr.value.match(HOLE) ?? [])
        holes.push(`${pathOf(el)}[${attr.name}]: ${hole}`)
    const rect = rectOf(el.getBoundingClientRect())
    if (style.display !== "contents" && (rect.w > 0 || rect.h > 0))
      boxes.push({ path: pathOf(el), rect, clip: clipOf(el, false) })
    if (el instanceof HTMLImageElement)
      images.push({
        path: pathOf(el),
        src: el.getAttribute("src") ?? "",
        loaded: el.complete && el.naturalWidth > 0,
      })
    const own = Array.from(el.childNodes).filter(
      (n) =>
        n.nodeType === Node.TEXT_NODE && (n.textContent ?? "").trim() !== ""
    )
    if (own.length === 0 || style.visibility === "hidden") continue
    const rects: Array<Rect> = []
    for (const node of own) {
      for (const hole of (node.textContent ?? "").match(HOLE) ?? [])
        holes.push(`${pathOf(el)}: ${hole}`)
      const range = document.createRange()
      range.selectNodeContents(node)
      for (const r of Array.from(range.getClientRects()))
        if (r.width > 0 && r.height > 0) rects.push(rectOf(r))
    }
    texts.push({
      path: pathOf(el),
      text: own
        .map((n) => (n.textContent ?? "").trim())
        .join(" ")
        .slice(0, 80),
      rects,
      clip: clipOf(el, true),
    })
  }
  return {
    root: rootRect,
    scroll: { w: root.scrollWidth, h: root.scrollHeight },
    texts,
    boxes,
    images,
    holes,
  }
}

/** The stand-in runtime as `support.js` source. */
function supportScript(): string {
  // tsx keeps function names with an `__name(fn, …)` wrapper that does not
  // travel with the source text; an identity stand-in is enough.
  return [
    "globalThis.__name ??= (fn) => fn;",
    `const runBoard = ${runBoard.toString()};`,
    'document.addEventListener("DOMContentLoaded", () => {',
    "  window.__boardErrors = runBoard(document);",
    "});",
  ].join("\n")
}

/**
 * Draws one artboard (`html`, its `$preview` size `declared`) and writes a
 * screenshot of the root's size to `png`. `uploads` gives the local file of
 * each upload address. Returns the measurement.
 */
export async function renderArtboard(
  browser: Browser,
  html: string,
  declared: { w: number; h: number },
  png: string,
  uploads: ReadonlyMap<string, string>
): Promise<RenderMeasure> {
  const errors: Array<string> = []
  const context = await browser.newContext({
    viewport: { width: declared.w, height: declared.h },
    colorScheme: "light",
    acceptDownloads: false,
  })
  try {
    await context.addInitScript(() => {
      const g = globalThis as unknown as Record<string, unknown>
      if (g.__name === undefined) g.__name = (fn: unknown) => fn
    })
    await context.route("**/*", (route: Route) => {
      const url = new URL(route.request().url())
      if (url.origin === ORIGIN && url.pathname === "/board.html")
        return route.fulfill({ contentType: "text/html", body: html })
      if (url.origin === ORIGIN && url.pathname === "/support.js")
        return route.fulfill({
          contentType: "text/javascript",
          body: supportScript(),
        })
      if (url.protocol === "https:" && FONT_HOSTS.has(url.hostname))
        return route.continue()
      const upload =
        url.origin === ORIGIN && url.pathname.startsWith(UPLOAD_PREFIX)
      const address = `${url.pathname}${url.search}`
      const file = upload ? uploads.get(address) : undefined
      if (file !== undefined) return route.fulfill({ path: file })
      errors.push(
        upload
          ? `no local picture for ${address}: it is not in the picture table, or its file is gone`
          : `refused request: ${url.href}`
      )
      return route.abort()
    })
    const page = await context.newPage()
    page.on("console", (message) => {
      if (
        message.type() === "error" &&
        !message.text().startsWith("Failed to load resource")
      )
        errors.push(`console: ${message.text()}`)
    })
    page.on("pageerror", (error) => errors.push(`page: ${error.message}`))
    page.on("dialog", (dialog) => void dialog.dismiss())
    await page.goto(`${ORIGIN}/board.html`, {
      waitUntil: "load",
      timeout: NAV_TIMEOUT_MS,
    })
    await page.waitForFunction(() => window.__boardErrors !== undefined, null, {
      timeout: NAV_TIMEOUT_MS,
    })
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
    await page.waitForTimeout(SETTLE_MS)
    errors.push(...(await page.evaluate(() => window.__boardErrors ?? [])))
    const measured = await page.evaluate(readRender)
    // From the root's corner, in case the page leaves a margin before it. A
    // root drawn off the page leaves nothing to take; the board still has its
    // measurement, and the missing picture is reported with it.
    try {
      await page.screenshot({
        path: png,
        fullPage: true,
        clip: {
          x: measured.root?.x ?? 0,
          y: measured.root?.y ?? 0,
          width: declared.w,
          height: declared.h,
        },
      })
    } catch (error) {
      errors.push(`no screenshot: ${(error as Error).message.split("\n")[0]}`)
    }
    return { declared, ...measured, errors }
  } finally {
    await context.close()
  }
}
