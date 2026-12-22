import { Link } from "@tanstack/react-router"

import { GithubMark } from "@/components/ui/icons"
import { GITHUB_REPO_URL } from "@/lib/site-config"
import { ContributeDialog } from "./contribute-dialog"

export function SiteHeader() {
  return (
    <header
      className="sticky top-0 z-30 border-b bg-background/85 backdrop-blur-md"
      style={{
        borderColor: "var(--rule-strong)",
        // Header bg absorbs the notch (safe-area-inset-top); the inner h-14 bar
        // sits below it. env()=0 on non-notch browsers, so height stays 56px there.
        paddingTop: "env(safe-area-inset-top)",
      }}
    >
      <div className="mx-auto flex h-14 max-w-[1400px] items-center justify-between px-(--page-gutter)">
        <Link to="/" className="group inline-flex items-baseline">
          <span className="text-display text-base font-extrabold tracking-tight">
            ko<span className="text-brand">/</span>design.md
          </span>
        </Link>
        <nav className="flex items-center gap-5 text-sm">
          <ContributeDialog />
          <a
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-muted-foreground transition-colors hover:text-brand"
            aria-label="GitHub repository"
          >
            <GithubMark className="size-4" />
            <span className="hidden sm:inline">GitHub</span>
          </a>
        </nav>
      </div>
    </header>
  )
}
