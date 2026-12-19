import { parse } from "parse5"
import { defined } from "./defined"
import { UnreadableStylesheetError, styleSheets } from "./oklch-drift"
import { blankCssComments, endOfSpelling } from "./selector-text"
import type { DefaultTreeAdapterTypes } from "parse5"

// Which font addresses a preview loads from someone else's server.
//
// NOTICE declares every one of them, so a rights holder can see in one place
// what is loaded from where. `license-notice-consistency.test.ts` holds the two
// lists together in both directions.
//
// Read: the href of a <link> that is a stylesheet, preload, modulepreload or
// prefetch; and the @import and the @font-face url()s of the applied <style>
// elements and the CSS files. A page is parsed as a browser with scripts on
// parses it. Refused, because what they load cannot be told from the page read
// that way: markup parse5 drops from a <select>, <base href>, a <frameset>
// element (it can drop the body before it), a <noscript> element (in HTML, text
// with scripts on and markup with them off), a CSS escape in a name right after
// "@" or "@import", or in an @font-face block outside its strings and urls, and
// a style sheet (a stylesheet <link> or an @import) that stays on this site, a
// data: one included, unless written from the root and resolving to
// /preview/<folder>/….css (nothing in it that a URL encodes), a file the walk
// over the previews reads. Not read: what an outside style sheet loads in turn;
// a file saved in an encoding other than UTF-8, such as UTF-16; whatever else
// makes a browser fetch (a script, another <link> relation or attribute, an
// <iframe srcdoc>, a file that is neither HTML nor CSS, a response header); and
// the @import of a <style> that is not applied (inside <math>, or with a `type`
// that is neither empty nor "text/css" in any case, so one with a parameter
// too), which Chromium 159 still requests.

/** Stands for the page a preview is served as, to resolve its addresses against. */
const PREVIEW_PAGE = new URL("https://preview.invalid/preview/x/preview.html")

/**
 * Whether the address may be fetched from another server, read as a browser
 * resolves it: "http:host/…" leaves, "https:file.css" stays. One holding a
 * backslash counts as leaving — the URL parser takes it for "/" and CSS for an
 * escape, so what it names is not what it spells.
 */
export function leavesSite(address: string): boolean {
  if (/^data:/i.test(address)) return false
  if (address.includes("\\")) return true
  if (!URL.canParse(address, PREVIEW_PAGE)) return false
  const url = new URL(address, PREVIEW_PAGE)
  return /^https?:$/.test(url.protocol) && url.host !== PREVIEW_PAGE.host
}

/** The one form NOTICE takes an address in: `https://…`, `http://…` or `//host/…`. */
const PLAIN = /^(?:https?:)?\/\/[^\\]*$/i

/** The path of a sheet on this site that the walk over the previews reads.
 *  The reader that hands such a sheet over (scripts/validate-preview.ts) takes
 *  the same shape, so it can never read a path this check refused. */
export const WALKED_SHEET = /^\/preview\/(?:[^/%]+\/)+[^/%]+\.css$/

/**
 * Whether a style sheet address stays on this site and names nothing the walk
 * reads. It has to be written from the root, which resolves alike from every
 * file, and without percent-encoding, which a server may decode into another
 * path. An empty address loads nothing.
 */
function unreadSheet(address: string): boolean {
  if (address === "" || leavesSite(address)) return false
  if (!URL.canParse(address, PREVIEW_PAGE)) return false
  const { pathname } = new URL(address, PREVIEW_PAGE)
  return !(address.startsWith("/") && WALKED_SHEET.test(pathname))
}

/** An address a preview file names for the browser to load. */
interface Load {
  address: string
  /** Asked for as a style sheet, which may load further. */
  sheet: boolean
  /** An @import a browser ignores for where it stands (see `importWindowEnd`). */
  late?: boolean
  /** Named by a <link> or <style> that not both themes have (`oneThemeOnly`). */
  oneThemeAtMost?: boolean
}

const FETCHED_AHEAD = new Set(["preload", "modulepreload", "prefetch"])

/**
 * What a `<link>` asks for, when this list counts it: a stylesheet (the only
 * external ones a preview may carry are font sheets), or something fetched ahead
 * (preload, modulepreload, prefetch). `as` and `type` are not read for those:
 * Chromium fetches a prefetch whatever they say and a preload under several `as`
 * values, so this errs toward counting. `preconnect` opens a connection and
 * names no file. A stylesheet whose `type` names something other than CSS
 * (parameters aside) is never requested. One inside <svg> or <math> is requested
 * although it is not applied (measured in Chromium), so it counts too.
 */
function linkedLoad(link: DefaultTreeAdapterTypes.Element): Load | undefined {
  // Not `xlink:href` or `xlink:type`: parse5 names those "href" and "type" too.
  const attr = (name: string) =>
    link.attrs
      .find((a) => a.name === name && a.namespace === undefined)
      ?.value.trim()
  const rel = (attr("rel") ?? "").toLowerCase().split(/\s+/)
  const type = defined(
    (attr("type") ?? "").split(";")[0],
    "the media type before its parameters"
  )
    .trim()
    .toLowerCase()
  const sheet =
    rel.includes("stylesheet") && (type === "" || type === "text/css")
  const ahead = rel.some((token) => FETCHED_AHEAD.has(token))
  const address = attr("href")
  return (sheet || ahead) && address !== undefined
    ? { address, sheet }
    : undefined
}

// How an address is written: in either quote, or bare inside url(). It is kept
// as written, escapes and all. A quoted one may hold anything but its own quote
// — Google Fonts spells weights as "wght@400;700", so an @import cannot be cut
// at the first ";". Neither the closing quote nor the ")" is asked for: a
// browser closes both at the end of a sheet, which the line `styleBlocks` puts
// after a conditional one hides. So a string a line break cuts off counts too.
const DOUBLE = String.raw`"((?:\\[\s\S]|[^"\\\n\r\f])*)`
const SINGLE = String.raw`'((?:\\[\s\S]|[^'\\\n\r\f])*)`
const BARE = String.raw`((?:\\[\s\S]|[^)\s\\])+)`
const IN_URL = String.raw`url\(\s*(?:${DOUBLE}|${SINGLE}|${BARE})`

// Each is tried only where the walk below stands, so none can start inside a
// string.
const IMPORT = new RegExp(
  String.raw`@import\s*(?:${IN_URL}|${DOUBLE}|${SINGLE})`,
  "iy"
)
const FONT_FACE = /@font-face\s*\{/iy
const URL_VALUE = new RegExp(String.raw`(?<![\w-])${IN_URL}`, "iy")
// An escape in one of these names spells "@import", "@font-face" or "url(" in a
// way the patterns above do not match, and Chromium loads it all the same.
const ESCAPED_NAME = /@(?:import\s*)?[\w-]*\\/iy

function matchAt(
  pattern: RegExp,
  text: string,
  at: number
): RegExpExecArray | null {
  pattern.lastIndex = at
  return pattern.exec(text)
}

/** The one capture group that matched: which quoting the address was written in. */
const captured = (match: RegExpExecArray): string =>
  (match.slice(1).find(Boolean) ?? "").trim()

// What may stand ahead of an @import a browser takes: @charset, a statement
// @layer (with no block) and other @imports.
const PRELUDE_STATEMENT = /@(?:charset|layer|import)(?![\w-])/iy
// `styleBlocks` wraps a sheet that applies only under a condition (a `media`
// attribute, a <template>) in this, and an @import at the top of such a sheet
// still loads when the condition holds (src/lib/oklch-drift.ts).
const CONDITIONAL_WRAPPER = /\s*@conditional-style \{/y

/**
 * Where the stretch of a comment-blanked sheet in which a browser takes an
 * @import ends: at the first thing that is neither white space nor one of the
 * statements above. Strings and urls are stepped over, so a ";" in
 * `wght@400;700` ends nothing. Anything this does not recognise ends the
 * stretch, which errs toward "not loaded": a warning the author can act on
 * rather than a silent pass.
 */
function importWindowEnd(css: string): number {
  let i = 0
  if (matchAt(CONDITIONAL_WRAPPER, css, 0)) i = CONDITIONAL_WRAPPER.lastIndex
  for (;;) {
    while (i < css.length && /\s/.test(css.charAt(i))) i++
    if (!matchAt(PRELUDE_STATEMENT, css, i)) return i
    let k = i
    for (; k < css.length && css[k] !== ";"; k++) {
      // A block: `@layer a { }`, or something this does not read.
      if (css[k] === "{" || css[k] === "}") return i
      k = endOfSpelling(css, k)
    }
    i = k + 1
  }
}

/**
 * The `@import` addresses of a sheet and the `url()`s of its `@font-face`
 * blocks. Any other `url()` is an image, which this list is not about.
 *
 * Strings, escapes and unquoted urls are stepped over (`endOfSpelling`), so what
 * they spell loads nothing and a "}" in a family name does not close its block.
 * A block left open runs to the end of the sheet, as in a browser. An @import
 * below other rules counts too, although a browser ignores it there: NOTICE's
 * list errs toward counting. It is marked `late`, so the check of whether a
 * font loads (`pageFontUrls`) can leave it out.
 */
function cssLoads(sheet: string): Array<Load> {
  const css = blankCssComments(sheet)
  const window = importWindowEnd(css)
  const found: Array<Load> = []
  // Brace depth inside the @font-face block being read; 0 outside one.
  let depth = 0
  for (let i = 0; i < css.length; i++) {
    // Inside a block the walk meets a "\" only outside strings and urls.
    if (matchAt(ESCAPED_NAME, css, i) || (depth > 0 && css[i] === "\\"))
      throw new UnreadableStylesheetError(
        'A style sheet holds a CSS escape in a name right after "@" or "@import", or in an @font-face block outside its strings and urls. ' +
          "This check does not decode it, so it cannot tell what the sheet loads. " +
          `Write it without the escape (quote a font family name):\n${css.slice(i, i + 60)}`
      )
    const opening = matchAt(FONT_FACE, css, i)
    if (opening) {
      depth = 1
      i += opening[0].length - 1
      continue
    }
    const load = matchAt(depth > 0 ? URL_VALUE : IMPORT, css, i)
    if (load)
      found.push({
        address: captured(load),
        sheet: depth === 0,
        late: depth === 0 && i >= window,
      })
    if (depth > 0 && css[i] === "{") depth++
    else if (depth > 0 && css[i] === "}") depth--
    else i = endOfSpelling(css, i)
  }
  return found
}

/**
 * The nodes among these siblings that not both themes have: a `<template>`,
 * whose markup only a dark variant ever shows, and the node a dark variant swap
 * takes out, which is the one in front of the `<template>`, comments, blank text
 * and earlier variant templates aside. That is the pairing `_runtime/iframe.js`
 * acts on: it leaves a comment where each variant stood.
 */
function oneThemeOnly(
  siblings: ReadonlyArray<DefaultTreeAdapterTypes.ChildNode>
): ReadonlySet<DefaultTreeAdapterTypes.ChildNode> {
  const out = new Set<DefaultTreeAdapterTypes.ChildNode>()
  let previous: DefaultTreeAdapterTypes.ChildNode | undefined
  for (const node of siblings) {
    if (node.nodeName === "#comment") continue
    if ("value" in node && node.value.trim() === "") continue
    if ("content" in node) {
      out.add(node)
      const has = (name: string, value: string) =>
        node.attrs.some((a) => a.name === name && a.value === value)
      if (has("data-theme-variant", "dark")) {
        if (previous && !has("data-theme-op", "insert")) out.add(previous)
        continue
      }
    }
    previous = node
  }
  return out
}

function htmlLoads(page: string): Array<Load> {
  // `styleSheets` reads the sheets a browser applies, and throws on a <select>
  // whose markup parse5 drops — a <link> there would be lost to the walk below,
  // so it runs first.
  const found = styleSheets(page, oneThemeOnly).flatMap(({ css, leftOut }) =>
    cssLoads(css).map((load) => ({ ...load, oneThemeAtMost: leftOut }))
  )
  const walk = (
    parent: DefaultTreeAdapterTypes.ParentNode,
    oneThemeAtMost: boolean
  ): void => {
    const picked = oneThemeOnly(parent.childNodes)
    for (const node of parent.childNodes) {
      if (!("tagName" in node)) continue
      // Wherever it is and whatever it holds, since no preview needs one:
      // Chromium resolves against one inside <svg> too.
      if (node.tagName === "base" && node.attrs.some((a) => a.name === "href"))
        throw new UnreadableStylesheetError(
          "<base href> changes where the page's relative addresses point, which this check does not follow. Remove the <base> and write each address in full."
        )
      // An accepted <frameset> takes the body out of the tree, so what stood
      // there is lost to this walk, a <noscript> included.
      if (node.tagName === "frameset")
        throw new UnreadableStylesheetError(
          "<frameset> can throw away the body that came before it, links the browser has already asked for included, so this check cannot tell what the page loads. Remove the <frameset>."
        )
      // Whatever it holds: with scripts off it may even end somewhere else.
      if (node.tagName === "noscript")
        throw new UnreadableStylesheetError(
          "In HTML a <noscript> is text to a browser with scripts on and markup to one with scripts off, and the two need not end it at the same place. " +
            "This check reads the page only the first way, so it cannot tell what a visitor with scripts off loads. Remove the <noscript>."
        )
      const dropped = oneThemeAtMost || picked.has(node)
      if (node.tagName === "link") {
        const load = linkedLoad(node)
        if (load) found.push({ ...load, oneThemeAtMost: dropped })
      }
      // A <template>'s markup is its content fragment, not its children, and a
      // dark variant kept there loads its fonts once the theme switches.
      if ("content" in node) walk(node.content, dropped)
      else walk(node, dropped)
    }
  }
  walk(parse(page), false)
  return found
}

// NOTICE's list runs from its heading to the next section's, each at the start
// of its line. Bounding both ends keeps this reader and the asset-inventory
// readers off each other's rows.
export const EXTERNAL_FONT_LIST_HEADING = "External preview fonts"
const LIST_START = `${EXTERNAL_FONT_LIST_HEADING} —`
const LIST_END = "Preview asset inventory"
/** `  <preview directory>  <address>`, one address to a line. */
const ROW = /^ {2}(\S+) +((?:https?:)?\/\/\S+)\s*$/i

const row = (directory: string, address: string) => `  ${directory}  ${address}`

/**
 * Where NOTICE's list and the previews disagree, each as a message that says
 * what to change. `loaded` maps a directory under public/preview/ to the
 * external font addresses its files name.
 */
export function externalFontListProblems(
  notice: string,
  loaded: ReadonlyMap<string, ReadonlyArray<string>>
): Array<string> {
  const lines = notice.split(/\r?\n/)
  const start = lines.findIndex((line) => line.startsWith(LIST_START))
  const end = lines.findIndex(
    (line, at) => at > start && line.startsWith(LIST_END)
  )
  if (start === -1 || end === -1) {
    return [
      `NOTICE must carry the list headed "${LIST_START} …" ahead of "${LIST_END}": one line "${row("<directory>", "<address>")}" for each font address a preview loads.`,
    ]
  }

  const problems: Array<string> = []
  // Row as it should be written → the directory it speaks for.
  const listed = new Map<string, string>()
  // The section's prose starts at column 0, so an indented line is meant as a
  // row, and so is any line holding an address.
  for (const line of lines.slice(start + 1, end)) {
    if (!/^\s+\S/.test(line) && !line.includes("//")) continue
    const match = ROW.exec(line)
    if (!match) {
      problems.push(
        `NOTICE's external font list reads a line that is indented or holds "//" as a row, and this one is outside the row shape, so nothing checks it. Write a row as "${row("<directory>", "<address>")}" with nothing after the address. Start prose at the first column and leave "//" out of it:\n${line}`
      )
      continue
    }
    const directory = defined(match[1], "the directory of an external font row")
    const listedRow = row(
      directory,
      defined(match[2], "the address of an external font row")
    )
    if (listed.has(listedRow))
      problems.push(
        `NOTICE's external font list writes this row more than once. Delete one of them:\n${listedRow}`
      )
    listed.set(listedRow, directory)
  }

  const wanted = new Set<string>()
  for (const [directory, addresses] of loaded) {
    for (const address of addresses) {
      if (!PLAIN.test(address)) {
        problems.push(
          `public/preview/${directory}/ writes a font address in a form a NOTICE row does not take. In that file, write an outside address as https://host/path, with no backslash or CSS escape, and a file of this site with "/":\n${address}`
        )
        continue
      }
      if (/\s/.test(address)) {
        problems.push(
          `public/preview/${directory}/ writes a font address with white space in it, which a NOTICE row cannot carry. Write each space as %20 in that file:\n${address}`
        )
        continue
      }
      const wantedRow = row(directory, address)
      wanted.add(wantedRow)
      if (!listed.has(wantedRow))
        problems.push(
          `public/preview/${directory}/ loads a font address NOTICE does not list. If it is not a font or a font style sheet (a link that fetches ahead counts whatever it fetches), take that link out of the preview, since the list is for fonts. Add this line to NOTICE under "${LIST_START} …" only for a font:\n${wantedRow}`
        )
    }
  }
  for (const [listedRow, directory] of listed) {
    if (!wanted.has(listedRow))
      problems.push(
        `public/preview/${directory}/ does not load a font address NOTICE lists for it. Delete this line from NOTICE:\n${listedRow}`
      )
  }
  return problems
}

/**
 * The external addresses a preview file loads fonts from, as the file writes
 * them (HTML character references decoded), each once: those of the style sheets
 * in document order, then those of the `<link>`s. Throws
 * `UnreadableStylesheetError` on a spelling it refuses (the list at the top).
 */
export function externalFontUrls(
  source: string,
  kind: "html" | "css"
): Array<string> {
  const loads = kind === "html" ? htmlLoads(source) : cssLoads(source)
  refuseUnreadSheets(loads)
  return [...new Set(loads.map((load) => load.address).filter(leavesSite))]
}

function refuseUnreadSheets(loads: ReadonlyArray<Load>): void {
  const unread = loads.find((load) => load.sheet && unreadSheet(load.address))
  if (unread)
    throw new UnreadableStylesheetError(
      "A style sheet is asked for at a data: address, or at one on this site that this check does not read, so what it loads in turn would go unlisted. " +
        "Keep it in a .css file in a folder under public/preview/ and write the address from the root (/preview/<folder>/<name>.css) with nothing a URL has to encode (a %, a space or a Korean letter), " +
        `or write its rules into the page:\n${unread.address}`
    )
}

/** What a preview page loads fonts from, as `pageFontUrls` reads it. */
export interface PageFontLoads {
  /** External font addresses the page loads. */
  loaded: Array<string>
  /** External addresses only a theme's variant loads (a `<link>` or `<style>` inside
   *  a `<template>`, or in a node a dark variant swaps out), not both themes. */
  oneThemeOnly: Array<string>
  /** External addresses only an @import a browser ignores for where it stands
   *  names (below another rule), so they do not load. */
  lateImports: Array<string>
  /** Style sheet addresses that do not parse as a URL, so nothing loads from them. */
  unparsed: Array<string>
}

type ReadSheet = (path: string) => string | undefined

/**
 * The external font addresses a preview page loads, as `externalFontUrls`
 * reads them, together with those the sheets on this site that it links load
 * in turn (the shared base sheet /preview/_runtime/tokens.css, which imports
 * the base face). `readSheet` gives the text of such a sheet by its path from
 * the root, or undefined when it has none; what it cannot give counts as
 * loading nothing. Unlike NOTICE's list, `loaded` holds what both themes load.
 * What a `<link>` or `<style>` inside a `<template>`, or in a node a dark
 * variant swaps out, names goes to `oneThemeOnly` instead (only its addresses
 * that leave the site; a sheet on this site that only one theme links is not
 * followed). An @import below another rule, which a browser ignores, is in
 * neither and is reported in `lateImports`. Of the loads left, a sheet
 * address that does not parse as a URL is reported in `unparsed`.
 * Throws `UnreadableStylesheetError` as `externalFontUrls` does.
 */
export function pageFontUrls(
  page: string,
  readSheet: ReadSheet
): PageFontLoads {
  const found: Array<string> = []
  const oneTheme: Array<string> = []
  const late: Array<string> = []
  const unparsed: Array<string> = []
  const followed = new Set<string>()
  const take = (loads: ReadonlyArray<Load>): void => {
    refuseUnreadSheets(loads)
    for (const load of loads) {
      if (load.oneThemeAtMost) {
        if (!load.late && leavesSite(load.address)) oneTheme.push(load.address)
        continue
      }
      if (load.late) {
        if (leavesSite(load.address)) late.push(load.address)
        continue
      }
      if (leavesSite(load.address)) {
        found.push(load.address)
        continue
      }
      if (!load.sheet) continue
      if (!URL.canParse(load.address, PREVIEW_PAGE)) {
        unparsed.push(load.address)
        continue
      }
      // What `unreadSheet` lets through otherwise: a walked sheet written from
      // the root.
      if (!load.address.startsWith("/")) continue
      const { pathname } = new URL(load.address, PREVIEW_PAGE)
      if (followed.has(pathname)) continue
      followed.add(pathname)
      const sheet = readSheet(pathname)
      if (sheet !== undefined) take(cssLoads(sheet))
    }
  }
  take(htmlLoads(page))
  const loaded = new Set(found)
  return {
    loaded: [...loaded],
    oneThemeOnly: [...new Set(oneTheme)].filter((a) => !loaded.has(a)),
    lateImports: [...new Set(late)].filter((a) => !loaded.has(a)),
    unparsed: [...new Set(unparsed)],
  }
}
