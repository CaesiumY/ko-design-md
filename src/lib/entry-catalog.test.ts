import { describe, expect, it } from "vitest"
import { getAllServices, getServiceBySlug } from "./content-collection"
import { getEntrySummaries, hasPreview, loadEntry } from "./entry-catalog"

// The pages read the catalog through `entry-catalog` (#330, #900,
// docs/adr/0018): the home a list built at build time, a detail page its one
// entry's file. The server routes still read every entry through
// `content-collection`. What the pages get must be what the server reads,
// value for value — the detail page's server-rendered HTML carries it, key
// order and unset keys included. This pins that early, in `pnpm test`; what a
// visitor or agent gets from the built server is compared with the source
// files by `pnpm test:http` (scripts/check-detail-pages.ts).

describe("entry-catalog", () => {
  it("lists every entry's summary in catalog order, as the server reads it", () => {
    const expected = getAllServices().map((doc) => ({
      frontmatter: doc.frontmatter,
      tagline: doc.tagline,
      estimatedTokens: doc.estimatedTokens,
    }))
    expect(getEntrySummaries()).toStrictEqual(expected)
  })

  it("loads one entry as the server reads it, raw text and tokens included", async () => {
    for (const doc of getAllServices()) {
      const slug = doc.frontmatter.slug
      expect(await loadEntry(slug), slug).toStrictEqual(getServiceBySlug(slug))
    }
  })

  it("keeps an entry's frontmatter keys in the server's order, unset ones included", async () => {
    // The loader's return value is serialized into the detail page's HTML key
    // by key, so a dropped `design_system_name: undefined` changes the page.
    const doc = await loadEntry("toss")
    expect(Object.keys(doc!.frontmatter)).toEqual(
      Object.keys(getServiceBySlug("toss")!.frontmatter)
    )
    expect(Object.keys(doc!)).toEqual(Object.keys(getServiceBySlug("toss")!))
  })

  it("loads nothing for a slug that is not an entry", async () => {
    expect(await loadEntry("does-not-exist")).toBeUndefined()
    expect(await loadEntry("toString")).toBeUndefined()
  })

  it("knows which entries have a preview", () => {
    expect(hasPreview("toss")).toBe(true)
    expect(hasPreview("does-not-exist")).toBe(false)
  })
})
