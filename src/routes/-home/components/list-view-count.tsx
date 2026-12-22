import { Await } from "@tanstack/react-router"
import { formatViewCount } from "@/lib/format-view-count"
import { cn } from "@/lib/utils"
import type { ViewCounts } from "@/lib/view-counts.functions"
import type { CountsSource } from "../home-view-counts"

interface Props {
  counts: CountsSource
  slug: string
  /** Written before the number where no column header says what it is. */
  prefix?: string
  /**
   * Whether the number may fade in when it arrives. A row that moves restarts
   * its CSS animations, so this has to be off by the time the list is reordered.
   */
  fade: boolean
  /** Sets the width kept for the number, so its arrival moves nothing. */
  className: string
}

/** One entry's view count in a home list row. */
export function ListViewCount({
  counts,
  slug,
  prefix,
  fade,
  className,
}: Props) {
  const number = (all: ViewCounts | null, arriving: boolean) => {
    // An entry missing from the store has not been opened yet, which is
    // zero. No counts at all is not: that would read as "nobody looked".
    const text = all && formatViewCount(all[slug] ?? 0)
    return (
      <>
        <span
          aria-hidden
          className={cn(
            arriving &&
              "animate-in duration-150 fade-in motion-reduce:animate-none"
          )}
        >
          {prefix}
          {text ?? "–"}
        </span>
        <span className="sr-only">
          {text === null ? "조회수를 불러오지 못함" : `조회수 ${text}`}
        </span>
      </>
    )
  }

  return (
    <span className={cn("relative inline-block text-right", className)}>
      {counts instanceof Promise ? (
        <Await
          promise={counts}
          fallback={
            <>
              <span
                aria-hidden
                className="inline-block h-[0.7em] w-full bg-muted"
              />
              <span className="sr-only">조회수 불러오는 중</span>
            </>
          }
        >
          {(all) => number(all, fade)}
        </Await>
      ) : (
        number(counts, false)
      )}
    </span>
  )
}
