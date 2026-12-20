// Board prep, follow-up rounds: after a round is adopted, one agent reads the
// adoption table and the extractors' "more to see" and names the tasks of the
// next round. Whether that round runs is decided here, not by the agent: no
// new task stops, and no more than two follow-up rounds run after the first.
// A follow-up task runs in the extraction workflow as an angle does.
//
// Pure, so the rule is tested without a cache; the command that reads the
// round's files and writes the next round's angles is `../research.ts`.

import { COLLECT_DIR, pageName } from "./plan"
import type { Target } from "./plan"
import type { Angle } from "./research-design"

/** Follow-up rounds after the first; round 1 + this is the last round. */
export const MAX_FOLLOW_UPS = 2

/** Whether no round runs after `round`, whatever the gap check names. */
export const isLastRound = (round: number) => round >= 1 + MAX_FOLLOW_UPS

/** What the gap check's agent writes for round n, under that round. */
export const GAPS_DRAFT_FILE = "gaps-draft.json"
/** The decision for round n, written last; its presence skips the check. */
export const GAPS_FILE = "gaps.json"

/** A follow-up task: an angle, and the addresses it needs collected first. */
export interface GapTask extends Angle {
  urls?: Array<string>
}

export type StopReason = "no-tasks" | "all-seen" | "limit"

export interface FollowUpDecision {
  /** The round to run next, or null to stop. */
  next: number | null
  stop: StopReason | null
  /** The new tasks the next round runs; empty when it stops. */
  tasks: Array<GapTask>
  /** Tasks dropped because an earlier round already looked at them. */
  repeated: Array<GapTask>
  /** New tasks the limit kept from running. */
  left: Array<GapTask>
}

// The last round's tasks reach here unchecked, so a field may be missing.
const words = (s: unknown) =>
  String(s ?? "")
    .trim()
    .replace(/\s+/g, " ")
const fileSet = (files: unknown) =>
  Array.isArray(files) ? [...new Set(files)].sort().join("\n") : ""

/**
 * A task an earlier round already looked at: the same id, or the same files
 * read for the same thing in the same layer.
 */
export function isSeen(
  task: Pick<Angle, "id" | "focus" | "layer" | "files">,
  seen: Array<Pick<Angle, "id" | "focus" | "layer" | "files">>
): boolean {
  return seen.some(
    (s) =>
      s.id === task.id ||
      (s.layer === task.layer &&
        words(s.focus) === words(task.focus) &&
        fileSet(s.files) === fileSet(task.files))
  )
}

/**
 * Whether round `round + 1` runs, given the tasks the gap check named after
 * round `round` and every angle the rounds so far have run.
 */
export function decideFollowUp(input: {
  round: number
  tasks: Array<GapTask>
  seen: Array<Pick<Angle, "id" | "focus" | "layer" | "files">>
}): FollowUpDecision {
  const repeated = input.tasks.filter((t) => isSeen(t, input.seen))
  const fresh = input.tasks.filter((t) => !isSeen(t, input.seen))
  const stopped = (stop: StopReason, left: Array<GapTask> = []) => ({
    next: null,
    stop,
    tasks: [],
    repeated,
    left,
  })
  if (input.tasks.length === 0) return stopped("no-tasks")
  if (fresh.length === 0) return stopped("all-seen")
  if (isLastRound(input.round)) return stopped("limit", fresh)
  return { next: input.round + 1, stop: null, tasks: fresh, repeated, left: [] }
}

/** Where a follow-up round's tasks stand against the screen collection. */
export interface PlacedTasks {
  /** The tasks as the extraction workflow takes them, records added. */
  tasks: Array<Angle>
  /** Addresses to collect before the round starts; none to start it. */
  collect: Array<string>
  /** Addresses the collector set aside or could not open; dropped. */
  unopened: Array<string>
  /** Tasks dropped because all they had were unopened addresses. */
  dropped: Array<string>
}

/**
 * Gives each task the records of the addresses it needs. Follow-up agents
 * never open an address themselves: one not yet collected holds the round
 * back until the collector has been run on it, under the same rules as the
 * first collection. `failed` names the pages whose record says it did not
 * open; the marker holds `done.json`'s two lists.
 */
export function placeTasks(
  tasks: Array<GapTask>,
  marker: { done: Array<Target>; set_aside: Array<Target> },
  failed: Set<string>
): PlacedTasks {
  const collect: Array<string> = []
  const unopened: Array<string> = []
  const dropped: Array<string> = []
  const placed = tasks.flatMap((task) => {
    const { urls = [], ...angle } = task
    const records: Array<string> = []
    for (const url of urls) {
      const name = pageName(url)
      const done = marker.done.filter((t) => t.name === name)
      if (done.length > 0)
        records.push(
          ...done.map((t) => `${COLLECT_DIR}/${t.name}-${t.width}.json`)
        )
      else if (
        marker.set_aside.some((t) => t.name === name) ||
        failed.has(name)
      )
        unopened.push(url)
      else collect.push(url)
    }
    // A malformed files field is left as written for the path check to name.
    if (!Array.isArray(angle.files)) return [angle]
    const files = [
      ...angle.files,
      ...records.filter((r) => !angle.files.includes(r)),
    ]
    if (files.length === 0 && urls.length > 0) {
      dropped.push(angle.id)
      return []
    }
    return [{ ...angle, files }]
  })
  return {
    tasks: placed,
    collect: [...new Set(collect)],
    unopened: [...new Set(unopened)],
    dropped,
  }
}
