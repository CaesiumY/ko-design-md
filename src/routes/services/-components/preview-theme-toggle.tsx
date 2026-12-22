import { MoonIcon, SunIcon } from "@/components/ui/icons"
import { cn } from "@/lib/utils"

export type PreviewTheme = "light" | "dark"

interface Props {
  theme: PreviewTheme
  onChange: (next: PreviewTheme) => void
  className?: string
}

export function PreviewThemeToggle({ theme, onChange, className }: Props) {
  return (
    <div
      role="group"
      aria-label="Preview theme"
      className={cn(
        "inline-flex items-center border border-border bg-background/80 backdrop-blur",
        className
      )}
    >
      <button
        type="button"
        aria-label="Light theme"
        aria-pressed={theme === "light"}
        onClick={() => onChange("light")}
        className={cn(
          "flex size-8 items-center justify-center transition-colors",
          theme === "light"
            ? "bg-foreground text-background"
            : "text-muted-foreground hover:text-foreground"
        )}
      >
        <SunIcon className="size-4" />
      </button>
      <button
        type="button"
        aria-label="Dark theme"
        aria-pressed={theme === "dark"}
        onClick={() => onChange("dark")}
        className={cn(
          "flex size-8 items-center justify-center transition-colors",
          theme === "dark"
            ? "bg-foreground text-background"
            : "text-muted-foreground hover:text-foreground"
        )}
      >
        <MoonIcon className="size-4" />
      </button>
    </div>
  )
}
