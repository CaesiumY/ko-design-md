// hits.sh renders the count into the SVG, so styling is limited to its query
// params: `flat-square` matches NewBadge, `color` ≈ --muted-foreground. The font
// stays hits.sh's Verdana, an accepted trade-off of an image badge.
const BADGE_PARAMS =
  "style=flat-square&label=VIEWS&color=595959&labelColor=eeeeee"

/** The hits.sh SVG badge URL for a service's view counter. */
// `namespace` must be a URI hits.sh accepts (a domain or an `owner/repo` path; a
// dot-less string is rejected). It goes in verbatim so a repo path keeps its
// slashes; only the slug is percent-encoded.
export function hitsBadgeUrl(namespace: string, slug: string): string {
  return `https://hits.sh/${namespace}/${encodeURIComponent(slug)}.svg?${BADGE_PARAMS}`
}

// The hits.sh namespace from `VITE_SITE_URL`. `hostname`, not `host`, so a port
// can't break the API. Null when unset (tests, dev) or unparseable hides the badge
// instead of pointing it at a bogus counter.
export function hitsNamespaceFromSiteUrl(
  siteUrl: string | undefined
): string | null {
  if (!siteUrl) return null
  try {
    return new URL(siteUrl).hostname || null
  } catch {
    return null
  }
}
