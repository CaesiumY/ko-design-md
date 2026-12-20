// Board prep, value ledger: the two steps around the layer agents.
// `sources` lists the evidence they may cite, from the screen records the
// collection marker lists as done; `check` merges the files they wrote,
// checks every entry against that evidence (`board-prep/ledger.ts`), and
// writes the ledger only when nothing blocks.
//
// Usage: tsx value-ledger.ts sources|check --cache <repo>/.claude/cache/design-md/{slug}
//
// Files, all under `{cache}/board-prep/ledger/`:
//   sources.json        the evidence: id, grade it can give, addresses, text
//   layer-{name}.json   one layer agent's entries (the workflow writes these)
//   tokens-check.json   the check's blocks and warnings
//   tokens.json         the merged ledger, written last; while it is there
//                       both commands skip
//
// Exit codes: 0 done or skipped, 3 nothing to write from (sources: no page
// finished; check: no layer file, or a block), 2 a bad call, 1 failed.

import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { checkLedger, collectEvidence, mergeLedger } from "./board-prep/ledger"
import {
  COLLECT_DIR,
  DONE_FILE,
  doneTargets,
  entryCache,
} from "./board-prep/plan"
import type { Evidence, WrittenEntry } from "./board-prep/ledger"

// This file sits in .claude/skills/design-md/scripts/.
const REPO_ROOT = fileURLToPath(new URL("../../../../", import.meta.url))

const LEDGER_DIR = "board-prep/ledger"
const SOURCES = "sources.json"
const CHECK = "tokens-check.json"
const LEDGER = "tokens.json"
const LAYER_FILE = /^layer-(.+)\.json$/

const write = (path: string, value: unknown) =>
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`)

function sources(cacheDir: string, dir: string): number {
  const markerPath = join(cacheDir, COLLECT_DIR, DONE_FILE)
  const markerText = existsSync(markerPath)
    ? readFileSync(markerPath, "utf8")
    : null
  const done = doneTargets(markerText)
  if (done.length === 0) {
    console.error(
      `[ledger] NO_SCREENS: ${markerPath} lists no finished page; there is nothing to write the ledger from`
    )
    return 3
  }
  // Only the pages the marker lists as done: a record a stopped call left,
  // and a page set aside for an install prompt, are not the brand's.
  const records = done.map((t) => {
    const file = `${t.name}-${t.width}`
    const path = join(cacheDir, COLLECT_DIR, `${file}.json`)
    return { file, record: JSON.parse(readFileSync(path, "utf8")) }
  })
  const evidence = collectEvidence(records)
  const marker = JSON.parse(markerText ?? "{}") as { set_aside?: unknown }
  const setAside = Array.isArray(marker.set_aside)
    ? marker.set_aside.map(
        (t: { name: string; url: string; width: number }) => ({
          name: t.name,
          url: t.url,
          width: t.width,
        })
      )
    : []
  mkdirSync(dir, { recursive: true })
  write(join(dir, SOURCES), { evidence, set_aside: setAside })
  console.log(
    `[ledger] SOURCES: ${evidence.length} evidence parts from ${records.length} records, ${setAside.length} pages set aside`
  )
  return 0
}

function check(dir: string): number {
  const sourcesPath = join(dir, SOURCES)
  if (!existsSync(sourcesPath)) {
    console.error(`[ledger] NO_SOURCES: run sources first (${sourcesPath})`)
    return 3
  }
  const evidence = JSON.parse(readFileSync(sourcesPath, "utf8"))
    .evidence as Array<Evidence>
  const files = readdirSync(dir)
    .sort()
    .flatMap((name) => {
      const layer = LAYER_FILE.exec(name)?.[1]
      if (layer === undefined) return []
      const parsed = JSON.parse(readFileSync(join(dir, name), "utf8")) as {
        entries: Array<WrittenEntry>
      }
      return [{ file: layer, entries: parsed.entries }]
    })
  if (files.length === 0) {
    console.error(`[ledger] NO_LAYERS: no layer-{name}.json in ${dir}`)
    return 3
  }
  const merged = mergeLedger(files)
  const result = checkLedger(merged.entries, evidence)
  write(join(dir, CHECK), result)
  for (const w of result.warns)
    console.log(`[ledger] WARN ${w.key} (${w.rule}): ${w.message}`)
  for (const b of result.blocks)
    console.error(`[ledger] BLOCK ${b.key} (${b.rule}): ${b.message}`)
  if (result.blocks.length > 0) {
    console.error(
      `[ledger] LEDGER_BLOCKED: ${result.blocks.length} blocks; ${LEDGER} not written`
    )
    return 3
  }
  write(join(dir, LEDGER), merged)
  console.log(
    `[ledger] LEDGER_DONE: ${merged.entries.length} entries, ${result.warns.length} warnings`
  )
  return 0
}

function main(): number {
  const [mode, flag, given, ...rest] = process.argv.slice(2)
  if (
    (mode !== "sources" && mode !== "check") ||
    flag !== "--cache" ||
    given === undefined ||
    rest.length > 0
  ) {
    console.error("[ledger] usage: sources|check --cache <entry cache>")
    return 2
  }
  let cacheDir: string
  try {
    cacheDir = entryCache(given, REPO_ROOT)
  } catch (error) {
    console.error(`[ledger] ${(error as Error).message}`)
    return 2
  }
  const dir = join(cacheDir, LEDGER_DIR)
  if (existsSync(join(dir, LEDGER))) {
    console.log(`[ledger] LEDGER_SKIPPED: ${join(dir, LEDGER)} is written`)
    return 0
  }
  return mode === "sources" ? sources(cacheDir, dir) : check(dir)
}

try {
  process.exit(main())
} catch (error) {
  console.error("[ledger] failed:", error)
  process.exit(1)
}
