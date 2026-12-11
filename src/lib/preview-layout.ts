// Which files hold a slug's preview.
//
// Two layouts exist. The catalogue ships the merged one: a single `preview.html`
// holding both themes. The split one (`light.html` + `dark.html`) is still
// resolvable for staging (`validate:previews --light … --dark …`), but
// `preview-dark-copy-corpus.test.ts` fails on a slug shipped that way in
// `public/preview/`.
//
// Readers ask here rather than joining a filename themselves: a reader that
// hardcodes `light.html` does not fail when the layout changes, it silently
// checks nothing.
//
// `src/lib/preview-validator.ts` deliberately still validates the two halves as
// a pair; `src/lib/preview-halves.ts` rebuilds them from a merged file, so the
// validator never needs this module.
//
// The drift check reads a merged file unchanged because it skips declarations
// scoped under `[data-theme="dark"]`. That is a CONTRACT: the merged file must
// scope its dark tokens there, not at `:root`, or every dark token reads as drift.

export const MERGED_PREVIEW_FILE = "preview.html"
export const LIGHT_PREVIEW_FILE = "light.html"
export const DARK_PREVIEW_FILE = "dark.html"

// Which of the two shapes a slug is in. Filenames come from `lightScopeFile`.
export type PreviewLayout = "merged" | "split"

/**
 * Resolve the preview layout for one slug, given a predicate that answers
 * whether a filename exists in that slug's directory.
 *
 * Taking `exists` as an argument rather than touching `fs` keeps this testable
 * without a fixture tree, and lets the two callers keep their own base paths
 * (they resolve the preview directory differently).
 *
 * Returns `null` when no layout is usable — which covers the half-generated
 * slug (one theme file, no merged file) as well as the empty directory, since
 * neither is something a gate can judge. Callers must treat `null` as an error,
 * never as "nothing to check".
 */
export function resolvePreviewLayout(
  exists: (file: string) => boolean
): PreviewLayout | null {
  // Merged wins while both layouts exist, because merged is what the site serves
  // (`preview-frame.tsx`, and the Vite plugin in `vite.config.ts` asks this
  // resolver). Judging unserved halves would let the shipped file drift while the
  // gate stays green, so convert and delete the halves in one commit.
  //
  // A lone `light.html` is a half-generated slug, not a usable split layout.
  if (exists(MERGED_PREVIEW_FILE)) return "merged"
  if (exists(LIGHT_PREVIEW_FILE) && exists(DARK_PREVIEW_FILE)) return "split"
  return null
}

/**
 * The file whose light-scope token definitions the drift check should read.
 *
 * For the split layout that is `light.html`: `dark.html` redefines the same
 * tokens at `:root` by design, so comparing it against the md's light values
 * reports drift that is not drift. For the merged layout it is the one file —
 * its dark block is scoped and therefore skipped by the drift walker.
 */
export function lightScopeFile(layout: PreviewLayout): string {
  return layout === "merged" ? MERGED_PREVIEW_FILE : LIGHT_PREVIEW_FILE
}
