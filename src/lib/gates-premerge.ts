// `pnpm gates:premerge` — the merge preflight as one command: merge the base
// in without committing, run `pnpm gates` on the merged tree, put the tree
// back, and say whether the base that was checked is still the remote's. CLI
// wrapper: scripts/gates-premerge.ts, which runs git, gh and pnpm; the
// order and every message are decided here.
//
// Why merge: CI runs each PR against its own base, so two PRs can both be
// green and still break once both are on main (a per-slug table one adds and
// an entry the other adds). Only the merged tree shows that.
//
// Why the base is a commit: worktrees share remote refs, so a fetch in another
// session can move `origin/main` mid-run, and a date check that resolved the
// ref again would read a different commit from the one merged. The ref is
// resolved once, and that commit is merged, passed to `pnpm gates --base`, and
// compared with the remote at the end. `--retry` starts over with a new commit
// when that comparison is all that failed.
//
// Before the merge it reads the PR's local review record
// (src/lib/local-review.ts), since a commit nobody reviewed stops the merge
// whatever the gates say.

import { reviewLine } from "./local-review"
import type { BranchMerge } from "./branch-merges"
import type { LocalReview } from "./local-review"

/** The remote branch a PR merges into, as `--base` names it. */
export interface PremergeBase {
  /** `origin/main` — the remote-tracking ref, resolved once per run. */
  ref: string
  /** `main` — the branch the remote is asked about. */
  branch: string
}

// Only a branch on `origin`: gates:premerge asks the remote whether that branch
// still points at the commit checked, and a local branch or a bare commit has
// no remote to ask. Refusing here keeps "safe to merge" from ever being printed
// without that comparison.
//
// Narrower than git on purpose: git also takes `;`, `$` and non-ASCII names,
// and none of those has been run through this command end to end. Widen the
// class and `BRANCH_NAME_RULE` together.
const ORIGIN_BRANCH = /^origin\/([\w][\w./-]*)$/

/** `ORIGIN_BRANCH` in words, for the messages that refuse a name with it. */
const BRANCH_NAME_RULE =
  '<branch> takes ASCII letters, digits and "_", ".", "/", "-" only, and starts with a letter, digit or "_".'

/** What the CLI prints for arguments `parsePremergeArgs` refuses. */
export const PREMERGE_USAGE: ReadonlyArray<string> = [
  "usage: pnpm gates:premerge [--base origin/<branch>] [--keep-going] [--retry]",
  `  ${BRANCH_NAME_RULE}`,
]

/** `origin/<branch>` as a base, or null when `ORIGIN_BRANCH` refuses it. */
function parseOriginBranch(ref: string): PremergeBase | null {
  const [, branch] = ORIGIN_BRANCH.exec(ref) ?? []
  return branch === undefined ? null : { ref, branch }
}

/** What `pnpm gates:premerge <argv>` checks against, and how it runs the gates. */
export interface PremergeArgs {
  base: PremergeBase
  /** Passed on as `pnpm gates --keep-going`. */
  keepGoing: boolean
  /** Start over on the new base when that is all that stopped the run. */
  retry?: boolean
}

/**
 * The run `pnpm gates:premerge <argv>` makes: against `origin/main`, or
 * `--base origin/<branch>` for a branch stacked on another, with
 * `--keep-going` passed on to the gates and `--retry` starting over when only
 * the base moved. Each option at most once, in any order. Null for anything
 * else, which the CLI answers with its usage line.
 */
export function parsePremergeArgs(
  argv: ReadonlyArray<string>
): PremergeArgs | null {
  let base: PremergeBase | null = null
  let keepGoing = false
  let retry: boolean | undefined
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === "--keep-going" && !keepGoing) {
      keepGoing = true
    } else if (arg === "--retry" && !retry) {
      retry = true
    } else if (arg === "--base" && base === null) {
      const ref = argv[++i]
      base = ref === undefined ? null : parseOriginBranch(ref)
      if (base === null) return null
    } else {
      return null
    }
  }
  return {
    base: base ?? { ref: "origin/main", branch: "main" },
    keepGoing,
    retry,
  }
}

/**
 * The commit `git ls-remote origin refs/heads/<branch>` reports for `branch`,
 * or null when the output has no line for exactly that ref (the branch is
 * gone, or the command printed nothing).
 */
export function remoteCommit(lsRemote: string, branch: string): string | null {
  for (const line of lsRemote.split(/\r?\n/)) {
    const [sha, ref] = line.trim().split(/\s+/)
    if (
      sha !== undefined &&
      ref === `refs/heads/${branch}` &&
      /^[0-9a-f]{40,64}$/.test(sha)
    ) {
      return sha
    }
  }
  return null
}

/** What the run needs from git, pnpm and the file system. */
export interface PremergeIo {
  /** `git status --porcelain` lines, untracked files included. */
  status: () => Array<string>
  /** The commit a staged merge is bringing in (`MERGE_HEAD`), or null. */
  mergeHead: () => string | null
  /** `git fetch origin`; false when it failed. */
  fetch: () => boolean
  /** The commit `ref` names, or null when it does not resolve. */
  resolve: (ref: string) => string | null
  /**
   * The review record of the open PR that merges `head` into `branch`; null
   * when there is none. Throws when GitHub could not be read.
   */
  localReview: (head: string, branch: string) => LocalReview | null
  /**
   * `git log --oneline --first-parent` of the commits `head` has past `since`;
   * null when `since` is not one of its ancestors.
   */
  commitsSince: (since: string, head: string) => Array<string> | null
  /** `git merge <sha> --no-commit --no-ff`; false when git exited nonzero. */
  merge: (sha: string) => boolean
  /** Files left in conflict by the merge. */
  conflicts: () => Array<string>
  /**
   * The merge commits `head` has past `since`, each against the merge git
   * makes of its parents; null when git could not list them.
   */
  branchMerges: (since: string, head: string) => Array<BranchMerge> | null
  /** `git diff --stat` lines from `base` to the staged tree; null on failure. */
  changes: (base: string) => Array<string> | null
  /** `git merge --abort`; false when it failed. */
  abortMerge: () => boolean
  /** Something that changes whenever pnpm-lock.yaml does; null when absent. */
  lockfile: () => string | null
  /**
   * Where `node_modules` leads when it is a link out of this working tree or
   * one that leads nowhere; null otherwise.
   */
  packagesOutside: () => string | null
  /** `pnpm install <args>`; the exit code, null when there is none. */
  install: (args: ReadonlyArray<string>) => number | null
  /** `pnpm gates <args>`; the exit code, null when there is none. */
  gates: (args: ReadonlyArray<string>) => number | null
  /** stdout of `git ls-remote origin refs/heads/<branch>`; null on failure. */
  lsRemote: (branch: string) => string | null
}

const TAG = "[gates:premerge]"

// pnpm asks before it clears a `node_modules` it cannot reuse. With nobody to
// answer it waits forever, or with stdin closed exits 0 having installed
// nothing, which would run the gates on the old packages. `CI=true` silences
// the question too, but changes other pnpm behaviour along with it.
const REINSTALL_ARGS = [
  "--frozen-lockfile",
  "--config.confirmModulesPurge=false",
] as const
const REINSTALL_SHOWN = `▶ pnpm install ${REINSTALL_ARGS.join(" ")}`

/** How many `git status` lines a refusal shows before it counts the rest. */
const STATUS_SHOWN = 10

/** `git status` lines, indented, with the ones past `STATUS_SHOWN` counted. */
function showStatus(
  status: ReadonlyArray<string>,
  out: (line: string) => void
): void {
  for (const line of status.slice(0, STATUS_SHOWN)) out(`  ${line}`)
  if (status.length > STATUS_SHOWN) {
    out(`  … 그 밖에 ${status.length - STATUS_SHOWN}개`)
  }
}

/**
 * Why the local review does not cover `head`, as the lines to print, or null
 * when the PR's record names exactly that commit.
 */
function reviewRefusal(
  head: string,
  base: PremergeBase,
  tested: string,
  io: PremergeIo
): Array<string> | null {
  let review: LocalReview | null
  try {
    review = io.localReview(head, base.branch)
  } catch (error) {
    return [
      `${TAG} PR 의 로컬 리뷰 기록을 읽지 못했다: ` +
        (error instanceof Error ? error.message : String(error)),
      `${TAG} 아직 push 하지 않은 커밋이면 push 하고 PR 을 연 뒤 다시 돌려라. ` +
        "아니면 `gh` 로그인과 네트워크를 확인하라.",
    ]
  }
  if (review === null) {
    return [
      `${TAG} 지금 커밋(${head})을 ${base.branch} 에 합치는 열린 PR 이 없다. ` +
        "push 하고 PR 을 연 뒤 다시 돌려라. PR 이 이미 있으면 최신 커밋을 받고, " +
        "다른 브랜치 위에 쌓은 PR 이면 --base 를 준다.",
    ]
  }
  const { pull, reviewed, misplaced } = review
  if (reviewed === head) return null

  const since = reviewed === null ? null : io.commitsSince(reviewed, head)
  const why =
    reviewed === null
      ? `PR #${pull} 에 로컬 리뷰 기록이 없다. PR 전체를 리뷰하라:`
      : since === null
        ? `PR #${pull} 의 로컬 리뷰가 본 커밋(${reviewed})이 이 브랜치에 없다. PR 전체를 리뷰하라:`
        : `PR #${pull} 의 로컬 리뷰가 ${reviewed} 까지만 보았다. 그 뒤의 커밋을 리뷰하라:`
  const from = since === null ? tested : reviewed
  return [
    ...(misplaced
      ? [
          `${TAG} PR #${pull} 의 댓글에 지금 커밋의 로컬 리뷰 기록이 있지만 첫 줄이 아니라 읽지 않았다. ` +
            "리뷰를 마쳤으면 첫 줄에 적은 새 댓글을 달고 다시 돌려라. 마치지 않았으면 아래를 따른다.",
        ]
      : []),
    `${TAG} ${why} git diff ${from}...${head}`,
    ...(since ?? []).map((line) => `  ${line}`),
    `${TAG} 확실한 위반이 남지 않으면 PR 에 첫 줄이 아래와 같은 댓글을 달고 다시 돌려라` +
      "(CODING_STANDARDS.md 「수정 커밋」).",
    `  ${reviewLine(head)}`,
  ]
}

/** The files the PR changes, for the reader to look over before merging. */
function changeLines(changes: ReadonlyArray<string> | null): Array<string> {
  if (changes === null) {
    return [`${TAG} 이 PR 이 바꾸는 파일 목록을 읽지 못했다.`]
  }
  if (changes.length === 0) {
    return [`${TAG} 기준과 견주어 이 PR 이 바꾸는 파일이 없다.`]
  }
  return [
    `${TAG} 머지하면 바뀌는 파일이다. 이 PR 과 상관없는 것이 있는지 보라:`,
    ...changes.map((line) => `  ${line.trim()}`),
  ]
}

/**
 * What to say about the branch's own merge commits, or nothing when each is
 * the merge git makes of its parents, give or take the files in conflict. A
 * warning and never a failure: a merge can differ on purpose.
 */
export function mergeWarnings(
  merges: ReadonlyArray<BranchMerge> | null
): Array<string> {
  if (merges === null) {
    return [
      `${TAG} 브랜치의 머지 커밋을 읽지 못해, 기준의 변경을 빠뜨렸는지 보지 못했다.`,
    ]
  }
  const lines: Array<string> = []
  const unseen: Array<string> = []
  for (const { sha, remerged } of merges) {
    if (remerged === null) {
      unseen.push(sha)
      continue
    }
    const files = remerged.differs.filter(
      (file) => !remerged.conflicts.includes(file)
    )
    if (files.length === 0) continue
    lines.push(
      `${TAG} 경고: 머지 커밋 ${sha} 에서, 충돌이 없는데도 git 이 합친 결과와 다른 파일이 있다. ` +
        "합쳐 온 변경을 되돌렸을 수 있으니 확인하라(뒤 커밋에서 되살린 것도 나오고, 머지를 막지 않는다): " +
        `git show --remerge-diff ${sha}`,
      ...files.map((file) => `  ${file}`)
    )
  }
  if (unseen.length > 0) {
    lines.push(
      `${TAG} 다시 합쳐 보지 못해, 기준의 변경을 빠뜨렸는지 보지 못한 머지 커밋이 있다` +
        `(부모가 셋 이상이거나 git 이 2.38 보다 낮은 때 등): ${unseen.join(", ")}`
    )
  }
  return lines
}

/** How one run over one base ended. */
interface PremergeOutcome {
  code: number
  /** What it concluded, not printed yet. */
  lines: Array<string>
  /**
   * The line saying the base moved, when that alone kept the run from passing;
   * null for a pass and for every other failure.
   */
  movedOnlyLine: string | null
}

/** A run that stopped before the gates, having printed why. */
const STOPPED: PremergeOutcome = { code: 1, lines: [], movedOnlyLine: null }

/**
 * What the run concluded, as the lines to print last and the exit code.
 *
 * Only one outcome exits 0: the gates passed on the merged tree, the tree was
 * put back, and the remote branch still points at the commit that was merged.
 * The `--match-head-commit` line is printed there and nowhere else, so
 * `pnpm gates:premerge && gh pr merge …` cannot merge on anything less.
 */
export function premergeVerdict(r: {
  base: PremergeBase
  /** The commit that was merged in and checked against. */
  tested: string
  /** The branch's own commit, which the PR's head must still be. */
  head: string
  /**
   * Exit code of the gates, or of the install before them; 1 when the run
   * refused to install; null for none.
   */
  gates: number | null
  /** False when the tree or the packages could not be put back. */
  restored: boolean
  /** What the remote reports for the base branch now; null when unknown. */
  remote: string | null
  /** `git diff --stat` lines from the base to the merged tree; null unread. */
  changes: ReadonlyArray<string> | null
}): PremergeOutcome {
  const lines: Array<string> = []
  const moved = r.remote !== null && r.remote !== r.tested
  const movedLine =
    `${TAG} 기준이 움직였다: 검사한 기준(${r.base.ref})은 ${r.tested},` +
    ` 지금 원격은 ${r.remote}.`

  if (r.gates !== 0) {
    lines.push(
      `${TAG} 실패: 기준(${r.base.ref} = ${r.tested})을 합친 상태에서 검사를 통과하지 못했다. ` +
        "멈춘 곳은 위 출력에 있다."
    )
    if (moved) {
      lines.push(`${movedLine} 고친 뒤 다시 돌리면 새 기준으로 본다.`)
    }
    return { code: r.gates === null ? 1 : r.gates, lines, movedOnlyLine: null }
  }
  if (!r.restored) {
    lines.push(
      `${TAG} 검사는 통과했지만 작업 트리를 되돌리지 못했다. ` +
        "위 안내대로 되돌린 뒤 다시 돌려라."
    )
    return { code: 1, lines, movedOnlyLine: null }
  }
  if (r.remote === null) {
    lines.push(
      `${TAG} 검사는 통과했지만 원격의 기준 브랜치(${r.base.branch})를 확인하지 못했다.` +
        ` \`git ls-remote origin refs/heads/${r.base.branch}\` 가 ${r.tested} 인지 ` +
        "확인하거나 다시 돌려라."
    )
    return { code: 1, lines, movedOnlyLine: null }
  }
  if (moved) {
    lines.push(
      `${movedLine} 이 결과는 낡았으니 \`pnpm gates:premerge\` 를 다시 돌려라.`
    )
    return { code: 1, lines, movedOnlyLine: movedLine }
  }
  lines.push(
    `${TAG} 통과: 기준(${r.base.ref} = ${r.tested})을 합친 상태에서 검사를 모두 통과했고, ` +
      "원격의 기준도 그대로다. 이 기준으로 머지해도 된다.",
    ...changeLines(r.changes),
    `${TAG} 검사한 커밋만 머지되게 하려면: gh pr merge --match-head-commit ${r.head}`
  )
  return { code: 0, lines, movedOnlyLine: null }
}

// A base that moves every run has to end in a failure, not a loop that looks hung.
const MAX_RUNS = 5

/**
 * Runs the merge preflight through `io` and returns the exit code.
 *
 * With `retry`, a run that passed on a base the remote has since moved past is
 * followed by another from the start, `MAX_RUNS` in all. Any other failure ends
 * it at once, a base that moved during failing gates included.
 */
export function runPremerge(
  args: PremergeArgs,
  io: PremergeIo,
  out: (line: string) => void
): number {
  const runs = args.retry ? MAX_RUNS : 1
  for (let run = 1; ; run++) {
    const { code, lines, movedOnlyLine } = runOnce(args, io, out)
    if (movedOnlyLine === null || run >= runs) {
      for (const line of lines) out(line)
      return code
    }
    out(
      `${movedOnlyLine} 새 기준으로 처음부터 다시 검사한다` +
        `(${run + 1}번째, 많아야 ${runs}번).`
    )
  }
}

/**
 * One preflight over the base as it is now.
 *
 * The base is resolved to a commit once, after the fetch, and that commit is
 * what every later step uses. Once the merge is staged, the abort (and the
 * reinstall, when the run installed the merged lockfile) runs whether the gates
 * passed, failed or threw, and the run then checks that the tree is clean and
 * the lockfile is the one it started with. A `node_modules` that links outside
 * the working tree, or nowhere, is never installed into: when the lockfile
 * changed, the run stops instead of checking.
 *
 * It starts only from a clean tree with no merge under way. An uncommitted or
 * untracked file is not what the PR would merge, and `git merge --abort` could
 * not tell it from what the merge brought in. A run killed midway leaves the
 * merge staged; the next run stops here and says how to drop it.
 */
function runOnce(
  { base, keepGoing }: PremergeArgs,
  io: PremergeIo,
  out: (line: string) => void
): PremergeOutcome {
  if (io.mergeHead() !== null) {
    out(
      `${TAG} 이미 합치는 중이다(MERGE_HEAD 가 있다). 지난 실행이 중간에 끊겼다면 ` +
        "`git merge --abort` 로 되돌린 뒤 다시 돌려라."
    )
    return STOPPED
  }
  const status = io.status()
  if (status.length > 0) {
    out(
      `${TAG} 작업 트리가 깨끗하지 않다. 머지되는 것은 커밋된 내용이므로, ` +
        "커밋하거나 치운 뒤 다시 돌려라:"
    )
    showStatus(status, out)
    return STOPPED
  }

  out(`${TAG} ▶ git fetch origin`)
  if (!io.fetch()) {
    out(
      `${TAG} \`git fetch origin\` 이 실패해 기준(${base.ref})의 최신 커밋을 가져오지 못했다.`
    )
    return STOPPED
  }
  const tested = io.resolve(base.ref)
  const head = io.resolve("HEAD")
  if (tested === null || head === null) {
    out(
      `${TAG} 커밋으로 풀지 못했다: \`${tested === null ? base.ref : "HEAD"}\`. ` +
        "원격에 그 브랜치가 있는지 확인하라."
    )
    return STOPPED
  }
  out(`${TAG} 기준을 고정한다: ${base.ref} = ${tested}`)

  const refusal = reviewRefusal(head, base, tested, io)
  if (refusal !== null) {
    for (const line of refusal) out(line)
    return STOPPED
  }

  const lockBefore = io.lockfile()
  out(`${TAG} ▶ git merge ${tested} --no-commit --no-ff`)
  const merged = io.merge(tested)
  // Whether there is anything to abort is read from MERGE_HEAD, not from the
  // exit code: a base already contained in HEAD merges with exit 0 and stages
  // nothing, and a conflict exits nonzero with the merge staged.
  const staged = io.mergeHead() !== null
  if (!merged) {
    const conflicts = io.conflicts()
    out(
      `${TAG} 실패: 기준(${base.ref} = ${tested})과 합쳐지지 않는다.` +
        (conflicts.length > 0 ? " 충돌한 파일:" : "")
    )
    for (const file of conflicts) out(`  ${file}`)
    if (!staged) {
      out(`${TAG} git 이 합치기를 시작하지 못했다. 까닭은 위 git 출력에 있다.`)
    } else if (!io.abortMerge()) {
      out(
        `${TAG} \`git merge --abort\` 도 실패했다. \`git status\` 로 상태를 확인하라.`
      )
    } else {
      out(
        `${TAG} 합치기는 되돌렸다. 기준(${base.ref})을 브랜치에 합치거나 rebase 해` +
          " 충돌을 푼 뒤 다시 돌려라."
      )
    }
    return STOPPED
  }
  if (!staged) {
    out(
      `${TAG} 이 브랜치에 기준(${base.ref})이 이미 들어 있어 합칠 것이 없다. 그대로 검사한다.`
    )
  }

  // Read before the gates run, so that nothing they write can show in it.
  const changes = io.changes(tested)
  let gates: number | null = null
  let restored = true
  let installs = false
  try {
    const lockChanged = io.lockfile() !== lockBefore
    const outside = lockChanged ? io.packagesOutside() : null
    installs = lockChanged && outside === null
    if (outside !== null) {
      out(
        `${TAG} 합치니 pnpm-lock.yaml 이 달라졌지만, node_modules 가 이 작업 트리 밖을 가리키거나 ` +
          `풀리지 않는 링크(${outside})라 설치하지 않는다. 설치하면 그쪽 패키지가 바뀔 수 있다.`
      )
      out(
        `${TAG} node_modules 링크만 지우고(가리키는 폴더는 그대로 둔다) 이 작업 트리에서 ` +
          "`pnpm install --frozen-lockfile` 로 따로 설치한 뒤 다시 돌려라."
      )
      gates = 1
    } else {
      if (installs) {
        out(`${TAG} 합치니 pnpm-lock.yaml 이 달라졌다. ${REINSTALL_SHOWN}`)
      }
      const installed = installs ? io.install(REINSTALL_ARGS) : 0
      if (installed !== 0) {
        out(`${TAG} 합친 잠금 파일로 패키지를 설치하지 못했다.`)
        gates = installed
      } else {
        const args = ["--base", tested, ...(keepGoing ? ["--keep-going"] : [])]
        out(`${TAG} ▶ pnpm gates ${args.join(" ")}`)
        gates = io.gates(args)
      }
    }
  } finally {
    if (staged && !io.abortMerge()) {
      restored = false
      out(
        `${TAG} \`git merge --abort\` 가 실패했다. 합친 상태가 남아 있으니 ` +
          "`git status` 로 확인하고 직접 되돌려라."
      )
    } else {
      if (staged) out(`${TAG} 합치기를 되돌렸다(git merge --abort).`)
      if (installs) {
        out(`${TAG} ${REINSTALL_SHOWN} (패키지 되돌리기)`)
        if (io.install(REINSTALL_ARGS) !== 0) {
          restored = false
          out(
            `${TAG} 패키지를 되돌리지 못했다. \`pnpm install --frozen-lockfile\` 을 ` +
              "직접 돌려라."
          )
        }
      }
      const left = io.status()
      if (left.length > 0 || io.lockfile() !== lockBefore) {
        restored = false
        out(
          `${TAG} 작업 트리가 시작할 때와 다르다.` +
            (left.length > 0
              ? " 검사가 남긴 것:"
              : " pnpm-lock.yaml 이 달라져 있다.")
        )
        showStatus(left, out)
      }
    }
  }

  const raw = io.lsRemote(base.branch)
  const verdict = premergeVerdict({
    base,
    tested,
    head,
    gates,
    restored,
    remote: raw === null ? null : remoteCommit(raw, base.branch),
    changes,
  })
  // Down here rather than before the gates, whose output would bury it.
  for (const line of mergeWarnings(io.branchMerges(tested, head))) out(line)
  return verdict
}
