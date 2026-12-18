// Freshness gate for `last_updated` — CI and local:
//
//   pnpm check:last-updated [--base <ref>]
//
// Judges only the services/*.md files this branch changed against `--base`
// (default `origin/main`), so the gate can never block a PR over a file the PR
// did not edit. In the merge preflight that holds only while `--base` is the
// commit that was merged (see `changedEntries` and `mergeMismatchNote`).
//
// The judgment lives in src/lib/last-updated-check.ts; this file is the git
// and GitHub API plumbing around it.
//
// Exits 1 when any file fails.
import { execFileSync } from "node:child_process"
import { existsSync, readFileSync } from "node:fs"
import {
  changedEntries,
  changedOn,
  checkLastUpdated,
  isExempt,
  mergeMismatchNote,
  pullRequestMarks,
} from "../src/lib/last-updated-check"
import { defined } from "../src/lib/defined"
import type {
  LastUpdatedIssue,
  PullRequestMarks,
  PullRequestReads,
} from "../src/lib/last-updated-check"

function git(...args: Array<string>): string {
  return execFileSync("git", args, { encoding: "utf8", maxBuffer: 64 << 20 })
}

/**
 * `git` that yields null instead of throwing — for "may not exist" lookups.
 * stderr is discarded because the expected miss (`git show base:new-file.md`
 * for an entry this branch adds) prints `fatal: path … exists on disk, but not
 * in …`, which would appear in every new-entry PR's log as if something broke.
 */
function gitOrNull(...args: Array<string>): string | null {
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

function parseBase(argv: Array<string>): string {
  const i = argv.indexOf("--base")
  const given = i !== -1 ? argv[i + 1] : undefined
  // `github.event.before` is all-zeros when a push creates the branch, a truthy
  // string the workflow's `|| 'HEAD~1'` does not catch.
  if (!given || /^0{40}$/.test(given)) return given ? "HEAD~1" : "origin/main"
  return given
}

// GitHub lists at most this many commits for a PR. A PR at the cap may have
// more, and a commit left unread could be the unmarked edit that keeps a file
// from being exempt, so reading stops there.
const PR_COMMIT_CAP = 250
const PAGE = 100

/**
 * The reads `pullRequestMarks` makes, against this repository with the run's
 * token. Null outside a GitHub Actions push, where nothing is read.
 */
function githubReads(): PullRequestReads | null {
  const env = process.env
  if (env.GITHUB_EVENT_NAME !== "push") return null
  const api = env.GITHUB_API_URL ?? "https://api.github.com"
  const repo = env.GITHUB_REPOSITORY ?? ""
  const token = env.GITHUB_TOKEN ?? ""
  const get = async (path: string): Promise<unknown> => {
    if (!repo || !token) {
      throw new Error("GITHUB_REPOSITORY or GITHUB_TOKEN is not set")
    }
    const response = await fetch(`${api}/repos/${repo}${path}`, {
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "X-GitHub-Api-Version": "2022-11-28",
      },
    })
    if (!response.ok) throw new Error(`GET ${path}: HTTP ${response.status}`)
    return response.json()
  }
  const pages = async <T>(
    path: string,
    pick: (body: unknown) => Array<T>
  ): Promise<Array<T>> => {
    const all: Array<T> = []
    for (let page = 1; ; page++) {
      const sep = path.includes("?") ? "&" : "?"
      const items = pick(
        await get(`${path}${sep}per_page=${PAGE}&page=${page}`)
      )
      all.push(...items)
      if (items.length < PAGE) return all
    }
  }
  return {
    pullsOf: async (sha) =>
      (
        (await get(`/commits/${sha}/pulls`)) as Array<{
          number: number
          merged_at: string | null
        }>
      ).map((p) => ({ number: p.number, merged: p.merged_at !== null })),
    commitsOf: async (pull) => {
      const commits = await pages(
        `/pulls/${pull}/commits`,
        (body) =>
          body as Array<{
            sha: string
            commit: { message: string }
            parents: Array<unknown>
          }>
      )
      if (commits.length >= PR_COMMIT_CAP) {
        throw new Error(
          `PR ${pull} lists ${commits.length} commits, GitHub's cap, so some may be missing`
        )
      }
      return commits.map((c) => ({
        sha: c.sha,
        message: c.commit.message,
        parents: c.parents.length,
      }))
    },
    filesOf: async (sha) =>
      (
        await pages(
          `/commits/${sha}`,
          (body) =>
            (body as { files?: Array<{ filename: string }> }).files ?? []
        )
      ).map((f) => f.filename),
  }
}

/** Today in the local timezone — the date an author would write by hand. */
function today(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

async function main(): Promise<void> {
  const base = parseBase(process.argv.slice(2))
  const baseCommit = gitOrNull("rev-parse", "--verify", `${base}^{commit}`)
  if (baseCommit === null) {
    // A shallow clone that never fetched the base would otherwise report zero
    // changed files and pass.
    console.error(
      `FAILED: base ref \`${base}\` is not available. In CI, check out with ` +
        `\`fetch-depth: 0\`; locally, run \`git fetch origin main\`.`
    )
    process.exit(1)
  }

  // Three-dot assumes `base` is an ancestor of HEAD. After a force-push to main
  // the merge base sits further back and the file list grows: noisy, not wrong.
  //
  // Three sources, because each misses what the others catch:
  //   • three-dot vs base — this branch's commits, excluding main's newer ones;
  //   • diff vs HEAD — uncommitted edits to tracked files;
  //   • ls-files --others — a new entry not yet `git add`ed, as /design-md
  //     leaves one.
  // During the merge preflight, diff vs MERGE_HEAD stands in for the first two;
  // `changedEntries` makes the choice.
  const names = (out: string): Array<string> =>
    out
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
  const mergeHead = gitOrNull(
    "rev-parse",
    "-q",
    "--verify",
    "MERGE_HEAD^{commit}"
  )
  const merging =
    mergeHead === null
      ? null
      : {
          head: mergeHead.trim(),
          differsFromMergeHead: names(
            git("diff", "--name-only", "MERGE_HEAD", "--", "services")
          ),
        }
  const sources = {
    branch: names(
      git("diff", "--name-only", `${base}...HEAD`, "--", "services")
    ),
    uncommitted: names(git("diff", "--name-only", "HEAD", "--", "services")),
    untracked: names(
      git("ls-files", "--others", "--exclude-standard", "--", "services")
    ),
  }
  const status: Record<string, string> = {}
  for (const file of new Set([
    ...sources.branch,
    ...sources.uncommitted,
    ...sources.untracked,
    ...(merging?.differsFromMergeHead ?? []),
  ])) {
    // The `XY` code, untrimmed: its leading blank is what says the index,
    // not the working tree, holds the change.
    status[file] = git("status", "--porcelain", "--", file).slice(0, 2)
  }

  const changes = {
    ...sources,
    status,
    base: baseCommit.trim(),
    merging,
  }
  const entries = changedEntries(changes)
  const files = entries.map((e) => e.file)
  if (files.length === 0) {
    console.log("[last-updated] no services/*.md changed — nothing to check.")
    return
  }

  // Escape hatch for the edits listed under the `Skip-Last-Updated` bullet of
  // "날짜는 조회해서 쓴다" in `.claude/rules/audit-notes.md`. It lives in the
  // commit message rather than a CLI flag because CI owns the invocation.
  //
  // Collected per commit, not as one range-wide boolean, so a marked sweep does
  // not exempt an ordinary edit in the same PR.
  const marked = new Set<string>()
  for (const entry of git(
    "log",
    "--format=%H%x1f%B%x1e",
    `${base}..HEAD`
  ).split("\x1e")) {
    const sep = entry.indexOf("\x1f")
    if (sep !== -1 && isExempt(entry.slice(sep + 1))) {
      marked.add(entry.slice(0, sep).trim())
    }
  }

  const issues: Array<LastUpdatedIssue> = []
  const exempted: Array<LastUpdatedIssue> = []
  const warnings: Array<LastUpdatedIssue> = []
  // Not exempt by the range's own trailers, but eligible for one from the PR
  // behind an unmarked commit.
  const blocked: Array<{ issue: LastUpdatedIssue; shas: Array<string> }> = []
  for (const { file, edited: dirty } of entries) {
    // Deleted in this branch: nothing left to date.
    if (!existsSync(file)) continue

    // `--no-merges`: on a `pull_request` event, checkout tests the synthetic
    // merge commit, not the PR head. When both the base branch and the PR touch
    // the same entry, that merge commit touches it too — and its author date is
    // whenever GitHub generated it, so a correctly dated PR would start failing
    // because the base moved on a later day.
    //
    // `%as` (author date), not `%cs`: the question is when the person wrote the
    // content, which is also what they type into `last_updated`. A committer
    // date shifts on rebase and on merge, so a PR held open for a week would
    // need its dates re-bumped for no editorial reason.
    //
    // On a push to main the range is the one squash commit, whose author date
    // GitHub sets to the merge instant. There `changedOn` is the merge day, so
    // a PR dated yesterday and merged today fails as stale.
    const touching = git(
      "log",
      "--format=%H %as",
      "--no-merges",
      `${base}..HEAD`,
      "--",
      file
    )
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => l.split(" "))

    // An uncommitted edit happened now, whatever the last commit says. Checking
    // the working tree is what makes this runnable before you commit. In the
    // merge preflight only an edit left unstaged, or an unresolved conflict,
    // counts as one (`changedEntries`); a staged change there is judged by the
    // branch's commit date, and `git merge --abort` discards it either way.
    const issue = checkLastUpdated({
      file,
      raw: readFileSync(file, "utf8"),
      baseRaw: gitOrNull("show", `${base}:${file}`),
      changedOn: changedOn({
        edited: dirty,
        committed: touching[0]?.[1] ?? null,
        today: today(),
      }),
      today: today(),
    })
    if (!issue) continue
    if (issue.warn) {
      warnings.push(issue)
      continue
    }

    // Exempt only when every commit that touched this file is marked. One
    // unmarked commit means somebody edited it for a reason a reader tracks.
    //
    // An uncommitted edit cannot carry a trailer yet, so `!dirty` keeps it from
    // riding in on a sweep's exemption; no in-range commits is the same case.
    //
    // An unreadable frontmatter is never exempted: the trailer waives a date,
    // and here no date was judged at all.
    const shas = touching.map(([sha]) => defined(sha, "a commit hash"))
    const eligible =
      issue.rule !== "unreadable-frontmatter" && !dirty && shas.length > 0
    if (eligible && shas.every((sha) => marked.has(sha))) {
      exempted.push(issue)
    } else if (eligible) {
      blocked.push({ issue, shas })
    } else {
      issues.push(issue)
    }
  }

  // On a push to main the range is a squash commit, whose message is whatever
  // the merge was handed; a trailer the PR's commits carried can be missing
  // from it. Those commits are read only for files that would fail, so a
  // clean push makes no API call, and a PR run or a local run never does.
  const reads = blocked.length > 0 ? githubReads() : null
  const fromPull = new Map<string, PullRequestMarks>()
  for (const { issue, shas } of blocked) {
    let covered = reads !== null
    for (const sha of shas) {
      if (!covered || marked.has(sha)) continue
      let marks = fromPull.get(sha)
      if (marks === undefined && reads !== null) {
        marks = await pullRequestMarks(sha, reads)
        fromPull.set(sha, marks)
        console.log(
          marks.ok
            ? `[last-updated] commit ${sha} lacks the trailer; read PR #${marks.pull}'s commits for it.`
            : `[last-updated] commit ${sha} lacks the trailer, and its PR was not read: ${marks.reason}.`
        )
      }
      covered = marks?.ok === true && marks.files.has(issue.file)
    }
    ;(covered ? exempted : issues).push(issue)
  }

  // Exempted findings are printed too, never swallowed: an exemption that reads
  // as a clean pass is how a sweep quietly ages the whole catalog.
  for (const i of [...issues, ...exempted, ...warnings]) {
    console.error(`  ${i.file}\n    [${i.rule}] ${i.message}`)
  }
  console.log(
    `\n[last-updated] ${files.length} changed file(s) — ` +
      `${issues.length} issue(s)` +
      (exempted.length > 0 ? `, ${exempted.length} exempted` : "") +
      (warnings.length > 0 ? `, ${warnings.length} warning(s)` : "") +
      "."
  )
  if (warnings.length > 0) {
    console.log(
      `WARN: ${warnings.length} file(s) carry a future date this branch did not ` +
        `write — reported above, not enforced.`
    )
  }
  if (exempted.length > 0) {
    console.log(
      `EXEMPT: ${exempted.length} file(s) were touched only by commits carrying ` +
        `a Skip-Last-Updated trailer, on the commit or on its PR's commits — ` +
        `reported above, not enforced.`
    )
  }
  if (issues.length > 0) {
    // Before the line that says to bump: with a merge staged against another
    // commit than the base, bumping may be the wrong fix.
    const note = mergeMismatchNote(changes, base)
    if (note) console.error(`\n${note}`)
    console.error(
      `\nFAILED: bump \`last_updated\` on the file(s) above. It drives sitemap ` +
        `lastmod, RSS ordering, and the home Updated badge.`
    )
    process.exit(1)
  }
  // With warnings the dates are not all current — one just reported a future
  // value — so the pass line must not say they are, or a reader of the last line
  // misses the warning.
  console.log(
    warnings.length > 0
      ? "PASSED (with warnings): no enforced issue; the warnings above are not blocking."
      : "PASSED: every changed entry carries a current date."
  )
}

await main()
