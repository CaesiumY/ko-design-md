import type { Category } from "@/lib/content-types"
import type { HomeSort } from "./home-sort"

/** What the home keeps in its address. */
export interface HomeSearch {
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
//
// Every key here, whatever its value, is also a param `withoutHomeSearch` keeps
// from the analytics.
const NARROWS_MAP: Record<keyof HomeSearch, boolean> = {
  cat: true,
  q: true,
  sort: false,
}

export function isFiltered(search: HomeSearch): boolean {
  return Object.entries(NARROWS_MAP).some(
    ([key, narrows]) => narrows && search[key as keyof HomeSearch] !== undefined
  )
}

/**
 * An address as the analytics may have it: without what a visitor searched for
 * or picked on the home. The privacy page (`privacy.tsx`) promises this.
 */
export function withoutHomeSearch(address: string): string {
  const url = new URL(address)
  const given = Object.keys(NARROWS_MAP).filter((name) =>
    url.searchParams.has(name)
  )
  // Deleting rewrites the whole query, so an address with nothing to drop is
  // left as it was written.
  if (given.length === 0) return address
  for (const name of given) url.searchParams.delete(name)
  return url.href
}
