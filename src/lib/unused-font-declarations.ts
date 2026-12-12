// Fonts a preview declares and, on purpose, never uses (ADR 0021).
//
// The contrast job reads every preview's own `@font-face` families and blocks
// one the page never asks the browser for (`font-usage.ts`). This is the
// register of the ones that are allowed to stay unused, including one used
// only in a state the sweep does not force (a `:focus` rule, a `:hover`
// descendant rule, a `:hover` rule that only applies at a width other than 976).
//
// One record, per slug so previews edited in parallel PRs do not collide, and
// exact in both directions — the same shape as `DARK_OVERRIDE_RULES`. A family
// that is unused and not here fails the job. A family that is here and is used
// now, or is no longer declared, fails it too, so the record follows a preview
// down when a declaration leaves it and cannot sit as headroom. A new entry
// starts with no line; the failure names the family to add if it must.
//
// Write the family name as the preview's `@font-face` spells it, without
// quotes. It is matched without regard to case, as CSS matches family names, so
// "exact" above is about the set (no headroom, no repeats) and not about
// spelling; the same name written twice, however cased, fails as a repeat.
//
// What the register is not: it does not say a font is *wanted*. baemin keeps
// "BM HANNA Air" because its declaration and `NOTICE` line are there for a
// later preview change (removing them is its own work); a font a preview
// should show and does not is a defect to fix, not a line to add here.
//
// Only the unused-declaration check reads this list. Load failures are not
// judged here (ADR 0021); a check for them would need a list of its own, since
// one two-way list shared by both would make every font wrong for one of them.

import type { UnusedFontList } from "./font-usage"

/** Where this register lives, for the messages that point at it. */
export const UNUSED_FONT_DECLARATIONS_FILE =
  "src/lib/unused-font-declarations.ts"

export const UNUSED_FONT_DECLARATIONS: UnusedFontList = {
  baemin: ["BM HANNA Air"],
}
