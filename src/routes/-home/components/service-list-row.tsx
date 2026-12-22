import { Link } from "@tanstack/react-router"
import { cn } from "@/lib/utils"
import { ListViewCount } from "./list-view-count"
import { ServiceLogo } from "./service-logo"
import type { ServiceFrontmatter, ServiceSummary } from "@/lib/content-types"
import type { CountsSource } from "../home-view-counts"

interface Props {
  doc: ServiceSummary
  index: number
  totalCount: number
  /**
   * Wall-clock millis used for the Updated-badge cutoff. Pass `null` (or omit)
   * during SSR / first hydration render so the badge stays off — the parent
   * fills this in via `useEffect` after mount, avoiding hydration mismatch.
   */
  nowMs: number | null
  viewCounts: CountsSource
  /** The order the list is in: the number's meaning and the stronger value. */
  sortedBy: "views" | "added"
  /** Whether a number may fade in when it arrives. */
  fadeCounts: boolean
}

const UPDATED_WINDOW_DAYS = 7

// Rows 1..N load their logo at once. Measured on the built server with a
// throttled network, a lazy logo in view arrived ~4x later than an eager one,
// so the rows a first screen can show (phone, tall desktop) are exempt.
const FIRST_SCREEN_ROWS = 6

/** `index` is the 1-based row number shown in the list. */
export function isFirstScreenRow(index: number): boolean {
  return index <= FIRST_SCREEN_ROWS
}

/**
 * Compact `YY/MM/DD`. The column renders `created_at`, which spans the whole
 * history of the catalog, so the year has to be there.
 */
export function formatShortDate(iso: string): string {
  if (!iso) return ""
  const [year, month, day, ...rest] = iso.split("-")
  if (
    year === undefined ||
    month === undefined ||
    day === undefined ||
    rest.length > 0
  ) {
    return iso
  }
  return `${year.slice(2)}/${month}/${day}`
}

/**
 * Returns true when the entry's content was synced within the recency window.
 *
 * Keyed off `last_updated` while the list is ordered by `created_at`: the badge
 * is the only place edit-recency surfaces, so an entry added months ago and
 * synced this week sits low in the list and still earns the badge.
 */
export function isRecentServiceUpdate(
  iso: string,
  nowMs: number | null,
  windowDays = UPDATED_WINDOW_DAYS
): boolean {
  if (!iso || nowMs === null) return false
  const updated = new Date(iso)
  if (Number.isNaN(updated.getTime())) return false
  const ageMs = nowMs - updated.getTime()
  return ageMs >= 0 && ageMs <= windowDays * 24 * 60 * 60 * 1000
}

/** The place in the shown list, from 01: the row number in by-views order. */
export function formatRank(index: number, totalCount: number): string {
  const targetLength = Math.max(2, String(totalCount).length)
  return String(index).padStart(targetLength, "0")
}

/** Counts down to 01, the entry added first: the number in added order. */
export function formatServiceListNumber(
  index: number,
  totalCount: number
): string {
  return formatRank(totalCount - index + 1, totalCount)
}

export interface ListRowMeta {
  /** `YY/MM/DD` of `created_at` — the value the "Added" column renders. */
  date: string
  /** Whether `last_updated` falls inside the recency window. */
  isUpdated: boolean
}

/**
 * Derives the row's two date-driven signals from two distinct frontmatter
 * fields: the column answers "when was this added", the badge answers "was this
 * touched recently". Keep them on separate fields.
 */
export function deriveListRowMeta(
  frontmatter: ServiceFrontmatter,
  nowMs: number | null
): ListRowMeta {
  return {
    date: formatShortDate(frontmatter.created_at),
    isUpdated: isRecentServiceUpdate(frontmatter.last_updated, nowMs),
  }
}

function UpdatedBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center bg-brand px-1.5 py-0.5 text-[10px] leading-none font-bold tracking-[0.12em] text-primary-foreground uppercase",
        className
      )}
    >
      Updated
    </span>
  )
}

export function ServiceListRow({
  doc,
  index,
  totalCount,
  nowMs,
  viewCounts,
  sortedBy,
  fadeCounts,
}: Props) {
  const { name, slug, logo } = doc.frontmatter
  const { date, isUpdated } = deriveListRowMeta(doc.frontmatter, nowMs)
  const pageNo =
    sortedBy === "views"
      ? formatRank(index, totalCount)
      : formatServiceListNumber(index, totalCount)
  // Only the phone layout, which has no column header to say what sorts it.
  const strong = "font-semibold text-foreground"

  return (
    <Link
      to="/services/$slug"
      params={{ slug }}
      // No `tab` param: the detail route defaults to the preview tab, and a URL
      // carrying any `tab` is `noindex,follow`, so the home page's links must
      // point at the canonical entry pages.
      className="group block border-b transition-colors hover:bg-secondary/60"
      style={{ borderColor: "var(--rule-strong)" }}
    >
      {/* Desktop: single-row 6-col grid */}
      <div
        className={cn(
          "hidden items-center gap-4 px-6 py-3 lg:grid",
          "lg:grid-cols-[40px_minmax(180px,220px)_1fr_56px_72px_72px]"
        )}
      >
        <span className="text-xs text-muted-foreground tabular-nums">
          {pageNo}
        </span>
        <span className="flex min-w-0 items-center gap-2.5">
          <ServiceLogo
            name={name}
            logo={logo}
            size={24}
            eager={isFirstScreenRow(index)}
          />
          <span className="truncate text-sm font-semibold tracking-tight">
            {name}
          </span>
        </span>
        <span className="min-w-0 truncate text-sm text-muted-foreground">
          {doc.tagline}
        </span>
        <span className="flex items-center">
          {isUpdated && <UpdatedBadge />}
        </span>
        <span className="text-right text-sm tabular-nums">
          <ListViewCount
            counts={viewCounts}
            slug={slug}
            fade={fadeCounts}
            className="min-w-[6ch]"
          />
        </span>
        <span className="text-right text-xs text-muted-foreground tabular-nums">
          {date}
        </span>
      </div>

      {/* Mobile: 2-line stacked layout. No side padding below sm, so the
          logo lines up with the hero text and the dividers at the page's
          side gutter without narrowing the name. */}
      <div className="py-3 sm:px-4 lg:hidden">
        <div className="flex items-center gap-2.5">
          <ServiceLogo
            name={name}
            logo={logo}
            size={24}
            eager={isFirstScreenRow(index)}
          />
          <span className="truncate text-sm font-semibold tracking-tight">
            {name}
          </span>
          {isUpdated && <UpdatedBadge />}
        </div>
        {/* The name gets the whole first line; the tagline gives way to the
            view count and date on the second. */}
        <div className="mt-1 flex items-baseline gap-3 pl-[34px] text-xs text-muted-foreground">
          {doc.tagline && (
            <p className="min-w-0 flex-1 truncate">{doc.tagline}</p>
          )}
          <span className="ml-auto flex shrink-0 items-baseline gap-1.5 tabular-nums">
            <ListViewCount
              counts={viewCounts}
              slug={slug}
              prefix="조회 "
              fade={fadeCounts}
              className={cn(
                "min-w-[calc(2em+7ch)]",
                sortedBy === "views" && strong
              )}
            />
            {date && (
              <>
                <span aria-hidden>·</span>
                <span className={cn(sortedBy === "added" && strong)}>
                  {date}
                </span>
              </>
            )}
          </span>
        </div>
      </div>
    </Link>
  )
}
