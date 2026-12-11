import { readFileSync, readdirSync } from "node:fs"
import { fileURLToPath } from "node:url"
import {
  entryDataMarkers,
  findEntryDataInEntryCode,
} from "../src/lib/entry-code-check"

// Run by `pnpm test:http` against the built server: the home and a detail
// page must load no entry content up front (#330, #900, docs/adr/0018). A
// chunk that does means someone imported the whole catalog into client code
// again, and the home would grow with every entry once more.

const SERVICES_DIR = fileURLToPath(new URL("../services/", import.meta.url))
const PAGES = ["/", "/services/toss"]

function sidecars(): Record<string, string> {
  return Object.fromEntries(
    readdirSync(SERVICES_DIR)
      .filter((file) => file.endsWith(".tokens.json"))
      .sort()
      .map((file) => [file, readFileSync(SERVICES_DIR + file, "utf8")])
  )
}

export async function assertNoEntryDataInEntryCode(
  baseUrl: string
): Promise<void> {
  const findings = await findEntryDataInEntryCode({
    pages: PAGES,
    markers: entryDataMarkers(sidecars()),
    fetchText: async (path) => {
      const response = await fetch(`${baseUrl}${path}`, {
        headers: { Accept: "text/html" },
      })
      if (!response.ok) {
        throw new Error(`GET ${path}: status ${response.status}`)
      }
      return response.text()
    },
  })
  if (findings.length === 0) return
  const lines = findings.map(
    ({ file, marker, count }) =>
      `  ${file}: ${JSON.stringify(marker.slice(0, 40))} ×${count}`
  )
  throw new Error(
    [
      `entry content found in code ${PAGES.join(" and ")} load up front:`,
      ...lines,
      "Client code must not import the whole catalog (src/lib/content-collection.ts is server-only).",
      "The home reads summaries from virtual:entry-summaries; a detail page loads its one entry with loadEntry (docs/adr/0018).",
    ].join("\n")
  )
}
