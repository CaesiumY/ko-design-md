import { Await } from "@tanstack/react-router"
import { formatViewCount } from "@/lib/format-view-count"
import { cn } from "@/lib/utils"
import type { ViewCounts } from "@/lib/view-counts.functions"

interface Props {
  /** Every entry's count, still on its way; null when they could not be read. */
  counts: Promise<ViewCounts | null>
  slug: string
  /** Written before the number where no column header says what it is. */
  prefix?: string
  /** Sets the width kept for the number, so its arrival moves nothing. */
  className: string
}

/** One entry's view count in a home list row. */
export function ListViewCount({ counts, slug, prefix, className }: Props) {
  return (
    <span className={cn("relative inline-block text-right", className)}>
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
        {(all) => {
          // An entry missing from the store has not been opened yet, which is
          // zero. No counts at all is not: that would read as "nobody looked".
          const number = all && formatViewCount(all[slug] ?? 0)
          return (
            <>
              <span
                aria-hidden
                className="animate-in duration-150 fade-in motion-reduce:animate-none"
              >
                {prefix}
                {number ?? "–"}
              </span>
              <span className="sr-only">
                {number === null
                  ? "조회수를 불러오지 못함"
                  : `조회수 ${number}`}
              </span>
            </>
          )
        }}
      </Await>
    </span>
  )
}
