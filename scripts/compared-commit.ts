// The commit `pnpm compare:preview` and `pnpm compare:og` compare the working
// tree with.
import { mkdirSync, rmSync } from "node:fs"
import { join } from "node:path"
import { gitOrNull } from "./git-range"
import { runIn } from "./stoppable-run"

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
export async function unpackCommit(
  root: string,
  commit: string,
  dir: string,
  paths: ReadonlyArray<string> = []
): Promise<void> {
  mkdirSync(dir, { recursive: true })
  const archive = join(dir, "commit.tar")
  await runIn(root, "git", [
    "archive",
    "--format=tar",
    "-o",
    archive,
    commit,
    ...paths,
  ])
  // By name, inside the folder: GNU tar reads the colon of a Windows path as a
  // remote host.
  await runIn(dir, "tar", ["-xf", "commit.tar"])
  rmSync(archive)
}
