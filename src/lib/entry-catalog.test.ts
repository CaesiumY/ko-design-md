import { describe, expect, it } from "vitest"
import { getAllServices, getServiceBySlug } from "./content-collection"
import { getEntrySummaries, hasPreview, loadEntry } from "./entry-catalog"

// Pages read `entry-catalog`, server routes `content-collection` (docs/adr/0018).
// The detail page's server-rendered HTML carries what the pages get, key order
// and unset keys included, so it must equal what the server reads. The built
// server's output is checked by `pnpm test:http` (scripts/check-detail-pages.ts).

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
