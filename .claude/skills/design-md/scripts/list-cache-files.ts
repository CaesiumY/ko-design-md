// Board prep (#790): write the entry cache's file list, each file with its
// size and SHA-256, to `{cache}/board-prep/inventory.json`. Run after the
// docs-site crawl and the screen collection have both finished, so the list
// covers both.
//
// Usage: tsx list-cache-files.ts --cache <repo>/.claude/cache/design-md/{slug}
//
// Exit codes: 0 written, 2 a bad call, 1 failed.

import { mkdirSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { INVENTORY_FILE, listFiles } from "./board-prep/inventory"
import { collectDir } from "./board-prep/plan"

function main(): number {
  const [flag, cacheDir, ...rest] = process.argv.slice(2)
  if (flag !== "--cache" || cacheDir === undefined || rest.length > 0) {
    console.error("[list-cache-files] usage: --cache <entry cache>")
    return 2
  }
  try {
    collectDir(cacheDir) // refuses anything but an entry cache
  } catch (error) {
    console.error(`[list-cache-files] ${(error as Error).message}`)
    return 2
  }
  const files = listFiles(cacheDir)
  const out = join(cacheDir, INVENTORY_FILE)
  mkdirSync(dirname(out), { recursive: true })
  writeFileSync(out, `${JSON.stringify({ files }, null, 2)}\n`)
  console.log(`[list-cache-files] ${files.length} files listed in ${out}`)
  return 0
}

try {
  process.exit(main())
} catch (error) {
  console.error("[list-cache-files] failed:", error)
  process.exit(1)
}
