// Whether `pnpm audit:contrast:rebaseline` may write a whole record from a CI
// run: the tree the run measured has to be HEAD's. With `--merge` it need not
// be; scripts/contrast-merge.ts judges that run instead. A `pull_request` run
// measures the branch merged with its base as it was then, so a run from before
// the newest base was merged, or of another branch, would record other commits'
// numbers as this branch's. CI writes the record this reads
// (scripts/record-contrast-commit.ts); the CLI wrapper is
// scripts/rebaseline-contrast.ts.
//
// What this cannot see is written once, in docs/preview-contrast-baseline.md
// (슬러그별 총계): the run id a --from folder came from, and uncommitted changes.

import { isRunId } from "./contrast-report"
import { defined } from "./defined"

export interface RebaselineArgs {
  run: string
  /** A folder `gh run download` already filled; absent to download. */
  from?: string
  /**
   * The ref whose record to keep for every entry this branch did not change;
   * absent to write the whole record from the run.
   */
  merge?: string
}

const USAGE =
  "Error: usage: pnpm audit:contrast:rebaseline <run id> [--from <folder>] [--merge <ref>]" +
  " — the CI run whose contrast job uploaded the contrast-report artifact" +
  " (a --from folder must hold that same run's artifact; the id is not checked)." +
  " --merge keeps the record of a ref this branch has merged for every entry the branch did not change."

/** `pnpm audit:contrast:rebaseline <argv>`, or the error line to print. */
export function parseRebaselineArgs(
  argv: ReadonlyArray<string>
): RebaselineArgs | { error: string } {
  let run: string | undefined
  let from: string | undefined
  let merge: string | undefined
  for (let i = 0; i < argv.length; i++) {
    const a = defined(argv[i], `argument ${i}`)
    if (a === "--from") {
      const val = argv.at(++i)
      if (val === undefined || val === "" || val.startsWith("--")) {
        return { error: "Error: --from requires a folder" }
      }
      // Twice is refused rather than one silently winning: the record names
      // whatever the command was pointed at.
      if (from !== undefined) return { error: "Error: --from given twice" }
      from = val
    } else if (a === "--merge") {
      const val = argv.at(++i)
      // A leading dash would reach git as an option.
      if (val === undefined || val === "" || val.startsWith("-")) {
        return { error: "Error: --merge requires a ref, such as origin/main" }
      }
      if (merge !== undefined) return { error: "Error: --merge given twice" }
      merge = val
    } else if (a.startsWith("--")) return { error: `Unknown argument: ${a}` }
    else if (run === undefined) run = a
    else return { error: `Error: one run id, got ${run} and ${a}` }
  }
  if (run === undefined || !isRunId(run)) return { error: USAGE }
  return {
    run,
    ...(from === undefined ? {} : { from }),
    ...(merge === undefined ? {} : { merge }),
  }
}

/** The artifact's record of the commit its numbers were measured on. */
export const COMMIT_FILE = "contrast-commit.json"

/** What the CI contrast job measured, uploaded as `COMMIT_FILE` beside its numbers. */
export interface MeasuredCommit {
  /** The workflow's event: `pull_request` measures a merge, `push` the commit itself. */
  event: string
  commit: string
  tree: string
  parents: Array<string>
}

export type RunCheck =
  /** `base` is the commit a pull_request run merged the branch with. */
  { ok: true; base: string | null } | { ok: false; lines: Array<string> }

// eslint-disable-next-line no-restricted-syntax -- One field of parsed JSON, untyped input.
const isSha = (value: unknown): value is string =>
  typeof value === "string" && /^[0-9a-f]{40}$/.test(value)

/** `value` as a record both sides can use, or null. */
function asRecord(value: ReturnType<typeof JSON.parse>): MeasuredCommit | null {
  if (value === null || typeof value !== "object") return null
  const { event, commit, tree, parents } = value
  if (typeof event !== "string" || event === "") return null
  if (!isSha(commit) || !isSha(tree)) return null
  if (!Array.isArray(parents) || !parents.every(isSha)) return null
  if (event === "pull_request" && parents.length !== 2) return null
  return { event, commit, tree, parents }
}

/** `COMMIT_FILE`'s text as a record, or null when it is not one. */
export function readRecord(text: string): MeasuredCommit | null {
  try {
    return asRecord(JSON.parse(text))
  } catch {
    return null
  }
}

/**
 * `COMMIT_FILE`'s text for the commit CI checked out. `object` is
 * `git cat-file commit <commit>`: at checkout depth 1 `git log` hides the
 * parents, and the object still names them. Throws when it cannot say.
 */
export function recordCommit(
  event: string,
  commit: string,
  object: string
): string {
  const headers = defined(object.split("\n\n")[0], "the header").split("\n")
  const values = (name: string): Array<string> =>
    headers
      .filter((line) => line.startsWith(`${name} `))
      .map((line) => line.slice(name.length + 1))
  const record = asRecord({
    event,
    commit,
    tree: values("tree")[0],
    parents: values("parent"),
  })
  if (record === null) {
    throw new Error(
      `cannot record the measured commit ${commit} (event "${event}"): the event name or the commit's tree is missing, or a pull_request commit is not a merge of two`
    )
  }
  return `${JSON.stringify(record, null, 2)}\n`
}

/** Whether `run`, whose artifact holds `recordText`, measured the tree of `head`. */
export function judgeRun(
  run: string,
  recordText: string | null,
  head: { commit: string; tree: string }
): RunCheck {
  const record = recordText === null ? null : readRecord(recordText)
  if (record === null) {
    return {
      ok: false,
      lines: [
        `Nothing written — run ${run}'s artifact has no ${COMMIT_FILE} this command can read, so`,
        "  which commit it measured cannot be told.",
        "  Fix: merge the newest base, push, and rebaseline with the run CI makes for that push.",
        "  An older run may lack the file, and re-running it leaves it without one.",
      ],
    }
  }
  // GitHub's merge of a pull request has the base first and the branch second.
  const [base, branch] =
    record.event === "pull_request"
      ? [record.parents[0] ?? null, record.parents[1]]
      : [null, record.commit]
  if (record.tree === head.tree) return { ok: true, base }
  if (branch === head.commit) {
    return {
      ok: false,
      lines: [
        `Nothing written — run ${run} measured this HEAD merged with its base (${base}), which`,
        "  brings changes this branch lacks; they would be recorded as this branch's.",
        "  Fix: merge the base (git fetch origin main && git merge FETCH_HEAD; a stacked branch",
        "  names the branch its PR merges into), push, and rebaseline with the run CI makes for",
        "  that push. With the base merged, --merge <the base> may take this run instead.",
      ],
    }
  }
  return {
    ok: false,
    lines: [
      `Nothing written — run ${run} measured ${branch}, and HEAD is ${head.commit}.`,
      "  Fix: merge the newest base if HEAD lacks it, push HEAD, and rebaseline with the run",
      "  CI makes for that push. If HEAD only merged the base since, --merge <the base> may",
      "  take this run instead.",
    ],
  }
}
