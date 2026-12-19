// Whether `pnpm audit:contrast:rebaseline` may write: the branch has to hold
// its base first. A `pull_request` CI run measures the branch merged with the
// base as it was then, so a branch that lacks the base's newer commits would
// record their numbers as its own. CLI wrapper: scripts/rebaseline-contrast.ts,
// which holds the git calls; the order and every message are decided here.
//
// What this cannot see is written once, in docs/preview-contrast-baseline.md
// (슬러그별 총계): whether the run measured this HEAD, and the base the run merged.

import { isRunId } from "./contrast-report"
import {
  BRANCH_NAME_RULE,
  parseOriginBranch,
  remoteCommit,
} from "./gates-premerge"
import { defined } from "./defined"
import type { PremergeBase } from "./gates-premerge"

export interface RebaselineArgs {
  run: string
  /** A folder `gh run download` already filled; absent to download. */
  from?: string
  /** The branch this one merges into, which it has to hold before writing. */
  base: PremergeBase
}

const USAGE =
  "Error: usage: pnpm audit:contrast:rebaseline <run id> [--from <folder>] [--base origin/<branch>]" +
  " — the CI run whose contrast job uploaded the contrast-report artifact" +
  " (a --from folder must hold that same run's artifact; it is not checked)." +
  " --base names the branch this one merges into when that is not main (its PR's base; another branch makes the check meaningless)."

/** `pnpm audit:contrast:rebaseline <argv>`, or the error line to print. */
export function parseRebaselineArgs(
  argv: ReadonlyArray<string>
): RebaselineArgs | { error: string } {
  let run: string | undefined
  let from: string | undefined
  let base: PremergeBase | undefined
  for (let i = 0; i < argv.length; i++) {
    const a = defined(argv[i], `argument ${i}`)
    if (a === "--from" || a === "--base") {
      const val = argv.at(++i)
      if (val === undefined || val === "" || val.startsWith("--")) {
        return {
          error: `Error: ${a} requires ${a === "--from" ? "a folder" : "origin/<branch>"}`,
        }
      }
      // Twice is refused rather than one silently winning: the record names
      // whatever the command was pointed at.
      if ((a === "--from" ? from : base) !== undefined) {
        return { error: `Error: ${a} given twice` }
      }
      if (a === "--from") from = val
      else {
        const parsed = parseOriginBranch(val)
        if (parsed === null) {
          return {
            error: `Error: --base takes origin/<branch>, got ${val}; ${BRANCH_NAME_RULE}`,
          }
        }
        base = parsed
      }
    } else if (a.startsWith("--")) return { error: `Unknown argument: ${a}` }
    else if (run === undefined) run = a
    else return { error: `Error: one run id, got ${run} and ${a}` }
  }
  if (run === undefined || !isRunId(run)) return { error: USAGE }
  base ??= { ref: "origin/main", branch: "main" }
  return from === undefined ? { run, base } : { run, from, base }
}

/** What the check needs from git. */
export interface BaseCheckIo {
  /** `git fetch origin refs/heads/<branch>`; false when it failed. */
  fetch: (branch: string) => boolean
  /** stdout of `git ls-remote origin refs/heads/<branch>`; null on failure. */
  lsRemote: (branch: string) => string | null
  /** `git merge-base --is-ancestor <sha> HEAD`: exit 0 true, 1 false, else null. */
  contains: (sha: string) => boolean | null
}

/**
 * Ok with the base commit origin named, which the caller reads the base's
 * files from: `origin/<branch>` can stay old when the fetch refspec leaves the
 * branch out.
 */
export type BaseCheck =
  { ok: true; sha: string } | { ok: false; code: number; lines: Array<string> }

/**
 * Ask origin once which commit `base` is, fetch, and ask whether HEAD holds it.
 * The remote is asked rather than `origin/<branch>` read: a plain fetch leaves
 * the tracking ref of a branch origin deleted, and that old commit passes. It is
 * asked before a fetch of that branch by name, so the commit it names is one the
 * fetch brings whatever the checkout's fetch refspec leaves out. Not ok,
 * with the lines to print, when it does not or when git could not tell.
 */
export function checkBaseMerged(
  base: PremergeBase,
  io: BaseCheckIo
): BaseCheck {
  const listed = io.lsRemote(base.branch)
  if (listed === null) {
    return {
      ok: false,
      code: 1,
      lines: [
        `Nothing written — git ls-remote origin refs/heads/${base.branch} failed, so`,
        `  whether this branch holds ${base.ref} cannot be told. Fix it and run it again.`,
      ],
    }
  }
  const sha = remoteCommit(listed, base.branch)
  if (sha === null) {
    return {
      ok: false,
      code: 2,
      lines: [
        `Nothing written — origin has no branch ${base.branch} (${base.ref}).`,
        "  If this branch's PR now merges into another branch, pass that one (--base).",
      ],
    }
  }
  if (!io.fetch(base.branch)) {
    return {
      ok: false,
      code: 1,
      lines: [
        `Nothing written — git fetch origin refs/heads/${base.branch} failed, so whether this branch holds the`,
        `  newest ${base.ref} cannot be told. Fix the fetch (network, auth) and run it again.`,
      ],
    }
  }
  const contained = io.contains(sha)
  if (contained === null) {
    return {
      ok: false,
      code: 1,
      lines: [
        `Nothing written — git merge-base --is-ancestor ${sha} HEAD failed, so whether`,
        `  this branch holds ${base.ref} cannot be told. git says why above; fix that and run it again.`,
      ],
    }
  }
  if (!contained) {
    return {
      ok: false,
      code: 2,
      lines: [
        `Nothing written — this branch does not hold ${base.ref} (${sha}).`,
        "  A pull_request run measures the branch merged with its base, so the base's newer",
        "  commits would be recorded as this branch's.",
        `  Fix: git merge ${sha} (that ${base.ref}), push, and rebaseline with the run CI makes`,
        "  for that push.",
        "  A branch stacked on another names that one instead: --base origin/<branch>.",
      ],
    }
  }
  return { ok: true, sha }
}
