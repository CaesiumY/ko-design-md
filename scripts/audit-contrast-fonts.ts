// The page-side half of the unused-font check: what the sweep reads off
// a screen it has already opened. The judging is `src/lib/font-usage.ts`.
//
// A function that runs inside the page, so — like the collector — it cannot
// import and must not close over anything outside itself.
//
// Which faces: the preview's OWN declarations, not every face the document
// ended up with. `document.fonts` also holds what a shared base stylesheet or
// an external stylesheet declares (Pretendard Variable, in the online runs
// where the CDN is not blocked), and those are not the preview's to use or not.
// So the families are first read off the sheets that belong to the preview —
// inline `<style>` and its own same-origin files, never `_runtime` — and only
// faces of those families are returned. A sheet the preview pulls in with
// `@import` is the preview's own on the same terms: it hangs off a
// `CSSImportRule`, not off `document.styleSheets`, so the walk follows it.
// Cross-origin sheets refuse to show their rules and are skipped; that is also
// what keeps external stylesheets out (their faces belong to the weekly font-load job).
//
// A declaration inside a condition no swept screen meets (a `@media` that never
// matches) is not in `document.fonts`, so it is not returned here (ADR 0021).
//
// What is read: `FontFace.status`, nothing else. `FontFaceSet.load()` would
// ask for the face — it would change the very thing being observed — and
// `fonts.ready` is not awaited, because the status of a face the page used is
// already past `unloaded` once layout has run, which the collection before
// this call guarantees. A face still `loading` here is reported as it is.

import type { FontReading } from "../src/lib/font-usage"

export function readOwnFontFaces(): FontReading["faces"] {
  const bare = (name: string): string => name.trim().replace(/^["']|["']$/g, "")
  const declared = new Set<string>()

  // The preview's own: inline `<style>`, or a same-origin file that is not part
  // of the shared runtime. An imported sheet has no owner node, so only its URL
  // can tell.
  const isOwn = (sheet: CSSStyleSheet): boolean => {
    const owner = sheet.ownerNode
    if (owner instanceof Element && owner.localName === "style") return true
    if (sheet.href === null) return false
    const url = new URL(sheet.href)
    return (
      url.origin === location.origin &&
      !url.pathname.startsWith("/preview/_runtime/")
    )
  }

  const seen = new Set<CSSStyleSheet>()
  const walkSheet = (sheet: CSSStyleSheet): void => {
    // A sheet that imports itself, directly or around a loop, is read once.
    if (seen.has(sheet) || !isOwn(sheet)) return
    seen.add(sheet)
    try {
      walk(sheet.cssRules)
    } catch {
      // A sheet whose rules the page may not read.
    }
  }

  const walk = (rules: CSSRuleList): void => {
    for (const rule of Array.from(rules)) {
      if (rule instanceof CSSFontFaceRule) {
        declared.add(bare(rule.style.getPropertyValue("font-family")))
      } else if (rule instanceof CSSImportRule) {
        if (rule.styleSheet !== null) walkSheet(rule.styleSheet)
      } else if ("cssRules" in rule) {
        // @media, @supports, @layer: a face can be declared inside any of them.
        walk((rule as CSSGroupingRule).cssRules)
      }
    }
  }

  for (const sheet of Array.from(document.styleSheets)) walkSheet(sheet)

  return Array.from(document.fonts)
    .filter((face) => declared.has(bare(face.family)))
    .map((face) => ({ family: bare(face.family), status: face.status }))
}
