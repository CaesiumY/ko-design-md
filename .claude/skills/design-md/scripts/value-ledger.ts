// Board prep, value ledger: the two steps around the layer agents.
// `sources` lists the evidence they may cite, the rows the research adopted
// in every round's adoption table; `check` merges the files they wrote,
// checks every entry against that evidence (`board-prep/ledger.ts`), and
// writes the ledger only when nothing blocks.
//
// Usage: tsx value-ledger.ts sources|check --cache <repo>/.claude/cache/design-md/{slug} [--again]
//
// `check --again` merges and checks the layer files though the ledger is
// written, for the board revision's ledger fix; a block keeps the old ledger.
//
// Files, all under `{cache}/board-prep/ledger/`:
//   sources.json        the evidence (id, grades it can give, addresses, text)
//                       and each layer's ids
//   layer-{name}.json   one layer agent's entries (the workflow writes these)
//   tokens-check.json   the check's blocks and warnings
//   tokens.json         the merged ledger, written last; while it is there
//                       both commands skip
//
// Exit codes: 0 done or skipped, 3 nothing to write from (sources: no row
// adopted; check: no layer file, or a block), 2 a bad call, 1 failed.

import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { boardPaths } from "./board-prep/board-files"
import { checkLedger, ledgerSources, mergeLedger } from "./board-prep/ledger"
import { entryCache } from "./board-prep/plan"
import {
  ADOPTED_FILE,
  RESEARCH_DIR,
  roundDir,
  roundsIn,
} from "./board-prep/research"
import type { Evidence, WrittenEntry } from "./board-prep/ledger"

// This file sits in .claude/skills/design-md/scripts/.
const REPO_ROOT = fileURLToPath(new URL("../../../../", import.meta.url))

const SOURCES = "sources.json"
const CHECK = "tokens-check.json"
const LEDGER = "tokens.json"
const LAYER_FILE = /^layer-(.+)\.json$/

const write = (path: string, value: unknown) =>
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`)

function sources(cacheDir: string, dir: string): number {
  const research = join(cacheDir, RESEARCH_DIR)
  const tables = roundsIn(research).flatMap((round) => {
    const path = join(roundDir(research, round), ADOPTED_FILE)
    return existsSync(path)
      ? [{ round, table: JSON.parse(readFileSync(path, "utf8")) }]
      : []
  })
  const { evidence, layers } = ledgerSources(tables)
  if (evidence.length === 0) {
    console.error(
      `[ledger] NO_FACTS: no round in ${research} adopted a fact; there is nothing to write the ledger from`
    )
    return 3
  }
  mkdirSync(dir, { recursive: true })
  write(join(dir, SOURCES), { evidence, layers })
  console.log(
    `[ledger] SOURCES: ${evidence.length} adopted facts from ${tables.length} rounds`
  )
  console.log(
    `[ledger] LAYERS: ${layers.map((l) => `${l.name} (${l.ids.length})`).join(", ")}`
  )
  return 0
}

// A layer file's entries, or why they cannot be read.
function layerEntries(text: string): Array<WrittenEntry> | string {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return "not JSON"
  }
  const entries = (parsed as { entries?: unknown } | null)?.entries
  if (!Array.isArray(entries)) return "entries must be a list"
  if (!entries.every((e) => typeof e === "object" && e !== null))
    return "every entry must be an object"
  return entries as Array<WrittenEntry>
}

function check(dir: string): number {
  const sourcesPath = join(dir, SOURCES)
  if (!existsSync(sourcesPath)) {
    console.error(`[ledger] NO_SOURCES: run sources first (${sourcesPath})`)
    return 3
  }
  const evidence = JSON.parse(readFileSync(sourcesPath, "utf8"))
    .evidence as Array<Evidence>
  const files: Array<{ file: string; entries: Array<WrittenEntry> }> = []
  const unread: Array<string> = []
  for (const name of readdirSync(dir).sort()) {
    const layer = LAYER_FILE.exec(name)?.[1]
    if (layer === undefined) continue
    const entries = layerEntries(readFileSync(join(dir, name), "utf8"))
    if (typeof entries === "string") {
      console.error(`[ledger] BLOCK ${name} (layer-file): ${entries}`)
      unread.push(name)
    } else files.push({ file: layer, entries })
  }
  if (files.length === 0 && unread.length === 0) {
    console.error(`[ledger] NO_LAYERS: no layer-{name}.json in ${dir}`)
    return 3
  }
  // A layer that cannot be read is written again by its agent alone; the
  // check of the others waits, since their merge would miss its keys.
  if (unread.length > 0) {
    console.error(
      `[ledger] LEDGER_BLOCKED: ${unread.join(", ")} not read; ${LEDGER} not written`
    )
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
  const again = mode === "check" && rest.length === 1 && rest[0] === "--again"
  if (
    (mode !== "sources" && mode !== "check") ||
    flag !== "--cache" ||
    given === undefined ||
    (rest.length > 0 && !again)
  ) {
    console.error(
      "[ledger] usage: sources --cache <entry cache> | check --cache <entry cache> [--again]"
    )
    return 2
  }
  let cacheDir: string
  try {
    cacheDir = entryCache(given, REPO_ROOT)
  } catch (error) {
    console.error(`[ledger] ${(error as Error).message}`)
    return 2
  }
  const dir = boardPaths(cacheDir).ledgerDir
  if (existsSync(join(dir, LEDGER)) && !again) {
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
