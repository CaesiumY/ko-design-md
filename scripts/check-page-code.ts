import { readFileSync, readdirSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { upFrontChunks } from "../src/lib/client-bundle"
import { entryDataMarkers, findMarkers } from "../src/lib/entry-code-check"
import type { Chunk } from "../src/lib/client-bundle"

// Run by `pnpm test:http` against the built server: what every page with a
// screen route loads up front. A route's component is code-split into a chunk
// that only its own page loads, so each page is checked, and one detail page
// stands for them all. It must carry no entry content (docs/adr/0018): a chunk
// that does means client code imports the whole catalog, and every page grows
// with every entry. And it must not include shiki: only the detail page's
// DESIGN.md tab highlights, and it loads the highlighter when it does.
//
// No file a page can load, up front or later, may carry the view-count store's
// client or the names of its keys (docs/adr/0026).
//
// The checks read one walk of the served chunks (`upFrontChunks`). Each also
// checks that what it looks for exists in the files the site can load at all,
// (for the store, in the built server), so a renamed chunk or a marker the
// bundler spells differently fails here instead of passing with nothing to find.

const SERVICES_DIR = fileURLToPath(new URL("../services/", import.meta.url))
// One page for every route under src/routes that renders a screen. A new
// screen route is added here too; check-page-code.test.ts fails until it is.
export const PAGES = ["/", "/services/toss", "/about", "/contact", "/privacy"]
const SHIKI_CHUNK = "/vendor-shiki-"

const SERVER_DIR = fileURLToPath(new URL("../.output/server/", import.meta.url))
// The start of the environment variables' names, and of the warnings
// @upstash/redis prints.
const STORE_MARKERS = ["KV_REST_API_", "[Upstash Redis]"]

function assertStoreStaysOnServer(browserChunks: ReadonlyArray<Chunk>): void {
  const serverCode = readdirSync(SERVER_DIR, { recursive: true })
    .map(String)
    .filter((file) => file.endsWith(".mjs"))
    .map((file) => readFileSync(SERVER_DIR + file, "utf8"))
  for (const marker of STORE_MARKERS) {
    if (!serverCode.some((code) => code.includes(marker))) {
      throw new Error(
        `${JSON.stringify(marker)} is not in the built server, so the browser check could not see it; update STORE_MARKERS in scripts/check-page-code.ts`
      )
    }
    const leak = browserChunks.find((chunk) => chunk.code.includes(marker))
    if (leak) {
      throw new Error(
        `${leak.file} carries ${JSON.stringify(marker)}: browser code must reach the view-count store only through src/lib/view-counts.functions.ts`
      )
    }
  }
}

function sidecars(): Record<string, string> {
  return Object.fromEntries(
    readdirSync(SERVICES_DIR)
      .filter((file) => file.endsWith(".tokens.json"))
      .sort()
      .map((file) => [file, readFileSync(SERVICES_DIR + file, "utf8")])
  )
}

function cachedFetch(baseUrl: string): (path: string) => Promise<string> {
  const cache = new Map<string, Promise<string>>()
  return (path) => {
    let body = cache.get(path)
    if (body === undefined) {
      body = fetch(`${baseUrl}${path}`, {
        headers: { Accept: "text/html" },
      }).then((response) => {
        if (!response.ok) {
          throw new Error(`GET ${path}: status ${response.status}`)
        }
        return response.text()
      })
      cache.set(path, body)
    }
    return body
  }
}

function shikiChunks(chunks: ReadonlyArray<Chunk>): Array<string> {
  return chunks
    .map((chunk) => chunk.file)
    .filter((file) => file.includes(SHIKI_CHUNK))
}

export async function assertPageCode(baseUrl: string): Promise<void> {
  const fetchText = cachedFetch(baseUrl)
  const markers = entryDataMarkers(sidecars())
  const everything = await upFrontChunks({
    pages: PAGES,
    fetchText,
    followDynamic: true,
  })

  const unseen = markers.filter(
    (marker) => !everything.some((chunk) => chunk.code.includes(marker))
  )
  if (unseen.length > 0) {
    throw new Error(
      [
        `entry markers not found in any file ${PAGES.join(", ")} can load, so the check below could not see them:`,
        ...unseen.map((marker) => `  ${JSON.stringify(marker)}`),
        "Pick markers as the built entry files spell them (entryDataMarkers in src/lib/entry-code-check.ts).",
      ].join("\n")
    )
  }
  if (shikiChunks(everything).length === 0) {
    throw new Error(
      `no ${SHIKI_CHUNK}*.js among the files ${PAGES.join(", ")} can load; update SHIKI_CHUNK in scripts/check-page-code.ts to the chunk that now holds shiki`
    )
  }

  assertStoreStaysOnServer(everything)

  const problems: Array<string> = []
  for (const page of PAGES) {
    const chunks = await upFrontChunks({ pages: [page], fetchText })
    for (const { file, marker, count } of findMarkers(chunks, markers)) {
      problems.push(
        `  ${page}: ${file}: entry content ${JSON.stringify(marker.slice(0, 40))} ×${count}`
      )
    }
    for (const file of shikiChunks(chunks)) {
      problems.push(`  ${page}: ${file}: shiki`)
    }
  }
  if (problems.length === 0) return
  throw new Error(
    [
      `code ${PAGES.join(", ")} load up front carries what it must not:`,
      ...problems,
      "Client code must not import the whole catalog (src/lib/content-collection.ts is server-only).",
      "The home reads summaries from virtual:entry-summaries; a detail page loads its one entry with loadEntry (docs/adr/0018).",
      "Shiki loads through the dynamic import in src/lib/shiki.ts (#901).",
    ].join("\n")
  )
}
