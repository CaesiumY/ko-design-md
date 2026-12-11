// Canonical site origin for absolute URLs in social meta. og:image,
// twitter:image and og:url MUST be absolute: social crawlers fetch the URL with
// no page context, so a relative path silently blanks the preview.
//
// Set `VITE_SITE_URL` at build time (see `.env.example`). Production without it
// is a hard error: `vite build` fails (`require-site-url-plugin.ts`) and the check
// below is the runtime backstop. Dev keeps the empty fallback, since browsers
// resolve relative URLs against document.URL.
import { trimSiteUrl } from "./trim-site-url"

export const SITE_URL = trimSiteUrl(import.meta.env.VITE_SITE_URL ?? "")

if (import.meta.env.PROD && !SITE_URL) {
  throw new Error(
    "VITE_SITE_URL must be set for production builds. See .env.example for the expected shape."
  )
}

export const SITE_NAME = "ko/design.md"

export function absoluteUrl(path: string): string {
  if (/^https?:\/\//.test(path)) return path
  const normalized = path.startsWith("/") ? path : `/${path}`
  return `${SITE_URL}${normalized}`
}

// Reverse of absoluteUrl: a URL on SITE_URL's origin becomes its path; anything
// else, or any URL while SITE_URL is unset, is returned unchanged.
//
// design.md frontmatter stores fully-qualified URLs so the file stays meaningful
// outside the site, but in-site rendering should fetch the same-origin asset, or
// a local dev session hits the production CDN for every logo.
export function siteRelativeIfSelf(
  url: string | undefined
): string | undefined {
  if (!url || !SITE_URL) return url
  if (url === SITE_URL) return "/"
  if (url.startsWith(`${SITE_URL}/`)) return url.slice(SITE_URL.length)
  return url
}

// The path portion of a logo URL, for in-site rendering. The design-md skill
// guarantees `public/logos/{slug}.{ext}` exists, so the path is a safe target.
//
// Unlike `siteRelativeIfSelf`, this ignores the origin and needs no VITE_SITE_URL.
// Relative, unparseable and non-http(s) inputs (data:, blob:) are returned
// unchanged, so bad frontmatter still surfaces in the onError fallback. Query
// strings and fragments are kept, so a cache-busting param survives.
export function localLogoPath(url: string | undefined): string | undefined {
  if (!url) return url
  if (url.startsWith("/")) return url
  try {
    const parsed = new URL(url)
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return url
    return parsed.pathname + parsed.search + parsed.hash
  } catch {
    return url
  }
}

// Canonical GitHub repository URL. Mirrors `repository.url` in package.json.
export const GITHUB_REPO_URL = "https://github.com/caesiumy/ko-design-md"

// Install command for the `use-design-md` consumer skill.
export const SKILL_INSTALL_CMD = "npx skills add CaesiumY/ko-design-md"

// Well-known discovery paths for the `use-design-md` skill, for an agent that has
// only the domain. The index's shape is explained at `buildAgentSkillsIndex`.
export const AGENT_SKILLS_INDEX_PATH = "/.well-known/agent-skills/index.json"
export const AGENT_SKILL_MD_PATH =
  "/.well-known/agent-skills/use-design-md/SKILL.md"

// Pages outside the catalog, listed by both the sitemap and llms.txt.
export const STATIC_PAGE_PATHS = ["/about", "/contact", "/privacy"] as const
