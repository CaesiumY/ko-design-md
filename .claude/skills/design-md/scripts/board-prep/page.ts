// Board prep, screen collection: the browser half, split on purpose:
//
// - `measurePage(page)` reads one already-open page's computed styles and
//   returns raw samples (`RawPage`). It does not navigate, so anything that can
//   open a page — a live URL here, a local preview file for a later extractor —
//   can hand its page to it and count the result with `tally.ts`.
// - `collectTarget(...)` opens an address at one width and hands the page to
//   `measurePage`; the collector calls it for each page and width in turn.
//
// Neither is unit tested: both need a real browser, which `pnpm test` does not
// launch. What they hand over is counted by the tested `tally.ts`, and what
// `measurePage` takes for a blank page is held by an E2E spec
// (`e2e/tests/board-prep/`).
//
// Access rules: the collector never
// logs in, never clicks, never types, and never accepts a download. A dialog
// is dismissed and a window the page opens is closed, so a page that wants a
// security program installed is measured as it stands and left. A line of
// the page's text forbidding automated access is handed back (`access.ts`) so
// the caller stops; robots.txt is checked by the caller before opening.

import { join } from "node:path"
import { COMPONENT_SELECTORS, pageRecord, withCapture } from "./tally"
import { accessNotice } from "./access"
import { installNotice } from "./install"
import { watchSheets } from "./page-sheets"
import { captureFile } from "./plan"
import { keepSheets } from "./sheets"
import type { Browser, BrowserContext, Page } from "playwright"
import type { PageRecord, RawPage } from "./tally"
import type { Target } from "./plan"
import type { PageLogos } from "./logo"
import type { SheetWatch } from "./page-sheets"
import type { SheetFile } from "./sheets"

const NAV_TIMEOUT_MS = 30_000
// After the load event, how long to let a client-rendered page fill in.
const SETTLE_MS = 3_000
const VIEWPORT_HEIGHT = 900
// Upper bounds on what one page hands over, so a huge page stays a bounded file.
const MAX_ELEMENTS = 5_000
const MAX_COMPONENTS = 1_000
const MAX_PROPS = 500

/** Runs inside the page. Self-contained: it is shipped as source text. */
function readPage(limits: {
  maxElements: number
  maxComponents: number
  maxProps: number
  // `COMPONENT_SELECTORS`, passed in: this function cannot import it.
  roles: ReadonlyArray<readonly [string, string]>
}) {
  const doc = document
  const rootStyle = getComputedStyle(doc.documentElement)
  const body = doc.body
  const bodyStyle = getComputedStyle(body)

  const selectorOf = (el: Element) => {
    const classes = [...el.classList].join(".")
    return classes
      ? `${el.tagName.toLowerCase()}.${classes}`
      : el.tagName.toLowerCase()
  }
  // Whether the element or an ancestor has opacity 0, which hides the whole
  // subtree though it keeps its box (menus, slides and alternate states are
  // often hidden this way). Remembered per element, as the walk revisits
  // the same ancestors.
  const clear = new Map<Element, boolean>()
  const transparent = (el: Element | null): boolean => {
    if (el === null) return false
    const known = clear.get(el)
    if (known !== undefined) return known
    const hidden =
      parseFloat(getComputedStyle(el).opacity) === 0 ||
      transparent(el.parentElement)
    clear.set(el, hidden)
    return hidden
  }
  const hidden = (el: Element, style: CSSStyleDeclaration) =>
    style.display === "none" || style.visibility === "hidden" || transparent(el)
  const visible = (el: Element, style: CSSStyleDeclaration) => {
    const rect = el.getBoundingClientRect()
    return rect.width > 0 && rect.height > 0 && !hidden(el, style)
  }
  const ownText = (el: Element) =>
    [...el.childNodes].some(
      (node) => node.nodeType === 3 && (node.textContent ?? "").trim() !== ""
    )
  const side = (style: CSSStyleDeclaration, name: string) => ({
    color: style.getPropertyValue(`border-${name}-color`),
    width: style.getPropertyValue(`border-${name}-width`),
    style: style.getPropertyValue(`border-${name}-style`),
  })

  // What the page shows, over every element and not only the first
  // `maxElements`. A box a pixel wide or high (a tracking image, text kept
  // for screen readers) and one left or above of the page show nothing.
  const inView = (el: Element, style: CSSStyleDeclaration) => {
    const rect = el.getBoundingClientRect()
    return (
      visible(el, style) &&
      rect.width > 1 &&
      rect.height > 1 &&
      rect.right + scrollX > 0 &&
      rect.bottom + scrollY > 0
    )
  }
  const backgroundImage = (style: CSSStyleDeclaration) =>
    style.backgroundImage.includes("url(")
  // `list-style-image` is inherited, and only a list item draws it.
  const hasImage = (style: CSSStyleDeclaration) =>
    [
      style.backgroundImage,
      style.maskImage,
      style.borderImageSource,
      style.content,
      style.display === "list-item" ? style.listStyleImage : "",
    ].some((value) => value.includes("url("))
  const sum = (...lengths: Array<string>) =>
    lengths.reduce((total, length) => total + parseFloat(length), 0)
  // A pseudo-element with no content is not drawn, nor is the styled image of
  // one with no size. An inline one has no size to read (`auto`) and counts as
  // having none. A picture that is the content brings its own size.
  const pseudoDraws = (style: CSSStyleDeclaration) =>
    !/^(none|normal)$/.test(style.content) &&
    style.display !== "none" &&
    style.visibility !== "hidden" &&
    parseFloat(style.opacity) !== 0 &&
    (style.content.includes("url(") ||
      (hasImage(style) &&
        sum(style.width, style.paddingLeft, style.paddingRight) > 1 &&
        sum(style.height, style.paddingTop, style.paddingBottom) > 1))
  const pseudoImage = (el: Element) =>
    ["::before", "::after"].some((part) =>
      pseudoDraws(getComputedStyle(el, part))
    )
  const rootShown =
    rootStyle.display !== "none" && !transparent(doc.documentElement)
  const bodyShown = rootShown && !hidden(body, bodyStyle)
  // The root's or the body's background paints the whole canvas, also when the
  // body is hidden or has no height. A root at opacity 0 or not displayed
  // clears both, and a body not displayed has none.
  const canvasImage =
    rootShown &&
    [rootStyle, bodyStyle].some(
      (s) => s.display !== "none" && backgroundImage(s)
    )
  const shows = {
    text: bodyShown && ownText(body),
    picture: canvasImage || (bodyShown && pseudoImage(body)),
  }
  for (const el of body.querySelectorAll("*")) {
    if (shows.text && shows.picture) break
    const style = getComputedStyle(el)
    if (!inView(el, style)) continue
    if (ownText(el)) shows.text = true
    if (
      el.matches("img, svg, video, canvas, object, embed, input[type=image]") ||
      hasImage(style) ||
      pseudoImage(el)
    )
      shows.picture = true
  }

  const elements = []
  for (const el of body.querySelectorAll("*")) {
    if (elements.length >= limits.maxElements) break
    const style = getComputedStyle(el)
    if (!visible(el, style)) continue
    const text = ownText(el)
    elements.push({
      selector: selectorOf(el),
      ...(text
        ? {
            color: style.color,
            type: {
              size: style.fontSize,
              lineHeight: style.lineHeight,
              weight: style.fontWeight,
              letterSpacing: style.letterSpacing,
            },
            fontFamily: style.fontFamily,
          }
        : {}),
      backgroundColor: style.backgroundColor,
      border: ["top", "right", "bottom", "left"].map((n) => side(style, n)),
      radius: style.borderRadius,
      shadow: style.boxShadow,
      transition: {
        property: style.transitionProperty,
        duration: style.transitionDuration,
        timing: style.transitionTimingFunction,
      },
    })
  }

  const components = []
  const taken = new Set<Element>()
  for (const [role, selector] of limits.roles)
    for (const el of doc.querySelectorAll(selector)) {
      if (components.length >= limits.maxComponents) break
      // An element counts for the first role it matches (a nav link is not
      // also a link).
      if (taken.has(el)) continue
      const style = getComputedStyle(el)
      if (!visible(el, style)) continue
      taken.add(el)
      const rect = el.getBoundingClientRect()
      components.push({
        role,
        selector: selectorOf(el),
        width: rect.width,
        height: rect.height,
        padding: [
          style.paddingTop,
          style.paddingRight,
          style.paddingBottom,
          style.paddingLeft,
        ],
        radius: style.borderRadius,
        background: style.backgroundColor,
        backgroundImage: style.backgroundImage,
        color: style.color,
        border: side(style, "top"),
        font: {
          size: style.fontSize,
          lineHeight: style.lineHeight,
          weight: style.fontWeight,
        },
      })
    }

  // Custom properties declared on the root, as `:root --name`.
  const props: RawPage["props"] = {}
  for (const sheet of doc.styleSheets) {
    let rules: CSSRuleList
    try {
      rules = sheet.cssRules
    } catch {
      continue // a cross-origin sheet the page may not read
    }
    for (const rule of rules) {
      // A grouping rule such as @media has no selector to read.
      if (!(rule instanceof CSSStyleRule)) continue
      if (!/^(?::root|html)$/.test(rule.selectorText)) continue
      for (const name of rule.style)
        if (
          name.startsWith("--") &&
          Object.keys(props).length < limits.maxProps
        )
          props[`:root ${name}`] = {
            computed: rootStyle.getPropertyValue(name).trim(),
            declared: rule.style.getPropertyValue(name).trim(),
          }
    }
  }

  return {
    url: location.href,
    vw: innerWidth,
    rootFontSize: rootStyle.fontSize,
    bodyFont: bodyStyle.fontFamily,
    bodyBg: bodyStyle.backgroundColor,
    bodyColor: bodyStyle.color,
    props,
    elements,
    components,
    scrollWidth: doc.documentElement.scrollWidth,
    scrollHeight: doc.documentElement.scrollHeight,
    bodyMinWidth: bodyStyle.minWidth,
    viewportMeta:
      doc.querySelector('meta[name="viewport"]')?.getAttribute("content") ??
      null,
    shows,
    // Read for an access notice on the Node side, then dropped (not written).
    // Whole, never cut: a notice usually stands in the footer, at the end.
    text: body.innerText,
    loadedFonts: [...doc.fonts]
      .filter((face) => face.status === "loaded")
      .map(
        (face) =>
          `${face.family.replace(/^["']|["']$/g, "")} ${face.style} ${face.weight}`
      ),
  }
}

/**
 * One open page's computed styles, uncounted, the line of its text that
 * forbids automated access, if any, and the line that asks for a security
 * program, if any. The text itself is not kept.
 */
export async function measurePage(
  page: Page
): Promise<{ raw: RawPage; notice: string | null; install: string | null }> {
  const { text, ...raw } = await page.evaluate(readPage, {
    maxElements: MAX_ELEMENTS,
    maxComponents: MAX_COMPONENTS,
    maxProps: MAX_PROPS,
    roles: COMPONENT_SELECTORS,
  })
  return {
    raw: raw as RawPage,
    notice: accessNotice(text),
    install: installNotice(text),
  }
}

/**
 * Runs inside the page: the icon links, the manifest link and the images the
 * page marks as its logo (by src, alt, class or id, its own or its parent's).
 */
function readLogos(max: number): PageLogos {
  const hint = /logo|symbol|brand/i
  const marks = (el: Element | null) =>
    el !== null &&
    hint.test(
      `${el.getAttribute("class") ?? ""} ${el.id} ${el.getAttribute("alt") ?? ""}`
    )
  const links = [...document.querySelectorAll("link[rel][href]")]
    .map((l) => ({
      rel: l.getAttribute("rel") ?? "",
      href: l.getAttribute("href") ?? "",
    }))
    .filter((l) => /icon/i.test(l.rel))
    .slice(0, max)
  const manifest =
    document
      .querySelector("link[rel~='manifest'][href]")
      ?.getAttribute("href") ?? null
  const images = [...document.querySelectorAll("img")]
    .filter(
      (img) =>
        hint.test(img.currentSrc || img.src) ||
        marks(img) ||
        marks(img.parentElement)
    )
    .map((img) => img.currentSrc || img.src)
    .filter((src) => src !== "")
    .slice(0, max)
  return { links, manifest, images }
}

async function guardedContext(
  browser: Browser,
  width: number,
  userAgent: string
): Promise<BrowserContext> {
  const context = await browser.newContext({
    viewport: { width, height: VIEWPORT_HEIGHT },
    userAgent,
    acceptDownloads: false,
    colorScheme: "light",
  })
  // tsx keeps function names with an `__name(fn, …)` wrapper that does not
  // travel with `page.evaluate`'s source text; an identity stand-in is enough
  // (the same fix as scripts/audit-contrast-sweep.ts).
  await context.addInitScript(() => {
    const g = globalThis as unknown as Record<string, unknown>
    if (g.__name === undefined) g.__name = (fn: unknown) => fn
  })
  return context
}

export interface Collected {
  record: PageRecord
  /** The page's line forbidding automated access; the caller stops on one. */
  notice: string | null
  /**
   * The page's line asking for a security program; the caller sets the page
   * aside on one instead of writing its record.
   */
  install: string | null
  /**
   * The address the page ended on, redirects followed. Told apart from the
   * record so the caller can ask robots.txt about it even when the page
   * could not be measured.
   */
  landed: string
  /** What the page offers as its icon or logo; empty when it did not open. */
  logos: PageLogos
  /**
   * The stylesheets the record names, for the caller to write. Empty when the
   * record is not `ok` or the page is not to be kept.
   */
  sheets: Array<SheetFile>
}

const NO_LOGOS: PageLogos = { links: [], manifest: null, images: [] }
// Upper bound on the icon links and logo images read off one page.
const MAX_LOGOS = 12

/** The page's picture, as far as the document scrolls, written under the entry cache. */
async function capture(page: Page, target: Target, cacheDir: string) {
  const file = captureFile(target)
  try {
    await page.screenshot({ path: join(cacheDir, file), fullPage: true })
    return { file }
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) }
  }
}

// The page's stylesheets, or the one reason none could be read: the page
// stays collected either way.
async function sheetsOf(watch: SheetWatch, landed: string) {
  try {
    return keepSheets(await watch.read())
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    return keepSheets([{ kind: "file", url: landed, error: reason }])
  }
}

export interface CollectOptions {
  userAgent: string
  /** The entry cache the capture is written under. */
  cacheDir: string
  /** Whether the address the page ended on may be kept. */
  mayKeep: (landed: string) => Promise<boolean>
}

/**
 * Opens one target, captures it and returns the record to write for it. A
 * page that is not to be kept (it failed, forbids access, asks for a security
 * program or ended where `mayKeep` says no) is not captured, and its
 * stylesheets are not handed over.
 */
export async function collectTarget(
  browser: Browser,
  target: Target,
  { userAgent, cacheDir, mayKeep }: CollectOptions
): Promise<Collected> {
  const context = await guardedContext(browser, target.width, userAgent)
  try {
    const page = await context.newPage()
    // A window the page opens (an installer prompt, a pop-up notice) is
    // closed. Registered after our own page exists, which it would close too.
    context.on("page", (opened) => {
      if (opened !== page) void opened.close().catch(() => {})
    })
    page.on("dialog", (dialog) => {
      void dialog.dismiss().catch(() => {})
    })
    let status: number | null = null
    try {
      const watch = await watchSheets(page)
      const response = await page.goto(target.url, {
        waitUntil: "load",
        timeout: NAV_TIMEOUT_MS,
      })
      status = response?.status() ?? null
      await page.waitForTimeout(SETTLE_MS)
      const { raw, notice, install } = await measurePage(page)
      const measured = pageRecord({
        name: target.name,
        requestedUrl: target.url,
        viewport: target.width,
        status,
        raw,
      })
      const logos = await page
        .evaluate(readLogos, MAX_LOGOS)
        .catch(() => NO_LOGOS)
      const landed = page.url()
      const kept =
        measured.ok &&
        notice === null &&
        install === null &&
        (await mayKeep(landed))
      if (!kept)
        return { record: measured, notice, install, landed, logos, sheets: [] }
      // Read before the capture, which resizes the page.
      const { rows, files } = await sheetsOf(watch, landed)
      const record = withCapture(
        measured,
        await capture(page, target, cacheDir),
        rows
      )
      const sheets = record.ok ? files : []
      return { record, notice, install, landed, logos, sheets }
    } catch (error) {
      const record = pageRecord({
        name: target.name,
        requestedUrl: target.url,
        viewport: target.width,
        status,
        error: error instanceof Error ? error.message : String(error),
      })
      return {
        record,
        notice: null,
        install: null,
        landed: page.url(),
        logos: NO_LOGOS,
        sheets: [],
      }
    }
  } finally {
    await context.close()
  }
}
