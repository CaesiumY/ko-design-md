import { useDeferredValue, useEffect, useState } from "react"
import { createFileRoute } from "@tanstack/react-router"
import { getEntrySummaries } from "@/lib/entry-catalog"
import { CATEGORIES } from "@/lib/content-types"
import { buildHomeSeo } from "@/lib/seo"
import { loadViewCounts } from "@/lib/view-counts.functions"
import { HomeHero } from "./-home/components/hero"
import { CategorySidebar } from "./-home/components/category-sidebar"
import { DesignSearch } from "./-home/components/design-search"
import { ServiceListRow } from "./-home/components/service-list-row"
import { useFilteredServices } from "./-home/hooks/use-filtered-services"
import type { Category } from "@/lib/content-types"

interface HomeSearch {
  cat?: Category
  q?: string
}

// Which search params narrow the catalogue list, which is the question the home
// head's indexing policy turns on.
//
// `Record<keyof HomeSearch, boolean>` requires every key, so a new param in
// `HomeSearch` is a compile error here until someone says whether it narrows.
// (Not `satisfies`: it keeps the literal `true` types and makes the `narrows`
// check below dead code.) A param that changes the view without narrowing it
// gets `false`.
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
  // Reads the validated search, where an unknown `cat` and an empty `q` are
  // undefined, so those URLs render the full list and stay indexable.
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
  // Summaries, never whole docs: a loader's return value is serialized into the
  // SSR hydration stream verbatim, and this page renders no entry body. The
  // summaries are built at build time (docs/adr/0018).
  //
  // `viewCounts` is a promise on purpose: the list goes out at once and the
  // numbers follow in the same response.
  loader: () => ({
    services: getEntrySummaries(),
    viewCounts: loadViewCounts(),
  }),
})

function HomePage() {
  const { services, viewCounts: latestCounts } = Route.useLoaderData()
  // Coming back to the home shows the last numbers at once while the loader
  // fetches new ones. Deferred, the old numbers stay up until those arrive.
  const viewCounts = useDeferredValue(latestCounts)
  const filter = useFilteredServices(services)
  // Decide the Updated-badge reference time only after mount so SSR HTML and
  // the first hydration render agree (both render no badge). The badge fades
  // in on the next paint without a hydration warning.
  const [nowMs, setNowMs] = useState<number | null>(null)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- after mount on purpose (above).
    setNowMs(Date.now())
  }, [])

  return (
    <>
      <HomeHero />
      <section className="mx-auto max-w-[1400px] px-(--page-gutter) pb-32">
        {services.length === 0 ? (
          <p className="py-16 text-sm text-muted-foreground">
            아직 추가된 항목이 없습니다.{" "}
            <code className="bg-muted px-1.5 py-0.5 font-mono">services/</code>
            에 .md 파일을 추가해 보세요.
          </p>
        ) : (
          <div className="lg:grid lg:grid-cols-[220px_1fr] lg:gap-10">
            {/* Same fix as the detail sidebar in `services/$slug.tsx`. overflow-y:
                auto makes overflow-x auto too, so the scroller would clip the
                buttons' focus outline. Padding gives it room (pt-8 covers
                the top); the negative side margin keeps the 220px column in place. */}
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
                      viewCounts={viewCounts}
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
      <span className="text-right">Views</span>
      <span className="text-right">Added</span>
    </div>
  )
}
