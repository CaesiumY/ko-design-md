// Board prep, design board: the format check an artboard's author runs
// before rendering. It reads the file as text and blocks what the artboard
// format forbids that a static read can see: a font the board would load
// from anywhere but Google Fonts (a font file the brand serves above all),
// an @import, links, pictures and other loaded addresses (src, srcset, poster,
// SVG image href, CSS url()) outside the format's two addresses, data: URIs,
// frames, and a file without the runtime line or a readable `$preview`. The
// render sees the rest (root size, clipping, overlaps).

import { previewSize } from "./canvas"
import { UPLOAD_PREFIX } from "./render-report"

const RUNTIME_LINE = '<script src="./support.js"></script>'
const GOOGLE_FONT_LINK = /^https:\/\/fonts\.(?:googleapis|gstatic)\.com(?:\/|$)/
// A font file named in any attribute or `url(…)`, with or without a query.
const FONT_FILE =
  /(?:url\(\s*["']?|(?:href|src)\s*=\s*["'])([^"')\s]*?\.(?:woff2?|ttf|otf|eot)(?:[?#][^"')\s]*)?)/gi

const NETWORK =
  "the board loads only Google Fonts css2 links and the asset table's /_blob/ addresses"
// Addresses a tag loads. `<a href>` is a link the reader follows, not a load,
// `<link>` has its own check and a frame its own block.
const SKIPPED_TAGS = new Set(["a", "link", "iframe", "object", "embed"])
// A quoted value may run over lines (a srcset with a candidate per line); an
// unquoted one ends at a space or the tag's end.
const LOADED =
  /\s(src|srcset|poster|href|xlink:href)\s*=\s*(?:(["'])([\s\S]*?)\2|([^\s"'>]+))/gi
// `url(` not in script's `new URL(`.
const CSS_URL = /(?<!\bnew\s+)\burl\(\s*(["']?)(.*?)\1\s*\)/gi
const FONT_ADDRESS = /\.(?:woff2?|ttf|otf|eot)(?:[?#]|$)/i

// An address the format allows, or one another rule of the check reports:
// an upload, a fragment inside the board (an SVG gradient or icon), a data:
// URI, and a font file where the font file rule reads it.
const allowedOrReported = (address: string, fontRuleReads: boolean) =>
  address.startsWith(UPLOAD_PREFIX) ||
  address.startsWith("#") ||
  /^data:/i.test(address) ||
  (fontRuleReads && FONT_ADDRESS.test(address))

// The candidates of a srcset, each its address without the width or density.
// An address with a comma is cut there and so is not an upload address.
// A data: URI has commas of its own, and its own check below: the candidates
// are read up to the first one.
function srcsetAddresses(srcset: string): Array<string> {
  const data = srcset.search(/data:/i)
  return (data < 0 ? srcset : srcset.slice(0, data))
    .split(",")
    .map((candidate) => candidate.trim().split(/\s+/)[0] ?? "")
    .filter((address) => address !== "")
}

// Each image-set( call up to its closing bracket, or when it never closes up
// to the end of its declaration (broken CSS, so a later quoted pair may be
// read as an address and blocked), with its url() parts taken out: the url()
// check reads those.
function imageSets(css: string): Array<string> {
  const out: Array<string> = []
  for (const m of css.matchAll(/\bimage-set\(/gi)) {
    let depth = 0
    let end = m.index + (/[;}<]|$/.exec(css.slice(m.index))?.index ?? 0)
    for (let i = m.index + m[0].length - 1; i < css.length; i++) {
      if (css[i] === "(") depth++
      else if (css[i] === ")" && --depth === 0) {
        end = i + 1
        break
      }
    }
    out.push(css.slice(m.index, end).replace(CSS_URL, ""))
  }
  return out
}

/** What the artboard breaks, one line each; none for a file that passes. */
export function checkArtboardFormat(html: string): Array<string> {
  const out: Array<string> = []
  if (!html.includes(RUNTIME_LINE)) out.push(`no ${RUNTIME_LINE} line`)
  try {
    previewSize(html)
  } catch (error) {
    out.push((error as Error).message)
  }
  if (/@font-face/i.test(html))
    out.push(
      "a @font-face rule: the board loads fonts only from Google Fonts css2 links"
    )
  for (const tag of html.match(/<link\b[^>]*>/gi) ?? []) {
    const href = /\bhref\s*=\s*["']([^"']*)["']/i.exec(tag)?.[1] ?? ""
    if (!GOOGLE_FONT_LINK.test(href))
      out.push(`a link to ${href}: only Google Fonts links are allowed`)
  }
  if (/@import\b/i.test(html))
    out.push(
      "an @import rule: the board loads fonts only from Google Fonts css2 links"
    )
  for (const tag of html.match(/<[a-z][\w:-]*\b[^>]*>/gi) ?? []) {
    const name = /^<([\w:-]+)/.exec(tag)?.[1]?.toLowerCase() ?? ""
    // `<a>` and `<link>` are above; a frame is blocked whatever it loads.
    if (SKIPPED_TAGS.has(name)) continue
    for (const [, attribute, , quoted, bare] of tag.matchAll(LOADED)) {
      const attr = attribute?.toLowerCase()
      const value = quoted ?? bare
      // A picture's own src has its own message below.
      if (name === "img" && attr === "src") continue
      if (name === "script" && attr === "src" && value === "./support.js")
        continue
      const addresses =
        attr === "srcset" ? srcsetAddresses(value ?? "") : [value ?? ""]
      for (const address of addresses)
        if (!allowedOrReported(address, attr !== "srcset" && attr !== "poster"))
          out.push(`an address ${address}: ${NETWORK}`)
    }
  }
  // An @import is blocked above, whatever it names.
  const decoded = html
    .replace(/&quot;|&#39;|&#x27;/gi, '"')
    .replace(/@import\b[^;<]*;?/gi, "")
  for (const [, , address] of decoded.matchAll(CSS_URL)) {
    if (/^var\(/i.test(address ?? ""))
      out.push(
        `a url() whose address is a var(): the check cannot read the address, and ${NETWORK}`
      )
    else if (!allowedOrReported(address ?? "", true))
      out.push(`a url(${address}): ${NETWORK}`)
  }
  // image-set() also takes a bare quoted address, with no url( before it.
  for (const set of imageSets(decoded))
    for (const [, , address] of set.matchAll(/(["'])(.*?)\1/g))
      if (!allowedOrReported(address ?? "", true))
        out.push(`an image-set() address ${address}: ${NETWORK}`)
  for (const m of html.matchAll(FONT_FILE))
    out.push(
      `a font file (${m[1]}): the board does not load the brand's font files`
    )
  for (const tag of html.match(/<img\b[^>]*>/gi) ?? []) {
    const src = (
      /\ssrc\s*=\s*("[^"]*"|'[^']*'|[^\s"'>]+)/i.exec(tag)?.[1] ?? ""
    ).replace(/^["']|["']$/g, "")
    if (!src.startsWith(UPLOAD_PREFIX))
      out.push(
        `a picture at "${src}": pictures come from the asset table's ${UPLOAD_PREFIX} addresses`
      )
  }
  if (/["'(\s=,]data:/i.test(html))
    out.push("a data: URI: the board writes no file contents into the html")
  for (const tag of ["iframe", "object", "embed"])
    if (new RegExp(`<${tag}\\b`, "i").test(html))
      out.push(`an <${tag}>: the format allows no iframe, object or embed`)
  return out
}
