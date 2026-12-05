// Freshness gate for `last_updated` — CI and local:
//
//   pnpm check:last-updated [--base <ref>]
//
// Judges only the services/*.md files this branch changed against `--base`
// (default `origin/main`), so an entry with an old date that nobody touched is
// left alone. That is what makes a hard failure safe here: the gate can never
// block a PR over a file the PR did not edit. That holds in the merge
// preflight too (`pnpm gates:premerge`, scripts/gates-premerge.ts): with
// the base merged in but not committed, only what the working tree holds
// beyond the base is judged, and only a change left unstaged (an unresolved
// conflict among them) is read as an edit made today. It holds there only
// while `--base` resolves to the commit that was merged, which is why the
// preflight passes that commit rather than a ref; when the two differ, a
// failure comes with a note saying so (`mergeMismatchNote`).
//
// The judgment itself lives in src/lib/last-updated-check.ts, which is pure and
// unit-tested; this file is the git plumbing around it.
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
} from "../src/lib/last-updated-check"
import type { LastUpdatedIssue } from "../src/lib/last-updated-check"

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
  // `github.event.before` is all-zeros when a push creates the branch. That is
  // a truthy string, so the workflow's `|| 'HEAD~1'` never fires and the
  // all-zeros SHA reaches `rev-parse`, failing the run for a reason that has
  // nothing to do with dates. Unreachable today — `push` is scoped to `main`,
  // which exists — but leaving it to fail loudly would contradict the
  // fail-loud rule right below, which is there for a real failure mode.
  if (!given || /^0{40}$/.test(given)) return given ? "HEAD~1" : "origin/main"
  return given
}

/** Today in the local timezone — the date an author would write by hand. */
function today(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function main(): void {
  const base = parseBase(process.argv.slice(2))
  const baseCommit = gitOrNull("rev-parse", "--verify", `${base}^{commit}`)
  if (baseCommit === null) {
    // A shallow clone that never fetched the base would otherwise report zero
    // changed files and pass — the silent-empty-run failure this repo has been
    // bitten by before (audit:oklch, #188). Fail loudly instead.
    console.error(
      `FAILED: base ref \`${base}\` is not available. In CI, check out with ` +
        `\`fetch-depth: 0\`; locally, run \`git fetch origin main\`.`
    )
    process.exit(1)
  }

  // Three-dot assumes `base` is an ancestor of HEAD. A force-push to main can
  // break that — main is unprotected — and the merge base then sits further
  // back, so the run reports more changed files than the push introduced. Noisy
  // rather than wrong, and rare enough not to special-case; noted so the next
  // person reading a surprising file list knows where to look.
  //
  // Three sources, because each misses what the others catch:
  //   • three-dot vs base — this branch's commits, excluding main's newer ones;
  //   • diff vs HEAD — uncommitted edits to tracked files;
  //   • ls-files --others — a brand-new entry not yet `git add`ed, which is
  //     exactly what /design-md produces when it onboards a slug.
  // With the base merged in but not committed (the merge preflight,
  // `pnpm gates:premerge`), diff vs MERGE_HEAD stands in for the first two: what the
  // working tree holds beyond the base is what this branch contributes. A
  // merge of any other commit is judged as no merge. `changedEntries` makes
  // the choice; see its comment.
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

  // Escape hatch for the edits listed under the `Skip-Last-Updated`
  // bullet of "날짜는 조회해서 쓴다" in `.claude/rules/audit-notes.md`.
  // It began with repo-wide mechanical sweeps:
  // replaying 24 commits found two — a vendor-neutrality line added to 9
  // entries, a `created_at` backfill across 4 — where bumping every date would
  // push the whole catalog to the top of the RSS feed. It lives in the commit
  // message rather than a CLI flag because CI owns the invocation, putting a
  // flag out of a PR author's reach. `isExempt` is unit-tested; its doc comment
  // explains why it insists on a trailer instead of a tag anywhere in the text.
  //
  // Collected per commit, not as one range-wide boolean. A PR that carries a
  // marked sweep alongside an ordinary catalog edit would otherwise exempt the
  // ordinary edit too — one legitimate use of the hatch silently disarming the
  // gate for everything beside it.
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
    // On a push to main the range is the one squash commit, and GitHub writes
    // the merge instant as its author date (#437 · #438 both show it). There
    // `changedOn` is the merge day, so an entry the PR edited must carry that
    // day — a PR dated yesterday and merged today fails as stale.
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
    // `!dirty` matters as much as the rest: an uncommitted edit cannot carry a
    // trailer yet, so a file whose committed history is all-marked would
    // otherwise let new working-tree changes ride in on the sweep's exemption.
    // (In the merge preflight `dirty` is only an unstaged edit or a conflict,
    // as above; a staged one rides on the exemption until the abort drops it.)
    // No in-range commits at all is the same case — nothing marked stands
    // behind the edit.
    //
    // An unreadable frontmatter is never exempted: the trailer waives a date a
    // sweep left alone, and here no date was judged at all. A sweep that broke
    // the YAML is exactly what should stop.
    const covered =
      issue.rule !== "unreadable-frontmatter" &&
      !dirty &&
      touching.length > 0 &&
      touching.every(([sha]) => marked.has(sha))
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
        `a Skip-Last-Updated trailer — reported above, not enforced.`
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

main()
