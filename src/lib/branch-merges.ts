// What `pnpm gates:premerge` reads from git about a branch: the files merging it
// would change, and what its own merge commits did with the sides they joined.
// A merge can record main as merged and still leave its
// changes out (`git merge -s ours`), and the gates pass on that tree, since it
// is the consistent older one.

/** A `git` run: its exit code, null when there is none, and its stdout. */
export type GitRun = (...args: Array<string>) => {
  status: number | null
  stdout: string
}

/** A merge commit, against the merge git makes of its parents by itself. */
export interface BranchMerge {
  sha: string
  /**
   * Files the commit holds differently from that merge, and the files git left
   * in conflict; null when the parents could not be merged again. A conflict
   * someone resolved under another name (a file where the other side has a
   * folder) counts that name as a difference.
   */
  remerged: { differs: Array<string>; conflicts: Array<string> } | null
}

/** The fields of git's `-z` output. */
const fields = (out: string): Array<string> => out.split("\0").filter(Boolean)

function remerge(
  sha: string,
  parents: ReadonlyArray<string>,
  git: GitRun
): BranchMerge["remerged"] {
  const [ours, theirs, ...more] = parents
  if (ours === undefined || theirs === undefined || more.length > 0) return null
  const merged = git(
    "merge-tree",
    "--write-tree",
    "--name-only",
    "--no-messages",
    "-z",
    ours,
    theirs
  )
  // 1 is a merge with conflicts, which still prints its tree; anything else is
  // a failure, such as a git older than 2.38, which has no `--write-tree`.
  if (merged.status !== 0 && merged.status !== 1) return null
  const [tree, ...conflicts] = fields(merged.stdout)
  if (tree === undefined) return null
  const diff = git("diff-tree", "-r", "-z", "--name-only", tree, sha)
  return diff.status === 0 ? { differs: fields(diff.stdout), conflicts } : null
}

/** The merge commits `head` has past `since`; null when git cannot list them. */
export function readBranchMerges(
  since: string,
  head: string,
  git: GitRun
): Array<BranchMerge> | null {
  const list = git("rev-list", "--merges", "--parents", `${since}..${head}`)
  if (list.status !== 0) return null
  return list.stdout
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => {
      const [sha = "", ...parents] = line.split(" ")
      return { sha, remerged: remerge(sha, parents, git) }
    })
}

/**
 * `git diff --stat` lines from `base` to the index, which holds the merged tree
 * while a merge is staged and `HEAD` on a clean tree; null when git failed. The
 * name column is wide enough for a path of 900, and a Korean one reads as it is.
 */
export function readStagedChanges(
  base: string,
  git: GitRun
): Array<string> | null {
  const diff = git(
    ...["-c", "core.quotePath=false", "diff", "--cached"],
    ...["--stat=1000,900", "--stat-graph-width=20", base]
  )
  return diff.status === 0
    ? diff.stdout.split(/\r?\n/).filter((line) => line.trim() !== "")
    : null
}
