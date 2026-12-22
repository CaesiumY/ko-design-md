import { useSyncExternalStore } from "react"
import { loadViewCounts } from "@/lib/view-counts.functions"
import type { ViewCounts } from "@/lib/view-counts.functions"
import type { HomeSort } from "./home-sort"

type Answer = ViewCounts | null

/**
 * The view counts as the home's loader hands them over: the answer itself when
 * the loader waited for it, or a promise when they are still on their way.
 */
export type CountsSource = Answer | Promise<Answer>

// Past the store's own time limit, so a store that is down still arrives here
// as null. What this cuts off is a slow connection between browser and server.
const WAIT_MS = 2_000

// React cannot say in the first render whether a promise has settled, and
// a visitor coming back to a by-views list must find it sorted at once.
const settled = new WeakMap<Promise<Answer>, Answer>()

/** Waits for counts on their way, up to the limit of a by-views list. */
export async function waitForCounts(counts: Promise<Answer>): Promise<void> {
  await Promise.race([
    counts.then((answer) => {
      settled.set(counts, answer)
    }),
    new Promise((resolve) => setTimeout(resolve, WAIT_MS)),
  ])
}

/**
 * Starts reading the counts. In added order the list does not wait for them. In
 * by-views order it does, or rows would trade places after the page is up.
 */
export async function readHomeViewCounts(
  sort: HomeSort | undefined
): Promise<{ viewCounts: CountsSource }> {
  const viewCounts = loadViewCounts()
  void viewCounts.then((answer) => {
    settled.set(viewCounts, answer)
  })
  if (sort === "views") {
    await waitForCounts(viewCounts)
    const answer = settled.get(viewCounts)
    if (answer !== undefined) return { viewCounts: answer }
  }
  return { viewCounts }
}

/** The counts once known: undefined while on their way, null when not read. */
export function useSettledCounts(source: CountsSource): Answer | undefined {
  return useSyncExternalStore(
    (onSettled) => {
      if (!(source instanceof Promise)) return () => {}
      let listening = true
      void source.then((answer) => {
        settled.set(source, answer)
        if (listening) onSettled()
      })
      return () => {
        listening = false
      }
    },
    () => (source instanceof Promise ? settled.get(source) : source),
    () => (source instanceof Promise ? undefined : source)
  )
}
