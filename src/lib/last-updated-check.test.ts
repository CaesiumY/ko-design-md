import { describe, expect, it } from "vitest"
import {
  changedEntries,
  changedOn,
  checkLastUpdated,
  exemptByPullMarks,
  isExempt,
  mergeMismatchNote,
  pullRequestMarks,
  settleExemptions,
} from "./last-updated-check"
import { githubReads } from "./github-pull-reads"
import { defined } from "./defined"
import type { ApiJson, FetchJson } from "./github-pull-reads"
import type { PullRequestMarks, PullRequestReads } from "./last-updated-check"

function doc(lastUpdated: string | null): string {
  const lu = lastUpdated === null ? "" : `last_updated: "${lastUpdated}"\n`
  return `---\nname: 데모\nslug: demo\n${lu}created_at: "2026-05-01"\n---\n\n본문이다.\n`
}

const FILE = "services/demo.md"

describe("checkLastUpdated", () => {
  it("accepts a date equal to the commit date", () => {
    const r = checkLastUpdated({
      file: FILE,
      raw: doc("2026-08-02"),
      baseRaw: doc("2026-07-29"),
      changedOn: "2026-08-02",
    })
    expect(r).toBeNull()
  })

  it("accepts an unchanged date when the edit lands the same day", () => {
    const r = checkLastUpdated({
      file: FILE,
      raw: doc("2026-08-02"),
      baseRaw: doc("2026-08-02"),
      changedOn: "2026-08-02",
    })
    expect(r).toBeNull()
  })

  it("flags a date older than the commit that changed the file", () => {
    const r = checkLastUpdated({
      file: FILE,
      raw: doc("2026-07-27"),
      baseRaw: doc("2026-07-27"),
      changedOn: "2026-07-29",
    })
    expect(r?.rule).toBe("stale-last-updated")
  })

  it("flags a bump that lands on the wrong day", () => {
    // A diff-based check sees a bump here and passes it.
    const r = checkLastUpdated({
      file: FILE,
      raw: doc("2026-07-27"),
      baseRaw: doc("2026-07-25"),
      changedOn: "2026-07-29",
    })
    expect(r?.rule).toBe("stale-last-updated")
  })

  it("flags a date that moves backwards even when it clears the commit date", () => {
    // RSS ordering and the Updated badge assume monotonicity.
    const r = checkLastUpdated({
      file: FILE,
      raw: doc("2026-08-01"),
      baseRaw: doc("2026-08-02"),
      changedOn: "2026-08-01",
    })
    expect(r?.rule).toBe("last-updated-regressed")
  })

  it("flags a date in the future", () => {
    // A mistyped year is a real ISO date, so validate:catalog passes it.
    const r = checkLastUpdated({
      file: FILE,
      raw: doc("2027-08-02"),
      baseRaw: doc("2026-08-01"),
      changedOn: "2026-08-02",
    })
    expect(r?.rule).toBe("future-last-updated")
  })

  describe("a date the base set, carried over unchanged", () => {
    // A stacked PR: the base edited the entry on 09-28 and bumped it, while the
    // PR's same-day work sits in a merge commit the script skips, so its own
    // commits read 09-27.
    it("does not call it future when the PR's own commits are older", () => {
      const r = checkLastUpdated({
        file: FILE,
        raw: doc("2026-09-28"),
        baseRaw: doc("2026-09-28"),
        changedOn: "2026-09-27",
      })
      expect(r).toBeNull()
    })

    it("does not call it future after retargeting to main either", () => {
      // `main..HEAD` still holds the stacked parent's pre-rebase commits, dated
      // before main's squash brought the same date in.
      const r = checkLastUpdated({
        file: FILE,
        raw: doc("2026-09-30"),
        baseRaw: doc("2026-09-30"),
        changedOn: "2026-09-26",
      })
      expect(r).toBeNull()
    })

    it("still calls it stale when the PR edits the entry later", () => {
      const r = checkLastUpdated({
        file: FILE,
        raw: doc("2026-09-28"),
        baseRaw: doc("2026-09-28"),
        changedOn: "2026-09-29",
      })
      expect(r?.rule).toBe("stale-last-updated")
    })

    it("stays quiet in the stacked case even with today known", () => {
      // The base's date is later than the PR's commits, never later than today.
      const r = checkLastUpdated({
        file: FILE,
        raw: doc("2026-09-28"),
        baseRaw: doc("2026-09-28"),
        changedOn: "2026-09-27",
        today: "2026-09-28",
      })
      expect(r).toBeNull()
    })

    it("stays quiet when a UTC runner's today lags the KST date by one day", () => {
      // A bump at 01:35 KST on 09-29, when a UTC runner still reads 09-28.
      const r = checkLastUpdated({
        file: FILE,
        raw: doc("2026-09-29"),
        baseRaw: doc("2026-09-29"),
        changedOn: "2026-09-27",
        today: "2026-09-28",
      })
      expect(r).toBeNull()
    })

    it("warns from two days past today — the slack is exactly one day", () => {
      // Widening the slack would keep every other case green.
      const r = checkLastUpdated({
        file: FILE,
        raw: doc("2026-09-30"),
        baseRaw: doc("2026-09-30"),
        changedOn: "2026-09-27",
        today: "2026-09-28",
      })
      expect(r?.rule).toBe("carried-future-last-updated")
      expect(r?.warn).toBe(true)
    })

    it("warns, without blocking, when the carried date is later than today", () => {
      // A future typo that entered through a Skip-Last-Updated sweep or a
      // direct push to main was never enforced. Blocking here would bring the
      // stacked false positive back, and lowering it is `last-updated-regressed`.
      const r = checkLastUpdated({
        file: FILE,
        raw: doc("2027-09-28"),
        baseRaw: doc("2027-09-28"),
        changedOn: "2026-09-27",
        today: "2026-09-28",
      })
      expect(r?.rule).toBe("carried-future-last-updated")
      expect(r?.warn).toBe(true)
      expect(r?.message).toContain("2027-09-28")
      // The only way out: lowering the value is `last-updated-regressed`, which
      // a trailer on that commit exempts. A warning with no usable fix strands
      // whoever reads it.
      expect(r?.message).toContain("Skip-Last-Updated:")
    })

    it("still catches a future date the PR itself writes", () => {
      // Moving the value is what makes it this change's date to answer for.
      const r = checkLastUpdated({
        file: FILE,
        raw: doc("2027-09-28"),
        baseRaw: doc("2026-09-28"),
        changedOn: "2026-09-28",
      })
      expect(r?.rule).toBe("future-last-updated")
    })
  })

  it("accepts a new file whose date matches the commit", () => {
    const r = checkLastUpdated({
      file: FILE,
      raw: doc("2026-08-02"),
      baseRaw: null,
      changedOn: "2026-08-02",
    })
    expect(r).toBeNull()
  })

  it("stays silent when last_updated is absent", () => {
    // `validate:catalog` already blocks on `missing-last-updated`. Reporting it
    // twice makes one fix look like two problems.
    const r = checkLastUpdated({
      file: FILE,
      raw: doc(null),
      baseRaw: doc("2026-07-29"),
      changedOn: "2026-08-02",
    })
    expect(r).toBeNull()
  })

  describe("the line as written", () => {
    /** The demo doc with `line` as its `last_updated` line. */
    const withLine = (line: string): string =>
      doc(null).replace("created_at:", `${line}\ncreated_at:`)
    const judge = (raw: string, baseRaw: string | null = null) =>
      checkLastUpdated({ file: FILE, raw, baseRaw, changedOn: "2026-08-02" })

    // YAML ends a value at ` #`, so `last_updated: 2026-01-01 # synced` is a
    // date to every other reader.
    it("reads a date that carries a trailing comment", () => {
      for (const line of [
        "last_updated: 2026-01-01 # synced",
        'last_updated: "2026-01-01" # synced',
        "last_updated: '2026-01-01'\t# synced",
        "last_updated: 2026-01-01 #",
      ]) {
        expect(judge(withLine(line))?.rule, line).toBe("stale-last-updated")
      }
    })

    it("reads a commented date on the base side too", () => {
      // Without it the base reads as absent and a lowered date goes unjudged.
      const r = judge(
        withLine("last_updated: 2026-08-02"),
        withLine("last_updated: 2026-08-10 # synced")
      )
      expect(r?.rule).toBe("last-updated-regressed")
    })

    it("stays silent when the `#` is part of the value, not a comment", () => {
      // Inside quotes, or with no space before it, YAML keeps the `#` in the
      // string — not a plain ISO date, so absent, as validate:catalog sees it.
      for (const line of [
        'last_updated: "2026-01-01 # synced"',
        "last_updated: 2026-01-01#synced",
      ]) {
        expect(judge(withLine(line)), line).toBeNull()
      }
    })

    it("fails, at the line, a frontmatter YAML cannot read rather than skipping it", () => {
      // A quote that never closes is a YAML error, not "no date".
      const raw = withLine('last_updated: "2026-08-02')
      const r = judge(raw)
      expect(r?.rule).toBe("unreadable-frontmatter")
      expect(r?.warn).toBeUndefined()
      expect(r?.message).toContain("could not be read as YAML")
      expect(r?.message).toMatch(/\bline \d+\b/)
    })

    it("fails a second date written through an alias key rather than judging the first", () => {
      // `? *k` names `last_updated` again: this check would read 2026-08-02
      // and pass while the site published 2026-01-01.
      const raw = withLine(
        "holder: &k last_updated\nlast_updated: 2026-08-02\n? *k\n: 2026-01-01"
      )
      const r = judge(raw)
      expect(r?.rule).toBe("unreadable-frontmatter")
      expect(r?.message).toContain("`last_updated`")
    })

    it("reads a CRLF checkout the same as LF, not as unreadable", () => {
      // Windows working trees can come out `w/crlf` (CLAUDE.md); the date is
      // still the date.
      const raw = withLine("last_updated: 2026-01-01 # synced").replace(
        /\n/g,
        "\r\n"
      )
      expect(judge(raw)?.rule).toBe("stale-last-updated")
    })

    it("judges the change even when the base side's frontmatter is broken", () => {
      // A broken past commit is not this change's to fix; the base just reads
      // as having no date.
      const r = judge(
        withLine("last_updated: 2026-01-01"),
        withLine('last_updated: "2026-08-10')
      )
      expect(r?.rule).toBe("stale-last-updated")
    })

    it("reads only the frontmatter, not a line in the body", () => {
      // A body example such as a template excerpt is not the entry's date.
      const raw = `${doc(null)}\n\`\`\`text\nlast_updated: 2026-01-01 # 예시\n\`\`\`\n`
      expect(judge(raw)).toBeNull()
    })
  })

  it("names the file and both dates so the fix needs no second lookup", () => {
    const r = checkLastUpdated({
      file: FILE,
      raw: doc("2026-07-27"),
      baseRaw: doc("2026-07-27"),
      changedOn: "2026-07-29",
    })
    expect(r?.message).toContain("2026-07-27")
    expect(r?.message).toContain("2026-07-29")
    expect(r?.file).toBe(FILE)
  })
})

describe("isExempt", () => {
  it("honours a trailer that carries a reason", () => {
    const msg = `chore: 가드레일 문구를 카탈로그 전반에 삽입

Skip-Last-Updated: 9개 항목에 같은 한 줄을 넣는 기계 편집
`
    expect(isExempt(msg)).toBe(true)
  })

  it("ignores prose that merely mentions the marker", () => {
    // A commit that explains the escape hatch must not exempt itself.
    const msg = `feat(ci): last_updated 게이트 추가

카탈로그 전반을 훑는 기계적 편집은 커밋 메시지의 트레일러로 면제한다.
`
    expect(isExempt(msg)).toBe(false)
  })

  it("ignores a trailer that does not start its line", () => {
    expect(isExempt("본문에서 Skip-Last-Updated: 를 설명한다.")).toBe(false)
  })

  it("requires a reason after the colon", () => {
    const msg = `chore: 스윕

Skip-Last-Updated:
`
    expect(isExempt(msg)).toBe(false)
  })
})

// Which files the gate judges, and the day each changed on, from what git
// reports. The merge preflight (`pnpm gates:premerge`) runs the gates once
// more with main merged in but not committed; main's incoming
// edits are then staged in the working tree without being this branch's.
describe("changedEntries", () => {
  const git = {
    base: "main",
    branch: ["services/b.md", "services/c.md"],
    uncommitted: ["services/a.md", "services/c.md"],
    untracked: ["services/new.md"],
    status: {
      "services/a.md": "M ",
      "services/b.md": "",
      "services/c.md": "M ",
      "services/new.md": "??",
    },
  }

  const WITHOUT_MERGE = [
    ["services/a.md", true],
    ["services/b.md", false],
    ["services/c.md", true],
    ["services/new.md", true],
  ]

  it("judges every file the branch, the working tree or a new file changed", () => {
    expect(
      changedEntries({ ...git, merging: null }).map((e) => [e.file, e.edited])
    ).toEqual(WITHOUT_MERGE)
  })

  it("judges a merge of any commit but the base as it judges no merge", () => {
    // Another branch merged in with --no-commit, or stopped on a conflict: a
    // file this branch changed to match that branch still has to be judged.
    expect(
      changedEntries({
        ...git,
        merging: {
          head: "sibling",
          differsFromMergeHead: ["services/b.md"],
        },
      }).map((e) => [e.file, e.edited])
    ).toEqual(WITHOUT_MERGE)
  })

  describe("with the base merged in but not committed", () => {
    // a.md came in from main unchanged; c.md merged cleanly, this branch's
    // edit and main's together; b.md is this branch's alone.
    const merging = {
      head: "main",
      differsFromMergeHead: ["services/b.md", "services/c.md"],
    }

    it("leaves out a file that matches what is being merged in", () => {
      expect(changedEntries({ ...git, merging }).map((e) => e.file)).toEqual([
        "services/b.md",
        "services/c.md",
        "services/new.md",
      ])
    })

    it("does not read a merge's own staged result as an edit made today", () => {
      const c = changedEntries({ ...git, merging }).find(
        (e) => e.file === "services/c.md"
      )
      expect(c?.edited).toBe(false)
    })

    it("reads only an edit left unstaged, or a conflict not yet resolved, as made today", () => {
      // Once added, a hand edit or a resolved conflict is `M ` like the
      // merge's own result, and is judged by the branch's commit date.
      for (const status of [" M", "MM", "UU", "AA"]) {
        const got = changedEntries({
          ...git,
          status: { ...git.status, "services/c.md": status },
          merging,
        }).find((e) => e.file === "services/c.md")
        expect([status, got?.edited]).toEqual([status, true])
      }
    })
  })
})

// `origin/main` can move between the preflight's merge and the gate (another
// worktree's fetch), so the gate may resolve a newer commit than the one merged.
describe("mergeMismatchNote", () => {
  const MERGED = "1111111"
  const MOVED = "2222222"
  // toss.md came in from main with the merge; this branch never touched it.
  const git = {
    base: MOVED,
    branch: [],
    uncommitted: ["services/toss.md"],
    untracked: [],
    status: { "services/toss.md": "M " },
    merging: { head: MERGED, differsFromMergeHead: [] },
  }

  it("is null with no merge staged, and when the merged commit is the base", () => {
    expect(mergeMismatchNote({ ...git, merging: null }, "origin/main")).toBe(
      null
    )
    expect(mergeMismatchNote({ ...git, base: MERGED }, MERGED)).toBe(null)
  })

  it("names both commits and both ways out when the merged commit is not the base", () => {
    const note = mergeMismatchNote(git, "origin/main")
    expect(note).toContain(`MERGE_HEAD ${MERGED}`)
    expect(note).toContain(`\`origin/main\` = ${MOVED}`)
    expect(note).toContain("pnpm gates:premerge")
    expect(note).toContain(`--base ${MERGED}`)
    expect(note).toContain("do not bump")
  })

  it("fires exactly when the merge is judged as no merge", () => {
    // Judged as no merge, main's incoming file reads as edited today; judged
    // as the preflight, it is left out. The note follows the first.
    expect(changedEntries(git)).toEqual([
      { file: "services/toss.md", edited: true },
    ])
    expect(mergeMismatchNote(git, "origin/main")).not.toBe(null)

    const pinned = { ...git, base: MERGED }
    expect(changedEntries(pinned)).toEqual([])
    expect(mergeMismatchNote(pinned, MERGED)).toBe(null)
  })
})

describe("changedOn", () => {
  it("is the latest commit's date for a file not edited since", () => {
    expect(
      changedOn({ edited: false, committed: "2026-11-05", today: "2026-11-08" })
    ).toBe("2026-11-05")
  })

  it("is today for a file edited since, or never committed", () => {
    expect(
      changedOn({ edited: true, committed: "2026-11-05", today: "2026-11-08" })
    ).toBe("2026-11-08")
    expect(
      changedOn({ edited: false, committed: null, today: "2026-11-08" })
    ).toBe("2026-11-08")
  })
})

describe("pullRequestMarks", () => {
  const SQUASH = "s0"
  const marked = "Fix logos\n\nSkip-Last-Updated: only the logo extension"
  const plain = "Tidy wording"

  function reads(
    over: Partial<PullRequestReads> & {
      commits?: Array<{ sha: string; message: string; parents?: number }>
      files?: Record<string, Array<string>>
    } = {}
  ): PullRequestReads {
    const commits = over.commits ?? []
    const files = over.files ?? {}
    return {
      pullsOf:
        over.pullsOf ??
        (() =>
          Promise.resolve([
            { number: 948, merged: true, mergeCommit: SQUASH },
          ])),
      commitsOf:
        over.commitsOf ??
        (() => Promise.resolve(commits.map((c) => ({ parents: 1, ...c })))),
      filesOf: over.filesOf ?? ((sha) => Promise.resolve(files[sha] ?? [])),
    }
  }

  it("exempts a file the PR's marked commit changed when the squash message lost the trailer", async () => {
    const r = await pullRequestMarks(
      SQUASH,
      reads({
        commits: [{ sha: "c1", message: marked }],
        files: { c1: ["services/a.md"] },
      })
    )
    expect(r).toEqual({
      ok: true,
      pull: 948,
      files: new Set(["services/a.md"]),
    })
  })

  it("exempts nothing when no PR commit carries the trailer either", async () => {
    const r = await pullRequestMarks(
      SQUASH,
      reads({
        commits: [{ sha: "c1", message: plain }],
        files: { c1: ["services/a.md"] },
      })
    )
    expect(r).toEqual({ ok: true, pull: 948, files: new Set() })
  })

  it("leaves out a file in the same PR that only an unmarked commit changed", async () => {
    const r = await pullRequestMarks(
      SQUASH,
      reads({
        commits: [
          { sha: "c1", message: marked },
          { sha: "c2", message: plain },
        ],
        files: { c1: ["services/a.md"], c2: ["services/b.md"] },
      })
    )
    expect(r).toEqual({
      ok: true,
      pull: 948,
      files: new Set(["services/a.md"]),
    })
  })

  it("leaves out a file that a marked and an unmarked commit both changed", async () => {
    const r = await pullRequestMarks(
      SQUASH,
      reads({
        commits: [
          { sha: "c1", message: marked },
          { sha: "c2", message: plain },
        ],
        files: { c1: ["services/a.md"], c2: ["services/a.md"] },
      })
    )
    expect(r).toEqual({ ok: true, pull: 948, files: new Set() })
  })

  it("does not count a merge of the base into the PR as an unmarked edit", async () => {
    const r = await pullRequestMarks(
      SQUASH,
      reads({
        commits: [
          { sha: "c1", message: marked },
          { sha: "m1", message: "Merge branch 'main'", parents: 2 },
        ],
        files: { c1: ["services/a.md"], m1: ["services/a.md"] },
      })
    )
    expect(r).toEqual({
      ok: true,
      pull: 948,
      files: new Set(["services/a.md"]),
    })
  })

  it("refuses when no merged PR made the commit, or more than one did", async () => {
    for (const pulls of [
      [],
      [{ number: 1, merged: false, mergeCommit: null }],
      [{ number: 1, merged: true, mergeCommit: "another-squash" }],
      [
        { number: 1, merged: true, mergeCommit: SQUASH },
        { number: 2, merged: true, mergeCommit: SQUASH },
      ],
    ]) {
      const r = await pullRequestMarks(
        SQUASH,
        reads({ pullsOf: () => Promise.resolve(pulls) })
      )
      expect(r.ok).toBe(false)
    }
  })

  it("refuses, naming the error, when the API cannot be read", async () => {
    const r = await pullRequestMarks(
      SQUASH,
      reads({ pullsOf: () => Promise.reject(new Error("HTTP 403")) })
    )
    expect(r).toEqual({
      ok: false,
      reason: expect.stringContaining("HTTP 403"),
    })
  })
})

describe("exemptByPullMarks", () => {
  const issue = (file: string) => ({ file })
  const marks =
    (files: Record<string, Array<string>>) =>
    (sha: string): Promise<PullRequestMarks> =>
      Promise.resolve(
        sha in files
          ? { ok: true, pull: 1, files: new Set(files[sha]) }
          : { ok: false, reason: "no PR" }
      )

  it("exempts a file every unmarked commit's PR marks", async () => {
    const r = await exemptByPullMarks(
      [{ issue: issue("services/a.md"), shas: ["s1", "m1"] }],
      new Set(["m1"]),
      marks({ s1: ["services/a.md"] })
    )
    expect(r).toEqual({ exempted: [issue("services/a.md")], failed: [] })
  })

  it("fails a file one unmarked commit's PR does not mark", async () => {
    const r = await exemptByPullMarks(
      [{ issue: issue("services/a.md"), shas: ["s1", "s2"] }],
      new Set(),
      marks({ s1: ["services/a.md"], s2: ["services/b.md"] })
    )
    expect(r).toEqual({ exempted: [], failed: [issue("services/a.md")] })
  })

  it("fails a file whose commit's PR was not read", async () => {
    const r = await exemptByPullMarks(
      [{ issue: issue("services/a.md"), shas: ["s1"] }],
      new Set(),
      marks({})
    )
    expect(r).toEqual({ exempted: [], failed: [issue("services/a.md")] })
  })

  it("fails every file when no PR can be read, as off a push to main", async () => {
    const r = await exemptByPullMarks(
      [{ issue: issue("services/a.md"), shas: ["s1"] }],
      new Set(),
      null
    )
    expect(r).toEqual({ exempted: [], failed: [issue("services/a.md")] })
  })
})

describe("settleExemptions, with GitHub stood in for (the push-to-main path)", () => {
  const PUSH = {
    GITHUB_EVENT_NAME: "push",
    GITHUB_REPOSITORY: "owner/repo",
    GITHUB_TOKEN: "t",
  }
  const SQUASH = "a380704"
  const MARKED = "Rename logos\n\nSkip-Last-Updated: only the logo extension"
  const finding = (file: string, shas = [SQUASH]) => ({
    issue: { file },
    shas,
    eligible: true,
  })

  /** GitHub for one squash merge and the commits of its PR, answering each path by page. */
  function github(
    commits: Array<{ sha: string; message: string; files: Array<string> }>,
    status = 200
  ): { fetchJson: FetchJson; paths: Array<string> } {
    const paths: Array<string> = []
    const routes: Record<string, (page: number) => ApiJson> = {
      [`/commits/${SQUASH}/pulls`]: () => [
        {
          number: 948,
          merged_at: "2026-12-12T00:00:00Z",
          merge_commit_sha: SQUASH,
        },
      ],
      "/pulls/948/commits": (page) =>
        page === 1
          ? commits.map((c) => ({
              sha: c.sha,
              commit: { message: c.message },
              parents: [{}],
            }))
          : [],
    }
    for (const c of commits) {
      routes[`/commits/${c.sha}`] = (page) => ({
        files: page === 1 ? c.files.map((filename) => ({ filename })) : [],
      })
    }
    const fetchJson: FetchJson = (url) => {
      const { pathname } = new URL(url)
      const path = pathname.replace("/repos/owner/repo", "")
      paths.push(path)
      const page = Number(new URL(url).searchParams.get("page") ?? "1")
      const route = defined(routes[path], `a route for ${path}`)
      return Promise.resolve({
        ok: status === 200,
        status,
        json: () => Promise.resolve(route(page)),
      })
    }
    return { fetchJson, paths }
  }

  it("exempts every file when the squash lost the trailer its PR's commits carried", async () => {
    const { fetchJson } = github([
      { sha: "c1", message: MARKED, files: ["services/a.md"] },
      { sha: "c2", message: MARKED, files: ["services/b.md"] },
    ])
    const lines: Array<string> = []
    const r = await settleExemptions(
      [finding("services/a.md"), finding("services/b.md")],
      new Set(),
      githubReads(PUSH, fetchJson),
      (line) => lines.push(line)
    )
    expect(r).toEqual({
      exempted: [{ file: "services/a.md" }, { file: "services/b.md" }],
      failed: [],
    })
    expect(lines).toEqual([
      `[last-updated] commit ${SQUASH} lacks the trailer; read PR #948's commits for it.`,
    ])
  })

  it("fails a file an unmarked commit of the same PR changed", async () => {
    const { fetchJson } = github([
      { sha: "c1", message: MARKED, files: ["services/a.md"] },
      { sha: "c2", message: "Tidy wording", files: ["services/b.md"] },
    ])
    const r = await settleExemptions(
      [finding("services/a.md"), finding("services/b.md")],
      new Set(),
      githubReads(PUSH, fetchJson),
      () => {}
    )
    expect(r).toEqual({
      exempted: [{ file: "services/a.md" }],
      failed: [{ file: "services/b.md" }],
    })
  })

  it("reads nothing and fails off a push, as on a PR run or a local run", async () => {
    const { fetchJson, paths } = github([
      { sha: "c1", message: MARKED, files: ["services/a.md"] },
    ])
    const lines: Array<string> = []
    const r = await settleExemptions(
      [finding("services/a.md")],
      new Set(),
      githubReads({ ...PUSH, GITHUB_EVENT_NAME: "pull_request" }, fetchJson),
      (line) => lines.push(line)
    )
    expect(r).toEqual({ exempted: [], failed: [{ file: "services/a.md" }] })
    expect(paths).toEqual([])
    expect(lines).toEqual([])
  })

  it("fails, saying why, when the token is missing or GitHub refuses", async () => {
    for (const [env, status, why] of [
      [{ ...PUSH, GITHUB_TOKEN: undefined }, 200, "GITHUB_TOKEN is not set"],
      [PUSH, 403, "HTTP 403"],
    ] as const) {
      const { fetchJson } = github(
        [{ sha: "c1", message: MARKED, files: ["services/a.md"] }],
        status
      )
      const lines: Array<string> = []
      const r = await settleExemptions(
        [finding("services/a.md")],
        new Set(),
        githubReads(env, fetchJson),
        (line) => lines.push(line)
      )
      expect(r).toEqual({ exempted: [], failed: [{ file: "services/a.md" }] })
      expect(lines).toEqual([
        expect.stringMatching(
          new RegExp(
            `^\\[last-updated\\] commit ${SQUASH} lacks the trailer, and its PR was not read: .*${why}`
          )
        ),
      ])
    }
  })

  it("reads the squash commit's PR once, however many files it touched", async () => {
    const files = ["services/a.md", "services/b.md", "services/c.md"]
    const { fetchJson, paths } = github([{ sha: "c1", message: MARKED, files }])
    const r = await settleExemptions(
      files.map((f) => finding(f)),
      new Set(),
      githubReads(PUSH, fetchJson),
      () => {}
    )
    expect(r.exempted).toHaveLength(3)
    expect(paths.filter((p) => p === `/commits/${SQUASH}/pulls`)).toHaveLength(
      1
    )
    expect(paths.filter((p) => p === "/pulls/948/commits")).toHaveLength(1)
  })

  it("makes no API call when the range's own trailers settle every finding", async () => {
    const { fetchJson, paths } = github([])
    const r = await settleExemptions(
      [
        finding("services/a.md", ["m1"]),
        { ...finding("services/b.md"), eligible: false },
      ],
      new Set(["m1"]),
      githubReads(PUSH, fetchJson),
      () => {}
    )
    expect(r).toEqual({
      exempted: [{ file: "services/a.md" }],
      failed: [{ file: "services/b.md" }],
    })
    expect(paths).toEqual([])
  })
})
