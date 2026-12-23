import { useId } from "react"
import { CaretDownIcon } from "@/components/ui/icons"
import { cn } from "@/lib/utils"
import type { ReactNode } from "react"
import type { ListOrder, ViewsSortState } from "../hooks/use-list-order"

interface SortButtonProps {
  pressed: boolean
  state?: ViewsSortState
  onClick: () => void
  className: string
  children: ReactNode
}

const WHY_UNAVAILABLE: Record<ViewsSortState, string | undefined> = {
  available: undefined,
  loading: "조회수를 불러오는 중이라 아직 고를 수 없음",
  failed: "조회수를 불러오지 못해 고를 수 없음",
}

function SortButton({
  pressed,
  state = "available",
  onClick,
  className,
  children,
}: SortButtonProps) {
  const reasonId = useId()
  const reason = WHY_UNAVAILABLE[state]
  return (
    <>
      <button
        type="button"
        aria-pressed={pressed}
        // Not `disabled`: that drops the button from the tab order, and the
        // focus with it when the state changes under a keyboard user.
        aria-disabled={reason !== undefined}
        aria-describedby={reason && reasonId}
        onClick={reason === undefined ? onClick : undefined}
        className={cn(
          "aria-disabled:cursor-not-allowed aria-disabled:opacity-50",
          className
        )}
      >
        {children}
      </button>
      {reason && (
        <span id={reasonId} hidden>
          {reason}
        </span>
      )}
    </>
  )
}

/** Phone: the two orders as text buttons under the search box. */
export function SortButtons({ order }: { order: ListOrder }) {
  const options = [
    {
      label: "추가일 순",
      pressed: order.ranking === null,
      onClick: order.sortByAdded,
    },
    {
      label: "많이 본 순",
      pressed: order.ranking !== null,
      onClick: order.sortByViews,
      state: order.viewsSort,
    },
  ]
  return (
    // The negative margin puts the first label, not its padding, on the page's
    // side gutter.
    <div role="group" aria-label="정렬" className="-ml-3 flex lg:hidden">
      {options.map(({ label, ...option }) => (
        <SortButton
          key={label}
          {...option}
          // No transition: the background answers the press at once.
          className={cn(
            "relative h-11 px-3 text-sm font-medium not-aria-disabled:active:bg-secondary",
            option.pressed ? "text-foreground" : "text-muted-foreground"
          )}
        >
          {label}
          {option.pressed && (
            <span
              aria-hidden
              className="absolute inset-x-3 bottom-1.5 h-[2px] bg-brand"
            />
          )}
        </SortButton>
      ))}
    </div>
  )
}

/** Desktop: the view-count column's header. Pressed again, back to added order. */
export function ViewsColumnSort({ order }: { order: ListOrder }) {
  const pressed = order.ranking !== null
  return (
    <SortButton
      pressed={pressed}
      state={order.viewsSort}
      onClick={pressed ? order.sortByAdded : order.sortByViews}
      // The padding fills the header row's height, and the margin takes it back
      // so the row stays as high as its text.
      className={cn(
        "-my-2 flex items-center justify-end gap-1 py-2 uppercase not-aria-disabled:hover:text-foreground not-aria-disabled:active:bg-secondary",
        pressed && "text-foreground"
      )}
    >
      <CaretDownIcon
        className={cn("size-2.5 shrink-0", !pressed && "opacity-50")}
      />
      Views
      <span className="sr-only">많이 본 순</span>
    </SortButton>
  )
}
