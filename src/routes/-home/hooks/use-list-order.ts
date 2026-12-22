import { useState } from "react"
import { useNavigate, useSearch } from "@tanstack/react-router"
import { useSettledCounts } from "../home-view-counts"
import type { ViewCounts } from "@/lib/view-counts.functions"
import type { HomeSort } from "../home-sort"
import type { CountsSource } from "../home-view-counts"

/** The counts a by-views list is sorted by, and where its rows show them from. */
interface Ranking {
  counts: ViewCounts
  source: CountsSource
}

export type ViewsSortState = "available" | "loading" | "failed"

export interface ListOrder {
  /** What the list is sorted by; null while it is in added order. */
  ranking: Ranking | null
  /** Whether by-views order can be picked now. */
  viewsSort: ViewsSortState
  /** Where the rows read their numbers. */
  viewCounts: CountsSource
  /** True once the order has changed since the page opened. */
  reordered: boolean
  sortByViews: () => void
  sortByAdded: () => void
}

/**
 * The order the home list is in. It follows `?sort=`, with two exceptions the
 * controls have to be honest about, so they read this and not the URL:
 *
 * - Without counts the list is in added order whatever the URL says.
 * - Counts that arrive later never move the rows under a visitor. The list
 *   takes the ones at hand when it opens or when the sort changes, and a
 *   by-views list keeps showing those same numbers.
 */
export function useListOrder(latest: CountsSource): ListOrder {
  const sort = useSearch({ from: "/", select: (search) => search.sort })
  const navigate = useNavigate({ from: "/" })
  const known = useSettledCounts(latest)
  const atHand = known ? { counts: known, source: latest } : null

  const [ranking, setRanking] = useState(sort === "views" ? atHand : null)
  const [reordered, setReordered] = useState(false)
  const [seenSort, setSeenSort] = useState(sort)
  if (sort !== seenSort) {
    setSeenSort(sort)
    setRanking(sort === "views" ? atHand : null)
    setReordered(true)
  }

  // Like the filters: no history entry, and the visitor's place on the page stays.
  const setSort = (next: HomeSort | undefined) => {
    navigate({
      search: (prev) => ({ ...prev, sort: next }),
      replace: true,
      resetScroll: false,
    })
  }

  return {
    ranking,
    viewsSort:
      ranking || atHand
        ? "available"
        : known === undefined
          ? "loading"
          : "failed",
    viewCounts: ranking?.source ?? latest,
    reordered,
    sortByViews: () => {
      if (ranking || !atHand) return
      if (sort === "views") {
        // The URL asked before there were counts, so it will not change now.
        setRanking(atHand)
        setReordered(true)
        return
      }
      setSort("views")
    },
    sortByAdded: () => setSort(undefined),
  }
}
