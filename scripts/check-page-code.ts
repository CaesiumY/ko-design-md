import { readFileSync, readdirSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { upFrontChunks } from "../src/lib/client-bundle"
import { entryDataMarkers, findMarkers } from "../src/lib/entry-code-check"
import type { Chunk } from "../src/lib/client-bundle"

// Run by `pnpm test:http` against the built server: what every page with a
// screen route loads up front (#330). A route's component is code-split into a
// chunk that only its own page loads, so each page is checked, and one detail
// page stands for them all. It must carry no entry content (#900,
// docs/adr/0018): a chunk that does means someone imported the whole catalog
// into client code again, and every page would grow with every entry once
// more. And it must not include shiki (#901): only the detail page's DESIGN.md
// tab highlights, and it loads the highlighter when it does.
//
// Both checks read one walk of the served chunks (`upFrontChunks`). Each also
// checks that what it looks for exists in the files the site can load at all,
// so a renamed chunk or a marker the bundler spells differently fails here
// instead of passing with nothing to find.

const SERVICES_DIR = fileURLToPath(new URL("../services/", import.meta.url))
// One page for every route under src/routes that renders a screen. A new
// screen route is added here too; check-page-code.test.ts fails until it is.
export const PAGES = ["/", "/services/toss", "/about", "/contact", "/privacy"]
const SHIKI_CHUNK = "/vendor-shiki-"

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
