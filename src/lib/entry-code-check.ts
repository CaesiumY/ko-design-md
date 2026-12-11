// The marks of entry content that `pnpm test:http` looks for in the code a
// built page loads up front (#330, #900, docs/adr/0018). Which chunks those
// are is `upFrontChunks` (client-bundle.ts); an entry's own file, loaded with
// `import()` when its page opens, is the one place entry content belongs in
// client code, and that walk does not reach it.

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
 *  carries (`[src:1]`; the about page shows the form itself as `[src:N]`, so
 *  the bare prefix is not one), and one string from each token sidecar long
 *  enough to be its own. If a body ever lacked `[src:1]`, the check that every
 *  marker is in some entry file would still pass on the others; the sidecar
 *  markers cover each entry one by one. A note comes first: a short one can also be an entry's design system
 *  name, which the home rightly shows, so it has to be long. A sidecar whose
 *  notes are all short (hex codes) is marked by another long value, such as a
 *  shadow. Every sidecar yields a marker, or this throws: one that yields
 *  none could slip back into page code unseen. Keyed by sidecar file name,
 *  valued by its JSON text. */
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
