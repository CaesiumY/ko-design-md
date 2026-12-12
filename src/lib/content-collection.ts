import { siteFrontmatter } from "virtual:site-frontmatter"
import { buildSiteDoc, sortDocsByAdded } from "./content-parser"
import { coerceServiceTokens } from "./service-tokens"
import type { ServiceDoc, ServiceTokens } from "./content-types"

// Every entry, read whole: server routes only (`llms.txt`, `rss.xml`,
// `sitemap.xml`, an entry's `DESIGN.md` and `llms.txt`, the agent responses in
// `src/start.ts`). A page must not import this module: its loader runs in the
// browser too, so every entry's text would ship in each page's up-front code
// (docs/adr/0018). Pages read `entry-catalog`; `pnpm test:http` fails otherwise.

const RAW_MODULES: Record<string, string> = import.meta.glob("/services/*.md", {
  query: "?raw",
  import: "default",
  eager: true,
})

// Token sidecars (`services/{slug}.tokens.json`, from `pnpm tokens:build`). An
// entry without one has no `doc.tokens` here or from `loadEntry`, so its page shows no
// token cards.
// eslint-disable-next-line no-restricted-syntax -- Vite JSON module values are untyped input.
const TOKEN_MODULES: Record<string, unknown> = import.meta.glob(
  "/services/*.tokens.json",
  { import: "default", eager: true }
)

const TOKENS_BY_SLUG = new Map<string, ServiceTokens>(
  Object.entries(TOKEN_MODULES).map(([filePath, data]) => [
    filePath.replace(/^.*\/(.+)\.tokens\.json$/, "$1"),
    coerceServiceTokens(data, filePath),
  ])
)

const DOCS: Array<ServiceDoc> = sortDocsByAdded(
  Object.entries(RAW_MODULES).map(([filePath, raw]) => {
    // The build already failed on an empty key (`siteFrontmatterPlugin`), bar the
    // `FALLBACK_KEYS` of site-frontmatter.ts, so a missing record means the two
    // globs disagree, not an empty entry.
    const frontmatter = siteFrontmatter[filePath]
    if (frontmatter === undefined) {
      throw new Error(
        `[content-collection] ${filePath} has no frontmatter from the build`
      )
    }
    const doc = buildSiteDoc(filePath, raw, frontmatter)
    const tokens = TOKENS_BY_SLUG.get(doc.frontmatter.slug)
    return tokens ? { ...doc, tokens } : doc
  })
)

const BY_SLUG = new Map(DOCS.map((d) => [d.frontmatter.slug, d]))

export function getAllServices(): Array<ServiceDoc> {
  return DOCS
}

export function getServiceBySlug(slug: string): ServiceDoc | undefined {
  return BY_SLUG.get(slug)
}

export { truncateForMeta } from "./content-parser"
