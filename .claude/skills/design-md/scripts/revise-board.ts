// Board prep, board revision: the steps between a review round and the
// next. The revision workflow runs twice a round, first on the ledger and the
// decisions, then on the artboards; these commands hand it each call's args
// and leave a file at each step, so a resumed run goes on where it stopped.
//
// Usage:
//   tsx revise-board.ts next   --cache <entry cache>
//   tsx revise-board.ts check  --cache <entry cache> --round <n>
//   tsx revise-board.ts values --cache <entry cache> --round <n>
//   tsx revise-board.ts boards --cache <entry cache> --round <n>
//   tsx revise-board.ts done   --cache <entry cache> --round <n>
//   tsx revise-board.ts more   --cache <entry cache> --round <n>
//   tsx revise-board.ts user   --cache <entry cache> --boards <a,b> --say <text>
//
// next    prints `NEXT <step> <round>`: review, check, fix-values,
//         pick-boards, fix-boards, clean (no blocking finding is left) or ask
//         (MAX_ROUNDS reviews left some, or a review left no fewer than the one
//         before; BLOCKING lines name them, AGENTS says what the last turn ran)
// check   holds round n's findings against the boards, the ledger and the
//         cache files, carries over the findings of the round before but
//         those the agent `recheck` gave them to saw fixed and those the
//         user said, writes the round's `totals` and `axes` into its
//         review file, copies the ledger and the decisions, and writes
//         revise-{n}.json and the values call's args revise-{n}-values-args.json;
//         once revise-{n}.json is written it skips, so the copies stay the
//         ones made before the values fix
// values  marks round n's values fix over (revise-{n}-values-done.json)
// boards  diffs the ledger and the decisions against the copies, picks the
//         artboards to fix, and writes revise-{n}-boards.json and the boards
//         call's args revise-{n}-boards-args.json
// done    marks round n's fixes over (revise-{n}-done.json)
// more    keeps the user's 한 바퀴 더 for round n (revise-{n}-more.json)
// user    writes the user's corrections as the next round's file
//
// Exit codes: 0 done, 2 a bad call or a step's input is missing, 1 failed.

import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { boardPaths, parseBoardNames } from "./board-prep/board-files"
import { filesUnder } from "./board-prep/inventory"
import { UsageError, entryCache } from "./board-prep/plan"
import { countRound, failedParts, listedParts } from "./board-prep/review"
import {
  boardTargets,
  carriedFindings,
  changedDecisions,
  changedKeys,
  checkFindings,
  missingDecisions,
  nextStep,
  uniqueIds,
  valueTargets,
} from "./board-prep/revise"
import {
  failedAfter,
  missingAfter,
  remainingBlocks,
  roundStates,
  standing,
  standingAfter,
  turnCost,
} from "./board-prep/revise-files"
import type { BoardList } from "./board-prep/board-list"
import type {
  BoardTarget,
  ReviewFinding,
  ReviewRound,
} from "./board-prep/revise"
import type {
  BoardValues,
  ReviewArgs,
  RoundBoards,
  RoundCheck,
} from "./board-prep/revise-files"

// This file sits in .claude/skills/design-md/scripts/.
const REPO_ROOT = fileURLToPath(new URL("../../../../", import.meta.url))
const TAG = "[revise-board]"

const json = <T>(file: string): T => JSON.parse(readFileSync(file, "utf8")) as T
const write = (file: string, value: unknown) =>
  writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`)
const need = (file: string, what: string) => {
  if (!existsSync(file)) throw new UsageError(`${file} is not there; ${what}`)
}
const slash = (path: string) => path.split("\\").join("/")

const listedBoards = (paths: ReturnType<typeof boardPaths>) =>
  json<BoardList>(paths.boardList).rows.flatMap((row) => row.boards)

// The two calls take the same args; each leaves the other's work empty.
const workflowArgs = (cacheDir: string, round: number) => ({
  dir: slash(cacheDir),
  repo: slash(REPO_ROOT).replace(/\/$/, ""),
  round,
  today: new Date().toISOString().slice(0, 10),
  fix_ledger: false,
  fix_decisions: false,
  judge_boards: [] as Array<BoardTarget>,
  read_boards: [] as Array<BoardTarget>,
})

function next(cacheDir: string): number {
  const step = nextStep(roundStates(cacheDir))
  if (step.step === "ask" || step.step === "clean")
    for (const f of remainingBlocks(cacheDir))
      console.log(`${TAG} BLOCKING ${f.id} ${f.board}: ${f.problem}`)
  if (step.step === "ask") console.log(`${TAG} ${turnCost(cacheDir)}`)
  console.log(`${TAG} NEXT ${step.step} ${step.round}`)
  return 0
}

function check(cacheDir: string, round: number): number {
  const paths = boardPaths(cacheDir)
  need(paths.reviewRound(round), "run the review first")
  if (existsSync(paths.reviseCheck(round))) {
    console.log(`${TAG} CHECK_SKIPPED: ${paths.reviseCheck(round)} is written`)
    return 0
  }
  for (const file of [paths.boardList, paths.ledger, paths.decisions])
    need(file, "the board is not built")
  const file = json<ReviewRound>(paths.reviewRound(round))
  // `review-args.json` is the last review's work list, this round's.
  const shards = existsSync(paths.reviewArgs)
    ? json<ReviewArgs>(paths.reviewArgs)
    : null
  const listed = shards && listedParts(shards)
  const counts = countRound(file, listed)
  const drawn: Record<string, string> = {}
  for (const { name } of listedBoards(paths))
    if (existsSync(paths.board(name)))
      drawn[name] = readFileSync(paths.board(name), "utf8")
  const checked = checkFindings(file, {
    boards: drawn,
    ledger: json(paths.ledger),
    files: filesUnder(cacheDir),
  })
  const { dropped } = checked
  const left = standingAfter(cacheDir, round - 1)
  const kept = uniqueIds(
    checked.kept,
    left.map((f) => f.id)
  )
  const reviewed = file.from !== "user"
  const recheck = reviewed ? shards?.recheck : undefined
  const everything = reviewed && shards !== null && recheck === undefined
  const carried = everything ? [] : carriedFindings(left, file, recheck)
  // The user's round fixes what the user named and nothing left from before.
  const blocking = carried.filter((f) => f.severity === "block")
  const missing = missingDecisions(missingAfter(cacheDir, round - 1), file)
  const targets = valueTargets(
    { missing_decisions: reviewed ? missing : [] },
    reviewed ? [...kept, ...blocking] : kept
  )
  const result: RoundCheck = {
    round,
    from: file.from === "user" ? "user" : "review",
    kept,
    carried,
    dropped,
    blocks: blocking.length + kept.filter((f) => f.severity === "block").length,
    // The merging agent is one more.
    ...(reviewed && shards !== null && { review_agents: shards.agents + 1 }),
    missing_decisions: missing,
    failed_parts: reviewed
      ? failedParts(file, listed ?? [])
      : failedAfter(cacheDir, round - 1),
    ...targets,
  }
  const before = paths.reviseBefore(round)
  mkdirSync(before, { recursive: true })
  copyFileSync(paths.ledger, join(before, "tokens.json"))
  copyFileSync(paths.decisions, join(before, "decisions.json"))
  write(paths.reviseValuesArgs(round), {
    ...workflowArgs(cacheDir, round),
    fix_ledger: targets.ledger.length > 0,
    fix_decisions: targets.decisions.length > 0,
  })
  // Axes the file came with are an agent's count.
  write(paths.reviewRound(round), { ...file, axes: undefined, ...counts })
  write(paths.reviseCheck(round), result)
  const { totals, axes } = counts
  console.log(
    `${TAG} TOTALS ${totals.findings} (block ${totals.block}, warn ${totals.warn}, note ${totals.note})`
  )
  for (const a of axes ?? [])
    console.log(
      `${TAG} AXIS ${a.axis} ${a.name}: ${a.pass ? "pass" : "fail"} (block ${a.blocks}, warn ${a.warns}, note ${a.notes}, not measured ${a.not_measured.length})`
    )
  if (axes === undefined && result.from === "review")
    console.log(
      `${TAG} NO_PARTS: ${paths.reviewRound(round)} has no parts, so no axis is counted`
    )
  for (const d of dropped)
    console.log(`${TAG} DROPPED ${d.finding.id}: ${d.reasons.join("; ")}`)
  console.log(
    `${TAG} KEPT ${kept.length}, CARRIED ${carried.length} (block ${result.blocks} in both), DROPPED ${dropped.length}`
  )
  console.log(
    `${TAG} FIX_LEDGER ${targets.ledger.length > 0 ? "yes" : "no"}, FIX_DECISIONS ${targets.decisions.length > 0 ? "yes" : "no"}`
  )
  return 0
}

function values(cacheDir: string, round: number): number {
  const paths = boardPaths(cacheDir)
  need(paths.reviseCheck(round), "run check first")
  write(paths.reviseValuesDone(round), { round })
  console.log(`${TAG} VALUES_DONE ${round}`)
  return 0
}

function boards(cacheDir: string, round: number): number {
  const paths = boardPaths(cacheDir)
  need(paths.reviseValuesDone(round), "run the values fix, then values, first")
  need(paths.boardValues, "run review-prep first")
  const checked = json<RoundCheck>(paths.reviseCheck(round))
  const before = paths.reviseBefore(round)
  const changed = changedKeys(
    json(join(before, "tokens.json")),
    json(paths.ledger)
  )
  const decisions = changedDecisions(
    json(join(before, "decisions.json")),
    json(paths.decisions)
  )
  const shown = json<BoardValues>(paths.boardValues)
  const picked = boardTargets({
    boards: listedBoards(paths),
    kept: checked.from === "user" ? checked.kept : standing(checked),
    boardKeys: Object.fromEntries(
      Object.entries(shown.boards).map(([name, b]) => [name, b.keys])
    ),
    changed,
    decisionsChanged: decisions.length > 0,
    blockingOnly: round > 1 && checked.from !== "user",
  })
  write(paths.reviseBoardsArgs(round), {
    ...workflowArgs(cacheDir, round),
    judge_boards: picked.filter((b) => b.tier === "judge"),
    read_boards: picked.filter((b) => b.tier !== "judge"),
  })
  const fixes: RoundBoards = {
    round,
    changed: changed.changed,
    decisions_changed: decisions,
    boards: picked,
  }
  write(paths.reviseBoards(round), fixes)
  for (const b of picked)
    console.log(
      `${TAG} BOARD ${b.name}: findings ${b.findings.length}, changed keys ${b.changed_keys.length}${b.decisions_changed ? ", decisions" : ""}`
    )
  console.log(
    `${TAG} PICKED ${picked.length} boards; ${changed.changed.length} ledger keys and ${decisions.length} decisions changed`
  )
  return 0
}

function done(cacheDir: string, round: number): number {
  const paths = boardPaths(cacheDir)
  need(paths.reviseBoards(round), "run boards first")
  write(paths.reviseDone(round), { round })
  console.log(`${TAG} DONE ${round}`)
  return 0
}

function more(cacheDir: string, round: number): number {
  const paths = boardPaths(cacheDir)
  need(paths.reviseCheck(round), "run check first")
  write(paths.reviseMore(round), { round })
  console.log(`${TAG} MORE ${round}`)
  return 0
}

function user(cacheDir: string, names: Array<string>, say: string): number {
  const paths = boardPaths(cacheDir)
  need(paths.boardList, "the board is not built")
  const listed = new Set(listedBoards(paths).map((b) => b.name))
  const unknown = names.filter((n) => !listed.has(n))
  if (unknown.length > 0)
    throw new UsageError(
      `--boards names no listed board: ${unknown.join(", ")}`
    )
  const round = (roundStates(cacheDir).at(-1)?.round ?? 0) + 1
  const findings = names.map((board, i): ReviewFinding => ({
    id: `u${round}-${String(i + 1).padStart(2, "0")}`,
    axis: "user",
    board,
    severity: "block",
    where: "",
    problem: say,
    evidence: "보드 승인 화면에서 사용자가 한 말",
    fix: say,
    fix_owner: "board",
  }))
  mkdirSync(paths.review, { recursive: true })
  write(paths.reviewRound(round), {
    round,
    from: "user",
    by_board: Object.fromEntries(findings.map((f) => [f.board, [f]])),
    other_owners: [],
  })
  console.log(`${TAG} USER_ROUND ${round}: ${names.join(", ")}`)
  return 0
}

const MODES: Record<string, Array<string>> = {
  next: ["--cache"],
  check: ["--cache", "--round"],
  values: ["--cache", "--round"],
  boards: ["--cache", "--round"],
  done: ["--cache", "--round"],
  more: ["--cache", "--round"],
  user: ["--cache", "--boards", "--say"],
}

function main(): number {
  const [mode, ...rest] = process.argv.slice(2)
  const wanted = MODES[mode ?? ""]
  const flags = new Map<string, string>()
  for (let i = 0; i < rest.length; i += 2) {
    const flag = rest[i] ?? ""
    const value = rest[i + 1]
    if (!wanted?.includes(flag) || value === undefined || flags.has(flag)) {
      flags.clear()
      break
    }
    flags.set(flag, value)
  }
  if (wanted === undefined || wanted.some((f) => !flags.has(f))) {
    console.error(
      `${TAG} usage: next --cache <c> | check|values|boards|done|more --cache <c> --round <n> | user --cache <c> --boards <a,b> --say <text>`
    )
    return 2
  }
  let cacheDir: string
  try {
    cacheDir = entryCache(flags.get("--cache") ?? "", REPO_ROOT)
  } catch (error) {
    console.error(`${TAG} ${(error as Error).message}`)
    return 2
  }
  try {
    const round = Number(flags.get("--round") ?? "1")
    if (!Number.isInteger(round) || round < 1)
      throw new UsageError("--round is a round number from 1")
    if (mode === "next") return next(cacheDir)
    if (mode === "check") return check(cacheDir, round)
    if (mode === "values") return values(cacheDir, round)
    if (mode === "boards") return boards(cacheDir, round)
    if (mode === "done") return done(cacheDir, round)
    if (mode === "more") return more(cacheDir, round)
    const names = parseBoardNames(flags.get("--boards") ?? "")
    const say = flags.get("--say") ?? ""
    if (say.trim() === "")
      throw new UsageError("--say needs what the user said")
    return user(cacheDir, names, say)
  } catch (error) {
    if (!(error instanceof UsageError)) throw error
    console.error(`${TAG} ${error.message}`)
    return 2
  }
}

try {
  process.exit(main())
} catch (error) {
  console.error(`${TAG} failed:`, error)
  process.exit(1)
}
