// The catalog as the E2E suite expects to see it, read straight from
// services/*.md so no assertion hardcodes an entry count, an order or a
// category — a new entry must not break an unrelated smoke.
//
// src/lib/content-collection.ts uses Vite's import.meta.glob and cannot run in
// Playwright's plain Node, so this reads with fs, like scripts/build-tokens.ts.
//
// Entries are read with the site's `buildDoc` and labelled with its
// `getCategoryStyle`, so this suite does not guard those (unit tests do). The
// filtering is NOT shared: the rules below are written from what the home page
// promises, never imported from the site's filter code — a test that reused it
// would pass along with any regression in it.
import { readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { buildDoc } from "../../src/lib/site-frontmatter"
import { getCategoryStyle } from "../../src/lib/category-style"
import { defined } from "../../src/lib/defined"
import type { ServiceDoc } from "../../src/lib/content-types"

const SERVICES_DIR = fileURLToPath(new URL("../../services", import.meta.url))

export const catalog: Array<ServiceDoc> = readdirSync(SERVICES_DIR)
  .filter((fileName) => fileName.endsWith(".md"))
  .map((fileName) =>
    // Same path shape as import.meta.glob so deriveSlug() agrees with the site.
    buildDoc(
      `/services/${fileName}`,
      readFileSync(join(SERVICES_DIR, fileName), "utf-8")
    )
  )

export function servicePath(doc: ServiceDoc): string {
  return `/services/${doc.frontmatter.slug}`
}

export function bySlug(slug: string): ServiceDoc {
  const doc = catalog.find((d) => d.frontmatter.slug === slug)
  if (!doc) throw new Error(`no catalog entry with slug "${slug}"`)
  return doc
}

export interface CategoryFacet {
  category: string
  /** The sidebar button's accessible name: Korean label + entry count. */
  buttonName: string
  docs: Array<ServiceDoc>
}

/** The category holding the most entries — the filter's least trivial case. */
export function largestCategory(): CategoryFacet {
  const groups = new Map<string, Array<ServiceDoc>>()
  for (const doc of catalog) {
    const category = doc.frontmatter.category
    groups.set(category, [...(groups.get(category) ?? []), doc])
  }
  const [category, docs] = defined(
    [...groups.entries()].sort(
      ([a, aDocs], [b, bDocs]) =>
        bDocs.length - aDocs.length || a.localeCompare(b)
    )[0],
    "at least one entry in services/"
  )
  return {
    category,
    buttonName: `${getCategoryStyle(category).koLabel} ${docs.length}`,
    docs,
  }
}

/**
 * Entries a search for `query` should list: those where at least one searched
 * field contains it, case-insensitively. Checked field by field, as the rule
 * reads — a query spanning two fields is not a promised match.
 */
export function searchMatches(query: string): Array<ServiceDoc> {
  const needle = query.trim().toLowerCase()
  return catalog.filter((doc) =>
    [
      doc.frontmatter.name,
      doc.frontmatter.design_system_name,
      doc.frontmatter.slug,
      doc.tagline,
    ].some((field) => field?.toLowerCase().includes(needle))
  )
}
