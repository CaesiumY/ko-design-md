import type { ServiceTokens } from "./content-types"

// A token sidecar (`services/{slug}.tokens.json`) checked into the shape the site renders. The
// server (`content-collection`) and the build of each entry's detail-page file
// (`entry-modules-plugin.ts`, docs/adr/0018) both go through this, so a malformed sidecar fails
// the same way on either path. Its errors use `[content-collection]`, the prefix the server's
// other load errors carry.

export function coerceServiceTokens(
  // eslint-disable-next-line no-restricted-syntax -- Narrows a token sidecar's parsed JSON.
  data: unknown,
  filePath: string
): ServiceTokens {
  if (typeof data !== "object" || data === null) {
    throw new Error(
      `[content-collection] token sidecar ${filePath} must be a JSON object`
    )
  }
  // eslint-disable-next-line no-restricted-syntax -- Narrowed JSON object fields remain untyped.
  const d = data as Record<string, unknown>
  for (const key of [
    "colors",
    "typography",
    "spacing",
    "radius",
    "elevation",
  ] as const) {
    if (d[key] !== undefined && !Array.isArray(d[key])) {
      throw new Error(
        `[content-collection] ${filePath}: tokens.${key} must be an array`
      )
    }
  }
  // Field-level guard for colors and elevation only: their `value` is rendered straight into a
  // CSS `background` / `style={{ boxShadow }}`, so a malformed entry would silently paint nothing
  // (or inject an arbitrary CSS value). Typography / spacing / radius fields are optional and
  // land in `style={{ fontSize, lineHeight, … }}`, where CSS simply ignores an invalid value, so
  // the asymmetry is intentional.
  for (const field of ["colors", "elevation"] as const) {
    // eslint-disable-next-line no-restricted-syntax -- JSON array entries need field checks.
    for (const row of (d[field] as Array<unknown> | undefined) ?? []) {
      if (
        typeof row !== "object" ||
        row === null ||
        // eslint-disable-next-line no-restricted-syntax -- Validates an untyped JSON name field.
        typeof (row as { name?: unknown }).name !== "string" ||
        // eslint-disable-next-line no-restricted-syntax -- Validates an untyped JSON value field.
        typeof (row as { value?: unknown }).value !== "string"
      ) {
        throw new Error(
          `[content-collection] ${filePath}: every ${field} entry needs a string name and value`
        )
      }
    }
  }
  return {
    colors: (d.colors as ServiceTokens["colors"] | undefined) ?? [],
    typography: (d.typography as ServiceTokens["typography"] | undefined) ?? [],
    spacing: (d.spacing as ServiceTokens["spacing"] | undefined) ?? [],
    radius: (d.radius as ServiceTokens["radius"] | undefined) ?? [],
    // Optional by design: entries whose Elevation section publishes no shadow
    // value omit the key, so preserve `undefined` rather than inventing [].
    ...(d.elevation === undefined
      ? {}
      : { elevation: d.elevation as ServiceTokens["elevation"] }),
  }
}
