// HTML -> Markdown extraction. Pure: deterministic, no I/O.

import { JSDOM } from "jsdom"
import { Readability } from "@mozilla/readability"
import TurndownService from "turndown"
import { INLINE_IMAGE_PLACEHOLDER, isBase64ImageDataUri } from "./images"

export interface ExtractResult {
  title: string
  /**
   * Clean Markdown of the main content. External images stay as absolute URLs
   * and base64 `data:` images are preserved inline; the crawler localizes both
   * afterward. Non-base64 data URIs are dropped to a placeholder here.
   */
  markdown: string
  /** Length of extracted plain text — used to detect JS-shell pages. */
  chars: number
}

// Documentation-site chrome that Readability frequently leaves inside the
// article: heading anchor links, breadcrumbs, prev/next pagers, "edit this
// page" links, and the in-page table of contents. On non-matching sites
// these selectors simply match nothing.
const CHROME_SELECTORS = [
  "a.hash-link",
  ".theme-doc-breadcrumbs",
  ".pagination-nav",
  ".theme-edit-this-page",
  ".table-of-contents",
]

/**
 * Clean a documentation page's DOM before extraction:
 *
 *  1. Remove residual doc-site chrome elements.
 *  2. Rebuild code-block line breaks. Syntax highlighters (Prism / Docusaurus
 *     `.token-line`, Shiki `.line`) render each code line as its own span, so
 *     `textContent` collapses the block onto one line, or doubles every break
 *     where the spans carry their own newline. The `<pre><code>` wrapper stays
 *     so Turndown still emits a fenced code block.
 *
 * This must run before Readability, which strips class attributes — the
 * `.token-line` / `.line` signal only exists on the raw DOM.
 */
function preprocessDom(doc: Document): void {
  for (const selector of CHROME_SELECTORS) {
    for (const el of doc.querySelectorAll(selector)) el.remove()
  }
  for (const pre of doc.querySelectorAll("pre")) {
    for (const br of pre.querySelectorAll("br")) br.replaceWith("\n")
    const lineEls = pre.querySelectorAll(".token-line, .line")
    if (lineEls.length === 0) continue
    const code = Array.from(lineEls)
      .map((line) => (line.textContent ?? "").replace(/[\r\n]+$/, ""))
      .join("\n")
    const codeEl = pre.querySelector("code") ?? doc.createElement("code")
    codeEl.textContent = code
    pre.replaceChildren(codeEl)
  }
}

function createTurndown(): TurndownService {
  return new TurndownService({
    headingStyle: "atx",
    codeBlockStyle: "fenced",
    bulletListMarker: "-",
    hr: "---",
    emDelimiter: "_",
  })
}

/**
 * Extract the main content of an HTML page as Markdown. The JSDOM is built with
 * the real page URL so Readability rewrites relative `href`/`src` to absolute
 * URLs, and external images keep their original links.
 */
export function htmlToMarkdown(html: string, pageUrl: string): ExtractResult {
  const dom = new JSDOM(html, { url: pageUrl })
  try {
    const doc = dom.window.document
    preprocessDom(doc)
    const fallbackTitle = doc.title.trim() || pageUrl

    const article = new Readability(doc).parse()
    // Base64 `data:` images stay (the crawler decodes them into files); other
    // data URIs become a placeholder, as their payloads can break Markdown link
    // syntax. The `(?<![\w-])` lookbehind leaves `data-src` alone, which `\b`
    // would not. Rewriting Readability's output, ahead of Turndown, keeps the
    // built-in image rule rendering alt/title.
    const contentHtml = (article?.content ?? "").replace(
      /(?<![\w-])src="(data:[^"]*)"/gi,
      (whole, uri: string) =>
        isBase64ImageDataUri(uri) ? whole : `src="${INLINE_IMAGE_PLACEHOLDER}"`
    )
    const markdown = contentHtml
      ? createTurndown().turndown(contentHtml).trim()
      : ""
    const text = (article?.textContent ?? "").trim()

    return {
      title: (article?.title ?? "").trim() || fallbackTitle,
      markdown,
      chars: text.length,
    }
  } finally {
    // Release the jsdom window so large crawls don't accumulate memory.
    dom.window.close()
  }
}
