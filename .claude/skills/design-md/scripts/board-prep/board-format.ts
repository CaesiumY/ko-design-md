// Board prep, design board: the format check an artboard's author runs
// before rendering. It reads the file as text and blocks what the artboard
// format forbids that a static read can see: a font the board would load
// from anywhere but Google Fonts (a font file the brand serves above all),
// links and pictures outside the format's two addresses, data: URIs, frames,
// and a file without the runtime line or a readable `$preview`. The render
// sees the rest (root size, clipping, overlaps).

import { previewSize } from "./canvas"
import { UPLOAD_PREFIX } from "./render-report"

const RUNTIME_LINE = '<script src="./support.js"></script>'
const GOOGLE_FONT_LINK = /^https:\/\/fonts\.(?:googleapis|gstatic)\.com(?:\/|$)/
// A font file named in any attribute or `url(…)`, with or without a query.
const FONT_FILE =
  /(?:url\(\s*["']?|(?:href|src)\s*=\s*["'])([^"')\s]*?\.(?:woff2?|ttf|otf|eot)(?:[?#][^"')\s]*)?)/gi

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
  for (const m of html.matchAll(FONT_FILE))
    out.push(
      `a font file (${m[1]}): the board does not load the brand's font files`
    )
  for (const tag of html.match(/<img\b[^>]*>/gi) ?? []) {
    const src = /\bsrc\s*=\s*["']([^"']*)["']/i.exec(tag)?.[1] ?? ""
    if (!src.startsWith(UPLOAD_PREFIX))
      out.push(
        `a picture at "${src}": pictures come from the asset table's ${UPLOAD_PREFIX} addresses`
      )
  }
  if (/["'(\s]data:/i.test(html))
    out.push("a data: URI: the board writes no file contents into the html")
  for (const tag of ["iframe", "object", "embed"])
    if (new RegExp(`<${tag}\\b`, "i").test(html))
      out.push(`an <${tag}>: the format allows no iframe, object or embed`)
  return out
}
