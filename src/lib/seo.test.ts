import { readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import {
  buildHomeSeo,
  buildNotFoundSeo,
  buildServiceSeo,
  buildStaticPageSeo,
  serviceCanonicalPath,
} from "./seo"
import { GITHUB_REPO_URL } from "./site-config"
import { defined } from "./defined"
import type { JsonLdObject, SeoHead, SeoMeta } from "./seo"
import type { ServiceDoc } from "./content-types"

const tossDoc = {
  frontmatter: {
    name: "Toss",
    slug: "toss",
    category: "finance",
    last_updated: "2026-08-10",
    created_at: "2026-05-10",
    lang: "ko",
  },
  raw: "# Toss",
  body: "Toss design system",
  tagline: "금융 서비스 디자인 시스템과 토큰을 정리한 문서입니다.",
  filePath: "/services/toss.md",
  estimatedTokens: 10,
} satisfies ServiceDoc

// A second entry, so the ItemList assertions below can tell "in order" from
// "happens to contain". Ordered after `tossDoc` the way `getAllServices()`
// returns them - the home list's own order, which the schema has to match.
const gmarketDoc = {
  ...tossDoc,
  frontmatter: {
    ...tossDoc.frontmatter,
    name: "Gmarket",
    slug: "gmarket",
    category: "commerce",
  },
  filePath: "/services/gmarket.md",
} satisfies ServiceDoc

const catalogDocs = [tossDoc, gmarketDoc] satisfies Array<ServiceDoc>

describe("page SEO", () => {
  const docWithoutCreatedAt = {
    ...tossDoc,
    frontmatter: {
      ...tossDoc.frontmatter,
      created_at: "",
    },
  } satisfies ServiceDoc

  it("builds a unique canonical homepage with a WebSite collection graph", () => {
    const head = buildHomeSeo({ isFiltered: false, services: catalogDocs })

    expect(head.meta).toContainEqual({
      title: "한국 서비스 디자인 시스템 카탈로그 | ko/design.md",
    })
    expect(head.links).toContainEqual({ rel: "canonical", href: "/" })
    expect(jsonLdMeta(head)).toMatchObject({
      "script:ld+json": {
        "@context": "https://schema.org",
        // An array fixes the count and the order: WebSite first for the readers
        // that index `@graph[0]`, the publisher last.
        "@graph": [
          expect.objectContaining({ "@type": "WebSite" }),
          expect.objectContaining({ "@type": "CollectionPage" }),
          expect.objectContaining({ "@type": "Organization" }),
        ],
      },
    })
  })

  it("noindexes a filtered home view but keeps / as its canonical", () => {
    // A filter narrows the same list; it adds no indexable content of its own.
    // Canonical must NOT follow the filter — it names the page to prefer.
    const filtered = buildHomeSeo({ isFiltered: true, services: catalogDocs })

    expect(filtered.meta).toContainEqual({
      name: "robots",
      content: "noindex,follow",
    })
    expect(filtered.links).toContainEqual({ rel: "canonical", href: "/" })
    // The unfiltered list is the indexable one, so it carries no robots meta.
    expect(
      buildHomeSeo({ isFiltered: false, services: catalogDocs }).meta
    ).not.toContainEqual(expect.objectContaining({ name: "robots" }))
  })

  it("lists the whole catalog in render order as the collection's entity", () => {
    const graph = homeGraph(
      buildHomeSeo({ isFiltered: false, services: catalogDocs })
    )
    const collection = graph.find((node) => node["@type"] === "CollectionPage")

    expect(collection?.mainEntity).toMatchObject({
      "@type": "ItemList",
      numberOfItems: 2,
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "Toss",
          url: "/services/toss",
        },
        {
          "@type": "ListItem",
          position: 2,
          name: "Gmarket",
          url: "/services/gmarket",
        },
      ],
    })
  })

  // Both wrong answers (the complete list, a narrowed one) are one edit away;
  // see the call site in `buildHomeSeo`.
  it("carries no catalog list on a filtered view", () => {
    const filtered = homeGraph(
      buildHomeSeo({ isFiltered: true, services: catalogDocs })
    )
    const collection = filtered.find(
      (node) => node["@type"] === "CollectionPage"
    )

    // The control: the node itself is still there, so this is about the list
    // and not about the whole block having gone missing.
    expect(collection).toBeDefined()
    expect(collection).not.toHaveProperty("mainEntity")
  })

  it("names the site once and refers to it by id after that", () => {
    const graph = homeGraph(
      buildHomeSeo({ isFiltered: false, services: catalogDocs })
    )
    const site = graph.find((node) => node["@type"] === "WebSite")
    const collection = graph.find((node) => node["@type"] === "CollectionPage")

    expect(site?.["@id"]).toBe("/#website")
    expect(collection?.isPartOf).toEqual({ "@id": "/#website" })

    // The entry page cannot refer to a node it does not carry, so its literal
    // keeps the properties - but under the same id.
    expect(
      jsonLdMeta(buildServiceSeo(tossDoc, { isTabView: false }))
    ).toMatchObject({
      "script:ld+json": {
        isPartOf: { "@type": "WebSite", "@id": "/#website" },
      },
    })
  })

  // A consumer that reads only the graph's top level finds the publisher only as
  // a node of its own; the shared `@id` says the two copies are one entity.
  it("carries the publisher as a top-level node as well as under the site", () => {
    const graph = homeGraph(
      buildHomeSeo({ isFiltered: false, services: catalogDocs })
    )
    const organization = graph.find((node) => node["@type"] === "Organization")
    const site = graph.find((node) => node["@type"] === "WebSite")

    expect(organization?.["@id"]).toBe("/#organization")
    expect(organization).toMatchObject({
      name: expect.any(String),
      url: expect.any(String),
      logo: expect.any(String),
      sameAs: expect.any(Array),
    })
    expect((site?.publisher as JsonLdObject | undefined)?.["@id"]).toBe(
      organization?.["@id"]
    )
  })

  it("declares a search action against the param the home route validates", () => {
    const graph = homeGraph(
      buildHomeSeo({ isFiltered: false, services: catalogDocs })
    )
    const site = graph.find((node) => node["@type"] === "WebSite")

    // `?q=` and not some other spelling: `index.tsx` validates exactly this
    // param, and a template naming a param the route drops would resolve to the
    // unfiltered list while claiming to be a search.
    expect(site?.potentialAction).toMatchObject({
      "@type": "SearchAction",
      target: { urlTemplate: "/?q={search_term_string}" },
      "query-input": "required name=search_term_string",
    })
    expect(site?.publisher).toMatchObject({
      "@type": "Organization",
      logo: "/apple-touch-icon.png",
      // The constant, not a literal copy that could drift from it.
      sameAs: [GITHUB_REPO_URL],
    })
  })

  it("attributes an entry to the project rather than leaving Article authorless", () => {
    const head = buildServiceSeo(tossDoc, {
      isTabView: false,
    })

    // Both are asserted: dropping either one is what "authorless" looks like.
    expect(jsonLdMeta(head)).toMatchObject({
      "script:ld+json": {
        author: { "@id": "/#organization" },
        publisher: {
          "@type": "Organization",
          "@id": "/#organization",
          name: "ko/design.md",
        },
        about: { "@type": "Brand", name: "Toss" },
      },
    })
  })

  it("emits a breadcrumb as a second block, leaving Article first", () => {
    const blocks = jsonLdBlocks(buildServiceSeo(tossDoc, { isTabView: false }))

    // Order is the assertion, not an incidental detail: consumers that read one
    // block read the first one, and that has to be the page's entity.
    expect(blocks[0]).toMatchObject({ "@type": "Article" })
    // Each script element is parsed on its own, so the second block needs its
    // own vocabulary declaration - it does not inherit the first block's.
    expect(blocks[1]).toMatchObject({
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { position: 1, name: "카탈로그", item: "/" },
        { position: 2, name: "Toss", item: "/services/toss" },
      ],
    })
  })

  it("uses the clean service URL as canonical for every tab view", () => {
    expect(serviceCanonicalPath(tossDoc.frontmatter.slug)).toBe(
      "/services/toss"
    )
    expect(buildServiceSeo(tossDoc, { isTabView: false }).links).toContainEqual(
      {
        rel: "canonical",
        href: "/services/toss",
      }
    )
    expect(buildServiceSeo(tossDoc, { isTabView: true }).links).toContainEqual({
      rel: "canonical",
      href: "/services/toss",
    })
  })

  it("noindexes a service tab while preserving its Article metadata", () => {
    const head = buildServiceSeo(tossDoc, {
      isTabView: true,
    })

    expect(head.meta).toContainEqual({
      title: "Toss 디자인 시스템·토큰 | ko/design.md",
    })
    expect(head.meta).toContainEqual({
      name: "robots",
      content: "noindex,follow",
    })
    expect(head.meta).toContainEqual({
      property: "og:site_name",
      content: "ko/design.md",
    })
    expect(head.meta).toContainEqual({
      property: "og:locale",
      content: "ko_KR",
    })
    expect(jsonLdMeta(head)).toMatchObject({
      "script:ld+json": {
        "@type": "Article",
        headline: "Toss 디자인 시스템·토큰",
        dateModified: "2026-08-10",
        datePublished: "2026-05-10",
        inLanguage: "ko-KR",
        mainEntityOfPage: "/services/toss",
      },
    })
  })

  it("omits datePublished when a malformed document has no creation date", () => {
    const head = buildServiceSeo(docWithoutCreatedAt, {
      isTabView: false,
    })

    expect(jsonLdMeta(head)).not.toMatchObject({
      "script:ld+json": {
        datePublished: expect.any(String),
      },
    })
  })

  // Not a safety test: the router escapes a hostile string either way (see the
  // note at the top of `seo.ts`). A VALIDITY test: a stringified article comes
  // out double-encoded, a crawler reads nothing structured, and nothing else
  // in the pipeline notices.
  it("hands JSON-LD to the router as data, not as a serialized string", () => {
    for (const head of [
      // Either filter state carries the same JSON-LD value.
      buildHomeSeo({ isFiltered: false, services: catalogDocs }),
      buildServiceSeo(tossDoc, { isTabView: false }),
    ]) {
      const entry = jsonLdMeta(head)
      expect(entry).toBeDefined()
      const value = entry?.["script:ld+json"]
      expect(typeof value).toBe("object")
      expect(value).not.toBeNull()
    }
  })

  // The escaping note at the top of `seo.ts` is a MEASUREMENT. router-core comes
  // in transitively under a caret range, so a lockfile regeneration can move it
  // silently, and the shape test above never looks at the escaping.
  //
  // Pinned at the MAJOR only: an exact pin would go red on every lockfile bump,
  // and a change to how a library serializes its output belongs in a major.
  it("keeps the JSON-LD escaping note tied to the router major it was measured on", () => {
    const MEASURED_MAJOR = 1
    // The lockfile, because router-core is transitive: pnpm does not link it at
    // the root and it does not export its package.json. Resolved from this
    // file, not `process.cwd()`, so the runner's directory does not matter.
    const root = fileURLToPath(new URL("../..", import.meta.url))
    const lock = readFileSync(join(root, "pnpm-lock.yaml"), "utf8")

    // Every occurrence, not the first: the name appears under `packages:` and
    // `snapshots:`, and a split peer resolution could put two majors there.
    const majors = [
      ...new Set(
        [
          ...lock.matchAll(
            // `[^']*` after the patch so a prerelease (`1.2.3-rc.1`) still
            // reports its major instead of falling through to the "lockfile
            // format changed" branch, which would name the wrong cause.
            /^\s*'@tanstack\/router-core@(\d+)\.\d+\.\d+[^']*':/gm
          ),
        ].map((m) => m[1])
      ),
    ]

    // Nothing found is a lockfile-format change, not a passing version.
    expect(
      majors,
      "could not read @tanstack/router-core out of pnpm-lock.yaml — the lockfile format changed, so this guard is no longer reading anything"
    ).not.toEqual([])

    expect(
      majors,
      `@tanstack/router-core is no longer on exactly major ${MEASURED_MAJOR}. Re-measure the JSON-LD escaping (render a catalog entry whose name carries </script> through the SSR path, count bare < and & in the ld+json block), update the note at the top of seo.ts, then bump MEASURED_MAJOR here.`
    ).toEqual([String(MEASURED_MAJOR)])
  })

  it("makes 404 pages noindex without a canonical or social preview", () => {
    const head = buildNotFoundSeo()
    expect(head.meta).toContainEqual({
      title: "페이지를 찾을 수 없습니다 | ko/design.md",
    })
    expect(head.meta).toContainEqual({
      name: "robots",
      content: "noindex,follow",
    })
    expect(head.links).toHaveLength(0)
    expect(head.meta).not.toContainEqual(
      expect.objectContaining({ property: "og:title" })
    )
  })
})

describe("organization node", () => {
  it("names a contact route a reader can actually use", () => {
    const blocks = jsonLdBlocks(
      buildHomeSeo({ isFiltered: false, services: [] })
    )
    const website = defined(
      (
        defined(blocks[0], "the JSON-LD block")["@graph"] as Array<JsonLdObject>
      )[0],
      "the first graph node"
    )
    const org = website.publisher as JsonLdObject
    const contact = org.contactPoint as JsonLdObject

    expect(contact["@type"]).toBe("ContactPoint")
    expect(contact.url).toBe(`${GITHUB_REPO_URL}/issues`)
  })

  it("declares no postal address", () => {
    // Not an oversight; the reason is at `organizationNode`.
    const blocks = jsonLdBlocks(
      buildHomeSeo({ isFiltered: false, services: [] })
    )
    const website = defined(
      (
        defined(blocks[0], "the JSON-LD block")["@graph"] as Array<JsonLdObject>
      )[0],
      "the first graph node"
    )
    const org = website.publisher as JsonLdObject

    expect(org.address).toBeUndefined()
  })
})

describe("buildStaticPageSeo", () => {
  const head = buildStaticPageSeo({
    path: "/about",
    title: "소개",
    description: "이 카탈로그에 대하여.",
  })

  it("canonicals to its own path and carries the site suffix in the title", () => {
    expect(head.links).toContainEqual({
      rel: "canonical",
      href: "/about",
    })
    expect(head.meta).toContainEqual({ title: "소개 | ko/design.md" })
  })

  it("is indexable", () => {
    // These pages exist so a crawler can verify the publisher. A `noindex` here
    // would defeat the only reason to write them.
    expect(
      head.meta.some((entry) => "name" in entry && entry.name === "robots")
    ).toBe(false)
  })

  it("declares WebPage, not Article", () => {
    const block = defined(jsonLdBlocks(head)[0], "the JSON-LD block")
    expect(block["@type"]).toBe("WebPage")
    expect(block.publisher).toBeDefined()
  })
})

function jsonLdMeta(head: SeoHead) {
  return head.meta.find((entry) => "script:ld+json" in entry)
}

// Every JSON-LD block on the page, in emission order. `jsonLdMeta` answers "the
// page's entity"; this answers "everything the page declares", which is what the
// breadcrumb - deliberately not the first block - needs.
function jsonLdBlocks(head: SeoHead): Array<JsonLdObject> {
  return head.meta
    .filter((entry) => "script:ld+json" in entry)
    .map(
      (entry) => (entry as { "script:ld+json": JsonLdObject })["script:ld+json"]
    )
}

// The home head's single block is an `@graph`; reach its nodes by type, not by
// index, so adding a node ahead of one does not fail unrelated assertions.
function homeGraph(head: SeoHead): Array<JsonLdObject> {
  return defined(jsonLdBlocks(head)[0], "the home JSON-LD block")[
    "@graph"
  ] as Array<JsonLdObject>
}

// Type-level, and `pnpm typecheck` is the gate: an `@ts-expect-error` that does
// NOT error fails the build with "Unused '@ts-expect-error' directive". So each
// one below is an assertion that the shape is genuinely rejected, not a comment
// hoping it is.
//
// Each mistake below renders as a silently useless tag rather than a crash.
describe("SeoMeta shapes", () => {
  it("accepts the four shapes the head API is given", () => {
    const ok: Array<SeoMeta> = [
      { title: "제목" },
      { name: "description", content: "설명" },
      { property: "og:type", content: "website" },
      { "script:ld+json": { "@type": "Article" } },
    ]

    expect(ok).toHaveLength(4)
  })

  // Three axes, so a case added later has somewhere to belong and the name
  // above does not drift out of date the way an enumeration would: the KEY is
  // wrong, the PAIRING of keys is wrong, or the VALUE under a right key is.
  it("rejects a wrong key, a broken pairing, or a wrong value", () => {
    const rejected: Array<SeoMeta> = [
      // @ts-expect-error `property` misspelled — renders a meta tag with no key.
      { propety: "og:type", content: "website" },
      // @ts-expect-error a name with no content renders an empty tag.
      { name: "description" },
      // @ts-expect-error content with neither name nor property names nothing.
      { content: "고아" },
      // @ts-expect-error JSON-LD must stay structured data, not a string.
      { "script:ld+json": "{}" },
      // @ts-expect-error the JSON-LD key itself, misspelled.
      { "scirpt:ld+json": { "@type": "Article" } },
      // @ts-expect-error one entry renders one tag: JSON-LD or content, not both.
      { "script:ld+json": { "@type": "Article" }, content: "둘 다" },
      // @ts-expect-error and `title` wins outright: the router checks `m.title`
      // first, so this would render a title and drop the JSON-LD block.
      { "script:ld+json": { "@type": "Article" }, title: "제목" },
    ]

    expect(rejected).toHaveLength(7)
  })
})
