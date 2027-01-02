// The commit `pnpm compare:preview` and `pnpm compare:og` compare the working
// tree with.
import { execFileSync } from "node:child_process"
import { mkdirSync, rmSync } from "node:fs"
import { join } from "node:path"
import { gitOrNull } from "./git-range"

/** `base`, or where this branch left `origin/main` when it is null. */
export function comparedCommit(
  base: string | null
): { commit: string } | { error: string } {
  const commit =
    base === null
      ? gitOrNull("merge-base", "origin/main", "HEAD")
      : gitOrNull(
          "rev-parse",
          "--verify",
          "--end-of-options",
          `${base}^{commit}`
        )
  if (commit !== null) return { commit: commit.trim() }
  return {
    error:
      base === null
        ? "cannot tell where this branch left origin/main; give --base <commit>"
        : `git does not know the commit ${base}`,
  }
}

/**
 * The commit's files, or only those under `paths`, laid out in `dir` without
 * touching the checkout at `root`.
 */
export function unpackCommit(
  root: string,
  commit: string,
  dir: string,
  paths: ReadonlyArray<string> = []
): void {
  mkdirSync(dir, { recursive: true })
  const archive = join(dir, "commit.tar")
  execFileSync(
    "git",
    ["archive", "--format=tar", "-o", archive, commit, ...paths],
    { cwd: root }
  )
  // By name, inside the folder: GNU tar reads the colon of a Windows path as a
  // remote host.
  execFileSync("tar", ["-xf", "commit.tar"], { cwd: dir })
  rmSync(archive)
}
