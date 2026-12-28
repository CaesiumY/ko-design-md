import { describe, expect, it } from "vitest"
import { judgeRun, parseRebaselineArgs, recordCommit } from "./rebaseline-run"

const RUN = "48130168946"
const HEAD = { commit: "a".repeat(40), tree: "7".repeat(40) }
const MAIN = "b".repeat(40)
const MERGE = "c".repeat(40)

const pullRequest = {
  event: "pull_request",
  commit: MERGE,
  tree: HEAD.tree,
  parents: [MAIN, HEAD.commit],
}

function refusal(record: object | string | null): string {
  const got = judgeRun(
    RUN,
    typeof record === "string" || record === null
      ? record
      : JSON.stringify(record),
    HEAD
  )
  expect(got.ok).toBe(false)
  return got.ok ? "" : got.lines.join("\n")
}

describe("judgeRun", () => {
  it("takes a pull_request run whose merge had this HEAD's tree, and names the base it merged", () => {
    expect(judgeRun(RUN, JSON.stringify(pullRequest), HEAD)).toEqual({
      ok: true,
      base: MAIN,
    })
  })

  it("stops on a run of another commit, such as one from before the base was merged, and says to push HEAD and use its run", () => {
    const measured = "d".repeat(40)
    const text = refusal({
      ...pullRequest,
      tree: "8".repeat(40),
      parents: [MAIN, measured],
    })
    expect(text).toContain("Nothing written")
    expect(text).toContain(RUN)
    expect(text).toContain(`measured ${measured}`)
    expect(text).toContain(`HEAD is ${HEAD.commit}`)
    expect(text).toMatch(/push HEAD/)
  })

  it("stops on a run of this HEAD merged with base commits the branch lacks, and says to merge the base", () => {
    const text = refusal({ ...pullRequest, tree: "8".repeat(40) })
    expect(text).toContain("Nothing written")
    expect(text).toContain(RUN)
    expect(text).toContain(`merged with its base (${MAIN})`)
    expect(text).toMatch(/merge the base/)
    expect(text).not.toContain("HEAD is")
  })

  it.each([
    ["no record, as in an artifact from before CI wrote one", null],
    ["a file that is not JSON", "<html>"],
    ["JSON that is not an object", "null"],
    ["a record without a tree", { ...pullRequest, tree: undefined }],
    ["an empty tree", { ...pullRequest, tree: "" }],
    ["a commit that is not a full SHA", { ...pullRequest, commit: "abc1234" }],
    ["a record without an event", { ...pullRequest, event: undefined }],
    ["an empty event", { ...pullRequest, event: "" }],
    ["parents that are not SHAs", { ...pullRequest, parents: [MAIN, 1] }],
    [
      "a pull_request commit that is no merge",
      { ...pullRequest, parents: [MAIN] },
    ],
  ])("stops on %s and asks for a new run", (_, record) => {
    const text = refusal(record)
    expect(text).toContain("Nothing written")
    expect(text).toContain("contrast-commit.json")
    expect(text).toMatch(/push/)
    expect(text).toMatch(/re-running/)
  })

  describe("a push run, which measures the commit itself", () => {
    // A squash merge has one parent, a merge commit pushed as it is has two.
    it.each([[[MAIN]], [[MAIN, "e".repeat(40)]]])(
      "is taken when its tree is this HEAD's, with no base to compare against (parents %j)",
      (parents) => {
        const record = { ...pullRequest, event: "push", parents }
        expect(judgeRun(RUN, JSON.stringify(record), HEAD)).toEqual({
          ok: true,
          base: null,
        })
      }
    )

    it("stops when the tree differs, naming the commit pushed rather than a parent of it", () => {
      const text = refusal({
        event: "push",
        commit: MERGE,
        tree: "8".repeat(40),
        parents: [MAIN, HEAD.commit],
      })
      expect(text).toContain(`measured ${MERGE}`)
      expect(text).toContain(`HEAD is ${HEAD.commit}`)
    })
  })
})

describe("recordCommit", () => {
  it("reads the tree and both parents from the commit object, and a line of the message that looks like one is not read", () => {
    const text = recordCommit(
      "pull_request",
      MERGE,
      [
        `tree ${HEAD.tree}`,
        `parent ${MAIN}`,
        `parent ${HEAD.commit}`,
        "author A <a@example.com> 1798154344 +0900",
        "committer B <b@example.com> 1798154344 +0000",
        "",
        `parent ${"f".repeat(40)}`,
        `tree ${"f".repeat(40)}`,
        "",
      ].join("\n")
    )
    expect(JSON.parse(text)).toEqual(pullRequest)
    expect(text).not.toContain("example.com")
    expect(judgeRun(RUN, text, HEAD)).toEqual({ ok: true, base: MAIN })
  })

  it.each([
    ["no event name", "", MERGE, `tree ${HEAD.tree}\n\nm`],
    ["no tree line", "push", MERGE, "author A\n\nm"],
    [
      "a pull_request commit that is no merge",
      "pull_request",
      MERGE,
      `tree ${HEAD.tree}\nparent ${MAIN}\n\nm`,
    ],
  ])(
    "throws on %s, so CI fails rather than upload a record nobody can use",
    (_, event, sha, object) => {
      expect(() => recordCommit(event, sha, object)).toThrow(/commit/)
    }
  )
})

describe("parseRebaselineArgs", () => {
  it("takes a run id, with or without a downloaded folder", () => {
    expect(parseRebaselineArgs([RUN])).toEqual({ run: RUN })
    expect(parseRebaselineArgs(["--from", "dir", RUN])).toEqual({
      run: RUN,
      from: "dir",
    })
  })

  it("takes the ref whose record the run is merged into", () => {
    expect(
      parseRebaselineArgs([RUN, "--merge", "origin/main", "--from", "dir"])
    ).toEqual({ run: RUN, from: "dir", merge: "origin/main" })
  })

  it.each([
    [[RUN, "--from"], /--from/],
    [[RUN, "--from", ""], /--from/],
    [[RUN, "--from", "a", "--from", "b"], /--from given twice/],
    [[RUN, "--merge"], /--merge requires a ref/],
    [[RUN, "--merge", ""], /--merge requires a ref/],
    [[RUN, "--merge", "-x"], /--merge requires a ref/],
    [[RUN, "--merge", "a", "--merge", "b"], /--merge given twice/],
    [[RUN, "--base", "origin/main"], /Unknown argument: --base/],
    [[RUN, "123"], /one run id/],
    [["abc"], /usage/],
    [[], /usage/],
  ])("refuses %j", (argv, message) => {
    const got = parseRebaselineArgs(argv)
    expect("error" in got && got.error).toMatch(message)
  })
})
