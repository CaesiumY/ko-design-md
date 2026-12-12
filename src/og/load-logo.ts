import fs from "node:fs"
import path from "node:path"

const PUBLIC_DIR = path.resolve(process.cwd(), "public")

const MIME_BY_EXT: Record<string, string> = {
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".avif": "image/avif",
}

// Mirrors `localLogoPath()` in src/lib/site-config.ts; keep the two identical.
// Duplicated because site-config.ts reads `import.meta.env` at top level, which
// crashes when the build script runs under tsx/Node without Vite.
function frontmatterLogoToPath(url: string | undefined): string | undefined {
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

// Converts a frontmatter `logo:` URL into a base64 data URI for a satori `<img>`.
// Returns undefined (card without a logo) on any problem, so one bad asset never
// kills the whole `build:og` run.
export function loadOgLogo(logoUrl: string | undefined): string | undefined {
  if (!logoUrl) return undefined

  const relPath = frontmatterLogoToPath(logoUrl)
  if (!relPath || !relPath.startsWith("/")) return undefined

  const absPath = path.join(PUBLIC_DIR, relPath.replace(/^\//, ""))

  // Path traversal guard. The URL parser flattens `..` in absolute URLs, but a
  // site-relative `logo:` is returned verbatim, so `/../etc/passwd` would resolve
  // outside `public/`. The build runs in CI with read access to secrets.
  if (!absPath.startsWith(PUBLIC_DIR + path.sep) && absPath !== PUBLIC_DIR) {
    console.warn(`[og] logo path escapes public/: ${relPath}`)
    return undefined
  }

  if (!fs.existsSync(absPath)) {
    console.warn(`[og] logo missing: ${path.relative(process.cwd(), absPath)}`)
    return undefined
  }

  const ext = path.extname(absPath).toLowerCase()
  const mime = MIME_BY_EXT[ext]
  if (!mime) {
    console.warn(`[og] logo unsupported extension: ${ext} (${absPath})`)
    return undefined
  }

  try {
    const buffer = fs.readFileSync(absPath)
    return `data:${mime};base64,${buffer.toString("base64")}`
  } catch (err) {
    console.warn(`[og] logo read failed: ${absPath}`, err)
    return undefined
  }
}
