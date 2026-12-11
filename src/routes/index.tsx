import { useEffect, useState } from "react"
import { createFileRoute } from "@tanstack/react-router"
import { HomeHero } from "./-home/components/hero"
import { CategorySidebar } from "./-home/components/category-sidebar"
import { DesignSearch } from "./-home/components/design-search"
import { ServiceListRow } from "./-home/components/service-list-row"
import { useFilteredServices } from "./-home/hooks/use-filtered-services"
import type { Category } from "@/lib/content-types"
import { getEntrySummaries } from "@/lib/entry-catalog"
import { CATEGORIES } from "@/lib/content-types"
import { buildHomeSeo } from "@/lib/seo"

interface HomeSearch {
  cat?: Category
  q?: string
}

// Which search params narrow the catalogue list, which is the question the home
// head's indexing policy turns on (issue #269).
//
// The annotation is the point of the map: `Record<keyof HomeSearch, boolean>`
// requires every key, so adding a param to `HomeSearch` is a compile error here
// until someone says whether it narrows. (An annotation rather than `satisfies`
// — the latter keeps the literal `true` types, which makes the `narrows` check
// below dead code.) Written as a bare `search.cat !== undefined || search.q !== undefined`
// the two would drift apart silently — the new param would just never be counted,
// and a filtered view would go on advertising itself as the canonical list.
// A param that changes the view without narrowing it gets `false` rather than an
// exemption from the map.
const NARROWS_MAP: Record<keyof HomeSearch, boolean> = {
  cat: true,
  q: true,
}

function isFiltered(search: HomeSearch): boolean {
  return Object.entries(NARROWS_MAP).some(
    ([key, narrows]) => narrows && search[key as keyof HomeSearch] !== undefined
  )
}

export const Route = createFileRoute("/")({
  // `validateSearch` below already normalizes an unknown `cat` and an empty `q`
  // to undefined, so those URLs are NOT filtered views and stay indexable —
  // they render the full list. Reading the validated search rather than the raw
  // query is what makes that true.
  head: ({ match }) =>
    buildHomeSeo({
      isFiltered: isFiltered(match.search),
      // The full catalog, not the filtered view: a filtered head canonicals to
      // `/`, so the list it advertises has to be `/`'s list.
      services: getEntrySummaries(),
    }),
  // eslint-disable-next-line no-restricted-syntax -- URL search params are untyped external input.
  validateSearch: (raw: Record<string, unknown>): HomeSearch => {
    const cat =
      typeof raw.cat === "string" &&
      (CATEGORIES as ReadonlyArray<string>).includes(raw.cat)
        ? (raw.cat as Category)
        : undefined
    const q = typeof raw.q === "string" && raw.q.length > 0 ? raw.q : undefined
    return { cat, q }
  },
  component: HomePage,
  // Summaries, never whole docs. A loader's return value is serialized into
  // the SSR hydration stream verbatim, so `getAllServices()` here put every
  // entry's full design.md body in the HTML - 1.51 MB of the homepage's 2.19 MB
  // (measured 2026-09-12), none of which this page renders. See
  // `ServiceSummary` in content-types for the numbers. The summaries are built
  // at build time, so the code this page loads carries no entry text either
  // (docs/adr/0018).
  loader: () => ({ services: getEntrySummaries() }),
})

function HomePage() {
  const { services } = Route.useLoaderData()
  const filter = useFilteredServices(services)
  // Decide the Updated-badge reference time only after mount so SSR HTML and
  // the first hydration render agree (both render no badge). The badge fades
  // in on the next paint without a hydration warning.
  const [nowMs, setNowMs] = useState<number | null>(null)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- The post-mount render is what keeps SSR and hydration in agreement.
    setNowMs(Date.now())
  }, [])

  return (
    <>
      <HomeHero />
      <section className="mx-auto max-w-[1400px] px-4 pb-32 sm:px-8">
        {services.length === 0 ? (
          <p className="py-16 text-sm text-muted-foreground">
            아직 추가된 항목이 없습니다.{" "}
            <code className="bg-muted px-1.5 py-0.5 font-mono">services/</code>
            에 .md 파일을 추가해 보세요.
          </p>
        ) : (
          <div className="lg:grid lg:grid-cols-[220px_1fr] lg:gap-10">
            {/* Same as the detail sidebar: overflow-y: auto makes overflow-x
                auto too, so the scroller clipped the category buttons' focus
                outline at both sides and, on the last button, at the bottom.
                Padding gives it room on every edge (pt-8 already covers the
                top); the negative side margin keeps the 220px column in place. */}
            <aside className="mb-4 lg:sticky lg:top-14 lg:-mx-2 lg:mb-0 lg:max-h-[calc(100svh-3.5rem)] lg:self-start lg:overflow-y-auto lg:px-2 lg:pt-8 lg:pb-2">
              <CategorySidebar
                totalCount={filter.totalCount}
                counts={filter.counts}
                activeCategory={filter.activeCategory}
                onSelect={filter.setCategory}
              />
            </aside>

            <div className="lg:pt-8">
              <DesignSearch
                value={filter.query}
                onChange={filter.setQuery}
                className="mb-3"
              />

              <ColumnHeader />

              <div>
                {filter.filtered.length === 0 ? (
                  <p className="py-12 text-sm text-muted-foreground">
                    일치하는 항목이 없습니다.
                  </p>
                ) : (
                  filter.filtered.map((doc, i) => (
                    <ServiceListRow
                      key={doc.frontmatter.slug}
                      doc={doc}
                      index={i + 1}
                      totalCount={filter.filtered.length}
                      nowMs={nowMs}
                    />
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </section>
    </>
  )
}

function ColumnHeader() {
  return (
    <div
      className="text-meta-caps hidden grid-cols-[40px_minmax(180px,220px)_1fr_56px_72px_72px] items-center gap-4 border-b px-6 py-2 lg:grid"
      style={{ borderColor: "var(--rule-strong)" }}
    >
      <span>#</span>
      <span>Brands</span>
      <span>Description</span>
      <span></span>
      {/* Wider than its 72px track. Pinned to the track end and kept on one
          line, it extends left over the empty 4th header cell instead of
          wrapping (a taller header row) or crowding the Added column. */}
      <span className="justify-self-end whitespace-nowrap">LLM Tokens</span>
      <span className="text-right">Added</span>
    </div>
  )
}
