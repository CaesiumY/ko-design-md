// Board prep: write the entry cache's file list, each file with its
// size and SHA-256, to `{cache}/board-prep/inventory.json`. Run after the
// docs-site crawl and the screen collection have both finished, so the list
// covers both.
//
// Usage: tsx list-cache-files.ts --cache <repo>/.claude/cache/design-md/{slug}
//
// `--cache` must resolve to a folder directly under this repository's
// `.claude/cache/design-md` (the root is found from this file, not the cwd).
//
// Exit codes: 0 written, 2 a bad call, 1 failed.

import { mkdirSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { writeJson } from "./board-prep/board-files"
import { INVENTORY_FILE, listFiles } from "./board-prep/inventory"
import { readBoardArgs } from "./board-prep/args"

// This file sits in .claude/skills/design-md/scripts/.
const REPO_ROOT = fileURLToPath(new URL("../../../../", import.meta.url))

function main(): number {
  const args = readBoardArgs("list-cache-files", REPO_ROOT, {
    usage: "--cache <entry cache>",
  })
  if (args === null) return 2
  const { cacheDir } = args
  const files = listFiles(cacheDir)
  const out = join(cacheDir, INVENTORY_FILE)
  mkdirSync(dirname(out), { recursive: true })
  writeJson(out, { files })
  console.log(`[list-cache-files] ${files.length} files listed in ${out}`)
  return 0
}

try {
  process.exit(main())
} catch (error) {
  console.error("[list-cache-files] failed:", error)
  process.exit(1)
}
