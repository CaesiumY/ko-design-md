// Board prep, design board: the format check an artboard's author runs
// before rendering. It parses the file as a browser does (jsdom: attribute
// values with their character references decoded, `/` between attributes, a
// quoted `>` inside a value) and blocks what the artboard format forbids that
// a static read can see: a font the board would load from anywhere but Google
// Fonts (a font file the brand serves above all), an @import, links, pictures
// and other loaded addresses (src, srcset, poster, background, SVG image href,
// CSS url() and image-set() in style attributes and <style>, read after the
// CSS escapes are undone and comments dropped; an inline script's text is
// read as markup and CSS too) outside the format's two
// addresses, data: URIs, frames, and a file without the runtime line or a
// readable `$preview`. The render sees the rest (root size, clipping,
// overlaps).

import { JSDOM } from "jsdom"
import { previewSize } from "./canvas"
import { UPLOAD_PREFIX } from "./render-report"

const RUNTIME_LINE = '<script src="./support.js"></script>'
const GOOGLE_FONT_LINK = /^https:\/\/fonts\.(?:googleapis|gstatic)\.com(?:\/|$)/
const NETWORK =
  "the board loads only Google Fonts css2 links and the asset table's /_blob/ addresses"
// Addresses a tag loads. `<a href>` is a link the reader follows, not a load,
// `<link>` has its own check and a frame its own block.
const SKIPPED_TAGS = new Set(["a", "link", "iframe", "object", "embed"])
// The attributes that load an address. `background` is the legacy picture
// attribute Chromium still loads on <body>, <table> and table cells.
const LOADED = new Set([
  "src",
  "srcset",
  "poster",
  "href",
  "xlink:href",
  "background",
])
// `url(` not in a script's `new URL(`, up to its closing bracket or, when it
// never closes, to the end of its declaration, rule or text, where the
// browser also ends it. An unquoted address with a `;` in it is cut there,
// so a message names only its part before the `;`.
const CSS_URL =
  /(?<!\bnew\s+)\burl\(\s*(["']?)(.*?)(?:\1\s*\)|\1?\s*(?=[;}\n]|$))/gi
// A CSS escape: a backslash and up to six hex digits (and one white space
// after them), or a backslash and any other character but a line break.
const CSS_ESCAPE = /\\(?:([0-9A-Fa-f]{1,6})(?:\r\n|[ \t\n\r\f])?|([^\n\r\f]))/g

// A CSS string (kept: a `/*` in it opens no comment) or a comment. A string
// ends at its quote or at a line break.
const CSS_STRING_OR_COMMENT =
  /("(?:\\[\s\S]|[^"\\\n])*"?|'(?:\\[\s\S]|[^'\\\n])*'?)|\/\*[\s\S]*?(?:\*\/|$)/g

// CSS as the browser tokenizes it: comments gone, escapes undone, so that
// `u\72l(` is `url(` and `@\66ont-face` is `@font-face`. A script's text has
// no CSS comments to drop, as its `/*` may stand in a string.
function decodedCss(text: string, comments: boolean): string {
  const bare = comments
    ? text.replace(CSS_STRING_OR_COMMENT, (_, string?: string) => string ?? " ")
    : text
  return bare.replace(CSS_ESCAPE, (_, hex: string | undefined, char = "") => {
    if (hex === undefined) return char
    const code = parseInt(hex, 16)
    return code === 0 || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff)
      ? "\ufffd"
      : String.fromCodePoint(code)
  })
}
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
// are read up to the first one that starts a candidate, so a `data:` inside
// a name (`/_blob/metadata:x.png`) cuts nothing.
function srcsetAddresses(srcset: string): Array<string> {
  const data = srcset.search(/(?:^|[\s,])data:/i)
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

// Every element in document order, the contents of <template>s included.
function allElements(root: ParentNode): Array<Element> {
  return [...root.querySelectorAll("*")].flatMap((el) =>
    el.localName === "template"
      ? [el, ...allElements((el as HTMLTemplateElement).content)]
      : [el]
  )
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
  const parsed = allElements(new JSDOM(html).window.document)
  // A script can write markup and styles into the page, so the text of an
  // inline script is read as markup too (the elements its strings spell) and
  // as CSS below.
  const scripts = parsed
    .filter((el) => el.localName === "script" && !el.hasAttribute("src"))
    .map((el) => el.textContent)
  const elements = [
    ...parsed,
    ...scripts.flatMap((text) => allElements(JSDOM.fragment(text))),
  ]
  // The CSS the browser reads: <style> text and every decoded attribute value
  // (the style attribute, and SVG presentation attributes such as fill, mask
  // or filter, which take a url() too), in document order, then the scripts.
  const css = elements
    .flatMap((el) => [
      el.localName === "style" ? el.textContent : "",
      ...[...el.attributes].map((attribute) => attribute.value),
    ])
    .map((text) => decodedCss(text, true))
    .concat(scripts.map((text) => decodedCss(text, false)))
    .filter((text) => text !== "")
    .join("\n")
  const fontFiles: Array<string> = []
  const addresses: Array<string> = []
  for (const el of elements) {
    const name = el.localName
    for (const { name: attr, value } of el.attributes) {
      if (!LOADED.has(attr)) continue
      if ((attr === "href" || attr === "src") && FONT_ADDRESS.test(value))
        fontFiles.push(value)
      if (SKIPPED_TAGS.has(name)) continue
      // A picture's own src has its own message below.
      if (name === "img" && attr === "src") continue
      if (name === "script" && attr === "src" && value === "./support.js")
        continue
      const fontRuleReads = attr === "href" || attr === "src"
      const read = attr === "srcset" ? srcsetAddresses(value) : [value.trim()]
      for (const address of read)
        if (!allowedOrReported(address, fontRuleReads))
          addresses.push(`an address ${address}: ${NETWORK}`)
    }
  }
  // The raw text is read too, as a quick read of the whole file.
  if (/@font-face/i.test(css) || /@font-face/i.test(html))
    out.push(
      "a @font-face rule: the board loads fonts only from Google Fonts css2 links"
    )
  for (const link of elements.filter((el) => el.localName === "link")) {
    const href = link.getAttribute("href") ?? ""
    if (!GOOGLE_FONT_LINK.test(href))
      out.push(`a link to ${href}: only Google Fonts links are allowed`)
  }
  if (/@import\b/i.test(css) || /@import\b/i.test(html))
    out.push(
      "an @import rule: the board loads fonts only from Google Fonts css2 links"
    )
  out.push(...addresses)
  // An @import is blocked above, whatever it names.
  const loading = css.replace(/@import\b[^;<]*;?/gi, "")
  for (const [, , address] of loading.matchAll(CSS_URL)) {
    if (/^var\(/i.test(address ?? ""))
      out.push(
        `a url() whose address is a var(): the check cannot read the address, and ${NETWORK}`
      )
    else if (FONT_ADDRESS.test(address ?? "")) fontFiles.push(address ?? "")
    else if (!allowedOrReported(address ?? "", true))
      out.push(`a url(${address}): ${NETWORK}`)
  }
  // image-set() also takes a bare quoted address, with no url( before it.
  for (const set of imageSets(loading))
    for (const [, , address] of set.matchAll(/(["'])(.*?)\1/g))
      if (!allowedOrReported(address ?? "", true))
        out.push(`an image-set() address ${address}: ${NETWORK}`)
  for (const file of fontFiles)
    out.push(
      `a font file (${file}): the board does not load the brand's font files`
    )
  for (const img of elements.filter((el) => el.localName === "img")) {
    const src = img.getAttribute("src") ?? ""
    if (!src.startsWith(UPLOAD_PREFIX))
      out.push(
        `a picture at "${src}": pictures come from the asset table's ${UPLOAD_PREFIX} addresses`
      )
  }
  if ([html, css].some((text) => /(?:^|["'(\s=,])data:/im.test(text)))
    out.push("a data: URI: the board writes no file contents into the html")
  for (const tag of ["iframe", "object", "embed"])
    if (
      elements.some((el) => el.localName === tag) ||
      new RegExp(`<${tag}\\b`, "i").test(html)
    )
      out.push(`an <${tag}>: the format allows no iframe, object or embed`)
  return out
}
