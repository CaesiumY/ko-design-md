// The page-side half of the unused-font check: what the sweep reads off a
// screen it has already opened. The judging is `src/lib/font-usage.ts`, and
// which faces count is ADR 0021.
//
// A function that runs inside the page, so — like the collector — it cannot
// import and must not close over anything outside itself.
//
// The families are read off the preview's own sheets first and only faces of
// those families are returned, because `document.fonts` also holds what the
// shared base stylesheet and external stylesheets declare. An `@import`ed sheet
// hangs off a `CSSImportRule`, not `document.styleSheets`, so the walk follows
// it. Cross-origin sheets refuse to show their rules and are skipped.
//
// Only `FontFace.status` is read. `FontFaceSet.load()` would ask for the face
// and change what is observed, and `fonts.ready` is not awaited: the collection
// before this call has run layout, so a face the page used is already past
// `unloaded`. A face still `loading` here is reported as it is.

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
