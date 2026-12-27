// Board prep, imported board: compares the bundle or board the user brought
// with the value ledger, for the Stage 4c approval. Each path is a file or a
// folder (read with everything under it); a file with a NUL byte, such as a
// frame image or a font, is not text and is skipped.
//
// Usage: tsx compare-imported.ts --cache <repo>/.claude/cache/design-md/{slug} <path>...
//
// Writes `{cache}/board-prep/imported-diff.json` every time it compares, and
// prints IMPORTED_SAME (nothing to add to the approval) or IMPORTED_DIFF
// followed by the part the approval shows.
//
// Exit codes: 0 compared, 3 no value ledger to compare with, 2 a bad call,
// 1 failed.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { boardPaths } from "./board-prep/board-files"
import { diffSection, importedDiff } from "./board-prep/compare-imported"
import { readTextFiles } from "./board-prep/inventory"
import { entryCache } from "./board-prep/plan"

// This file sits in .claude/skills/design-md/scripts/.
const REPO_ROOT = fileURLToPath(new URL("../../../../", import.meta.url))

const OUT = "board-prep/imported-diff.json"

function main(): number {
  const [flag, given, ...paths] = process.argv.slice(2)
  if (flag !== "--cache" || given === undefined || paths.length === 0) {
    console.error("[imported] usage: --cache <entry cache> <path>...")
    return 2
  }
  let cacheDir: string
  try {
    cacheDir = entryCache(given, REPO_ROOT)
  } catch (error) {
    console.error(`[imported] ${(error as Error).message}`)
    return 2
  }
  const missing = paths.filter((p) => !existsSync(p))
  if (missing.length > 0) {
    console.error(`[imported] NOT_FOUND: ${missing.join(", ")}`)
    return 2
  }
  const ledgerPath = boardPaths(cacheDir).ledger
  if (!existsSync(ledgerPath)) {
    console.error(
      `[imported] NO_LEDGER: ${ledgerPath} is not written; there is nothing to compare with`
    )
    return 3
  }
  const entries = JSON.parse(readFileSync(ledgerPath, "utf8")).entries
  const files = readTextFiles(paths)
  const diff = importedDiff(files, entries)
  mkdirSync(join(cacheDir, "board-prep"), { recursive: true })
  writeFileSync(join(cacheDir, OUT), `${JSON.stringify(diff, null, 2)}\n`)
  const section = diffSection(diff)
  if (section === "") {
    console.log(
      `[imported] IMPORTED_SAME: ${files.length} files agree with the ledger`
    )
    return 0
  }
  console.log(
    `[imported] IMPORTED_DIFF: ${diff.changed.length} changed, ${diff.imported_only.length} only brought, ${diff.ledger_only.length} only in the ledger`
  )
  console.log(section)
  return 0
}

try {
  process.exit(main())
} catch (error) {
  console.error("[imported] failed:", error)
  process.exit(1)
}
