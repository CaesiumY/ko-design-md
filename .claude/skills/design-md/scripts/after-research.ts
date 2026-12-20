// Board prep, the check after research: after the value ledger and before the
// board, looks for the facts `board-prep/after-research.ts` names and keeps
// them, with the user's answer, in the entry cache. A call after 그만 asks the
// same question again; a call after 계속, or with nothing found, goes on.
//
// Usage:
//   tsx after-research.ts check --cache <repo>/.claude/cache/design-md/{slug}
//   tsx after-research.ts answer 계속|그만 --cache <same>
//
// Exit codes: 0 go on (or the answer is kept), 4 ask the user (the facts are
// printed as FACT lines), 2 a bad call, 1 failed.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { boardPaths } from "./board-prep/board-files"
import {
  findSurprises,
  nextStep,
  withAnswer,
} from "./board-prep/after-research"
import {
  COLLECT_DIR,
  DONE_FILE,
  doneTargets,
  entryCache,
} from "./board-prep/plan"
import { RESEARCH_DIR, roundDir, roundsIn } from "./board-prep/research"
import { GAPS_FILE } from "./board-prep/rounds"
import type { Surprise } from "./board-prep/after-research"
import type { FollowUpDecision } from "./board-prep/rounds"

// This file sits in .claude/skills/design-md/scripts/.
const REPO_ROOT = fileURLToPath(new URL("../../../../", import.meta.url))

const KEPT = "board-prep/after-research.json"

const readOrNull = (path: string) =>
  existsSync(path) ? readFileSync(path, "utf8") : null

function ask(surprises: Array<Surprise>): number {
  for (const s of surprises)
    console.log(`[after-research] FACT ${s.rule}: ${s.message}`)
  console.log(
    `[after-research] ASK: ${surprises.length} facts; ask the user 계속 or 그만, then call answer`
  )
  return 4
}

// The tasks the follow-up rounds left: those of the round that stopped at
// the limit, if any did.
function leftTasks(cacheDir: string): FollowUpDecision["left"] {
  const research = join(cacheDir, RESEARCH_DIR)
  return roundsIn(research).flatMap((n) => {
    const text = readOrNull(join(roundDir(research, n), GAPS_FILE))
    if (text === null) return []
    const decision = JSON.parse(text) as Partial<FollowUpDecision>
    return decision.stop === "limit" ? (decision.left ?? []) : []
  })
}

function check(cacheDir: string, keptPath: string): number {
  const next = nextStep(readOrNull(keptPath))
  if (next.step === "go-on") {
    console.log(
      "[after-research] GO_ON: the check is answered or found nothing"
    )
    return 0
  }
  if (next.step === "ask") return ask(next.surprises)

  const ledgerText = readOrNull(boardPaths(cacheDir).ledger)
  const entries =
    ledgerText === null ? [] : (JSON.parse(ledgerText).entries ?? [])
  // Only the pages the marker lists as done are the brand's screens.
  const records = doneTargets(
    readOrNull(join(cacheDir, COLLECT_DIR, DONE_FILE))
  ).map((t) =>
    JSON.parse(
      readFileSync(
        join(cacheDir, COLLECT_DIR, `${t.name}-${t.width}.json`),
        "utf8"
      )
    )
  )
  const surprises = findSurprises({
    entries,
    records,
    left: leftTasks(cacheDir),
  })
  mkdirSync(dirname(keptPath), { recursive: true })
  writeFileSync(
    keptPath,
    `${JSON.stringify({ surprises, answer: null }, null, 2)}\n`
  )
  if (surprises.length === 0) {
    console.log("[after-research] GO_ON: nothing to ask")
    return 0
  }
  return ask(surprises)
}

function answer(keptPath: string, given: string): number {
  writeFileSync(keptPath, withAnswer(readOrNull(keptPath), given))
  console.log(
    given === "그만"
      ? "[after-research] STOPPED: the cache is kept; the next call asks the same question"
      : "[after-research] GO_ON: the answer is kept"
  )
  return 0
}

function main(): number {
  const args = process.argv.slice(2)
  const mode = args[0]
  const given = mode === "answer" ? args[1] : undefined
  const rest = args.slice(mode === "answer" ? 2 : 1)
  if (
    (mode !== "check" && mode !== "answer") ||
    (mode === "answer" && given === undefined) ||
    rest.length !== 2 ||
    rest[0] !== "--cache"
  ) {
    console.error(
      "[after-research] usage: check --cache <entry cache> | answer 계속|그만 --cache <entry cache>"
    )
    return 2
  }
  let cacheDir: string
  try {
    cacheDir = entryCache(rest[1] ?? "", REPO_ROOT)
  } catch (error) {
    console.error(`[after-research] ${(error as Error).message}`)
    return 2
  }
  const keptPath = join(cacheDir, KEPT)
  if (mode === "check") return check(cacheDir, keptPath)
  try {
    return answer(keptPath, given ?? "")
  } catch (error) {
    console.error(`[after-research] ${(error as Error).message}`)
    return 2
  }
}

try {
  process.exit(main())
} catch (error) {
  console.error("[after-research] failed:", error)
  process.exit(1)
}
