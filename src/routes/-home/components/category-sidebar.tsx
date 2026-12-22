import { getCategoryStyle } from "@/lib/category-style"
import { cn } from "@/lib/utils"
import type { Category } from "@/lib/content-types"
import type { CategoryCount } from "../hooks/use-filtered-services"

const ALL_LABEL = "전체"

interface Props {
  totalCount: number
  counts: Array<CategoryCount>
  activeCategory: Category | undefined
  onSelect: (next: Category | undefined) => void
}

interface ItemProps {
  label: string
  count: number
  active: boolean
  onClick: () => void
}

function SidebarItem({ label, count, active, onClick }: ItemProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "group relative flex w-full items-baseline gap-3 px-3 py-2 text-left text-sm transition-colors",
        active
          ? "bg-secondary font-semibold text-foreground"
          : "text-muted-foreground hover:bg-secondary/50 hover:text-foreground"
      )}
    >
      {active && (
        <span
          aria-hidden
          className="absolute top-1.5 bottom-1.5 left-0 w-[3px] bg-brand"
        />
      )}
      <span className="truncate">{label}</span>
      <span className="ml-auto text-xs text-muted-foreground tabular-nums">
        {count}
      </span>
    </button>
  )
}

interface ChipProps {
  label: string
  count: number
  active: boolean
  onClick: () => void
}

function CategoryChip({ label, count, active, onClick }: ChipProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "inline-flex shrink-0 items-baseline gap-1.5 border px-3 py-1.5 text-xs whitespace-nowrap transition-colors",
        active
          ? "border-foreground bg-foreground font-semibold text-background"
          : "border-border text-muted-foreground hover:border-foreground/40 hover:text-foreground"
      )}
    >
      <span>{label}</span>
      <span className="tabular-nums opacity-60">{count}</span>
    </button>
  )
}

export function CategorySidebar({
  totalCount,
  counts,
  activeCategory,
  onSelect,
}: Props) {
  const items = counts.map(({ category, count }) => ({
    category,
    count,
    label: getCategoryStyle(category).koLabel,
  }))

  return (
    <>
      {/* Desktop: vertical sidebar */}
      <nav aria-label="카테고리" className="hidden lg:block">
        <h2 className="text-meta-caps mb-3 px-3">Find Designs</h2>
        <ul>
          <li>
            <SidebarItem
              label={ALL_LABEL}
              count={totalCount}
              active={activeCategory === undefined}
              onClick={() => onSelect(undefined)}
            />
          </li>
          {items.map(({ category, count, label }) => (
            <li key={category}>
              <SidebarItem
                label={label}
                count={count}
                active={activeCategory === category}
                onClick={() => onSelect(category)}
              />
            </li>
          ))}
        </ul>
      </nav>

      {/* Mobile: horizontal scrollable chip row. The scroll container clips
          on both axes, so pt-1/-mt-1 leaves room for a chip's focus outline
          above it without moving the row. */}
      <nav
        aria-label="카테고리"
        className="-mx-(--page-gutter) -mt-1 flex gap-2 overflow-x-auto px-(--page-gutter) pt-1 pb-2 lg:hidden"
      >
        <CategoryChip
          label={ALL_LABEL}
          count={totalCount}
          active={activeCategory === undefined}
          onClick={() => onSelect(undefined)}
        />
        {items.map(({ category, count, label }) => (
          <CategoryChip
            key={category}
            label={label}
            count={count}
            active={activeCategory === category}
            onClick={() => onSelect(category)}
          />
        ))}
      </nav>
    </>
  )
}
