import { createFileRoute, notFound } from "@tanstack/react-router"
import { useEffect, useState } from "react"
import { hasPreview, loadEntry } from "@/lib/entry-catalog"
import { highlightRawMarkdown } from "@/lib/shiki"
import { buildServiceSeo } from "@/lib/seo"
import { absoluteUrl } from "@/lib/site-config"
import { CopyButton } from "./-components/copy-button"
import {
  DetailTabs,
  DetailTabsList,
  DetailTabsPanel,
  DetailTabsTab,
} from "./-components/detail-tabs"
import { DownloadButton, downloadFilename } from "./-components/download-button"
import { InlineCopyButton } from "./-components/inline-copy-button"
import { PreviewFrame, PreviewUnavailable } from "./-components/preview-frame"
import { PreviewThemeToggle } from "./-components/preview-theme-toggle"
import { RawDesignMd } from "./-components/raw-design-md"
import { ServiceMeta } from "./-components/service-meta"
import { TokenBadge } from "./-components/token-badge"
import { TokenCardSection } from "./-components/token-card-section"
import { UsageGuide } from "./-components/usage-guide"
import type { PreviewTheme } from "./-components/preview-theme-toggle"
import type { ServiceDoc } from "@/lib/content-types"

const PREVIEW_THEME_STORAGE_KEY = "ko-design-md.preview-theme"

type DetailTab = "preview" | "tokens" | "md"

type DetailSearch = {
  tab?: string
}

// URL search param values are untyped external input.
// eslint-disable-next-line no-restricted-syntax
function parseTab(value: unknown): DetailTab | undefined {
  if (value === "md") return "md"
  if (value === "tokens") return "tokens"
  if (value === "preview") return "preview"
  return undefined
}

export const Route = createFileRoute("/services/$slug")({
  // eslint-disable-next-line no-restricted-syntax -- URL search params are untyped external input.
  validateSearch: (search: Record<string, unknown>): DetailSearch => ({
    // Preserve any tab query, including an empty value, so duplicate URLs stay
    // noindexed. The UI maps unrecognized values to the default preview tab below.
    tab: typeof search.tab === "string" ? search.tab : undefined,
  }),
  // One entry's file, not the catalog: `loadEntry` fetches it when the page
  // opens, or on hover through the router's intent preload (docs/adr/0018).
  loader: async ({ params }) => {
    const doc = await loadEntry(params.slug)
    if (!doc) throw notFound()
    const shikiHtml = await highlightRawMarkdown(doc.raw)
    return { doc, shikiHtml, previewAvailable: hasPreview(params.slug) }
  },
  head: ({ loaderData, match }) => {
    if (!loaderData) return {}
    const { doc } = loaderData
    const seo = buildServiceSeo(doc, {
      isTabView: match.search.tab !== undefined,
    })
    return {
      ...seo,
      links: [
        ...seo.links,
        {
          rel: "alternate",
          type: "text/plain",
          title: `${doc.frontmatter.name} DESIGN.md (raw)`,
          href: absoluteUrl(`/services/${doc.frontmatter.slug}/llms.txt`),
        },
      ],
    }
  },
  component: ServiceDetailPage,
})

function ServiceDetailPage() {
  const { doc, shikiHtml, previewAvailable } = Route.useLoaderData()
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const filename = downloadFilename(doc.frontmatter.slug)
  const activeTab = parseTab(search.tab) ?? "preview"

  // Preview theme is independent of the site theme (which is locked to light).
  // Default to light: the site itself is light-only and the audience skews
  // desktop, so the preview opens matching the surrounding page.
  //
  // Why useState("light") + reconcile useEffect instead of a lazy initializer:
  // a lazy useState initializer that reads localStorage diverges between SSR
  // (window undefined → "light") and client (saved value → "dark"). React 19
  // surfaces this as a hydration mismatch and refuses to patch the tree, which
  // breaks all subsequent interactivity. Hydrating to the server value first
  // and reconciling in an effect is the supported pattern. Persistence happens
  // inline in handleThemeChange so the SSR default never overwrites a saved
  // value before the reconcile lands.
  const [previewTheme, setPreviewTheme] = useState<PreviewTheme>("light")
  useEffect(() => {
    const saved = window.localStorage.getItem(PREVIEW_THEME_STORAGE_KEY)
    // localStorage is readable only after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (saved === "light" || saved === "dark") setPreviewTheme(saved)
  }, [])
  function handleThemeChange(next: PreviewTheme) {
    setPreviewTheme(next)
    window.localStorage.setItem(PREVIEW_THEME_STORAGE_KEY, next)
  }

  return (
    <ServiceDetailLayout
      doc={doc}
      filename={filename}
      onTabChange={(value) => {
        const nextTab = parseTab(value)
        navigate({
          search: nextTab && nextTab !== "preview" ? { tab: nextTab } : {},
          replace: true,
          // Tab change is panel switching, not navigation — preserve scroll
          // so the user keeps reading from the same vertical position.
          resetScroll: false,
        })
      }}
      onThemeChange={handleThemeChange}
      previewAvailable={previewAvailable}
      previewTheme={previewTheme}
      searchTab={activeTab}
      shikiHtml={shikiHtml}
    />
  )
}

interface ServiceDetailLayoutProps {
  doc: ServiceDoc
  filename: string
  onTabChange: (value: string) => void
  onThemeChange: (theme: PreviewTheme) => void
  previewAvailable: boolean
  previewTheme: PreviewTheme
  searchTab: DetailTab
  shikiHtml: string
}

export function ServiceDetailLayout({
  doc,
  filename,
  onTabChange,
  onThemeChange,
  previewAvailable,
  previewTheme,
  searchTab,
  shikiHtml,
}: ServiceDetailLayoutProps) {
  const t = doc.tokens
  const hasTokens =
    !!t &&
    t.colors.length + t.typography.length + t.spacing.length + t.radius.length >
      0
  // Serialize the FULL sidecar (not just the signature cards) so a copy hands AI
  // prompts / Tailwind themes every token.
  const tokensJson = t ? JSON.stringify(t, null, 2) : ""

  return (
    <div className="mx-auto grid max-w-[1400px] grid-cols-1 gap-x-12 gap-y-10 px-(--page-gutter) pt-12 pb-32 md:grid-cols-[minmax(0,1fr)_280px] md:gap-x-20 md:pt-16">
      <div className="min-w-0 md:col-start-1 md:row-start-1">
        <ServiceMeta frontmatter={doc.frontmatter} tagline={doc.tagline} />
      </div>

      {/* overflow-y: auto forces overflow-x to auto too, so a full-width
          button's focus ring (drawn outside it) was clipped at the sidebar's
          left and right edges. The padding gives the ring room; the matching
          negative margin keeps the content where it was. */}
      <aside className="md:sticky md:top-24 md:col-start-2 md:row-span-2 md:row-start-1 md:-mx-2 md:max-h-[calc(100svh-6rem)] md:self-start md:overflow-y-auto md:px-2">
        <p className="text-meta-caps mb-4">
          — <span className="font-extrabold text-brand">Primary</span> Action
        </p>
        <CopyButton raw={doc.raw} slug={doc.frontmatter.slug} />
        <DownloadButton raw={doc.raw} slug={doc.frontmatter.slug} />
        <UsageGuide />
        <div
          className="mt-6 border-t pt-5"
          style={{ borderColor: "var(--rule-strong)" }}
        >
          <TokenBadge tokens={doc.estimatedTokens} />
        </div>
        <p className="mt-6 text-xs leading-relaxed text-muted-foreground">
          브랜드의 공식 배포본이 아닙니다. AI 코딩 에이전트와 함께{" "}
          <span className="font-medium text-foreground">
            이 브랜드 스타일의 UI
          </span>
          를 만들기 위한 출발점입니다.
        </p>
      </aside>

      <div className="min-w-0 md:col-start-1 md:row-start-2">
        <DetailTabs value={searchTab} onValueChange={onTabChange}>
          {/* Container queries (not viewport breakpoints) because the
              detail page is a two-column grid on desktop — the row's
              available width is much smaller than the viewport. The
              outer div is the container; @sm/* on its descendants
              checks the outer's width.

              The right slot is tab-aware: Live Preview gets the
              light/dark toggle (relevant), Tokens gets a "JSON 복사"
              shortcut (the full sidecar for AI prompts / Tailwind themes),
              and DESIGN.md gets a "MD 복사" shortcut for the raw source.
              These labels are Korean because the buttons confirm in Korean
              ("복사됨") — an English idle label would switch languages
              mid-interaction. */}
          <div className="@container">
            <div className="flex flex-col items-start gap-3 @sm:flex-row @sm:items-center">
              <DetailTabsList>
                <DetailTabsTab value="preview">Live Preview</DetailTabsTab>
                {hasTokens && (
                  <DetailTabsTab value="tokens">Tokens</DetailTabsTab>
                )}
                <DetailTabsTab value="md">DESIGN.md</DetailTabsTab>
              </DetailTabsList>
              {previewAvailable && searchTab === "preview" && (
                <PreviewThemeToggle
                  theme={previewTheme}
                  onChange={onThemeChange}
                  className="@sm:ml-auto"
                />
              )}
              {hasTokens && searchTab === "tokens" && (
                <InlineCopyButton
                  raw={tokensJson}
                  filename={`${doc.frontmatter.slug}.tokens.json`}
                  surface="tokens-json"
                  slug={doc.frontmatter.slug}
                  label="JSON 복사"
                  className="@sm:ml-auto"
                />
              )}
              {searchTab === "md" && (
                <InlineCopyButton
                  raw={doc.raw}
                  filename={filename}
                  surface="design-md-tab"
                  slug={doc.frontmatter.slug}
                  label="MD 복사"
                  className="@sm:ml-auto"
                />
              )}
            </div>
          </div>

          <DetailTabsPanel value="preview">
            {previewAvailable ? (
              <PreviewFrame slug={doc.frontmatter.slug} theme={previewTheme} />
            ) : (
              <PreviewUnavailable />
            )}
          </DetailTabsPanel>

          {hasTokens && (
            <DetailTabsPanel value="tokens">
              <TokenCardSection
                tokens={doc.tokens}
                slug={doc.frontmatter.slug}
              />
            </DetailTabsPanel>
          )}

          <DetailTabsPanel value="md">
            <RawDesignMd
              shikiHtml={shikiHtml}
              filename={filename}
              raw={doc.raw}
            />
          </DetailTabsPanel>
        </DetailTabs>
      </div>
    </div>
  )
}
