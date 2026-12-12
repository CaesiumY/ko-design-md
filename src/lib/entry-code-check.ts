// The marks of entry content that `pnpm test:http` looks for in the code a
// built page loads up front (docs/adr/0018; the chunks come from `upFrontChunks`).
// An entry's own file, loaded with `import()` when its page opens, is the one
// place entry content belongs in client code, and that walk does not reach it.

import type { Chunk } from "./client-bundle"

export interface MarkerFinding {
  /** The chunk's path on the site, e.g. `/assets/index-abc.js`. */
  file: string
  marker: string
  count: number
}

function countOf(text: string, marker: string): number {
  return text.split(marker).length - 1
}

/** Every chunk that carries a marker, with how often, sorted by file. */
export function findMarkers(
  chunks: ReadonlyArray<Chunk>,
  markers: ReadonlyArray<string>
): Array<MarkerFinding> {
  const findings: Array<MarkerFinding> = []
  for (const { file, code } of chunks) {
    for (const marker of markers) {
      const count = countOf(code, marker)
      if (count > 0) findings.push({ file, marker, count })
    }
  }
  return findings.sort((a, b) => a.file.localeCompare(b.file))
}

const MIN_MARKER_LENGTH = 24

// A bundler may escape a quote, backtick, backslash or line break in a
// string, so a value carrying one could be in the code and still not match.
// eslint-disable-next-line no-restricted-syntax -- Checks an untyped JSON field.
function usable(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length >= MIN_MARKER_LENGTH &&
    !/["'`\\\r\n]/.test(value)
  )
}

/** The marks of entry content: the first citation every DESIGN.md body
 *  carries (`[src:1]`; the about page shows `[src:N]`, so the bare prefix is
 *  not one), and one string from each token sidecar long enough to be its own.
 *  The sidecar markers cover entries one by one: a body without `[src:1]` would
 *  still let the check that every marker is in some entry file pass on the
 *  others. A long note comes first (a short one can be a design system name the
 *  home shows), else another long value such as a shadow. A sidecar that yields
 *  no marker throws, since it could slip back into page code unseen. Takes
 *  sidecar JSON text keyed by file name. */
export function entryDataMarkers(
  sidecars: Readonly<Record<string, string>>
): Array<string> {
  const markers = new Set(["[src:1]"])
  for (const [file, text] of Object.entries(sidecars)) {
    // eslint-disable-next-line no-restricted-syntax -- A sidecar's JSON is read as untyped input.
    const data = JSON.parse(text) as Record<string, unknown>
    const rows = Object.values(data)
      .flatMap((list) => (Array.isArray(list) ? list : []))
      // eslint-disable-next-line no-restricted-syntax -- Rows are untyped JSON objects.
      .filter((row): row is Record<string, unknown> => {
        return typeof row === "object" && row !== null
      })
    const marker =
      rows.map((row) => row.note).find(usable) ??
      rows.flatMap((row) => Object.values(row)).find(usable)
    if (marker === undefined) {
      throw new Error(
        `${file}: no value of ${MIN_MARKER_LENGTH} or more characters without quotes or backslashes to find this sidecar by in built code`
      )
    }
    markers.add(marker)
  }
  return [...markers]
}
