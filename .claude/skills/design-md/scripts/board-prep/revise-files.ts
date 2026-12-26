// Board prep, board revision: the rounds as their files under
// `board-review/` show them. The revision command and the approval both read
// them; neither writes here.

import { existsSync, readFileSync, readdirSync } from "node:fs"
import { boardPaths } from "./board-files"
import { POLICY_AXIS, onAxis } from "./revise"
import type {
  PartName,
  RecheckLists,
  ReviewScope,
  ReviewShards,
} from "./review"
import type {
  BoardTarget,
  ChangedKeys,
  ReviewFinding,
  ReviewRound,
  RoundState,
} from "./revise"

const ROUND_FILE = /^board-review-(\d+)\.json$/

const json = <T>(file: string): T => JSON.parse(readFileSync(file, "utf8")) as T

/** The check of one round, as `revise check` writes it. */
export interface RoundCheck {
  round: number
  from: "review" | "user"
  kept: Array<ReviewFinding>
  /** Findings of earlier rounds whose `recheck` agent did not see them fixed. */
  carried?: Array<ReviewFinding>
  dropped: Array<{ finding: ReviewFinding; reasons: Array<string> }>
  /** Blocking findings in `kept` and `carried`. */
  blocks: number
  /** Agents the review ran, the merging agent included; none in a user's round. */
  review_agents?: number
  /** Decisions the last policy agent to answer found missing. */
  missing_decisions?: Array<string>
  /** Agents of the last review that failed, so what they had is not looked at. */
  failed_parts?: Array<PartName>
  ledger: Array<string>
  decisions: Array<string>
}

/** The boards one round fixed and why, as `revise boards` writes it. */
export interface RoundBoards {
  round: number
  changed: ChangedKeys["changed"]
  decisions_changed: Array<string>
  boards: Array<BoardTarget>
}

/** The review workflow's work lists, as `review-prep` writes them. */
export interface ReviewArgs extends ReviewShards {
  /** Without it the review looked at everything, and no finding is carried. */
  recheck?: RecheckLists
}

/** Per board, the ledger keys it shows, as `review-prep` writes it. */
export interface BoardValues {
  boards: Record<string, { keys: Array<string> }>
}

/** The findings that stand after a round. */
export const standing = (check: Pick<RoundCheck, "kept" | "carried">) => [
  ...check.kept,
  ...(check.carried ?? []),
]

/** Every round in the entry cache, in round order. */
export function roundStates(cacheDir: string): Array<RoundState> {
  const paths = boardPaths(cacheDir)
  if (!existsSync(paths.review)) return []
  return readdirSync(paths.review)
    .flatMap((name) => {
      const m = ROUND_FILE.exec(name)
      return m ? [Number(m[1])] : []
    })
    .sort((a, b) => a - b)
    .map((round) => {
      const check = existsSync(paths.reviseCheck(round))
        ? json<RoundCheck>(paths.reviseCheck(round))
        : null
      const file = json<ReviewRound>(paths.reviewRound(round))
      return {
        round,
        user: file.from === "user",
        blocks: check === null ? null : check.blocks,
        valuesFixed: existsSync(paths.reviseValuesDone(round)),
        boardsPicked: existsSync(paths.reviseBoards(round)),
        fixed: existsSync(paths.reviseDone(round)),
        more: existsSync(paths.reviseMore(round)),
      }
    })
}

/**
 * What the review of a round looks at: the boards the round before fixed, the
 * values they show, the values that changed and what an agent of the last
 * review failed on, the policy axis included. That axis also runs when the
 * decisions changed and while a decision is missing or a policy finding blocks.
 * Null, for everything, in the first round.
 */
export function reviewScope(
  cacheDir: string,
  round: number,
  shown: BoardValues["boards"],
  ledger: { entries: Array<{ key: string; layer: string }> }
): ReviewScope | null {
  const file = boardPaths(cacheDir).reviseBoards(round - 1)
  if (!existsSync(file)) return null
  const fixed = json<RoundBoards>(file)
  const boards = fixed.boards.map((b) => b.name)
  const failed = failedAfter(cacheDir, round - 1)
  const layers = failed.filter((p) => p.axis === 1).map((p) => p.part)
  return {
    boards: [
      ...new Set([
        ...boards,
        ...failed
          .filter((p) => p.axis === 2 || p.axis === 4)
          .flatMap((p) => p.part.split("+")),
      ]),
    ],
    keys: [
      ...new Set([
        ...fixed.changed.map((c) => c.key),
        ...boards.flatMap((name) => shown[name]?.keys ?? []),
        ...ledger.entries
          .filter((e) => layers.includes(e.layer))
          .map((e) => e.key),
      ]),
    ],
    policy:
      fixed.decisions_changed.length > 0 ||
      failed.some((p) => p.axis === POLICY_AXIS) ||
      standingAfter(cacheDir, round - 1).some(
        (f) => f.severity === "block" && onAxis(f, POLICY_AXIS)
      ) ||
      missingAfter(cacheDir, round - 1).length > 0,
  }
}

const lastCheck = (cacheDir: string): RoundCheck | null => {
  const last = roundStates(cacheDir)
    .filter((r) => r.blocks !== null)
    .at(-1)
  return last === undefined
    ? null
    : json<RoundCheck>(boardPaths(cacheDir).reviseCheck(last.round))
}

/**
 * The findings a round leaves to the next; none before the first. What the
 * user said is not among them: a reviewer cannot tell whether a wish is met,
 * so it would be fixed again. The user sees the result in the approval.
 */
export function standingAfter(
  cacheDir: string,
  round: number
): Array<ReviewFinding> {
  const file = boardPaths(cacheDir).reviseCheck(round)
  if (!existsSync(file)) return []
  const check = json<RoundCheck>(file)
  return check.from === "user" ? (check.carried ?? []) : standing(check)
}

/** The agents of the last review up to a round that failed. */
export function failedAfter(cacheDir: string, round: number): Array<PartName> {
  const file = boardPaths(cacheDir).reviseCheck(round)
  return existsSync(file) ? (json<RoundCheck>(file).failed_parts ?? []) : []
}

/** The missing decisions that stand after a round's check. */
export function missingAfter(cacheDir: string, round: number): Array<string> {
  const file = boardPaths(cacheDir).reviseCheck(round)
  return existsSync(file)
    ? (json<RoundCheck>(file).missing_decisions ?? [])
    : []
}

/** The missing decisions that stand after the last checked round. */
export const remainingMissing = (cacheDir: string): Array<string> =>
  lastCheck(cacheDir)?.missing_decisions ?? []

/** The findings that stand after the last checked round, on every board. */
export function remainingFindings(cacheDir: string): Array<ReviewFinding> {
  const check = lastCheck(cacheDir)
  return check === null ? [] : standing(check)
}

/** The blocking ones: what the approval shows at the top. */
export const remainingBlocks = (cacheDir: string): Array<ReviewFinding> =>
  remainingFindings(cacheDir).filter((f) => f.severity === "block")

/**
 * The agents the last turn of the loop ran, for the user who is asked for one
 * more: the last review and the fixes before it. Null when the check of that
 * review kept no count.
 */
export function lastTurnAgents(
  cacheDir: string
): { review: number; fix: number } | null {
  const check = lastCheck(cacheDir)
  if (check?.review_agents === undefined) return null
  const paths = boardPaths(cacheDir)
  const before = check.round - 1
  const values = existsSync(paths.reviseCheck(before))
    ? json<RoundCheck>(paths.reviseCheck(before))
    : null
  const boards = existsSync(paths.reviseBoards(before))
    ? json<RoundBoards>(paths.reviseBoards(before)).boards.length
    : 0
  const called = [values?.ledger, values?.decisions].filter(
    (ids) => (ids ?? []).length > 0
  )
  return { review: check.review_agents, fix: called.length + boards }
}

/** One line on what one more turn costs, in agents. */
export function turnCost(cacheDir: string): string {
  const agents = lastTurnAgents(cacheDir)
  return agents === null
    ? "AGENTS unknown"
    : `AGENTS ${agents.review + agents.fix} (review ${agents.review}, fix ${agents.fix})`
}
