import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import {
  PREMERGE_USAGE,
  parsePremergeArgs,
  premergeVerdict,
  remoteCommit,
  runPremerge,
} from "./gates-premerge"
import type { PremergeIo } from "./gates-premerge"

const MAIN = { ref: "origin/main", branch: "main" }
const BASE = "b".repeat(40)
const HEAD = "a".repeat(40)
const NEWER = "c".repeat(40)

// The defaults are a clean branch behind its base, so a run with no `over` passes.
function harness(
  over: Partial<PremergeIo> = {},
  keepGoing = false,
  retry?: boolean
) {
  const calls: Array<string> = []
  const out: Array<string> = []
  let merging = false
  const io: PremergeIo = {
    status: () => [],
    mergeHead: () => (merging ? BASE : null),
    fetch: () => {
      calls.push("fetch")
      return true
    },
    resolve: (ref) => (ref === "HEAD" ? HEAD : BASE),
    localReview: () => ({ pull: 7, reviewed: HEAD, misplaced: false }),
    commitsSince: () => [],
    merge: (sha) => {
      calls.push(`merge ${sha}`)
      merging = true
      return true
    },
    conflicts: () => [],
    branchMerges: () => [],
    changes: () => [" src/a.ts | 2 +-", " 1 file changed"],
    abortMerge: () => {
      calls.push("abort")
      merging = false
      return true
    },
    lockfile: () => "lock",
    packagesOutside: () => null,
    install: () => {
      calls.push("install")
      return 0
    },
    gates: (args) => {
      calls.push(`gates ${args.join(" ")}`)
      return 0
    },
    lsRemote: (branch) => {
      calls.push(`ls-remote ${branch}`)
      return `${BASE}\trefs/heads/${branch}\n`
    },
    ...over,
  }
  const code = runPremerge({ base: MAIN, keepGoing, retry }, io, (line) =>
    out.push(line)
  )
  return { code, calls, out, text: out.join("\n") }
}

function linkedHarness(target: string) {
  // The merged lockfile while the merge is staged, the branch's before and after.
  const locks = ["lock", "lock-merged", "lock"]
  return harness({
    lockfile: () => locks.shift() ?? "lock",
    packagesOutside: () => target,
  })
}

describe("runPremerge", () => {
  it("fetches, merges the base, runs the gates, aborts, then asks the remote", () => {
    const { code, calls, text } = harness()
    expect(code).toBe(0)
    expect(calls).toEqual([
      "fetch",
      `merge ${BASE}`,
      `gates --base ${BASE}`,
      "abort",
      "ls-remote main",
    ])
    expect(text).toContain("머지해도 된다")
    expect(text).toContain(`--match-head-commit ${HEAD}`)
  })

  it("passes --keep-going on to the gates, and shows it in the line it prints", () => {
    const { code, calls, text } = harness({}, true)
    expect(code).toBe(0)
    expect(calls).toContain(`gates --base ${BASE} --keep-going`)
    expect(text).toContain(`▶ pnpm gates --base ${BASE} --keep-going`)
  })

  it("merges and checks against the commit the ref named once, though the ref moves", () => {
    // Another worktree fetches while the gates run: the ref now names a newer
    // commit. Nothing after the first lookup may read it again.
    let lookups = 0
    const { calls } = harness({
      resolve: (ref) => {
        if (ref === "HEAD") return HEAD
        lookups += 1
        return lookups === 1 ? BASE : NEWER
      },
    })
    expect(calls).toContain(`merge ${BASE}`)
    expect(calls).toContain(`gates --base ${BASE}`)
    expect(calls.join(" ")).not.toContain(NEWER)
  })

  it("refuses a tree with uncommitted or untracked files before touching anything", () => {
    const { code, calls, text } = harness({
      status: () => [" M src/a.ts", "?? services/new.md"],
    })
    expect(code).not.toBe(0)
    expect(calls).toEqual([])
    expect(text).toContain("services/new.md")
  })

  it("counts the files past the ones it lists, before the run and after it", () => {
    const many = Array.from({ length: 13 }, (_, i) => `?? file-${i}.txt`)
    const before = harness({ status: () => many })
    expect(before.text).toContain("file-9.txt")
    expect(before.text).not.toContain("file-10.txt")
    expect(before.text).toContain("그 밖에 3개")

    let aborted = false
    const after = harness({
      abortMerge: () => {
        aborted = true
        return true
      },
      status: () => (aborted ? many : []),
    })
    expect(after.code).not.toBe(0)
    expect(after.text).toContain("검사가 남긴 것")
    expect(after.text).toContain("file-9.txt")
    expect(after.text).not.toContain("file-10.txt")
    expect(after.text).toContain("그 밖에 3개")
  })

  it("fails when the lockfile is not the one it started with, though git is clean", () => {
    let aborted = false
    const { code, text } = harness({
      abortMerge: () => {
        aborted = true
        return true
      },
      lockfile: () => (aborted ? "lock-other" : "lock"),
    })
    expect(code).not.toBe(0)
    expect(text).toContain("pnpm-lock.yaml 이 달라져 있다")
    expect(text).not.toContain("머지해도 된다")
  })

  it("refuses to start on top of a merge already under way, and says how to drop it", () => {
    const { code, calls, text } = harness({ mergeHead: () => BASE })
    expect(code).not.toBe(0)
    expect(calls).toEqual([])
    expect(text).toContain("git merge --abort")
  })

  it("stops when the fetch fails, so a stale base is never checked", () => {
    const { code, calls } = harness({ fetch: () => false })
    expect(code).not.toBe(0)
    expect(calls).toEqual([])
  })

  it("stops when the base does not resolve to a commit", () => {
    const { code, calls, text } = harness({
      resolve: (ref) => (ref === "HEAD" ? HEAD : null),
    })
    expect(code).not.toBe(0)
    expect(calls).toEqual(["fetch"])
    expect(text).toContain("origin/main")
  })

  describe("when the local review does not cover the PR's head", () => {
    const OLD = "d".repeat(40)

    it("stops before the merge and names the commits after the reviewed one", () => {
      const { code, calls, text } = harness({
        localReview: () => ({ pull: 7, reviewed: OLD, misplaced: false }),
        commitsSince: (since, head) =>
          since === OLD && head === HEAD ? ["aaaaaaa fix: 지적 반영"] : null,
      })
      expect(code).toBe(1)
      expect(calls).toEqual(["fetch"])
      expect(text).toContain(`git diff ${OLD}...${HEAD}`)
      expect(text).toContain("aaaaaaa fix: 지적 반영")
      expect(text).toContain(`Local-Review: ${HEAD}`)
      expect(text).not.toContain("머지해도 된다")
    })

    it("asks for the whole PR when there is no record", () => {
      const { code, calls, text } = harness({
        localReview: () => ({ pull: 7, reviewed: null, misplaced: false }),
      })
      expect(code).toBe(1)
      expect(calls).toEqual(["fetch"])
      expect(text).toContain("PR #7 에 로컬 리뷰 기록이 없다")
      expect(text).toContain(`git diff ${BASE}...${HEAD}`)
      expect(text).toContain(`Local-Review: ${HEAD}`)
    })

    it("asks for the whole PR when the reviewed commit left the branch", () => {
      const { code, text } = harness({
        localReview: () => ({ pull: 7, reviewed: OLD, misplaced: false }),
        commitsSince: () => null,
      })
      expect(code).toBe(1)
      expect(text).toContain(`(${OLD})이 이 브랜치에 없다`)
      expect(text).toContain(`git diff ${BASE}...${HEAD}`)
    })

    it("still stops, and says the record is out of place, when it is not on the first line", () => {
      for (const reviewed of [null, OLD]) {
        const { code, calls, text } = harness({
          localReview: () => ({ pull: 7, reviewed, misplaced: true }),
        })
        expect(code).toBe(1)
        expect(calls).toEqual(["fetch"])
        expect(text).toContain("첫 줄이 아니라")
        expect(text).toContain("리뷰를 마쳤으면 첫 줄에 적은 새 댓글을 달")
        expect(text).toContain(`Local-Review: ${HEAD}`)
      }
      const { text } = harness({
        localReview: () => ({ pull: 7, reviewed: null, misplaced: false }),
      })
      expect(text).not.toContain("첫 줄이 아니라")
    })

    it("stops when no open PR has the commit, or GitHub cannot be read", () => {
      const none = harness({ localReview: () => null })
      expect(none.code).toBe(1)
      expect(none.calls).toEqual(["fetch"])
      expect(none.text).toContain("main 에 합치는 열린 PR 이 없다")

      const unread = harness({
        localReview: () => {
          throw new Error("HTTP 403")
        },
      })
      expect(unread.code).toBe(1)
      expect(unread.calls).toEqual(["fetch"])
      expect(unread.text).toContain("HTTP 403")
      // GitHub answers an unpushed commit with an error, so this says to push.
      expect(unread.text).toContain("push 하고 PR 을 연 뒤")
    })
  })

  it("on a conflict names the files, aborts, and runs no gates", () => {
    const calls: Array<string> = []
    let merging = false
    const { code, text } = harness({
      mergeHead: () => (merging ? BASE : null),
      merge: () => {
        merging = true
        return false
      },
      conflicts: () => ["services/toss.md", "pnpm-lock.yaml"],
      abortMerge: () => {
        calls.push("abort")
        merging = false
        return true
      },
      gates: () => {
        calls.push("gates")
        return 0
      },
    })
    expect(code).not.toBe(0)
    expect(calls).toEqual(["abort"])
    expect(text).toContain("services/toss.md")
    expect(text).toContain("pnpm-lock.yaml")
    expect(text).toContain("rebase 해 충돌을 푼 뒤 다시 돌려라")
    expect(text).not.toContain("머지해도 된다")
  })

  it("lists the files the PR changes right before the merge command, only on a pass", () => {
    const { out } = harness()
    const command = out.findIndex((line) => line.includes("gh pr merge"))
    expect(out.slice(command - 2, command)).toEqual([
      "  src/a.ts | 2 +-",
      "  1 file changed",
    ])
    expect(harness({ gates: () => 1 }).text).not.toContain("src/a.ts")
  })

  it("reads those files from the merged tree, against the commit it merged", () => {
    let merging = false
    const asked: Array<string> = []
    harness({
      merge: () => (merging = true),
      mergeHead: () => (merging ? BASE : null),
      abortMerge: () => {
        merging = false
        return true
      },
      changes: (base) => {
        asked.push(`${base} ${merging}`)
        return []
      },
    })
    expect(asked).toEqual([`${BASE} true`])
  })

  it("says so when the PR changes nothing, or its files cannot be read", () => {
    const none = harness({ changes: () => [] })
    expect(none.code).toBe(0)
    expect(none.text).toContain("바꾸는 파일이 없다")
    const unread = harness({ changes: () => null })
    expect(unread.code).toBe(0)
    expect(unread.text).toContain("파일 목록을 읽지 못했다")
  })

  it("warns of a merge commit that dropped changes, and keeps the exit code", () => {
    const dropped = {
      sha: NEWER,
      remerged: { differs: ["src/b.ts"], conflicts: [] },
    }
    for (const gates of [0, 3]) {
      const asked: Array<string> = []
      const { code, text } = harness({
        gates: () => gates,
        branchMerges: (since, head) => {
          asked.push(`${since}..${head}`)
          return [dropped]
        },
      })
      expect(code).toBe(gates)
      expect(asked).toEqual([`${BASE}..${HEAD}`])
      expect(text).toContain(`경고: 머지 커밋 ${NEWER}`)
      expect(text).toContain("  src/b.ts")
    }
    expect(harness().text).not.toContain("경고")
  })

  it("does not abort a merge git refused to start", () => {
    // Exit nonzero with no MERGE_HEAD: there is nothing to abort, and
    // `git merge --abort` would itself fail.
    const { code, calls, text } = harness({
      mergeHead: () => null,
      merge: () => false,
    })
    expect(code).not.toBe(0)
    expect(calls).not.toContain("abort")
    expect(text).not.toContain("되돌렸다")
  })

  it("checks without a merge, and without an abort, when HEAD already holds the base", () => {
    // `git merge` exits 0 with "Already up to date" and stages nothing.
    const { code, calls, text } = harness({
      mergeHead: () => null,
      merge: () => true,
    })
    expect(code).toBe(0)
    expect(calls).toEqual(["fetch", `gates --base ${BASE}`, "ls-remote main"])
    expect(text).toContain("이미 들어 있어")
  })

  it("aborts after failing gates, returns their code, and does not say to merge", () => {
    const { code, calls, text } = harness({ gates: () => 3 })
    expect(code).toBe(3)
    expect(calls).toContain("abort")
    expect(text).not.toContain("머지해도 된다")
    expect(text).not.toContain("--match-head-commit")
    expect(text).toContain("git merge --abort")
  })

  it("treats gates with no exit code as a failure", () => {
    const { code, text } = harness({ gates: () => null })
    expect(code).not.toBe(0)
    expect(text).not.toContain("머지해도 된다")
  })

  it("aborts even when the gates throw", () => {
    const calls: Array<string> = []
    let merging = false
    expect(() =>
      harness({
        mergeHead: () => (merging ? BASE : null),
        merge: () => {
          merging = true
          return true
        },
        abortMerge: () => {
          calls.push("abort")
          merging = false
          return true
        },
        gates: () => {
          throw new Error("spawn failed")
        },
      })
    ).toThrow("spawn failed")
    expect(calls).toEqual(["abort"])
  })

  describe("when the merge changes pnpm-lock.yaml", () => {
    // The lockfile reads differently only while the merge is staged.
    function lockHarness(over: Partial<PremergeIo> = {}) {
      const calls: Array<string> = []
      let merging = false
      const result = harness({
        mergeHead: () => (merging ? BASE : null),
        merge: () => {
          merging = true
          return true
        },
        abortMerge: () => {
          calls.push("abort")
          merging = false
          return true
        },
        lockfile: () => (merging ? "lock-merged" : "lock"),
        install: () => {
          calls.push("install")
          return 0
        },
        gates: () => {
          calls.push("gates")
          return 0
        },
        ...over,
      })
      return { ...result, calls }
    }

    it("installs before the gates and again after the abort", () => {
      const { code, calls } = lockHarness()
      expect(code).toBe(0)
      expect(calls).toEqual(["install", "gates", "abort", "install"])
    })

    it("turns pnpm's purge question off in both installs, and shows the command", () => {
      const asked: Array<string> = []
      const { text } = lockHarness({
        install: (args) => {
          asked.push(args.join(" "))
          return 0
        },
      })
      const quiet = "--frozen-lockfile --config.confirmModulesPurge=false"
      expect(asked).toEqual([quiet, quiet])
      expect(text.split(`▶ pnpm install ${quiet}`)).toHaveLength(3)
    })

    it("puts the packages back after failing gates too", () => {
      const calls: Array<string> = []
      const { code } = lockHarness({
        install: () => {
          calls.push("install")
          return 0
        },
        gates: () => {
          calls.push("gates")
          return 1
        },
      })
      expect(code).toBe(1)
      expect(calls).toEqual(["install", "gates", "install"])
    })

    it("skips the gates when the merged lockfile does not install, and still restores", () => {
      const calls: Array<string> = []
      let installs = 0
      const { code, text } = lockHarness({
        install: () => {
          installs += 1
          calls.push("install")
          return installs === 1 ? 1 : 0
        },
        gates: () => {
          calls.push("gates")
          return 0
        },
      })
      expect(code).toBe(1)
      expect(calls).toEqual(["install", "install"])
      expect(text).not.toContain("머지해도 된다")
    })

    it("fails when the packages cannot be put back, though the gates passed", () => {
      let installs = 0
      const { code, text } = lockHarness({
        install: () => {
          installs += 1
          return installs === 1 ? 0 : 1
        },
      })
      expect(code).not.toBe(0)
      expect(text).toContain("pnpm install --frozen-lockfile")
      expect(text).not.toContain("머지해도 된다")
    })
  })

  describe("when node_modules links outside the working tree", () => {
    const OTHER = "/other/checkout/node_modules"

    it("never installs into it, undoes the merge, and says why and how to fix it", () => {
      const { code, calls, text } = linkedHarness(OTHER)
      expect(code).toBe(1)
      expect(calls).toEqual([
        "fetch",
        `merge ${BASE}`,
        "abort",
        "ls-remote main",
      ])
      expect(text).toContain(OTHER)
      expect(text).toContain("링크만 지우고")
      expect(text).toContain("`pnpm install --frozen-lockfile`")
      expect(text).not.toContain("머지해도 된다")
    })

    it("still runs the gates when the lockfile did not change, since nothing installs", () => {
      const { code, calls } = harness({ packagesOutside: () => OTHER })
      expect(code).toBe(0)
      expect(calls).toContain(`gates --base ${BASE}`)
      expect(calls).not.toContain("install")
    })
  })

  it("does not install when the lockfile is the same after the merge", () => {
    const { calls } = harness()
    expect(calls).not.toContain("install")
  })

  it("fails when the abort fails, and says the merge is still staged", () => {
    const { code, text } = harness({ abortMerge: () => false })
    expect(code).not.toBe(0)
    expect(text).toContain("합친 상태가 남아")
    expect(text).not.toContain("머지해도 된다")
  })

  it("fails when the gates left files behind, and lists them", () => {
    let aborted = false
    const { code, text } = harness({
      abortMerge: () => {
        aborted = true
        return true
      },
      status: () => (aborted ? ["?? leftover.json"] : []),
    })
    expect(code).not.toBe(0)
    expect(text).toContain("leftover.json")
    expect(text).not.toContain("머지해도 된다")
  })

  it("fails and says to run again when the remote base moved during the run", () => {
    const { code, text } = harness({
      lsRemote: () => `${NEWER}\trefs/heads/main\n`,
    })
    expect(code).not.toBe(0)
    expect(text).toContain(`${BASE}, 지금 원격은 ${NEWER}.`)
    expect(text).toContain("다시 돌려라")
    expect(text).not.toContain("머지해도 된다")
    expect(text).not.toContain("--match-head-commit")
  })

  describe("with --retry", () => {
    const sha = (n: number) => `${n}`.repeat(40)

    // The remote moves on to the next commit during each of the first `moves`
    // runs: run n checks sha(n), and a run that sees a move finds sha(n + 1).
    function movingHarness(
      moves: number,
      over: Partial<PremergeIo> = {},
      retry = true
    ) {
      let fetched = 0
      return harness(
        {
          resolve: (ref) => {
            if (ref === "HEAD") return HEAD
            fetched += 1
            return sha(fetched)
          },
          lsRemote: () =>
            `${sha(Math.min(fetched, moves) + 1)}\trefs/heads/main\n`,
          ...over,
        },
        false,
        retry
      )
    }
    const gateRuns = (calls: Array<string>) =>
      calls.filter((call) => call.startsWith("gates "))

    it("starts over on the new base when only the base moved, and passes", () => {
      const reviews: Array<string> = []
      const { code, calls, out, text } = movingHarness(1, {
        localReview: (head) => {
          reviews.push(head)
          return { pull: 7, reviewed: HEAD, misplaced: false }
        },
      })
      expect(code).toBe(0)
      expect(calls).toEqual([
        "fetch",
        `merge ${sha(1)}`,
        `gates --base ${sha(1)}`,
        "abort",
        "fetch",
        `merge ${sha(2)}`,
        `gates --base ${sha(2)}`,
        "abort",
      ])
      expect(reviews).toEqual([HEAD, HEAD])
      const again = out.filter((line) => line.includes("다시 검사한다"))
      expect(again).toHaveLength(1)
      expect(again[0]).toContain("2번째")
      expect(again[0]).toContain(sha(2))
      expect(text.split("머지해도 된다")).toHaveLength(2)
      expect(text.split("--match-head-commit")).toHaveLength(2)
    })

    it("runs once without the option, and says nothing of another run", () => {
      const { code, calls, text } = movingHarness(1, {}, false)
      expect(code).toBe(1)
      expect(calls).toEqual([
        "fetch",
        `merge ${sha(1)}`,
        `gates --base ${sha(1)}`,
        "abort",
      ])
      expect(text).toContain("이 결과는 낡았으니")
      expect(text).not.toContain("다시 검사한다")
    })

    it("gives up after five runs, with the words and code of a run without it", () => {
      const { code, calls, out, text } = movingHarness(9)
      expect(code).toBe(1)
      expect(gateRuns(calls)).toEqual(
        [1, 2, 3, 4, 5].map((n) => `gates --base ${sha(n)}`)
      )
      const once = harness({
        resolve: (ref) => (ref === "HEAD" ? HEAD : sha(5)),
        lsRemote: () => `${sha(6)}\trefs/heads/main\n`,
      })
      expect(once.code).toBe(1)
      expect(out.at(-1)).toContain("다시 돌려라")
      expect(out.at(-1)).toBe(once.out.at(-1))
      expect(text).not.toContain("머지해도 된다")
    })

    it("runs once when anything but the base stopped it, though the base moved too", () => {
      let aborted = false
      let conflicted = false
      const stops: Record<string, Partial<PremergeIo>> = {
        "failing gates": { gates: () => 3 },
        "a conflict": {
          merge: () => {
            conflicted = true
            return false
          },
          mergeHead: () => (conflicted ? sha(1) : null),
          conflicts: () => ["a.ts"],
          abortMerge: () => {
            conflicted = false
            return true
          },
        },
        "no review record": {
          localReview: () => ({ pull: 7, reviewed: null, misplaced: false }),
        },
        "an abort that failed": { abortMerge: () => false },
        "files left behind": {
          abortMerge: () => (aborted = true),
          status: () => (aborted ? ["?? leftover.json"] : []),
        },
        "a remote that cannot be asked": { lsRemote: () => null },
        "a remote without the branch": { lsRemote: () => "" },
      }
      for (const [name, over] of Object.entries(stops)) {
        const { code, calls, text } = movingHarness(9, over)
        expect(code, name).not.toBe(0)
        expect(calls.filter((call) => call === "fetch")).toHaveLength(1)
        expect(text, name).not.toContain("다시 검사한다")
      }
    })

    it("fails when the fetch of a later run fails", () => {
      const fetches = [true, false]
      const { code, calls, text } = movingHarness(9, {
        fetch: () => fetches.shift() ?? true,
      })
      expect(code).toBe(1)
      expect(gateRuns(calls)).toHaveLength(1)
      expect(fetches).toEqual([])
      expect(text).toContain("`git fetch origin` 이 실패해")
      expect(text).not.toContain("머지해도 된다")
    })
  })

  it("fails when the remote cannot be asked, or no longer has the branch", () => {
    for (const lsRemote of [() => null, () => ""]) {
      const { code, text } = harness({ lsRemote })
      expect(code).not.toBe(0)
      expect(text).toContain(
        `확인하지 못했다. \`git ls-remote origin refs/heads/main\` 가 ${BASE} 인지`
      )
      expect(text).not.toContain("머지해도 된다")
    }
  })

  it("keeps a space where a message is joined from two strings", () => {
    // A sentence end or a comma run straight into the next word is a string
    // literal that lost its trailing space.
    let aborted = false
    const leftover = {
      abortMerge: () => {
        aborted = true
        return true
      },
      status: () => (aborted ? ["?? leftover.json"] : []),
    }
    const outputs = [
      harness(),
      harness({ status: () => [" M a.ts"] }),
      harness({ mergeHead: () => BASE }),
      harness({ fetch: () => false }),
      harness({ resolve: (ref) => (ref === "HEAD" ? HEAD : null) }),
      harness({ mergeHead: () => null, merge: () => false }),
      harness({ mergeHead: () => null, merge: () => true }),
      harness({ gates: () => 1 }),
      harness({ gates: () => 1, lsRemote: () => `${NEWER}\trefs/heads/main` }),
      harness({ abortMerge: () => false }),
      harness(leftover),
      harness({ lsRemote: () => `${NEWER}\trefs/heads/main` }),
      harness({ lsRemote: () => `${NEWER}\trefs/heads/main` }, false, true),
      harness({ lsRemote: () => null }),
      harness({ changes: () => [] }),
      harness({ changes: () => null }),
      linkedHarness("/other/node_modules"),
      harness({ branchMerges: () => null }),
      harness({
        branchMerges: () => [
          { sha: NEWER, remerged: { differs: ["a.ts"], conflicts: [] } },
          { sha: HEAD, remerged: null },
        ],
      }),
      harness({ localReview: () => null }),
      harness({
        localReview: () => {
          throw new Error("HTTP 403")
        },
      }),
      harness({
        localReview: () => ({ pull: 7, reviewed: null, misplaced: false }),
      }),
      harness({
        localReview: () => ({ pull: 7, reviewed: NEWER, misplaced: false }),
      }),
      harness({
        localReview: () => ({ pull: 7, reviewed: null, misplaced: true }),
      }),
      harness({
        localReview: () => ({ pull: 7, reviewed: NEWER, misplaced: false }),
        commitsSince: () => null,
      }),
    ]
    for (const { out } of outputs) {
      for (const line of out) {
        expect(line).not.toMatch(/[.,:][가-힣`]/u)
      }
    }
  })
})

describe("premergeVerdict", () => {
  const passed = {
    base: MAIN,
    tested: BASE,
    head: HEAD,
    gates: 0,
    restored: true,
    remote: BASE,
    changes: [],
  }

  it("exits 0 only when the gates passed, the tree is back and the remote matches", () => {
    expect(premergeVerdict(passed).code).toBe(0)
    for (const other of [
      { gates: 1 },
      { gates: null },
      { restored: false },
      { remote: null },
      { remote: NEWER },
    ]) {
      const verdict = premergeVerdict({ ...passed, ...other })
      expect(verdict.code, JSON.stringify(other)).not.toBe(0)
      expect(verdict.lines.join("\n")).not.toContain("--match-head-commit")
    }
  })

  it("keeps the gates' own exit code when they failed", () => {
    expect(premergeVerdict({ ...passed, gates: 2 }).code).toBe(2)
  })

  it("adds that the base moved to a gates failure, since the failure may be stale", () => {
    const text = premergeVerdict({
      ...passed,
      gates: 1,
      remote: NEWER,
    }).lines.join("\n")
    expect(text).toContain("기준이 움직였다")
    expect(text).toContain(NEWER)
  })
})

describe("remoteCommit", () => {
  it("reads the commit of exactly the branch asked for", () => {
    const output = [
      `${NEWER}\trefs/heads/main-old`,
      `${BASE}\trefs/heads/main`,
      "",
    ].join("\n")
    expect(remoteCommit(output, "main")).toBe(BASE)
  })

  it("reads CRLF output the same", () => {
    expect(remoteCommit(`${BASE}\trefs/heads/main\r\n`, "main")).toBe(BASE)
  })

  it("is null when the branch is not listed or the line holds no commit", () => {
    for (const output of [
      "",
      `${BASE}\trefs/heads/other\n`,
      `${BASE}\trefs/tags/main\n`,
      "warning: something\trefs/heads/main\n",
    ]) {
      expect(remoteCommit(output, "main"), output).toBeNull()
    }
  })
})

describe("parsePremergeArgs", () => {
  it("checks against origin/main with no arguments", () => {
    expect(parsePremergeArgs([])).toEqual({ base: MAIN, keepGoing: false })
  })

  it("takes another branch on origin with --base", () => {
    expect(parsePremergeArgs(["--base", "origin/claude/some-branch"])).toEqual({
      base: { ref: "origin/claude/some-branch", branch: "claude/some-branch" },
      keepGoing: false,
    })
  })

  it("takes --keep-going for the gates, before or after --base", () => {
    expect(parsePremergeArgs(["--keep-going"])).toEqual({
      base: MAIN,
      keepGoing: true,
    })
    for (const argv of [
      ["--keep-going", "--base", "origin/x"],
      ["--base", "origin/x", "--keep-going"],
    ]) {
      expect(parsePremergeArgs(argv), argv.join(" ")).toEqual({
        base: { ref: "origin/x", branch: "x" },
        keepGoing: true,
      })
    }
    expect(PREMERGE_USAGE.join("\n")).toContain("[--keep-going]")
  })

  it("takes --retry in any order with the other options", () => {
    expect(parsePremergeArgs(["--retry"])).toEqual({
      base: MAIN,
      keepGoing: false,
      retry: true,
    })
    for (const argv of [
      ["--retry", "--base", "origin/x", "--keep-going"],
      ["--keep-going", "--retry", "--base", "origin/x"],
      ["--base", "origin/x", "--keep-going", "--retry"],
    ]) {
      expect(parsePremergeArgs(argv), argv.join(" ")).toEqual({
        base: { ref: "origin/x", branch: "x" },
        keepGoing: true,
        retry: true,
      })
    }
    expect(PREMERGE_USAGE.join("\n")).toContain("[--retry]")
  })

  it("refuses a base the remote cannot be asked about, and anything the shell could misread", () => {
    for (const argv of [
      ["--base"],
      ["--base", ""],
      ["--base", "main"],
      ["--base", "HEAD~1"],
      ["--base", BASE],
      ["--base", "upstream/main"],
      ["--base", "origin/"],
      ["--base", "origin/-x"],
      ["--base", "origin/.x"],
      ["--base", "origin/x;echo"],
      ["--base", "origin/a b"],
      ["--base", "origin/main", "--extra"],
      ["--nope"],
      ["--keep-going", "--keep-going"],
      ["--base", "origin/a", "--base", "origin/b"],
      ["--base", "--keep-going"],
      ["--retry", "--retry"],
      ["--retry", "3"],
      ["--retry=3"],
      ["--base", "--retry"],
    ]) {
      expect(parsePremergeArgs(argv), argv.join(" ")).toBeNull()
    }
  })

  // Git allows these names. The command takes a narrower set on purpose, so the
  // refusal has to say which, or it reads as a typo in a valid branch name.
  it("refuses branch names outside its ASCII subset, and the usage says what the subset is", () => {
    for (const ref of [
      "origin/feat/토스-보정",
      "origin/fix+docs",
      "origin/a@b",
    ]) {
      expect(parsePremergeArgs(["--base", ref]), ref).toBeNull()
    }
    const usage = PREMERGE_USAGE.join("\n")
    expect(usage).toContain("--base origin/<branch>")
    expect(usage).toContain("ASCII letters, digits")
    for (const allowed of ['"_"', '"."', '"/"', '"-"']) {
      expect(usage, allowed).toContain(allowed)
    }
  })

  it("takes every character the usage names", () => {
    expect(parsePremergeArgs(["--base", "origin/_a/B-1.x_y"])?.base).toEqual({
      ref: "origin/_a/B-1.x_y",
      branch: "_a/B-1.x_y",
    })
  })
})

describe("pnpm gates:premerge (wiring)", () => {
  const pkg = JSON.parse(
    readFileSync(join(process.cwd(), "package.json"), "utf8")
  ) as { scripts: Record<string, string> }

  it("is wired to scripts/gates-premerge.ts", () => {
    expect(pkg.scripts["gates:premerge"]).toBe("tsx scripts/gates-premerge.ts")
  })
})
