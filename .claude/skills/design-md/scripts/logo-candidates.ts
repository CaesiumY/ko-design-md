// Board prep, logo candidates: for an entry whose logo was answered with
// 후보 찾기, marks the pick as waiting for board approval, lists the
// candidates the collection saved, and takes the pick made on an approval
// screen that has no decision table (a board the user brought).
//
// Usage:
//   tsx logo-candidates.ts defer --cache <repo>/.claude/cache/design-md/{slug}
//   tsx logo-candidates.ts list --cache <same>
//   tsx logo-candidates.ts pick --cache <same> --file board-prep/logo/<name>
//
// Exit codes: 0 done (defer: marked; list: candidates printed; pick: the
// file is a candidate), 3 no candidate was collected (stop the run, cache
// kept), 4 the picked file is not a candidate, 2 a bad call (a flag given
// twice too), 1 failed.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { LOGO_DEFERRED, LOGO_INDEX, readLogoIndex } from "./board-prep/logo"
import { entryCache } from "./board-prep/plan"

// This file sits in .claude/skills/design-md/scripts/.
const REPO_ROOT = fileURLToPath(new URL("../../../../", import.meta.url))

function candidates(cacheDir: string) {
  const index = join(cacheDir, LOGO_INDEX)
  return readLogoIndex(
    existsSync(index) ? readFileSync(index, "utf8") : null
  ).filter((c) => existsSync(join(cacheDir, c.file)))
}

function main(): number {
  const [mode, ...rest] = process.argv.slice(2)
  const flags: Record<string, string> = {}
  for (let i = 0; i < rest.length; i += 2) {
    const flag = rest[i] ?? ""
    const value = rest[i + 1]
    if (
      !["--cache", "--file"].includes(flag) ||
      value === undefined ||
      flag in flags
    ) {
      flags.bad = flag
      break
    }
    flags[flag] = value
  }
  const ok =
    (mode === "defer" || mode === "list" || mode === "pick") &&
    flags.bad === undefined &&
    "--cache" in flags &&
    (mode === "pick") === "--file" in flags
  if (!ok) {
    console.error(
      "[logo] usage: defer --cache <entry cache> | list --cache <entry cache> | pick --cache <entry cache> --file board-prep/logo/<name>"
    )
    return 2
  }
  let cacheDir: string
  try {
    cacheDir = entryCache(flags["--cache"] ?? "", REPO_ROOT)
  } catch (error) {
    console.error(`[logo] ${(error as Error).message}`)
    return 2
  }

  if (mode === "defer") {
    const marker = join(cacheDir, LOGO_DEFERRED)
    mkdirSync(dirname(marker), { recursive: true })
    if (!existsSync(marker))
      writeFileSync(
        marker,
        `${JSON.stringify({ deferred_at: new Date().toISOString() }, null, 2)}\n`
      )
    console.log(
      "[logo] LOGO_DEFERRED: the logo is picked at board approval and placed after it"
    )
    return 0
  }

  const found = candidates(cacheDir)
  if (mode === "list") {
    if (found.length === 0) {
      console.log(
        "[logo] NO_CANDIDATE: the collection saved no logo candidate; stop the run, cache kept"
      )
      return 3
    }
    for (const c of found)
      console.log(`[logo] CANDIDATE ${c.file} ${c.kind} ${c.url}`)
    return 0
  }

  const file = flags["--file"] ?? ""
  if (!found.some((c) => c.file === file)) {
    console.log(
      `[logo] PROBLEM ${file} is not a collected candidate (${LOGO_INDEX})`
    )
    return 4
  }
  console.log(`[logo] LOGO_PICKED ${join(cacheDir, file)}`)
  return 0
}

try {
  process.exit(main())
} catch (error) {
  console.error("[logo] failed:", error)
  process.exit(1)
}
