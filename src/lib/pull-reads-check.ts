import { pullRequestMarks } from "./last-updated-check"
import type { PullRequestReads } from "./github-pull-reads"

// `pnpm check:pull-reads`: reads one merged PR whose answer is known from
// GitHub itself. The tests of these reads answer with responses written by hand,
// so a difference in GitHub's would otherwise first show on a push whose squash
// commit lost its trailer.

/** A merged PR whose commits mark every catalog file it changed. */
export interface KnownPull {
  /** The commit its squash merge made; its message has no trailer. */
  squash: string
  pull: number
  /** Every `services/` file the PR changed. */
  services: ReadonlyArray<string>
}

/**
 * These files sit in one marked commit whose file list runs past one page of the
 * API, among unmarked commits and merges of main, so reading them also needs the
 * paging and the parent counts to be right. A fork's repository has no such PR,
 * so there a push to main fails this check.
 */
export const KNOWN_PULL: KnownPull = {
  squash: "a3807043600e5a3d2180c8c2ed3db62e68df12dc",
  pull: 948,
  services: [
    "services/11st.md",
    "services/banksalad.md",
    "services/bezier.md",
    "services/chzzk.md",
    "services/class101.md",
    "services/codeit.md",
    "services/gmarket.md",
    "services/gs-retail.md",
    "services/gs-shop.md",
    "services/kbstar.md",
    "services/kyobobook.md",
    "services/laftel.md",
    "services/lg-electronics.md",
    "services/line-design-system.md",
    "services/nol.md",
    "services/ridi.md",
    "services/samsung-one-ui.md",
    "services/seed-design.md",
    "services/socar.md",
    "services/teamsparta.md",
    "services/toss.md",
    "services/vapor-ui.md",
    "services/wanted.md",
    "services/yeogi.md",
    "services/zigbang.md",
  ],
}

export interface PullReadsResult {
  outcome: "passed" | "failed" | "skipped"
  /** What was read, what differed, or why nothing was read. */
  lines: Array<string>
}

/**
 * Whether `reads` finds `known`'s PR behind its squash commit and exempts
 * exactly its services files. Skipped when `reads` is null (see `githubReads`).
 */
export async function checkPullReads(
  reads: PullRequestReads | null,
  known: KnownPull
): Promise<PullReadsResult> {
  if (reads === null) {
    return { outcome: "skipped", lines: ["not a push run, so no PR is read."] }
  }
  const marks = await pullRequestMarks(known.squash, reads)
  if (!marks.ok) return { outcome: "failed", lines: [marks.reason] }
  if (marks.pull !== known.pull) {
    return {
      outcome: "failed",
      lines: [
        `commit ${known.squash} was read as PR #${marks.pull}, not PR #${known.pull}.`,
      ],
    }
  }
  const missing = known.services.filter((f) => !marks.files.has(f))
  // `test`, not `startsWith`: a response without the field these reads expect
  // puts undefined here, which has to be reported as a difference, not throw.
  const extra = [...marks.files].filter(
    (f) => /^services\//.test(f) && !known.services.includes(f)
  )
  if (missing.length > 0 || extra.length > 0) {
    return {
      outcome: "failed",
      lines: [
        ...missing.map(
          (f) => `not exempt, though PR #${known.pull} marks it: ${f}`
        ),
        ...extra.map(
          (f) => `exempt, though PR #${known.pull} does not mark it: ${f}`
        ),
      ],
    }
  }
  return {
    outcome: "passed",
    lines: [
      `read PR #${known.pull} behind commit ${known.squash}: all ${known.services.length} services files are exempt.`,
    ],
  }
}
