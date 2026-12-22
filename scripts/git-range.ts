// The git reads shared by the checks that judge a branch against `--base`:
// check-last-updated.ts and check-rule-copies.ts.
import { execFileSync } from "node:child_process"

export function git(...args: Array<string>): string {
  return execFileSync("git", args, { encoding: "utf8", maxBuffer: 64 << 20 })
}

/**
 * `git` that yields null instead of throwing — for "may not exist" lookups.
 * stderr is discarded because the expected miss (`git show base:new-file.md`
 * for a file this branch adds) prints `fatal: path … exists on disk, but not
 * in …`, which would appear in every such PR's log as if something broke.
 */
export function gitOrNull(...args: Array<string>): string | null {
  try {
    return execFileSync("git", args, {
      encoding: "utf8",
      maxBuffer: 64 << 20,
      stdio: ["ignore", "pipe", "ignore"],
    })
  } catch {
    return null
  }
}

/** The non-empty lines of git's output. */
export function lines(out: string): Array<string> {
  return out
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
}

/** The `--base <ref>` a check was given, or `origin/main`. */
export function parseBase(argv: Array<string>): string {
  const i = argv.indexOf("--base")
  const given = i !== -1 ? argv[i + 1] : undefined
  // `github.event.before` is all-zeros when a push creates the branch, a truthy
  // string the workflow's `|| 'HEAD~1'` does not catch.
  if (!given || /^0{40}$/.test(given)) return given ? "HEAD~1" : "origin/main"
  return given
}

/** The commit `base` names. Exits 1 when it is not in this clone. */
export function baseCommit(base: string): string {
  const commit = gitOrNull("rev-parse", "--verify", `${base}^{commit}`)
  if (commit === null) {
    // A shallow clone that never fetched the base would otherwise report zero
    // changed files and pass.
    console.error(
      `FAILED: base ref \`${base}\` is not available. In CI, check out with ` +
        `\`fetch-depth: 0\`; locally, run \`git fetch origin main\`.`
    )
    process.exit(1)
  }
  return commit.trim()
}

/** The commit a staged merge is bringing in, or null outside a merge. */
export function mergeHead(): string | null {
  const head = gitOrNull("rev-parse", "-q", "--verify", "MERGE_HEAD^{commit}")
  return head === null ? null : head.trim()
}

/** The commits in `base..HEAD`, each with its whole message. */
export function commitsSince(
  base: string
): Array<{ sha: string; message: string }> {
  return git("log", "--format=%H%x1f%B%x1e", `${base}..HEAD`)
    .split("\x1e")
    .flatMap((entry) => {
      const sep = entry.indexOf("\x1f")
      return sep === -1
        ? []
        : [{ sha: entry.slice(0, sep).trim(), message: entry.slice(sep + 1) }]
    })
}
