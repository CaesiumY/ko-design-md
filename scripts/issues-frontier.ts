// The open issues a session can start, as one command, before picking a ticket:
//
//   pnpm issues:frontier
//
// Asks GitHub for every open issue (one GraphQL query a page, or REST pages
// when the GraphQL read fails), leaves out the ones an open issue blocks, and
// marks the rest that may already be taken: an assignee, a local branch named
// after the issue, or a commit missing from origin/main whose subject names it,
// on any branch or worktree of this clone.
// origin/main is read as the last fetch left it; this command does not fetch.
//
// Limits, each a reason to read a clue before trusting it:
// - A branch merged by squash keeps its own commits out of origin/main, so its
//   name and subjects stay clues until the local branch is deleted. Check with
//   `gh pr list --head <branch> --state merged`.
// - A commit two branches share is counted on one of them only, the one
//   `git log --source` reached it from first.
// - Work on another computer or in a cloud session shows only as an assignee.
//
// What counts as blocked or taken and every printed line live in
// src/lib/issues-frontier.ts, where they are unit-tested; this file only runs
// gh and git.
import { spawnSync } from "node:child_process"
import {
  FRONTIER_QUERY,
  buildFrontier,
  checkComplete,
  detachedHeads,
  formatFrontier,
  readIssuePage,
  readLocalWork,
  readRestIssues,
} from "../src/lib/issues-frontier"
import type { OpenIssue } from "../src/lib/issues-frontier"

// An argument list and no shell: the query holds quotes and `$`. `gh` and
// `git` are real executables on Windows too, so no shell is needed to find them.
function attempt(command: string, args: Array<string>): string {
  const result = spawnSync(command, args, {
    encoding: "utf8",
    maxBuffer: 64 << 20,
  })
  if (result.status !== 0) {
    const reason = result.error?.message ?? result.stderr.trim()
    throw new Error(`${command} ${args[0]} failed: ${reason}`)
  }
  return result.stdout
}

function run(command: string, args: Array<string>): string {
  try {
    return attempt(command, args)
  } catch (error) {
    console.error(error instanceof Error ? error.message : error)
    process.exit(1)
  }
}

/** Every open issue through GraphQL, with GitHub's count to check against. */
function readByGraphql(): { issues: Array<OpenIssue>; totalCount: number } {
  const issues: Array<OpenIssue> = []
  let after: string | null = null
  let totalCount = 0
  do {
    // `{owner}` and `{repo}` are filled in by gh from this clone's remote.
    const args = [
      "api",
      "graphql",
      "-f",
      `query=${FRONTIER_QUERY}`,
      "-F",
      "owner={owner}",
      "-F",
      "name={repo}",
    ]
    if (after !== null) args.push("-f", `after=${after}`)
    const page = readIssuePage(JSON.parse(attempt("gh", args)))
    issues.push(...page.issues)
    totalCount = page.totalCount
    after = page.endCursor
  } while (after !== null)
  return { issues, totalCount }
}

// Some environments (cloud sessions among them) refuse GraphQL and allow REST;
// docs/agents/issue-tracker.md names them. Any GraphQL failure falls back, a
// network one too: REST reads the same fields, and the first error is printed.
let read: { issues: Array<OpenIssue>; totalCount: number | null }
try {
  read = readByGraphql()
} catch (graphqlError) {
  console.error(
    graphqlError instanceof Error ? graphqlError.message : graphqlError
  )
  console.error("GraphQL 로 읽지 못해 REST 로 읽는다.")
  try {
    const issues = readRestIssues(
      JSON.parse(
        attempt("gh", [
          "api",
          "--paginate",
          "--slurp",
          "repos/{owner}/{repo}/issues?state=open&per_page=100",
        ])
      )
    )
    read = { issues, totalCount: null }
  } catch (restError) {
    console.error(restError instanceof Error ? restError.message : restError)
    process.exit(1)
  }
}
const { issues } = read

const incomplete = checkComplete(issues, read.totalCount)
if (incomplete !== null) {
  console.error(incomplete)
  process.exit(1)
}

// Every local clue is measured against origin/main; without it git stops at
// the first comparison, so say what to do instead of passing on git's error.
try {
  attempt("git", ["rev-parse", "--verify", "--quiet", "origin/main^{commit}"])
} catch {
  console.error(
    "origin/main 이 없다. `git fetch origin` 으로 받은 뒤 다시 돌린다(원격 이름이 origin 이어야 한다)."
  )
  process.exit(1)
}

// `%(ahead-behind)` needs git 2.41 or later; an older git stops at the
// unknown field, so name the version instead of passing on git's error alone.
let branches: string
try {
  branches = attempt("git", [
    "for-each-ref",
    "refs/heads",
    "--format=%(refname:short)%09%(ahead-behind:origin/main)",
  ])
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  console.error(
    "브랜치를 origin/main 과 비교하려면 git 2.41 이상이 필요하다(`git --version`)."
  )
  process.exit(1)
}

const worktrees = run("git", ["worktree", "list", "--porcelain"])
const work = readLocalWork(
  branches,
  run("git", [
    "log",
    "--source",
    "--format=%S%x09%s",
    "--branches",
    ...detachedHeads(worktrees),
    "--not",
    "origin/main",
  ]),
  worktrees
)

for (const line of formatFrontier(buildFrontier(issues, work)))
  console.log(line)
