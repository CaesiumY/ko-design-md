import { existsSync, readdirSync, statSync } from "node:fs"
import { join } from "node:path"
import {
  LOGO_COPY_WIDTHS,
  emptyLogoCopies,
  hasLogoCopySource,
  webpLogoName,
} from "./logo-copy-src"
import type { LogoCopies } from "./logo-copy-src"

// Node-only (fs, no sharp): which catalog logos in `dir` have a display copy under
// `dir/w{width}/`. Read from the folders at build time, so no committed list can
// conflict between concurrent catalog PRs. A copy older than its catalog logo is
// left out, so an overwritten logo shows the catalog logo until `pnpm logos:build`
// reruns.

export function listLogoCopies(dir: string): LogoCopies {
  const out = emptyLogoCopies()
  for (const width of LOGO_COPY_WIDTHS) {
    const sub = join(dir, `w${width}`)
    const have = new Set(existsSync(sub) ? readdirSync(sub) : [])
    out[width] = readdirSync(dir)
      .filter((f) => {
        const copy = webpLogoName(f)
        return (
          hasLogoCopySource(f) &&
          have.has(copy) &&
          statSync(join(sub, copy)).mtimeMs >= statSync(join(dir, f)).mtimeMs
        )
      })
      .sort()
  }
  return out
}
