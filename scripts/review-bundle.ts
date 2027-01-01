// Gathers what a local review is given into .claude/cache/local-review/, read
// anew on every run:
//
//   pnpm review:bundle                        # the body of this branch's open PR
//   pnpm review:bundle --body <draft file>    # before the PR is open, or its next body
//   pnpm review:bundle --pr <number>          # a PR whose branch is in a fork
//   pnpm review:bundle --since <sha>          # adds the commits after a reviewed one
//   pnpm review:bundle --base origin/<branch> # a branch stacked on that branch
//   pnpm review:bundle --originals <folder>   # lists the files shapes were copied from
//
// The reviewer is given the path of its index.md. Anything that cannot be read
// fails the run and leaves no bundle, the earlier one included. The exception is
// a number after `Refs` that GitHub does not have, or does not show this account:
// index.md lists it. `origin/<branch>` is fetched first, any other base is used
// as this clone has it, and GitHub is read over REST only. Uncommitted changes
// are not in the diff. An issue registered while making this PR is gathered only
// when the PR body names it after `Refs`.
import { readFileSync, readdirSync, statSync } from "node:fs"
import { join, resolve } from "node:path"
import { parseArgs } from "node:util"
import {
  buildBundle,
  readNumberedPullBody,
  readPullBody,
  replaceBundle,
} from "../src/lib/review-bundle"
import { ghApi } from "./gh-api"
import { baseCommit, commitsSince, git, gitOrNull, lines } from "./git-range"

const DIR = ".claude/cache/local-review"
const SEEN = ".claude/cache/local-review-seen.json"
const DIFF = ["--no-color", "--no-ext-diff"]

function readArgs() {
  return parseArgs({
    options: {
      base: { type: "string", default: "origin/main" },
      since: { type: "string" },
      body: { type: "string" },
      pr: { type: "string" },
      originals: { type: "string" },
    },
  }).values
}

/**
 * Fetches the branch `origin/<branch>` names by itself, because a clone may be
 * set up to fetch main alone.
 */
function fetchBase(base: string) {
  const branch = /^origin\/(.+)$/.exec(base)?.[1]
  const spec = `+refs/heads/${branch}:refs/remotes/origin/${branch}`
  git("fetch", "-q", "origin", ...(branch === undefined ? [] : [spec]))
}

function readPull(args: ReturnType<typeof readArgs>) {
  if (args.body !== undefined && args.pr !== undefined) {
    throw new Error("--body 와 --pr 은 하나만 준다.")
  }
  if (args.body !== undefined) {
    return {
      text: readFileSync(args.body, "utf8"),
      from: `PR 본문 초안 ${resolve(args.body)}`,
    }
  }
  if (args.pr !== undefined) {
    if (!/^\d+$/.test(args.pr)) throw new Error("--pr 은 PR 번호다.")
    return readNumberedPullBody(Number(args.pr), ghApi)
  }
  const branch = gitOrNull("symbolic-ref", "--short", "HEAD")
  if (branch === null) {
    throw new Error(
      "브랜치가 아니라 커밋이 체크아웃되어 있다. --pr <번호> 나 --body <초안 파일> 을 준다."
    )
  }
  return readPullBody(branch.trim(), ghApi)
}

/**
 * The branch's commits after `ref`, each with its own diff. What a merge brought
 * from the base is left out; the merge itself shows how conflicts were settled.
 */
function readSince(ref: string, base: string, head: string) {
  const commit = gitOrNull("rev-parse", "--verify", `${ref}^{commit}`)?.trim()
  if (
    commit === undefined ||
    commit === head ||
    gitOrNull("merge-base", "--is-ancestor", commit, head) === null ||
    gitOrNull("merge-base", "--is-ancestor", commit, base) !== null
  ) {
    throw new Error(
      `--since ${ref} 는 HEAD 보다 앞선 이 브랜치의 커밋이 아니다. ` +
        "커밋을 고쳐 썼으면 --since 없이 돌려 전체를 다시 본다."
    )
  }
  const shown = ["--topo-order", "--reverse", "--remerge-diff", ...DIFF]
  return {
    commit,
    diff: git("log", "-p", ...shown, head, `^${commit}`, `^${base}`),
  }
}

/** Every file under the folder, as absolute paths. */
function readOriginals(folder: string): Array<string> {
  const files = readdirSync(folder, { recursive: true, encoding: "utf8" })
    .map((name) => resolve(join(folder, name)))
    .filter((path) => statSync(path).isFile())
    .sort()
  if (files.length === 0) throw new Error(`${folder} 에 파일이 없다.`)
  return files
}

try {
  const bundle = replaceBundle(DIR, SEEN, (seen) => {
    const args = readArgs()
    fetchBase(args.base)
    const head = git("rev-parse", "HEAD").trim()
    const base = git("merge-base", baseCommit(args.base), head).trim()
    const authored = lines(git("log", "--format=%aI", `${base}..${head}`))
    return buildBundle(
      {
        tree: git("rev-parse", "--show-toplevel").trim(),
        base: { ref: args.base, commit: base },
        head,
        commits: commitsSince(base)
          .map((commit, i) => ({ ...commit, authored: authored[i] ?? "" }))
          .reverse(),
        diff: git("diff", ...DIFF, base, head),
        since:
          args.since === undefined ? null : readSince(args.since, base, head),
        pull: readPull(args),
        originals:
          args.originals === undefined ? [] : readOriginals(args.originals),
        at: new Date().toISOString(),
      },
      seen,
      ghApi
    )
  })
  for (const line of bundle.report) console.log(line)
  console.log(`\n리뷰어에게 줄 파일: ${resolve(DIR, "index.md")}`)
} catch (error) {
  console.error(`자료를 묶지 못했다. ${(error as Error).message}`)
  process.exitCode = 1
}
