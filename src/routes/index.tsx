import { useDeferredValue, useEffect, useState } from "react"
import { createFileRoute } from "@tanstack/react-router"
import { getEntrySummaries } from "@/lib/entry-catalog"
import { CATEGORIES } from "@/lib/content-types"
import { buildHomeSeo } from "@/lib/seo"
import { HomeHero } from "./-home/components/hero"
import { CategorySidebar } from "./-home/components/category-sidebar"
import { DesignSearch } from "./-home/components/design-search"
import { ServiceListRow } from "./-home/components/service-list-row"
import { SortButtons, ViewsColumnSort } from "./-home/components/sort-controls"
import { parseHomeSort } from "./-home/home-sort"
import { readHomeViewCounts, waitForCounts } from "./-home/home-view-counts"
import { useFilteredServices } from "./-home/hooks/use-filtered-services"
import { useListOrder } from "./-home/hooks/use-list-order"
import { rankByViews } from "./-home/rank-by-views"
import type { Category } from "@/lib/content-types"
import type { HomeSort } from "./-home/home-sort"
import type { CountsSource } from "./-home/home-view-counts"
import type { ListOrder } from "./-home/hooks/use-list-order"

interface HomeSearch {
  cat?: Category
  q?: string
  sort?: HomeSort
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
  sort: false,
}

function isFiltered(search: HomeSearch): boolean {
  return Object.entries(NARROWS_MAP).some(
    ([key, narrows]) => narrows && search[key as keyof HomeSearch] !== undefined
  )
}

export const Route = createFileRoute("/")({
  // eslint-disable-next-line no-restricted-syntax -- URL search params are untyped external input.
  validateSearch: (raw: Record<string, unknown>): HomeSearch => {
    const cat =
      typeof raw.cat === "string" &&
      (CATEGORIES as ReadonlyArray<string>).includes(raw.cat)
        ? (raw.cat as Category)
        : undefined
    const q = typeof raw.q === "string" && raw.q.length > 0 ? raw.q : undefined
    return { cat, q, sort: parseHomeSort(raw.sort) }
  },
  // One match serves every sort (see the loader), so a by-views address can open
  // on data that a link to the plain home loaded without waiting for the counts.
  // Only on arrival: a list on screen must answer a filter or a sort at once.
  beforeLoad: async ({ search, cause, matches }) => {
    if (search.sort !== "views" || cause !== "enter") return
    const kept = matches.find((match) => match.routeId === "/")?.loaderData as
      { viewCounts: CountsSource } | undefined
    if (kept?.viewCounts instanceof Promise) {
      await waitForCounts(kept.viewCounts)
    }
  },
  // Hovering a link to the home must not replace numbers it already has with
  // ones still on their way: Back would then have nothing to sort by. Opening
  // the link asks for new ones either way.
  shouldReload: ({ preload }) => (preload ? false : undefined),
  // Above `head`: TypeScript reads the loader's return type from the order here.
  //
  // Summaries, never whole docs: a loader's return value is serialized into the
  // SSR hydration stream verbatim, and this page renders no entry body. The
  // summaries are built at build time (docs/adr/0018).
  //
  // In added order `viewCounts` is a promise on purpose: the list goes out at
  // once and the numbers follow in the same response.
  //
  // The sort comes from `location`, not `loaderDeps`: a sort there is part of the
  // match's identity, so each change of order would ask for the counts again and
  // blank the numbers on screen.
  loader: async ({ location }) => {
    const search = location.search as { sort?: HomeSort }
    return {
      services: getEntrySummaries(),
      ...(await readHomeViewCounts(parseHomeSort(search.sort))),
    }
  },
  // Reads the validated search, where an unknown `cat` and an empty `q` are
  // undefined, so those URLs render the full list and stay indexable.
  head: ({ match }) =>
    buildHomeSeo({
      isFiltered: isFiltered(match.search),
      // The full catalog, not the filtered view: a filtered head canonicals to
      // `/`, so the list it advertises has to be `/`'s list.
      services: getEntrySummaries(),
    }),
  component: HomePage,
})

function HomePage() {
  const { services, viewCounts: latestCounts } = Route.useLoaderData()
  // Coming back to the home shows the last numbers at once while the loader
  // fetches new ones. Deferred, the old numbers stay up until those arrive.
  const order = useListOrder(useDeferredValue(latestCounts))
  const filter = useFilteredServices(services)
  const rows = rankByViews(filter.filtered, order.ranking?.counts ?? null)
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

              <SortButtons order={order} />

              <ColumnHeader order={order} />

              {/* Without this the browser keeps a row in view by scrolling after
                  it, which throws the page about when the order changes. */}
              <div className="[overflow-anchor:none]">
                {rows.length === 0 ? (
                  <p className="py-12 text-sm text-muted-foreground">
                    일치하는 항목이 없습니다.
                  </p>
                ) : (
                  rows.map((doc, i) => (
                    <ServiceListRow
                      key={doc.frontmatter.slug}
                      doc={doc}
                      index={i + 1}
                      totalCount={rows.length}
                      nowMs={nowMs}
                      viewCounts={order.viewCounts}
                      sortedBy={order.ranking ? "views" : "added"}
                      fadeCounts={!order.reordered}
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

function ColumnHeader({ order }: { order: ListOrder }) {
  return (
    <div
      className="text-meta-caps hidden grid-cols-[40px_minmax(180px,220px)_1fr_56px_72px_72px] items-center gap-4 border-b px-6 py-2 lg:grid"
      style={{ borderColor: "var(--rule-strong)" }}
    >
      <span>#</span>
      <span>Brands</span>
      <span>Description</span>
      <span></span>
      <ViewsColumnSort order={order} />
      <span className="text-right">Added</span>
    </div>
  )
}
