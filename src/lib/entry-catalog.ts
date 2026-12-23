import { entryPaths, entrySummaries } from "virtual:entry-summaries"
import { previewSlugs } from "virtual:preview-slugs"
import { entryBody } from "./content-parser"
import type { EntryFile } from "virtual:entry-summaries"
import type { ServiceDoc, ServiceSummary } from "./content-types"

// The catalog as the pages read it (docs/adr/0018). A route loader runs in the
// browser too, so whatever it imports ships in a page's up-front code. This
// module therefore holds no entry text:
//
// - the list comes from `virtual:entry-summaries`, built at build time;
// - one entry's DESIGN.md, LLM token count and tokens come from that entry's
//   own file, loaded when its page opens (and on hover, through the router's
//   intent preload).
//
// Server routes that need every entry whole read `content-collection`.

// Not eager: each entry becomes its own hashed file (`entry-modules-plugin`).
const ENTRY_FILES = import.meta.glob<EntryFile>("/services/*.md", {
  query: "?entry",
  import: "default",
})

const SUMMARY_BY_SLUG = new Map(
  entrySummaries.map((summary) => [summary.frontmatter.slug, summary])
)

const SLUGS_WITH_PREVIEW = new Set(previewSlugs)

/** Every entry's summary, in catalog order (most recently added first). */
export function getEntrySummaries(): Array<ServiceSummary> {
  return entrySummaries
}

/** A service has a preview when public preview assets include a usable
 *  layout for {slug} — `resolvePreviewLayout` decides which file that is. */
export function hasPreview(slug: string): boolean {
  return SLUGS_WITH_PREVIEW.has(slug)
}

/** Whether `slug` names a catalog entry. False for anything else, of any type. */
export function hasEntry(slug: string): boolean {
  return SUMMARY_BY_SLUG.has(slug)
}

/** One entry, whole — the same doc `content-collection` gives the server. */
export async function loadEntry(slug: string): Promise<ServiceDoc | undefined> {
  const summary = SUMMARY_BY_SLUG.get(slug)
  if (summary === undefined) return undefined
  const filePath = entryPaths[slug]
  const load = filePath === undefined ? undefined : ENTRY_FILES[filePath]
  if (filePath === undefined || load === undefined) return undefined
  const { raw, estimatedTokens, tokens } = await load()
  // The keys in `buildSiteDoc`'s order: the loader's return value is
  // serialized into the page key by key.
  const doc: ServiceDoc = {
    frontmatter: summary.frontmatter,
    raw,
    body: entryBody(raw),
    tagline: summary.tagline,
    filePath,
    estimatedTokens,
  }
  return tokens ? { ...doc, tokens } : doc
}
