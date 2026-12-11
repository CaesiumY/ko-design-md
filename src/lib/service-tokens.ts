import type { ServiceTokens } from "./content-types"

// A token sidecar (`services/{slug}.tokens.json`) checked into the shape the
// site renders. The server reads every sidecar through `content-collection`;
// the build checks each one again as it writes that entry's own file for the
// detail page (`entry-modules-plugin.ts`, docs/adr/0018). Both go through
// this, so a malformed sidecar fails the same way on either path. The messages
// keep the `[content-collection]` prefix they had when this lived there.

export function coerceServiceTokens(
  // eslint-disable-next-line no-restricted-syntax -- This function narrows a token sidecar's parsed JSON.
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
  // Field-level guard for colors only. `value` is rendered straight into a CSS
  // `background`, so a malformed entry would silently paint an empty swatch (or
  // inject an arbitrary CSS value) — a silent visual failure worth a loud throw.
  // Typography / spacing / radius fields are deliberately NOT guarded here: they
  // are all optional and land in `style={{ fontSize, lineHeight, … }}`, where an
  // invalid value is simply ignored by CSS (graceful degradation, not a silent
  // gap), so the asymmetry is intentional.
  // Elevation joins colors under the same rule for the same reason: its `value`
  // is rendered straight into `style={{ boxShadow }}`, so a malformed entry
  // paints nothing (or injects arbitrary CSS) instead of degrading gracefully.
  for (const field of ["colors", "elevation"] as const) {
    // eslint-disable-next-line no-restricted-syntax -- JSON array entries require field-level validation.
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
