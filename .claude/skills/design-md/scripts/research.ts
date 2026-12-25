// Board prep, the research steps between the workflows. The main
// conversation runs one workflow per round and these scripts between them:
//   design         checks the design agent's draft and writes the design
//   bundles        checks the round's claim files and plans its bundles
//   adopt          merges the round's verdicts into the adoption table
//   gaps           checks the gap check's tasks and decides the next round
// Each writes its file last; a call that finds it prints *_SKIPPED and does
// nothing else, so a run broken off resumes from the step not yet done.
//
// Usage: tsx research.ts design --cache <repo>/.claude/cache/design-md/{slug}
//        tsx research.ts bundles|adopt|gaps --cache <entry cache> --round <n>
//
// Files, under `{cache}/board-prep/research/`:
//   design-draft.json       the design agent's draft (the workflow writes it)
//   design.json             the checked design, written by `design`
//   round-{n}/angles.json   the angles of a later round
//   round-{n}/claims/       the extraction workflow's claim files
//   round-{n}/bundles.json  the refute workflow's args, written by `bundles`
//   round-{n}/verify/       the refute workflow's clusters and verdicts
//   round-{n}/adopted.json  the adoption table, written by `adopt`
//   round-{n}/gaps-draft.json  the gap check's tasks (the workflow writes it)
//   round-{n}/gaps.json     the decision on round n + 1, written by `gaps`
//   leftover.json           the tasks the limit kept from running, written by
//                           `gaps` before `gaps.json`; the research report reads it
//
// Exit codes: 0 done or skipped, 3 the step before has not left what this one
// reads (the line says which files, and which angles or bundles to run again;
// for `gaps`, also the addresses to collect first),
// 2 a bad call (a flag given twice too), 1 failed.

import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { adoptRound, readRound } from "./board-prep/adopt"
import {
  REFUTE_LENSES,
  collectAbsence,
  planBundles,
  readClaimFiles,
} from "./board-prep/bundles"
import {
  COLLECT_DIR,
  DONE_FILE,
  doneTargets,
  entryCache,
  setAsideTargets,
} from "./board-prep/plan"
import { LEFTOVER_FILE } from "./board-prep/report"
import {
  ADOPTED_FILE,
  ANGLES_FILE,
  BUNDLES_FILE,
  DESIGN_FILE,
  RESEARCH_DIR,
  missingClaims,
  missingVerify,
  roundDir,
} from "./board-prep/research"
import {
  DESIGN_DRAFT_FILE,
  checkGapTaskShape,
  checkResearchDesign,
  roundLine,
} from "./board-prep/research-design"
import {
  GAPS_DRAFT_FILE,
  GAPS_FILE,
  decideFollowUp,
  isLastRound,
  placeTasks,
} from "./board-prep/rounds"
import type { BundlePlan } from "./board-prep/research"
import type { FollowUpDecision, GapTask } from "./board-prep/rounds"
import type { Angle, ResearchDesign } from "./board-prep/research-design"

// This file sits in .claude/skills/design-md/scripts/.
const REPO_ROOT = fileURLToPath(new URL("../../../../", import.meta.url))

const say = (line: string) => console.log(`[research] ${line}`)
const fail = (line: string) => {
  console.error(`[research] ${line}`)
  return 3
}
const readJson = <T>(path: string): T =>
  JSON.parse(readFileSync(path, "utf8")) as T
const write = (path: string, value: unknown) =>
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`)

function design(cacheDir: string): number {
  const done = join(cacheDir, RESEARCH_DIR, DESIGN_FILE)
  if (existsSync(done)) {
    say(`DESIGN_SKIPPED: ${done} is written`)
    say(roundLine(readJson<ResearchDesign>(done).angles))
    return 0
  }
  const draft = join(cacheDir, DESIGN_DRAFT_FILE)
  if (!existsSync(draft))
    return fail(`NO_DRAFT: run the research design workflow first (${draft})`)
  const checked = checkResearchDesign(cacheDir, readFileSync(draft, "utf8"))
  if (checked.design === undefined) {
    for (const p of checked.problems) console.error(`[research] PROBLEM ${p}`)
    return fail(
      `DESIGN_BLOCKED: ${checked.problems.length} problems; ${DESIGN_FILE} not written`
    )
  }
  write(done, checked.design)
  say(`DESIGN_DONE: ${checked.design.angles.length} angles`)
  say(roundLine(checked.design.angles))
  return 0
}

function bundles(cacheDir: string, round: number): number {
  const research = join(cacheDir, RESEARCH_DIR)
  const folder = roundDir(research, round)
  const done = join(folder, BUNDLES_FILE)
  if (existsSync(done)) {
    say(`BUNDLES_SKIPPED: ${done} is written`)
    return 0
  }
  const designPath = join(research, DESIGN_FILE)
  if (!existsSync(designPath))
    return fail(`NO_DESIGN: run design first (${designPath})`)
  const checked = readJson<ResearchDesign>(designPath)
  const anglesPath = join(folder, ANGLES_FILE)
  if (round > 1 && !existsSync(anglesPath))
    return fail(`NO_ANGLES: round ${round} has no ${anglesPath}`)
  const angles =
    round > 1
      ? readJson<{ angles: ResearchDesign["angles"] }>(anglesPath).angles
      : checked.angles
  const claimsDir = join(folder, "claims")
  if (!existsSync(claimsDir))
    return fail(`NO_CLAIMS: run the extraction workflow first (${claimsDir})`)
  const present = readdirSync(claimsDir).map((name) => `claims/${name}`)
  const missing = missingClaims(angles, present)
  if (missing.length > 0) {
    const ids = angles.filter((a) =>
      missing.some((f) => f.startsWith(`claims/${a.id}.`))
    )
    console.error(`[research] MISSING_CLAIMS: ${missing.join(", ")}`)
    return fail(`RERUN_ANGLES: ${ids.map((a) => a.id).join(", ")}`)
  }
  const read = readClaimFiles(claimsDir)
  if (read.problems.length > 0) {
    for (const p of read.problems) console.error(`[research] PROBLEM ${p}`)
    return fail(`CLAIMS_UNREAD: ${read.problems.length} claim files`)
  }
  const planned = planBundles(angles, read.files)
  const plan: BundlePlan = {
    round,
    lenses: [...REFUTE_LENSES],
    bundles: planned,
    absence: collectAbsence(
      angles,
      planned,
      read.files,
      round > 1 ? [] : checked.absence_checks
    ),
  }
  write(done, plan)
  say(
    `BUNDLES_DONE: ${plan.bundles.length} bundles, ${plan.absence.length} absence re-checks (${done})`
  )
  return 0
}

function adopt(cacheDir: string, round: number): number {
  const folder = roundDir(join(cacheDir, RESEARCH_DIR), round)
  const done = join(folder, ADOPTED_FILE)
  if (existsSync(done)) {
    say(`ADOPT_SKIPPED: ${done} is written`)
    return 0
  }
  const planPath = join(folder, BUNDLES_FILE)
  if (!existsSync(planPath))
    return fail(`NO_BUNDLES: run bundles first (${planPath})`)
  const plan = readJson<BundlePlan>(planPath)
  const verifyDir = join(folder, "verify")
  const present = existsSync(verifyDir)
    ? readdirSync(verifyDir).map((name) => `verify/${name}`)
    : []
  const missing = missingVerify(plan, present)
  if (missing.length > 0) {
    const keys = [
      ...plan.bundles
        .filter((b) => missing.some((f) => f.startsWith(`verify/${b.key}-`)))
        .map((b) => b.key),
      ...plan.absence
        .filter((g) => missing.includes(`verify/${g.file}`))
        .map((g) => g.bundle || g.file),
    ]
    console.error(`[research] MISSING_VERIFY: ${missing.join(", ")}`)
    return fail(`RERUN_BUNDLES: ${[...new Set(keys)].join(", ")}`)
  }
  const input = readRound(folder, plan.lenses)
  const malformed = input.malformed ?? []
  if (malformed.length > 0) {
    for (const { problem } of malformed)
      console.error(`[research] PROBLEM ${problem}`)
    const keys = [...new Set(malformed.map((m) => m.bundle))]
    return fail(`RERUN_BUNDLES: ${keys.join(", ")}`)
  }
  const table = adoptRound(input)
  for (const p of table.problems) console.log(`[research] WARN ${p}`)
  write(done, table)
  const n = (status: keyof typeof table.totals.by_status) =>
    table.totals.by_status[status] ?? 0
  say(
    `ADOPTED: 채택 ${n("채택")}, 정정 채택 ${n("정정 채택")}, 반증 ${n("반증")}, 미확인 ${n("미확인")}`
  )
  return 0
}

// The pages whose record is not `ok` (not opened, an error answer, blank or
// not captured): a record is written for them, but the marker does not list
// them as done.
function failedPages(cacheDir: string): Set<string> {
  const dir = join(cacheDir, COLLECT_DIR)
  if (!existsSync(dir)) return new Set()
  return new Set(
    readdirSync(dir).flatMap((file) => {
      const name = /^(.+)-\d+\.json$/.exec(file)?.[1]
      if (name === undefined) return []
      try {
        return readJson<{ ok?: unknown }>(join(dir, file)).ok === false
          ? [name]
          : []
      } catch {
        return []
      }
    })
  )
}

// Every angle the rounds up to `round` have run: what a task repeats.
function anglesSoFar(research: string, round: number): Array<Angle> {
  const first = readJson<ResearchDesign>(join(research, DESIGN_FILE)).angles
  const later = Array.from({ length: round - 1 }, (_, i) =>
    join(roundDir(research, i + 2), ANGLES_FILE)
  ).flatMap((path) =>
    existsSync(path) ? readJson<{ angles: Array<Angle> }>(path).angles : []
  )
  return [...first, ...later]
}

function tellDecision(d: FollowUpDecision): void {
  if (d.repeated.length > 0)
    say(`SEEN: ${d.repeated.map((t) => t.id).join(", ")}`)
  if (d.next !== null) {
    say(`NEXT_ROUND: ${d.next}`)
    say(roundLine(d.tasks))
    return
  }
  say(`STOP: ${d.stop}`)
  if (d.left.length > 0) say(`LEFT: ${d.left.map((t) => t.id).join(", ")}`)
}

// A follow-up round's tasks given their records, or the exit code when an
// address must be collected first or a task's files do not check.
function placedTasks(
  cacheDir: string,
  tasks: Array<GapTask>
): Array<GapTask> | number {
  const markerPath = join(cacheDir, COLLECT_DIR, DONE_FILE)
  const marker = existsSync(markerPath)
    ? readFileSync(markerPath, "utf8")
    : null
  const placed = placeTasks(
    tasks,
    { done: doneTargets(marker), set_aside: setAsideTargets(marker) },
    failedPages(cacheDir)
  )
  for (const url of placed.unopened) say(`UNOPENED: ${url}`)
  for (const id of placed.dropped) say(`DROPPED: ${id} has no material left`)
  if (placed.collect.length > 0)
    return fail(
      `COLLECT_FIRST: ${placed.collect.join(",")} (run board-prep:collect on them, then gaps again)`
    )
  if (placed.tasks.length > 0) {
    const checked = checkResearchDesign(
      cacheDir,
      JSON.stringify({ angles: placed.tasks, absence_checks: [] })
    )
    if (checked.design === undefined) {
      for (const p of checked.problems) console.error(`[research] PROBLEM ${p}`)
      return fail(
        `GAPS_BLOCKED: ${checked.problems.length} problems; ${GAPS_FILE} not written`
      )
    }
  }
  return placed.tasks
}

function gaps(cacheDir: string, round: number): number {
  const research = join(cacheDir, RESEARCH_DIR)
  const folder = roundDir(research, round)
  const done = join(folder, GAPS_FILE)
  if (existsSync(done)) {
    say(`GAPS_SKIPPED: ${done} is written`)
    tellDecision(readJson<FollowUpDecision>(done))
    return 0
  }
  const designPath = join(research, DESIGN_FILE)
  if (!existsSync(designPath))
    return fail(`NO_DESIGN: run design first (${designPath})`)
  const adoptedPath = join(folder, ADOPTED_FILE)
  if (!existsSync(adoptedPath))
    return fail(
      `NO_ADOPTED: run adopt for round ${round} first (${adoptedPath})`
    )
  const draftPath = join(folder, GAPS_DRAFT_FILE)
  if (!existsSync(draftPath))
    return fail(`NO_DRAFT: run the gap check workflow first (${draftPath})`)
  let draft: { tasks?: unknown }
  try {
    draft = readJson<{ tasks?: unknown }>(draftPath)
  } catch {
    return fail(`GAPS_BLOCKED: ${GAPS_DRAFT_FILE} is not JSON`)
  }
  if (!Array.isArray(draft.tasks))
    return fail(`GAPS_BLOCKED: tasks must be a list (empty when there is none)`)

  const shape = checkGapTaskShape(draft.tasks)
  if (shape.length > 0) {
    for (const p of shape) console.error(`[research] PROBLEM ${p}`)
    return fail(
      `GAPS_BLOCKED: ${shape.length} problems; ${GAPS_FILE} not written`
    )
  }
  // The last round opens no next round: its tasks are only kept as left
  // over, so nothing is collected or path-checked for them.
  const tasks = isLastRound(round)
    ? (draft.tasks as Array<GapTask>)
    : placedTasks(cacheDir, draft.tasks as Array<GapTask>)
  if (typeof tasks === "number") return tasks

  const decision = decideFollowUp({
    round,
    tasks,
    seen: anglesSoFar(research, round),
  })
  if (decision.next !== null) {
    const nextDir = roundDir(research, decision.next)
    mkdirSync(nextDir, { recursive: true })
    write(join(nextDir, ANGLES_FILE), { angles: decision.tasks })
  }
  if (decision.left.length > 0)
    write(join(cacheDir, LEFTOVER_FILE), { round, angles: decision.left })
  write(done, { round, ...decision })
  tellDecision(decision)
  return 0
}

function main(): number {
  const [mode, ...rest] = process.argv.slice(2)
  const flags = new Map<string, string>()
  for (let i = 0; i < rest.length; i += 2) {
    const [flag, value] = [rest[i], rest[i + 1]]
    if (
      flag === undefined ||
      value === undefined ||
      !flag.startsWith("--") ||
      flags.has(flag)
    )
      return usage()
    flags.set(flag, value)
  }
  const given = flags.get("--cache")
  const roundText = flags.get("--round")
  const needsRound = mode === "bundles" || mode === "adopt" || mode === "gaps"
  if (
    (mode !== "design" && !needsRound) ||
    given === undefined ||
    flags.size !== (needsRound ? 2 : 1) ||
    (needsRound && !/^[1-9]\d*$/.test(roundText ?? ""))
  )
    return usage()
  let cacheDir: string
  try {
    cacheDir = entryCache(given, REPO_ROOT)
  } catch (error) {
    console.error(`[research] ${(error as Error).message}`)
    return 2
  }
  const round = Number(roundText)
  if (mode === "design") return design(cacheDir)
  if (mode === "gaps") return gaps(cacheDir, round)
  return mode === "bundles" ? bundles(cacheDir, round) : adopt(cacheDir, round)
}

function usage(): number {
  console.error(
    "[research] usage: design --cache <entry cache> | bundles|adopt|gaps --cache <entry cache> --round <n>"
  )
  return 2
}

try {
  process.exit(main())
} catch (error) {
  console.error("[research] failed:", error)
  process.exit(1)
}
