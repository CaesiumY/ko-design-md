import { describe, expect, it } from "vitest"
import { rankByViews } from "./rank-by-views"

// In added order, as the home list hands them over.
const LIST = ["newest", "second", "third", "fourth", "oldest"].map((slug) => ({
  frontmatter: { slug },
}))

const slugs = (list: ReadonlyArray<{ frontmatter: { slug: string } }>) =>
  list.map((doc) => doc.frontmatter.slug)

describe("rankByViews", () => {
  it("puts the most viewed entry first and compares numbers, not text", () => {
    expect(
      slugs(
        rankByViews(LIST, {
          newest: 9,
          second: 1000,
          third: 80,
          fourth: 700,
          oldest: 12022,
        })
      )
    ).toEqual(["oldest", "second", "fourth", "third", "newest"])
  })

  it("keeps the added order between equal counts", () => {
    expect(
      slugs(
        rankByViews(LIST, {
          newest: 5,
          second: 7,
          third: 5,
          fourth: 7,
          oldest: 5,
        })
      )
    ).toEqual(["second", "fourth", "newest", "third", "oldest"])
  })

  it("counts an entry missing from the store as 0, level with a stored 0", () => {
    expect(
      slugs(rankByViews(LIST, { second: 0, fourth: 1, oldest: 0 }))
    ).toEqual(["fourth", "newest", "second", "third", "oldest"])
  })

  it("keeps the added order when there are no counts at all", () => {
    expect(slugs(rankByViews(LIST, null))).toEqual(slugs(LIST))
  })

  it("leaves the list it was given in its own order", () => {
    rankByViews(LIST, { oldest: 1 })
    expect(slugs(LIST)[0]).toBe("newest")
  })
})
