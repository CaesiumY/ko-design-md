// The merge preflight as one command, run right before a PR is merged:
//
//   pnpm gates:premerge                          # a PR on main
//   pnpm gates:premerge --base origin/<branch>   # a PR stacked on that branch
//
// From a clean tree: fetches, resolves the base to one commit, merges that
// commit without committing, runs `pnpm gates --base <commit>` on the merged
// tree (after `pnpm install --frozen-lockfile` when the merge changed
// pnpm-lock.yaml), aborts the merge and puts the packages back, then asks the
// remote whether the base is still that commit. Exits 0 only when the gates
// passed, the tree is back as it was, and the base has not moved.
//
// The order of those steps, why the base is a commit and not a ref, and every
// message live in src/lib/gates-premerge.ts, where they are unit-tested; this
// file only runs git and pnpm.
import { spawnSync } from "node:child_process"
import { createHash } from "node:crypto"
import { existsSync, readFileSync } from "node:fs"
import {
  PREMERGE_USAGE,
  parsePremergeArgs,
  runPremerge,
} from "../src/lib/gates-premerge"

const base = parsePremergeArgs(process.argv.slice(2))
if (base === null) {
  for (const line of PREMERGE_USAGE) console.error(line)
  process.exit(2)
}

/** `git <args>` with its output captured; null when it exited nonzero. */
function gitOutput(...args: Array<string>): string | null {
  const run = spawnSync("git", args, {
    encoding: "utf8",
    maxBuffer: 64 << 20,
    stdio: ["ignore", "pipe", "ignore"],
  })
  return run.status === 0 ? run.stdout : null
}

/** `git <args>` printing to the terminal; true when it exited 0. */
function gitShown(...args: Array<string>): boolean {
  return spawnSync("git", args, { stdio: "inherit" }).status === 0
}

const lines = (out: string | null): Array<string> =>
  (out ?? "").split(/\r?\n/).filter((line) => line.trim() !== "")

// A fixed command string through a shell, as in scripts/gates.ts: `pnpm` is
// `pnpm.cmd` on Windows, which only resolves through one. The one variable
// piece is a commit id `git rev-parse` printed.
function pnpm(command: string): number | null {
  return spawnSync(`pnpm ${command}`, { stdio: "inherit", shell: true }).status
}

const commit = (ref: string): string | null =>
  gitOutput("rev-parse", "-q", "--verify", `${ref}^{commit}`)?.trim() ?? null

const code = runPremerge(
  base,
  {
    status: () => {
      const out = gitOutput("status", "--porcelain")
      // A status that could not be read is not a clean tree.
      return out === null ? ["(git status failed)"] : lines(out)
    },
    mergeHead: () => commit("MERGE_HEAD"),
    fetch: () => gitShown("fetch", "origin"),
    resolve: commit,
    merge: (sha) => gitShown("merge", sha, "--no-commit", "--no-ff"),
    conflicts: () => lines(gitOutput("diff", "--name-only", "--diff-filter=U")),
    abortMerge: () => gitShown("merge", "--abort"),
    lockfile: () =>
      existsSync("pnpm-lock.yaml")
        ? createHash("sha256")
            .update(readFileSync("pnpm-lock.yaml"))
            .digest("hex")
        : null,
    install: () => pnpm("install --frozen-lockfile"),
    // As its own process, not `runGates` in this one: the step list has to be
    // the merged tree's, and this process loaded the branch's before the merge.
    gates: (sha) => pnpm(`run gates --base ${sha}`),
    lsRemote: (branch) =>
      gitOutput("ls-remote", "origin", `refs/heads/${branch}`),
  },
  (line) => console.log(line)
)
process.exit(code)
