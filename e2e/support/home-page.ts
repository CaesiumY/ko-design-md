// What the home and view-count flows and specs share about the home page: its
// rows, and the requests that bring it to a browser.
import { servicePath } from "./catalog"
import type { Locator, Page, Request } from "@playwright/test"
import type { ServiceDoc } from "../../src/lib/content-types"

/** One entry's row in the home list. */
export function row(page: Page, doc: ServiceDoc): Locator {
  return page.getByRole("main").locator(`a[href="${servicePath(doc)}"]`)
}

/** The header's logo, a link to the home with no filter and no sort. */
export function logoLink(page: Page): Locator {
  return page.getByRole("banner").getByRole("link", { name: "ko/design.md" })
}

/** Whether the page is asking for the counts. Counting a view is a POST. */
export function asksForCounts(request: Request): boolean {
  return request.method() === "GET" && request.url().includes("/_serverFn/")
}

/** Holds every request for the counts until the returned function is called. */
export async function holdCounts(page: Page): Promise<() => void> {
  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  await page.route("**/_serverFn/**", async (route) => {
    if (asksForCounts(route.request())) await held
    await route.continue()
  })
  return () => release()
}

/** A browser asking for a page. A crawler would get it finished, in one piece. */
export const PAGE_REQUEST_HEADERS = {
  accept: "text/html",
  "user-agent": "Mozilla/5.0 Chrome/140",
}
