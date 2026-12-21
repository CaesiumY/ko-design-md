// What a browser takes an element's `role` attribute to be.

// ARIA `role` is a fallback list: the first token the browser recognises wins.
// Enough of the vocabulary to tell the roles the preview checks read (`img`,
// `tablist`, `radiogroup`, `tab`) from a role listed ahead of them; an
// unknown token (`graphics-unknown`) is skipped, as a browser would.
const ARIA_ROLES = new Set(
  (
    "alert alertdialog application article banner blockquote button caption " +
    "cell checkbox code columnheader combobox complementary contentinfo " +
    "definition deletion dialog document emphasis feed figure form generic " +
    "grid gridcell group heading img image insertion link list listbox " +
    "listitem log main mark marquee math menu menubar menuitem " +
    "menuitemcheckbox menuitemradio meter navigation none note option " +
    "paragraph presentation progressbar radio radiogroup region row rowgroup " +
    "rowheader scrollbar search searchbox separator slider spinbutton status " +
    "strong subscript superscript switch tab table tablist tabpanel term " +
    "textbox time timer toolbar tooltip tree treegrid treeitem"
  ).split(" ")
)

/** The role a browser takes a `role` attribute to give, or null for none. */
export function effectiveRole(value: string | undefined): string | null {
  if (value === undefined) return null
  for (const token of value.toLowerCase().split(/\s+/)) {
    if (ARIA_ROLES.has(token)) return token
  }
  return null
}

// ARIA 1.3 adds `image` as a synonym of `img`, so either names the picture.
const IMAGE_ROLES = new Set(["img", "image"])

/** Whether a `role` attribute makes its element one picture. */
export const isImageRole = (value: string | undefined): boolean =>
  IMAGE_ROLES.has(effectiveRole(value) ?? "")
