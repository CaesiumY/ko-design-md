// The merge preflight as one command, run right before a PR is merged:
//
//   pnpm gates:premerge                          # a PR on main
//   pnpm gates:premerge --base origin/<branch>   # a PR stacked on that branch
//   pnpm gates:premerge --keep-going             # gates run every step past a failure
//
// The steps, their order and every message live in src/lib/gates-premerge.ts;
// this file only runs git, gh and pnpm.
import { spawnSync } from "node:child_process"
import { createHash } from "node:crypto"
import { existsSync, readFileSync } from "node:fs"
import { readBranchMerges } from "../src/lib/branch-merges"
import {
  PREMERGE_USAGE,
  parsePremergeArgs,
  runPremerge,
} from "../src/lib/gates-premerge"
import { readLocalReview } from "../src/lib/local-review"

const premerge = parsePremergeArgs(process.argv.slice(2))
if (premerge === null) {
  for (const line of PREMERGE_USAGE) console.error(line)
  process.exit(2)
}

/** `git <args>` with its output captured. */
function gitRun(...args: Array<string>) {
  return spawnSync("git", args, {
    encoding: "utf8",
    maxBuffer: 64 << 20,
    stdio: ["ignore", "pipe", "ignore"],
  })
}

/** What `git <args>` printed; null when it exited nonzero. */
function gitOutput(...args: Array<string>): string | null {
  const run = gitRun(...args)
  return run.status === 0 ? run.stdout : null
}

/** `git <args>` printing to the terminal; true when it exited 0. */
function gitShown(...args: Array<string>): boolean {
  return spawnSync("git", args, { stdio: "inherit" }).status === 0
}

const lines = (out: string | null): Array<string> =>
  (out ?? "").split(/\r?\n/).filter((line) => line.trim() !== "")

/** The parsed answer of `gh api` for a path under this clone's repository. */
function github(path: string): unknown {
  const run = spawnSync("gh", ["api", `repos/{owner}/{repo}/${path}`], {
    encoding: "utf8",
    maxBuffer: 64 << 20,
  })
  if (run.status !== 0) {
    throw new Error(run.error?.message ?? run.stderr.trim())
  }
  return JSON.parse(run.stdout)
}

// One command string through a shell: `pnpm` is `pnpm.cmd` on Windows, which
// only a shell resolves. The variable pieces are a commit id `git rev-parse`
// printed and the flag parsePremergeArgs admitted.
function pnpm(command: string): number | null {
  return spawnSync(`pnpm ${command}`, { stdio: "inherit", shell: true }).status
}

const commit = (ref: string): string | null =>
  gitOutput("rev-parse", "-q", "--verify", `${ref}^{commit}`)?.trim() ?? null

const code = runPremerge(
  premerge,
  {
    status: () => {
      const out = gitOutput("status", "--porcelain")
      // A status that could not be read is not a clean tree.
      return out === null ? ["(git status failed)"] : lines(out)
    },
    mergeHead: () => commit("MERGE_HEAD"),
    fetch: () => gitShown("fetch", "origin"),
    resolve: commit,
    localReview: (head, branch) => readLocalReview(head, branch, github),
    commitsSince: (since, head) =>
      gitOutput("merge-base", "--is-ancestor", since, head) === null
        ? null
        : lines(
            gitOutput("log", "--oneline", "--first-parent", `${since}..${head}`)
          ),
    merge: (sha) => gitShown("merge", sha, "--no-commit", "--no-ff"),
    conflicts: () => lines(gitOutput("diff", "--name-only", "--diff-filter=U")),
    branchMerges: (since, head) => readBranchMerges(since, head, gitRun),
    changes: (base) => {
      // Wide enough that git does not shorten a path, and none of them quoted.
      const out = gitOutput(
        ...["-c", "core.quotePath=false", "diff", "--cached"],
        ...["--stat=400,300", "--stat-graph-width=20", base]
      )
      return out === null ? null : lines(out)
    },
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
    gates: (gatesArgs) => pnpm(`run gates ${gatesArgs.join(" ")}`),
    lsRemote: (branch) =>
      gitOutput("ls-remote", "origin", `refs/heads/${branch}`),
  },
  (line) => console.log(line)
)
process.exit(code)
