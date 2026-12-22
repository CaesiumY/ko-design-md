import { createServerFn } from "@tanstack/react-start"
import { setResponseHeader } from "@tanstack/react-start/server"
import { hasEntry } from "./entry-catalog"
import { addView } from "./view-count-store.server"

// Server functions: the browser gets a request to the site's server in place of
// each handler, so the store and its keys stay out of the page's code.

/**
 * Counts one opening of an entry's detail page and returns the new total, or
 * null when there is none to show. Call it once the page is on screen, never
 * from a route loader: the router runs loaders on hover (docs/adr/0026).
 */
export const countView = createServerFn({ method: "POST" })
  .validator((slug: string) => slug)
  .handler(async ({ data: slug }) => {
    setResponseHeader("cache-control", "no-store")
    // Anyone can post anything here; `hasEntry` is true only for a catalog slug.
    return hasEntry(slug) ? addView(slug) : null
  })
