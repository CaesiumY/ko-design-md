export const CATEGORIES = [
  "finance",
  "messenger",
  "commerce",
  "delivery",
  "mobility",
  "content",
  "community",
  "travel",
  "gov",
  "developer",
  "education",
  "career",
  "etc",
] as const

export type Category = (typeof CATEGORIES)[number]

// Always Korean: an entry is one Korean design.md (docs/adr/0001-korean-design-md-only.md).
export type Lang = "ko"

export interface ServiceFrontmatter {
  name: string
  design_system_name?: string
  slug: string
  category: Category
  last_updated: string
  /**
   * Date the entry first landed in the catalog (ISO YYYY-MM-DD); the catalog's
   * ordering key (`sortDocsByAdded`). Required: the site leaves it "" when
   * absent, which `missing-created-at` in draft-validator blocks in CI; written
   * with no value, it fails the site's build (`site-frontmatter.ts`).
   */
  created_at: string
  lang: Lang
  estimated_tokens?: number
  /**
   * Required in practice (`missing-logo` in draft-validator). Optional in the
   * type only for a takedown (`LOGO_TAKEDOWNS`); the OG build then falls back to text.
   */
  logo?: string
}

/**
 * The frontmatter keys the site reads, as the build hands them over
 * (`virtual:site-frontmatter`): each present only when the entry writes it.
 * `buildSiteDoc` derives what is missing.
 */
export type SiteFrontmatter = Partial<
  Omit<ServiceFrontmatter, "category" | "lang"> & {
    category: string
    lang: string
  }
>

/**
 * A single design token row, normalized from a service's prose YAML into the
 * sidecar (`services/{slug}.tokens.json`). The sidecar is derived; the
 * DESIGN.md stays the source of record.
 */
export interface ColorToken {
  name: string
  /** Renderable color string (OKLCH/hex/rgb). A reference row carries the
   *  colour its reference resolves to, so a reader never follows `ref` to
   *  paint. */
  value: string
  /** Usage note lifted from the YAML inline comment, when present. */
  note?: string
  /** Subsection the token was grouped under (### heading), when present. */
  group?: string
  /** The `colors:` key a reference row (`"{colors.x}"`) points at — the first
   *  hop, not the end of a chain. Only reference rows carry it. */
  ref?: string
}

export interface TypeToken {
  name: string
  /** Font size with unit (e.g. "56px", "1.625rem"). */
  size?: string
  weight?: number
  /** Line height as authored: a ratio ("1.30") or an absolute ("50px"). */
  lineHeight?: string
  /** Letter spacing as authored (e.g. "-0.005em"). */
  tracking?: string
  /** Font family / role info that doesn't fit the numeric columns. */
  note?: string
}

export interface SpacingToken {
  name: string
  value: string
  /** Numeric px for bar scaling; null when non-px (e.g. "50%"). */
  px: number | null
  /** Usage note lifted from the YAML inline comment, when present. Carries
   *  provenance caveats, so the card can't read as an authoritative measurement. */
  note?: string
}

export interface RadiusToken {
  name: string
  value: string
  px: number | null
  /** Usage note lifted from the YAML inline comment, when present. */
  note?: string
}

export interface ElevationToken {
  name: string
  /** Full CSS box-shadow value, comma-joined when the token stacks layers. */
  value: string
  /** Usage note lifted from the YAML inline comment, when present. */
  note?: string
  // No `group`: only ColorBlock renders grouped, so the extractor drops an
  // `elevation:` map's `## label` lines.
}

export interface ServiceTokens {
  colors: Array<ColorToken>
  typography: Array<TypeToken>
  spacing: Array<SpacingToken>
  radius: Array<RadiusToken>
  /** Absent, not empty, when `## Elevation & Depth` publishes no shadow value
   *  (bezier maps levels to usage labels, class101 to z-indices). */
  elevation?: Array<ElevationToken>
}

/**
 * The subset of a `ServiceDoc` the catalog LIST needs: what a row renders and
 * what the filter reads. The home loader's return value is serialized into the
 * HTML verbatim, so what only the detail page shows stays out. `ServiceDoc`
 * extends this, so a full doc still type-checks where a summary is expected;
 * the home loader reads `getEntrySummaries()` (docs/adr/0018). `pnpm test:http`
 * checks only the code a page loads up front, not the loader data in the HTML.
 */
export interface ServiceSummary {
  frontmatter: ServiceFrontmatter
  tagline: string
}

export interface ServiceDoc extends ServiceSummary {
  raw: string
  body: string
  filePath: string
  /** How many LLM tokens the DESIGN.md takes, as written or estimated. */
  estimatedTokens: number
  /**
   * Normalized design tokens from the `{slug}.tokens.json` sidecar; undefined
   * without one, and the detail page then shows no token cards.
   */
  tokens?: ServiceTokens
}
