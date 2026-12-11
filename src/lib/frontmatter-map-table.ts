// Every frontmatter map, and what each reader does with it — written ONCE. The
// readers' map lists are filters over this table, so a new map cannot be skipped
// in silence by one of them.
//
// No imports, on purpose: the frontmatter reader and the draft validator both
// read this, so it must sit below them.

export interface FrontmatterMapTraits {
  /** A map the spec schema knows. False is catalog-only — values the spec has
   *  no field for, which its linter ignores. No reader filters on it yet; it
   *  tells a contributor what a spec tool will see. */
  spec: boolean
  /** A namespace a body `{map.name}` reference can point into
   *  (`unresolved-token-ref`). */
  reference: boolean
  /** Flat map: each row is one token, judged by the OKLCH rules, and a map
   *  under a row is blocked (`scanFrontmatterTokens`). Typography and
   *  components nest one level, so each has its own shape rule
   *  (`checkTypographyStyles`, `checkComponents`). */
  rowScan: boolean
}

/** Key order is the order the unknown-key advice lists them in. */
export const FRONTMATTER_MAPS = {
  colors: {
    spec: true,
    reference: true,
    rowScan: true,
  },
  typography: {
    spec: true,
    reference: true,
    rowScan: false,
  },
  spacing: {
    spec: true,
    reference: true,
    rowScan: true,
  },
  rounded: {
    spec: true,
    reference: true,
    rowScan: true,
  },
  // The spec's component map. Not a sidecar token map: only the spec linter
  // reads it, straight from the file.
  components: {
    spec: true,
    reference: true,
    rowScan: false,
  },
  // Shadows. The spec model has no elevation category, so the linter resolves
  // nothing from it — but it lints clean, and the sidecar reads it. Its rows
  // stay under the row rules.
  elevation: {
    spec: false,
    reference: true,
    rowScan: true,
  },
  // Catalog-only maps, for values the spec schema has no field for.
  gradients: {
    spec: false,
    reference: true,
    rowScan: false,
  },
  opacity: {
    spec: false,
    reference: true,
    rowScan: false,
  },
  grid: {
    spec: false,
    reference: true,
    rowScan: false,
  },
  fonts: {
    spec: false,
    reference: true,
    rowScan: false,
  },
} as const satisfies Record<string, FrontmatterMapTraits>

export type FrontmatterMapName = keyof typeof FRONTMATTER_MAPS

/** Every map name, in table order. */
export const FRONTMATTER_MAP_KEYS = Object.keys(
  FRONTMATTER_MAPS
) as ReadonlyArray<FrontmatterMapName>

function mapsWhere(
  trait: keyof FrontmatterMapTraits
): ReadonlyArray<FrontmatterMapName> {
  return FRONTMATTER_MAP_KEYS.filter((name) => FRONTMATTER_MAPS[name][trait])
}

export const REFERENCE_MAP_KEYS = mapsWhere("reference")
export const ROW_SCAN_MAP_KEYS = mapsWhere("rowScan")
