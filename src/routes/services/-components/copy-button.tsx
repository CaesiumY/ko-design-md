import { Button } from "@/components/ui/button"
import { CheckIcon, CopyIcon } from "@/components/ui/icons"
import { useCopyFeedback } from "@/hooks/use-copy-feedback"
import { cn } from "@/lib/utils"

interface Props {
  raw: string
  slug: string
}

// Pinned as the accessible name so it survives the swap to "복사됨". A name
// taken from the button's own text would make the confirmation depend on a
// screen reader re-announcing a focused control whose name changed —
// behaviour that varies by AT. The live region beside the button
// carries it instead, matching InlineCopyButton and SwatchCard.
const IDLE_LABEL = "DESIGN.md 전체 복사"

export function CopyButton({ raw, slug }: Props) {
  const { copied, copy } = useCopyFeedback(raw, {
    surface: "design-md-hero",
    slug,
  })

  return (
    <>
      <Button
        onClick={copy}
        size="lg"
        aria-label={IDLE_LABEL}
        className="group/copy w-full justify-start font-bold tracking-tight transition-opacity duration-200 hover:opacity-90 active:scale-[0.98]"
      >
        <span className="inline-flex items-center gap-2.5">
          <span className="relative inline-flex size-4 items-center justify-center">
            <CopyIcon
              className={cn(
                "absolute size-4 transition-all duration-200",
                copied ? "scale-0 opacity-0" : "scale-100 opacity-100"
              )}
            />
            <CheckIcon
              className={cn(
                "absolute size-4 transition-all duration-200",
                copied ? "scale-100 opacity-100" : "scale-0 opacity-0"
              )}
            />
          </span>
          <span>{copied ? "복사됨" : IDLE_LABEL}</span>
        </span>
        {/* No trailing mark: the sidebar keeps its right edge for the usage
            guide's chevron alone - see UsageGuide. */}
      </Button>
      {/* Sibling, not child: a button makes its descendants presentational,
          which would strip role="status" and silence this. */}
      <span role="status" className="sr-only">
        {copied ? "DESIGN.md 복사됨" : ""}
      </span>
    </>
  )
}
