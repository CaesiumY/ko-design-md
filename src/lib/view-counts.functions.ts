import { createServerFn } from "@tanstack/react-start"
import { hasEntry } from "./entry-catalog"
import { rememberAnswer } from "./remember-answer"
import { addView, readViewCounts } from "./view-count-store.server"

// Server functions: the browser gets a request to the site's server in place of
// each handler, so the store and its keys stay out of the page's code. Their
// responses are never cached (src/start.ts).

/** Totals by slug. An entry nobody has opened has no key: count it as 0. */
export type ViewCounts = Record<string, number>

/**
 * Counts one opening of an entry's detail page and returns the new total, or
 * null when there is none to show. Call it once the page is on screen, never
 * from a route loader: the router runs loaders on hover (docs/adr/0026).
 */
export const countView = createServerFn({ method: "POST" })
  .validator((slug: string) => slug)
  // Anyone can post anything here; `hasEntry` is true only for a catalog slug.
  .handler(async ({ data: slug }) => (hasEntry(slug) ? addView(slug) : null))

// One per server instance. The store's free plan has a monthly command limit.
const readRememberedCounts = rememberAnswer(readViewCounts)

const getViewCounts = createServerFn({ method: "GET" }).handler(() =>
  readRememberedCounts()
)

/**
 * Every entry's total, up to about a minute old, or null when they could not be
 * read. Never rejects, so a loader can pass the promise on without awaiting it:
 * an unhandled rejection could end the server process or replace the page with
 * an error.
 */
export function loadViewCounts(): Promise<ViewCounts | null> {
  return getViewCounts().catch(() => null)
}
