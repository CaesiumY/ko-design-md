import type { ViewCounts } from "@/lib/view-counts.functions"

/**
 * The most viewed entry first. Entries with equal counts keep the order they
 * came in, which is added order; one missing from the store counts as 0. Null,
 * no counts at all, leaves the list as it came.
 */
export function rankByViews<T extends { frontmatter: { slug: string } }>(
  list: ReadonlyArray<T>,
  counts: ViewCounts | null
): Array<T> {
  if (counts === null) return [...list]
  const views = (doc: T) => counts[doc.frontmatter.slug] ?? 0
  return [...list].sort((a, b) => views(b) - views(a))
}
