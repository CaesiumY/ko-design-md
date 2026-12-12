// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react"
import {
  HeadContent,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router"
import { afterEach, describe, expect, it } from "vitest"
import { buildServiceSeo } from "./seo"
import type { ServiceDoc } from "./content-types"

// Re-takes the measurement behind the note at the top of `seo.ts` on every run,
// through the router's own head pipeline, rather than trusting `MEASURED_MAJOR`
// alone. No SSR harness is needed: `buildTagsFromMatches` applies the escaping
// on both paths, so a client render in jsdom sees what the server writes.
const HOSTILE = "A</script><script>alert(1)</script>B & <!-- C"

const doc = {
  frontmatter: {
    name: HOSTILE,
    slug: "escaping-probe",
    category: "etc",
    last_updated: "2026-08-18",
    created_at: "2026-08-18",
    lang: "ko",
  },
  raw: "",
  body: "",
  tagline: `프로브 ${HOSTILE} 끝`,
  filePath: "/services/escaping-probe.md",
  estimatedTokens: 1,
} satisfies ServiceDoc

async function renderJsonLd(): Promise<string> {
  const rootRoute = createRootRoute({ component: () => <HeadContent /> })
  const indexRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/",
    head: () => buildServiceSeo(doc, { isTabView: false }),
  })
  const router = createRouter({
    routeTree: rootRoute.addChildren([indexRoute]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  })
  // The head tags are derived from loaded matches, so the route has to resolve
  // before anything is in the tree to read.
  await router.load()
  const { container } = render(<RouterProvider router={router} />)
  const script = container.querySelector('script[type="application/ld+json"]')
  if (!script?.textContent) {
    throw new Error(
      "no JSON-LD script rendered — the router's head pipeline changed shape, so this guard is no longer measuring anything"
    )
  }
  return script.textContent
}

afterEach(cleanup)

describe("JSON-LD escaping, through the router that does it", () => {
  it("emits no character that could close the script element", async () => {
    const rendered = await renderJsonLd()

    // The control. Without it this test would pass just as happily against a
    // pipeline that had stopped escaping AND stopped including the string.
    expect(rendered).toContain("alert(1)")
    expect(JSON.stringify(doc.frontmatter.name)).toContain("</script>")

    // And the claim: not one bare angle bracket or ampersand survives, so
    // `</script>` cannot appear no matter what a catalog entry is named.
    expect(rendered).not.toContain("<")
    expect(rendered).not.toContain("&")
  })

  it("still parses back to the original characters", async () => {
    // A crawler has to read the real name, which is why `seo.ts` adds no
    // encoder of its own.
    const parsed: { headline: string; description: string } = JSON.parse(
      await renderJsonLd()
    )
    expect(parsed).toMatchObject({
      headline: expect.stringContaining(HOSTILE),
      description: expect.stringContaining(HOSTILE),
    })
  })
})
