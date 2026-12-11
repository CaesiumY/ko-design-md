// What `pnpm test:http` checks on the built site so entry content stays out of
// the code every page loads up front (#330, #900, docs/adr/0018).
//
// "Up front" is what a page's HTML names as a module script or a
// modulepreload, and everything those import statically. A dynamic `import()`
// is not followed: an entry's own file is loaded that way when its detail page
// opens, and that file is the one place entry content belongs in client code.

const ASSET_REF =
  /<(?:script\b[^>]*\btype="module"[^>]*\bsrc|link\b[^>]*\brel="modulepreload"[^>]*\bhref)="([^"]+\.js)"/g

// `import{a}from"./x.js"`, `export{a}from"./x.js"`, `import*as a from"./x.js"`
// and the side-effect `import"./x.js"`. A dynamic `import("./x.js")` has a
// parenthesis between the keyword and the quote, so neither form matches it.
const STATIC_IMPORT =
  /(?:\bfrom\s*|\bimport\s*)["'`](\.{1,2}\/[^"'`]+\.js)["'`]/g

export interface EntryDataFinding {
  /** The chunk's path on the site, e.g. `/assets/index-abc.js`. */
  file: string
  marker: string
  count: number
}

interface CheckOptions {
  /** Site paths whose HTML names the up-front code, e.g. `/`. */
  pages: ReadonlyArray<string>
  /** Text that only entry content carries (`entryDataMarkers`). */
  markers: ReadonlyArray<string>
  /** Reads a site path's body; throws when it cannot. */
  fetchText: (path: string) => Promise<string>
}

function resolveChunk(from: string, specifier: string): string {
  return new URL(specifier, `http://site${from}`).pathname
}

function countOf(text: string, marker: string): number {
  return text.split(marker).length - 1
}

/** Every up-front chunk of the given pages that carries a marker. */
export async function findEntryDataInEntryCode({
  pages,
  markers,
  fetchText,
}: CheckOptions): Promise<Array<EntryDataFinding>> {
  const seen = new Set<string>()
  const queue: Array<string> = []
  for (const page of pages) {
    const html = await fetchText(page)
    const roots = [...html.matchAll(ASSET_REF)].map((m) => m[1])
    if (roots.length === 0) {
      throw new Error(
        `${page}: the HTML names no module script or modulepreload, so there is no entry code to check`
      )
    }
    queue.push(...roots.map((root) => resolveChunk(page, root)))
  }

  const findings: Array<EntryDataFinding> = []
  while (queue.length > 0) {
    const file = queue.shift()!
    if (seen.has(file)) continue
    seen.add(file)
    const code = await fetchText(file)
    for (const marker of markers) {
      const count = countOf(code, marker)
      if (count > 0) findings.push({ file, marker, count })
    }
    for (const m of code.matchAll(STATIC_IMPORT)) {
      queue.push(resolveChunk(file, m[1]))
    }
  }
  return findings.sort((a, b) => a.file.localeCompare(b.file))
}

const MIN_NOTE_LENGTH = 24

/** The marks of entry content: the citation mark every DESIGN.md body carries
 *  (`[src:N]`), and from each token sidecar its first note long enough to be
 *  its own (one with no quote or backslash, so a bundler's string escaping
 *  cannot hide it). Keyed by sidecar file name, valued by its JSON text. */
export function entryDataMarkers(
  sidecars: Readonly<Record<string, string>>
): Array<string> {
  const markers = ["[src:"]
  for (const text of Object.values(sidecars)) {
    // eslint-disable-next-line no-restricted-syntax -- A sidecar's JSON is read as untyped input.
    const data = JSON.parse(text) as Record<string, unknown>
    const note = Object.values(data)
      .flatMap((rows) => (Array.isArray(rows) ? rows : []))
      // eslint-disable-next-line no-restricted-syntax -- Rows are untyped JSON objects.
      .map((row: { note?: unknown }) => row.note)
      .find(
        (n): n is string =>
          typeof n === "string" &&
          n.length >= MIN_NOTE_LENGTH &&
          !/["'`\\]/.test(n)
      )
    if (note !== undefined) markers.push(note)
  }
  return markers
}
