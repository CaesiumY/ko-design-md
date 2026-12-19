import { describe, expect, it } from "vitest"
import { checkBaseMerged, parseRebaselineArgs } from "./rebaseline-base"
import type { BaseCheckIo } from "./rebaseline-base"

const MAIN = { ref: "origin/main", branch: "main" }
const BASE = "b".repeat(40)

/** A git whose fetch works, whose remote `main` is BASE, and whose HEAD holds it. */
function git(over: Partial<BaseCheckIo> = {}): BaseCheckIo {
  return {
    fetch: () => true,
    lsRemote: (branch) =>
      branch === "main" ? `${BASE}\trefs/heads/main\n` : "",
    contains: () => true,
    ...over,
  }
}

describe("checkBaseMerged", () => {
  it("stops, saying to merge the base and use the CI run of that push, when HEAD lacks it", () => {
    const got = checkBaseMerged(MAIN, git({ contains: () => false }))
    expect(got.ok).toBe(false)
    if (got.ok) return
    expect(got.code).toBe(2)
    const text = got.lines.join("\n")
    expect(text).toContain("Nothing written")
    expect(text).toContain("origin/main")
    expect(text).toContain(BASE)
    // The commit, not origin/main: a single-branch checkout's fetch by name
    // leaves no origin/main to merge, or an old one.
    expect(text).toContain(`git merge ${BASE}`)
    expect(text).toMatch(/push/)
    expect(text).toMatch(/--base origin\/<branch>/)
  })

  it("stops without asking HEAD when the fetch fails, since the pinned commit may not be local", () => {
    const asked: Array<string> = []
    const got = checkBaseMerged(
      MAIN,
      git({
        fetch: () => false,
        contains: (sha) => {
          asked.push(sha)
          return true
        },
      })
    )
    expect(got.ok).toBe(false)
    if (got.ok) return
    expect(got.code).toBe(1)
    expect(got.lines.join("\n")).toMatch(/Nothing written.*fetch/s)
    expect(asked).toEqual([])
  })

  it("stops when origin has no such branch, whatever a stale origin/<branch> ref still names", () => {
    const asked: Array<string> = []
    const stacked = { ref: "origin/gone", branch: "gone" }
    const got = checkBaseMerged(
      stacked,
      git({
        contains: (sha) => {
          asked.push(sha)
          return true
        },
      })
    )
    expect(got.ok).toBe(false)
    if (got.ok) return
    expect(got.code).toBe(2)
    expect(got.lines.join("\n")).toMatch(/Nothing written.*origin\/gone/s)
    expect(asked).toEqual([])
  })

  it("stops when origin cannot be asked for the base branch", () => {
    const got = checkBaseMerged(MAIN, git({ lsRemote: () => null }))
    expect(got.ok).toBe(false)
    if (got.ok) return
    expect(got.code).toBe(1)
    expect(got.lines.join("\n")).toMatch(/Nothing written.*ls-remote/s)
  })

  it("stops when git cannot answer whether HEAD holds the base", () => {
    const got = checkBaseMerged(MAIN, git({ contains: () => null }))
    expect(got.ok).toBe(false)
    if (got.ok) return
    expect(got.code).toBe(1)
    expect(got.lines.join("\n")).toMatch(/Nothing written.*merge-base/s)
  })

  it("lets the rewrite go on when HEAD holds the commit origin reports for the base", () => {
    const asked: Array<string> = []
    const got = checkBaseMerged(
      MAIN,
      git({
        contains: (sha) => {
          asked.push(sha)
          return true
        },
      })
    )
    expect(got).toEqual({ ok: true, sha: BASE })
    expect(asked).toEqual([BASE])
  })
})

describe("parseRebaselineArgs", () => {
  const RUN = "48130168946"

  it("checks against origin/main when no --base is given", () => {
    expect(parseRebaselineArgs([RUN])).toEqual({ run: RUN, base: MAIN })
  })

  it("takes --base origin/<branch> for a branch stacked on another, with --from", () => {
    expect(
      parseRebaselineArgs(["--base", "origin/feat/x", RUN, "--from", "dir"])
    ).toEqual({
      run: RUN,
      from: "dir",
      base: { ref: "origin/feat/x", branch: "feat/x" },
    })
  })

  it.each([
    [["--base", "main", RUN], /--base/],
    [["--base", "origin/;rm", RUN], /--base/],
    [["--base", "origin/-x", RUN], /starts with a letter, digit or "_"/],
    [[RUN, "--base"], /--base/],
    [[RUN, "--from"], /--from/],
    [[RUN, "--nope"], /Unknown argument: --nope/],
    [[RUN, "123"], /one run id/],
    [["abc"], /usage/],
    [[], /usage/],
    [[RUN, "--from", ""], /--from/],
    [[RUN, "--base", ""], /--base/],
    [[RUN, "--from", "a", "--from", "b"], /--from given twice/],
    [[RUN, "--base", "origin/a", "--base", "origin/b"], /--base given twice/],
  ])("refuses %j", (argv, message) => {
    const got = parseRebaselineArgs(argv)
    expect("error" in got && got.error).toMatch(message)
  })
})

describe("checkBaseMerged order", () => {
  it("asks origin for the base before fetching, so the commit it pins is fetched", () => {
    const calls: Array<string> = []
    checkBaseMerged(
      MAIN,
      git({
        lsRemote: (branch) => {
          calls.push("ls-remote")
          return `${BASE}\trefs/heads/${branch}\n`
        },
        fetch: (branch) => {
          calls.push(`fetch ${branch}`)
          return true
        },
        contains: () => {
          calls.push("contains")
          return true
        },
      })
    )
    // The branch by name, so a checkout whose fetch refspec leaves it out (a
    // single-branch clone) still gets the commit ls-remote pinned.
    expect(calls).toEqual(["ls-remote", "fetch main", "contains"])
  })
})
