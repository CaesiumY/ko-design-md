import { readFileSync, readdirSync } from "node:fs"
import { join, relative, sep } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import { PAGES } from "./check-page-code"

// `pnpm test:http` walks only the pages in PAGES, so a screen route missing
// from it would load whatever it imports without being checked (#330).
//
// A screen route is a route file that sets `component`. The file-to-URL
// mapping covers what src/routes uses today: `index`, `$param` and `[.]`
// escapes. A pathless `_layout`, a `(group)` folder or a flat `a.b.tsx` name
// would map to the wrong URL and fail the first case below, so the mapping is
// extended when one is added.

const ROUTES_DIR = fileURLToPath(new URL("../src/routes/", import.meta.url))

function routeFiles(dir: string): Array<string> {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    // TanStack Router ignores `-` prefixed files and folders; __root is the
    // shell every page shares, not a page of its own.
    if (entry.name.startsWith("-") || entry.name.startsWith("__root")) return []
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return routeFiles(path)
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)
      ? [path]
      : []
  })
}

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

/** A file route's URL as a pattern: `services/$slug.tsx` → `/services/[^/]+`. */
function routePattern(file: string): RegExp {
  const segments = relative(ROUTES_DIR, file)
    .replace(/\.tsx?$/, "")
    .split(sep)
    .filter((segment) => segment !== "index")
    .map((segment) =>
      segment.startsWith("$") ? "[^/]+" : escape(segment.replaceAll("[.]", "."))
    )
  return new RegExp(`^/${segments.join("/")}$`)
}

const screenRoutes = routeFiles(ROUTES_DIR).filter((file) =>
  /\bcomponent\s*[:,}]/.test(readFileSync(file, "utf8"))
)

describe("check-page-code PAGES", () => {
  it("finds the screen routes it guards", () => {
    expect(screenRoutes.length).toBeGreaterThan(0)
  })

  it.each(screenRoutes.map((file) => [relative(ROUTES_DIR, file), file]))(
    "has a page for the screen route %s",
    (_name, file) => {
      const pattern = routePattern(file)
      expect(PAGES.some((page) => pattern.test(page))).toBe(true)
    }
  )

  it("lists only pages that a screen route renders", () => {
    const patterns = screenRoutes.map(routePattern)
    for (const page of PAGES) {
      expect(
        patterns.some((pattern) => pattern.test(page)),
        page
      ).toBe(true)
    }
  })
})
