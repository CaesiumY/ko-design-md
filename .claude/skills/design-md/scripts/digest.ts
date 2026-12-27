// Board prep, research digest: writes the value ledger as the Markdown the
// research agent receives in `research_digest_path` (`board-prep/digest.ts`).
// The digest is rebuilt on every call; it is read from the ledger alone, so a
// copy that outlived a ledger written again would mislead.
//
// Usage: tsx digest.ts --cache <repo>/.claude/cache/design-md/{slug}
//
// Reads  {cache}/board-prep/ledger/tokens.json
// Writes {cache}/research-digest.md
//
// Exit codes: 0 written, 3 no ledger (the run goes on with the digest "none"),
// 2 a bad call, 1 failed.

import { existsSync, renameSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { boardPaths, readJson } from "./board-prep/board-files"
import { DIGEST_FILE, buildResearchDigest } from "./board-prep/digest"
import { readBoardArgs } from "./board-prep/args"
import type { LedgerEntry } from "./board-prep/ledger"

// This file sits in .claude/skills/design-md/scripts/.
const REPO_ROOT = fileURLToPath(new URL("../../../../", import.meta.url))

function main(): number {
  const args = readBoardArgs("digest", REPO_ROOT, {
    usage: "--cache <entry cache>",
  })
  if (args === null) return 2
  const { cacheDir } = args
  const ledgerPath = boardPaths(cacheDir).ledger
  if (!existsSync(ledgerPath)) {
    console.error(
      `[digest] NO_LEDGER: ${ledgerPath} is not written; pass research_digest_path "none"`
    )
    return 3
  }
  const ledger = readJson<{ entries: Array<LedgerEntry> }>(ledgerPath)
  const out = join(cacheDir, DIGEST_FILE)
  writeFileSync(`${out}.partial`, buildResearchDigest(ledger), "utf8")
  renameSync(`${out}.partial`, out)
  console.log(`[digest] DIGEST_DONE: ${ledger.entries.length} blocks in ${out}`)
  return 0
}

try {
  process.exit(main())
} catch (error) {
  console.error("[digest] failed:", error)
  process.exit(1)
}
