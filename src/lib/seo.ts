import { truncateForMeta } from "./content-parser"
import { GITHUB_REPO_URL, SITE_NAME, absoluteUrl } from "./site-config"
import type { ServiceDoc, ServiceSummary } from "./content-types"

// A catalog string cannot break out of the JSON-LD script element: the router's
// SSR path escapes every `<` and `&` as a unicode escape, and `JSON.parse` still
// returns the original characters. So there is no defensive encoder here; adding
// one would corrupt the value. Measured on router-core major 1, which
// `seo.test.ts` pins.
//
// Hand the router the object, not `JSON.stringify(article)`: the string is just
// as safe but emits a JSON *string*, which a crawler cannot use. `seo.test.ts`
// pins the shape on those terms.
type JsonLdPrimitive = string | number | boolean | null
type JsonLdValue = JsonLdPrimitive | JsonLdObject | ReadonlyArray<JsonLdValue>
export type JsonLdObject = { [key: string]: JsonLdValue }
/**
 * One entry in a head's `meta` array. Four shapes are used and the first three
 * are spelled out, so a typo (`propety`) or a half-written tag (`name` with no
 * `content`) is a compile error rather than an empty tag in the HTML.
 *
 * The `undefined` markers on the fourth member are load-bearing twice:
 *
 * FIRST, `head`'s `meta` items are React's `<meta>` props, a WEAK TYPE (all
 * optional) that TypeScript accepts an object for only if they share a property.
 * `script:ld+json` alone shares none, so `tsc` rejects the whole head; declaring
 * a shared one as `undefined` satisfies the check while forbidding the value.
 *
 * SECOND, the router renders one tag per entry and tries `title` before
 * `script:ld+json` (@tanstack/react-router, headContentUtils.js), so an entry
 * carrying both silently drops the JSON-LD. `content` alongside it is harmless.
 *
 * An index signature would also pass the weak-type check, but by giving up the
 * key, so `scirpt:ld+json` would compile. All of this is pinned in `seo.test.ts`.
 */
export type SeoMeta =
  | { title: string }
  | { name: string; content: string }
  | { property: string; content: string }
  | {
      "script:ld+json": JsonLdObject
      content?: undefined
      title?: undefined
    }

export interface SeoHead {
  meta: Array<SeoMeta>
  links: Array<{ rel: "canonical"; href: string }>
}

const HOME_TITLE = `한국 서비스 디자인 시스템 카탈로그 | ${SITE_NAME}`
// Brand names first because they ARE the query ("토스 디자인 시스템"); named
// brands rather than a count, which goes stale on the next entry. No test checks
// they are still in the catalog ("배민" is colloquial), so whoever removes a
// catalog entry reads this line.
const HOME_DESCRIPTION =
  "토스·배민·당근 등 한국 서비스의 색·타이포·컴포넌트를 DESIGN.md 한 장으로. 복사해 AI에 붙여넣으면 그 브랜드 톤으로 화면이 나옵니다."
const SITE_OG_META = [
  { property: "og:site_name", content: SITE_NAME },
] satisfies Array<SeoMeta>

// One publisher identity on every page: an `@id` tells an entity resolver that
// same-named publishers are one. It is a URI on the site root, so two sites that
// both claimed "#organization" would not collide.
const ORGANIZATION_ID = `${absoluteUrl("/")}#organization`

// The site itself, for the same reason. Entry pages keep their WebSite literal
// AND this id, a partial definition a consumer unifies with the home page's.
const WEBSITE_ID = `${absoluteUrl("/")}#website`

/**
 * The publisher node, embedded rather than referenced on the pages that need it.
 *
 * A consumer that reads one page's block in isolation, as AI crawlers and social
 * unfurlers do, resolves `publisher` without fetching `/`; a bare `@id`
 * reference would resolve to nothing for that reader.
 */
function organizationNode(): JsonLdObject {
  return {
    "@type": "Organization",
    "@id": ORGANIZATION_ID,
    name: SITE_NAME,
    url: absoluteUrl("/"),
    // 180x180 raster. Google's Organization logo guidance takes raster only, so
    // `/favicon.svg` - the same mark - is not usable here.
    logo: absoluteUrl("/apple-touch-icon.png"),
    // `sameAs` ties this site to the entity a crawler already knows.
    sameAs: [GITHUB_REPO_URL],
    // The catalog's contact surface IS the issue tracker; there is no inbox.
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "technical support",
      url: `${GITHUB_REPO_URL}/issues`,
      availableLanguage: ["ko", "en"],
    },
    // No `address`, though consumers score one as more complete: the project has
    // no premises, and a made-up one would read as verified. Leave it absent.
  }
}

/**
 * The catalog list as structured data, in the order `/` renders it.
 *
 * Order is that list's (`getEntrySummaries()`, recently added first), so the
 * schema matches what a reader sees there. `?sort=` changes the reader's order,
 * not this one: that URL's canonical is `/`. No `itemListOrder`: it only offers ascending/descending
 * against an unnamed property, and "recently added" is not one this list
 * declares. Emitted only for the unfiltered list (see call site).
 */
function catalogItemList(
  services: ReadonlyArray<ServiceSummary>
): JsonLdObject {
  return {
    "@type": "ItemList",
    numberOfItems: services.length,
    itemListElement: services.map((doc, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: doc.frontmatter.name,
      url: absoluteUrl(serviceCanonicalPath(doc.frontmatter.slug)),
    })),
  }
}

/**
 * Two levels, because the site has two: the catalog and an entry in it.
 *
 * Category is deliberately not a middle rung: `?cat=` is a `noindex` filtered
 * view, and a trail through it would point a crawler at a URL not to index.
 */
function breadcrumbList(doc: ServiceDoc, canonical: string): JsonLdObject {
  return {
    // Its own `@context`, because this is its own script element: without one it
    // parses as JSON and means nothing as JSON-LD, which no renderer reports.
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "카탈로그",
        item: absoluteUrl("/"),
      },
      {
        "@type": "ListItem",
        position: 2,
        name: doc.frontmatter.name,
        item: canonical,
      },
    ],
  }
}

function ogLocaleMeta(): Array<SeoMeta> {
  // Open Graph locale requires a language and territory. Every page is Korean:
  // entries carry one Korean body (docs/adr/0001-korean-design-md-only.md).
  return [{ property: "og:locale", content: "ko_KR" }]
}

export function serviceCanonicalPath(slug: string): string {
  return `/services/${slug}`
}

/**
 * The home head. `isFiltered` says whether the URL narrows the catalogue list
 * with `?cat=` or `?q=`.
 *
 * A filtered view is `noindex,follow` and still canonicals to `/`: it holds
 * nothing `/` does not, and `?q=` makes its URL space unbounded. `follow`
 * because its links are the same catalogue links worth crawling.
 *
 * The answer comes from the URL, never from what the filter returns: a directive
 * that varied with the data would flip a URL between indexable and not as
 * entries land. `buildServiceSeo` treats tab states the same way.
 *
 * The parameter is required, not defaulted, so every caller states the policy.
 */
export function buildHomeSeo(options: {
  isFiltered: boolean
  // The summary shape, so the home route can pass its loader's projection.
  services: ReadonlyArray<ServiceSummary>
}): SeoHead {
  const canonical = absoluteUrl("/")
  const image = absoluteUrl("/og/default.png")

  return {
    meta: [
      { title: HOME_TITLE },
      { name: "description", content: HOME_DESCRIPTION },
      ...(options.isFiltered
        ? [{ name: "robots", content: "noindex,follow" }]
        : []),
      { property: "og:type", content: "website" },
      ...SITE_OG_META,
      ...ogLocaleMeta(),
      { property: "og:url", content: canonical },
      { property: "og:title", content: HOME_TITLE },
      { property: "og:description", content: HOME_DESCRIPTION },
      { property: "og:image", content: image },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:image:alt", content: HOME_TITLE },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: HOME_TITLE },
      { name: "twitter:description", content: HOME_DESCRIPTION },
      { name: "twitter:image", content: image },
      {
        "script:ld+json": {
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "WebSite",
              "@id": WEBSITE_ID,
              name: SITE_NAME,
              url: canonical,
              inLanguage: "ko-KR",
              publisher: organizationNode(),
              // `?q=` is a real search param on `/`, so this template resolves;
              // its views being `noindex` does not change that.
              potentialAction: {
                "@type": "SearchAction",
                target: {
                  "@type": "EntryPoint",
                  urlTemplate: `${canonical}?q={search_term_string}`,
                },
                "query-input": "required name=search_term_string",
              },
            },
            {
              "@type": "CollectionPage",
              name: HOME_TITLE,
              description: HOME_DESCRIPTION,
              url: canonical,
              inLanguage: "ko-KR",
              isPartOf: { "@id": WEBSITE_ID },
              // Only on the unfiltered list: on a filtered view the whole list
              // is not what the reader sees, and a narrowed one is not what `/`
              // (its canonical) has.
              ...(options.isFiltered
                ? {}
                : { mainEntity: catalogItemList(options.services) }),
            },
            // The publisher again at the top level, for consumers that walk only
            // the graph's top level and never reach the nested copy. Both share
            // an `@id`, so an id-resolving consumer reads one entity. Last on
            // purpose: the render tests index `@graph[0]` for the WebSite node.
            organizationNode(),
          ],
        },
      },
    ],
    links: [{ rel: "canonical", href: canonical }],
  }
}

export function buildServiceSeo(
  doc: ServiceDoc,
  options: { isTabView: boolean }
): SeoHead {
  const canonical = absoluteUrl(serviceCanonicalPath(doc.frontmatter.slug))
  const articleHeadline = `${doc.frontmatter.name} 디자인 시스템·토큰`
  const title = `${articleHeadline} | ${SITE_NAME}`
  const description =
    truncateForMeta(doc.tagline) ||
    `${doc.frontmatter.name} 디자인 시스템과 토큰 문서`
  const image = absoluteUrl(`/og/${doc.frontmatter.slug}.png`)
  const article: JsonLdObject = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: articleHeadline,
    description,
    image,
    dateModified: doc.frontmatter.last_updated,
    inLanguage: "ko-KR",
    mainEntityOfPage: canonical,
    isPartOf: {
      "@type": "WebSite",
      "@id": WEBSITE_ID,
      name: SITE_NAME,
      url: absoluteUrl("/"),
    },
    // Entries are authored collectively, so the author is the Organization, not
    // an invented byline. `author` refers by `@id` to the `publisher` node in
    // this same block rather than repeating it.
    author: { "@id": ORGANIZATION_ID },
    publisher: organizationNode(),
    // The page is ABOUT the brand's design system, not its company. `Brand`
    // asserts nothing (headquarters, sameAs) that this catalog has not verified.
    about: {
      "@type": "Brand",
      name: doc.frontmatter.name,
    },
    ...(doc.frontmatter.created_at
      ? { datePublished: doc.frontmatter.created_at }
      : {}),
  }

  return {
    meta: [
      { title },
      { name: "description", content: description },
      ...(options.isTabView
        ? [{ name: "robots", content: "noindex,follow" }]
        : []),
      { property: "og:type", content: "article" },
      ...SITE_OG_META,
      ...ogLocaleMeta(),
      { property: "og:url", content: canonical },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:image", content: image },
      {
        property: "og:image:alt",
        content: `${doc.frontmatter.name} DESIGN.md`,
      },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: title },
      { name: "twitter:description", content: description },
      { name: "twitter:image", content: image },
      { "script:ld+json": article },
      // A second block rather than an `@graph` member, so the Article stays first
      // for consumers that read only the first `application/ld+json` script.
      { "script:ld+json": breadcrumbList(doc, canonical) },
    ],
    links: [{ rel: "canonical", href: canonical }],
  }
}

/**
 * Head for the site's standing pages — about, contact, privacy.
 *
 * A `WebPage` node rather than `Article`: these carry no author, date or `about`
 * entity. `isPartOf` ties them to the site.
 */
export function buildStaticPageSeo(options: {
  path: string
  title: string
  description: string
}): SeoHead {
  const canonical = absoluteUrl(options.path)
  const fullTitle = `${options.title} | ${SITE_NAME}`
  const image = absoluteUrl("/og/default.png")

  return {
    meta: [
      { title: fullTitle },
      { name: "description", content: options.description },
      { property: "og:type", content: "website" },
      ...SITE_OG_META,
      ...ogLocaleMeta(),
      { property: "og:url", content: canonical },
      { property: "og:title", content: fullTitle },
      { property: "og:description", content: options.description },
      { property: "og:image", content: image },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: fullTitle },
      { name: "twitter:description", content: options.description },
      { name: "twitter:image", content: image },
      {
        "script:ld+json": {
          "@context": "https://schema.org",
          "@type": "WebPage",
          name: fullTitle,
          description: options.description,
          url: canonical,
          inLanguage: "ko-KR",
          isPartOf: { "@id": WEBSITE_ID },
          publisher: organizationNode(),
        },
      },
    ],
    links: [{ rel: "canonical", href: canonical }],
  }
}

export function buildNotFoundSeo(): SeoHead {
  return {
    meta: [
      { title: `페이지를 찾을 수 없습니다 | ${SITE_NAME}` },
      { name: "robots", content: "noindex,follow" },
    ],
    links: [],
  }
}
