import { useEffect, useRef, useState } from "react"
import { formatViewCount } from "@/lib/format-view-count"
import { countView } from "@/lib/view-counts.functions"
import { cn } from "@/lib/utils"

/**
 * Counts this opening of the entry's page and shows the new total. Give it
 * `key={slug}`: one mounted instance counts once.
 */
export function ViewCount({ slug }: { slug: string }) {
  // undefined: waiting. null: no number to show.
  const [count, setCount] = useState<number | null>()

  // StrictMode runs the effect twice on one instance; the ref outlives that.
  const counted = useRef(false)
  useEffect(() => {
    if (counted.current) return
    counted.current = true
    countView({ data: slug }).then(setCount, () => setCount(null))
  }, [slug])

  return (
    // Without a number it turns invisible but keeps its place, so nothing on
    // the page moves in any of the three states.
    <span className={cn("relative", count === null && "invisible")}>
      <span aria-hidden>
        VIEWS ·{" "}
        {/* Room for six characters ("12,022") with this line's 0.18em letter
            spacing. A longer number grows to the left, away from the dates. */}
        <span className="inline-block min-w-[calc(6ch+1.08em)]">
          {typeof count === "number" ? (
            <span className="animate-in duration-150 fade-in motion-reduce:animate-none">
              {formatViewCount(count)}
            </span>
          ) : (
            <span className="inline-block h-[0.7em] w-full bg-muted" />
          )}
        </span>
      </span>
      {typeof count === "number" && (
        <span className="sr-only">조회수 {formatViewCount(count)}</span>
      )}
    </span>
  )
}
