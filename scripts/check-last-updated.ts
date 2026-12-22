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
// plumbing around it; the GitHub API reads are src/lib/github-pull-reads.ts.
//
// Exits 1 when any file fails.
import { existsSync, readFileSync } from "node:fs"
import {
  changedEntries,
  changedOn,
  checkLastUpdated,
  isExempt,
  mergeMismatchNote,
  settleExemptions,
} from "../src/lib/last-updated-check"
import { githubReads } from "../src/lib/github-pull-reads"
import { defined } from "../src/lib/defined"
import {
  baseCommit,
  commitsSince,
  git,
  gitOrNull,
  lines,
  mergeHead,
  parseBase,
} from "./git-range"
import type {
  LastUpdatedIssue,
  TrailerFinding,
} from "../src/lib/last-updated-check"

/** Today in the local timezone — the date an author would write by hand. */
function today(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

async function main(): Promise<void> {
  const base = parseBase(process.argv.slice(2))
  const commit = baseCommit(base)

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
  const head = mergeHead()
  const merging =
    head === null
      ? null
      : {
          head,
          differsFromMergeHead: lines(
            git("diff", "--name-only", "MERGE_HEAD", "--", "services")
          ),
        }
  const sources = {
    branch: lines(
      git("diff", "--name-only", `${base}...HEAD`, "--", "services")
    ),
    uncommitted: lines(git("diff", "--name-only", "HEAD", "--", "services")),
    untracked: lines(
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
    base: commit,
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
  for (const { sha, message } of commitsSince(base)) {
    if (isExempt(message)) marked.add(sha)
  }

  const warnings: Array<LastUpdatedIssue> = []
  const findings: Array<TrailerFinding<LastUpdatedIssue>> = []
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

    // An uncommitted edit cannot carry a trailer yet, so `!dirty` keeps it from
    // riding in on a sweep's exemption; no in-range commits is the same case.
    //
    // An unreadable frontmatter is never exempted: the trailer waives a date,
    // and here no date was judged at all.
    const shas = touching.map(([sha]) => defined(sha, "a commit hash"))
    findings.push({
      issue,
      shas,
      eligible:
        issue.rule !== "unreadable-frontmatter" && !dirty && shas.length > 0,
    })
  }

  // On a push to main the range is one squash commit, whose message can lack
  // a trailer its PR's commits carried; `settleExemptions` reads that PR.
  const { exempted, failed: issues } = await settleExemptions(
    findings,
    marked,
    githubReads(process.env),
    (line) => console.log(line)
  )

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
