import { spawnSync } from "node:child_process"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { readBranchMerges, readStagedChanges } from "./branch-merges"
import { mergeWarnings } from "./gates-premerge"

describe("reading a real repository", () => {
  let repo = ""

  function run(...args: Array<string>) {
    const { status, stdout } = spawnSync("git", args, {
      cwd: repo,
      encoding: "utf8",
      env: {
        ...process.env,
        GIT_CONFIG_GLOBAL: "/dev/null",
        GIT_CONFIG_NOSYSTEM: "1",
        GIT_AUTHOR_NAME: "t",
        GIT_AUTHOR_EMAIL: "t@example.com",
        GIT_COMMITTER_NAME: "t",
        GIT_COMMITTER_EMAIL: "t@example.com",
      },
    })
    return { status, stdout }
  }
  function git(...args: Array<string>): string {
    const { status, stdout } = run(...args)
    if (status !== 0) throw new Error(`git ${args.join(" ")}: ${status}`)
    return stdout.trim()
  }
  function commit(files: Record<string, string>): void {
    for (const [name, text] of Object.entries(files)) {
      writeFileSync(join(repo, name), text)
    }
    git("add", "-A")
    git("commit", "-q", "-m", "change")
  }
  const warnings = () => mergeWarnings(readBranchMerges("main", "HEAD", run))

  // The branch and main both leave the first commit, main with a change to
  // `남의 파일.txt` that the branch does not touch.
  beforeEach(() => {
    repo = mkdtempSync(join(tmpdir(), "branch-merges-"))
    git("init", "-q", "-b", "main")
    commit({ "남의 파일.txt": "옛 글\n", "shared.txt": "처음\n" })
    git("checkout", "-q", "-b", "work")
    commit({ "work.txt": "내 글\n" })
    git("checkout", "-q", "main")
    commit({ "남의 파일.txt": "새 글\n", "added.txt": "더한 글\n" })
    git("checkout", "-q", "work")
  })
  afterEach(() => rmSync(repo, { recursive: true, force: true }))

  it("names the files and the merge commit when `-s ours` dropped main's changes", () => {
    git("merge", "-q", "-s", "ours", "-m", "merge", "main")
    const merge = git("rev-parse", "HEAD")
    commit({ "work.txt": "그 뒤의 글\n" })
    const text = warnings().join("\n")
    expect(text).toContain(merge)
    expect(text).toContain("  남의 파일.txt")
    expect(text).toContain("  added.txt")
    expect(text).not.toContain("work.txt")
    expect(text).not.toContain("shared.txt")
  })
  it("says nothing of a branch with no merge, or with plain ones", () => {
    expect(warnings()).toEqual([])
    git("merge", "-q", "-m", "merge", "main")
    expect(warnings()).toEqual([])
    // The branch editing main's file afterwards is a commit, not a merge.
    commit({ "남의 파일.txt": "옛 글\n" })
    expect(warnings()).toEqual([])
  })

  it("says nothing of a file resolved by hand, only of the others", () => {
    commit({ "shared.txt": "브랜치\n" })
    git("checkout", "-q", "main")
    commit({ "shared.txt": "메인\n" })
    git("checkout", "-q", "work")
    expect(run("merge", "-q", "main").status).toBe(1)
    commit({ "shared.txt": "둘 다\n" })
    expect(warnings()).toEqual([])

    writeFileSync(join(repo, "added.txt"), "")
    git("add", "-A")
    git("commit", "-q", "--amend", "--no-edit")
    const text = warnings().join("\n")
    expect(text).toContain("  added.txt")
    expect(text).not.toContain("shared.txt")
  })

  it("leaves out the merges the base already has", () => {
    git("merge", "-q", "-s", "ours", "-m", "merge", "main")
    git("branch", "-f", "main", "work")
    commit({ "work.txt": "그 뒤의 글\n" })
    expect(warnings()).toEqual([])
  })

  it("says in one line which merges it could not look at", () => {
    for (const name of ["one", "two"]) {
      git("checkout", "-q", "-b", name, "work")
      commit({ [name]: "글\n" })
    }
    git("checkout", "-q", "work")
    commit({ "work.txt": "그 뒤의 글\n" })
    git("merge", "-q", "-m", "octopus", "one", "two")
    const octopus = git("rev-parse", "HEAD")
    expect(warnings()).toEqual([expect.stringContaining(octopus)])

    // A git without `--write-tree` answers with its usage error.
    git("merge", "-q", "-m", "merge", "main")
    const old = readBranchMerges("main", "HEAD", (...args) =>
      args[0] === "merge-tree" ? { status: 129, stdout: "" } : run(...args)
    )
    const lines = mergeWarnings(old)
    expect(lines).toHaveLength(1)
    expect(lines[0]).toContain(git("rev-parse", "HEAD"))
    expect(lines[0]).toContain(octopus)
  })

  it("counts a merge as not looked at when git answers with something else", () => {
    git("merge", "-q", "-m", "merge", "main")
    for (const [command, answer] of [
      ["merge-tree", { status: 0, stdout: "" }],
      ["merge-tree", { status: null, stdout: "" }],
      ["diff-tree", { status: 128, stdout: "" }],
    ] as const) {
      const merges = readBranchMerges("main", "HEAD", (...args) =>
        args[0] === command ? answer : run(...args)
      )
      expect(merges?.map((merge) => merge.remerged)).toEqual([null])
    }
  })

  it("lists what the merged tree changes, staged or already committed", () => {
    const long = `${"긴 이름".repeat(15)}${"a".repeat(90)}.txt`
    commit({ [long]: "글\n" })
    git("merge", "-q", "--no-commit", "--no-ff", "main")
    const staged = readStagedChanges("main", run)
    expect(staged?.map((line) => line.split("|")[0]?.trim()).sort()).toEqual(
      ["2 files changed, 2 insertions(+)", "work.txt", long].sort()
    )
    git("commit", "-q", "-m", "merge")
    expect(readStagedChanges("main", run)).toEqual(staged)
    expect(readStagedChanges("HEAD", run)).toEqual([])
    expect(readStagedChanges("no-such-ref", run)).toBeNull()
  })

  it("says so when the merges cannot be listed at all", () => {
    const merges = readBranchMerges("no-such-ref", "HEAD", run)
    expect(merges).toBeNull()
    expect(mergeWarnings(merges)).toHaveLength(1)
  })
})
