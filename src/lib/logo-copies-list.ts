import { existsSync, readdirSync } from "node:fs"
import { join } from "node:path"
import { LOGO_COPY_WIDTHS, emptyLogoCopies } from "./logo-copy-src"
import type { LogoCopies } from "./logo-copy-src"

// Node-only (fs, no sharp): which PNG originals in `dir` have a WebP copy under
// `dir/w{width}/`. Read from the folders at build time, so no committed list
// exists to conflict between concurrent catalog PRs (spec: issue #895).

export function listLogoCopies(dir: string): LogoCopies {
  const out = emptyLogoCopies()
  for (const width of LOGO_COPY_WIDTHS) {
    const sub = join(dir, `w${width}`)
    const have = new Set(existsSync(sub) ? readdirSync(sub) : [])
    out[width] = readdirSync(dir)
      .filter(
        (f) => f.endsWith(".png") && have.has(f.replace(/\.png$/, ".webp"))
      )
      .sort()
  }
  return out
}
