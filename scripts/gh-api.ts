import { spawnSync } from "node:child_process"

/**
 * The parsed answer of `gh api <path>`; throws what gh printed when it fails.
 * gh fills in `{owner}` and `{repo}` from this clone's remote.
 */
export function ghApi(path: string): unknown {
  const run = spawnSync("gh", ["api", path], {
    encoding: "utf8",
    maxBuffer: 64 << 20,
  })
  if (run.status !== 0) {
    throw new Error(run.error?.message ?? `${path}: ${run.stderr.trim()}`)
  }
  return JSON.parse(run.stdout)
}
