import { spawnSync } from "node:child_process"
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { createRequire } from "node:module"
import { tmpdir } from "node:os"
import { delimiter, join, resolve } from "node:path"
import { pathToFileURL } from "node:url"
import { afterEach, beforeEach, describe, expect, it } from "vitest"

const CLI_TIMEOUT = 90_000
const SCRIPT = resolve("scripts/review-bundle.ts")
// By address, because the command runs in a folder with no node_modules.
const TSX = pathToFileURL(createRequire(import.meta.url).resolve("tsx")).href

// Without the caller's own git settings, ignore and attributes files. A hook that
// runs the tests can pass on `GIT_DIR`, which would send every git here to the
// repository the tests run from.
const ENV = {
  ...Object.fromEntries(
    Object.entries(process.env).filter(([name]) => !/^GIT_/i.test(name))
  ),
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_NOSYSTEM: "1",
  GIT_ATTR_NOSYSTEM: "1",
  XDG_CONFIG_HOME: "/dev/null",
  GIT_AUTHOR_NAME: "t",
  GIT_AUTHOR_EMAIL: "t@example.com",
  GIT_COMMITTER_NAME: "t",
  GIT_COMMITTER_EMAIL: "t@example.com",
}

describe("review:bundle", { timeout: CLI_TIMEOUT }, () => {
  let root = ""
  let clone = ""
  let draft = ""

  function git(...args: Array<string>): string {
    const r = spawnSync("git", args, { cwd: clone, encoding: "utf8", env: ENV })
    if (r.status !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr}`)
    return r.stdout.trim()
  }
  function commit(name: string): void {
    writeFileSync(join(clone, name), `${name}\n`)
    git("add", name)
    git("commit", "-q", "-m", `add ${name}`)
  }
  function run(args: Array<string>, env: NodeJS.ProcessEnv = ENV) {
    const r = spawnSync(process.execPath, ["--import", TSX, SCRIPT, ...args], {
      cwd: clone,
      encoding: "utf8",
      timeout: CLI_TIMEOUT,
      env,
    })
    return { status: r.status, out: `${r.stdout}${r.stderr}` }
  }
  const bundled = (name = "") => join(clone, ".claude/cache/local-review", name)
  const read = (name: string) => readFileSync(bundled(name), "utf8")

  // The clone fetches main alone, as one made for a single branch does, so that
  // another base is fetched only when the command asks for it by name.
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "review-bundle-cli-"))
    clone = join(root, "clone")
    draft = join(root, "body.md")
    writeFileSync(draft, "PR 본문 초안\n")
    mkdirSync(clone)
    git("init", "-q", "-b", "main")
    git("init", "-q", "--bare", "-b", "main", "../origin.git")
    git("remote", "add", "-t", "main", "origin", join(root, "origin.git"))
    commit("base.txt")
    git("push", "-q", "origin", "main")
    git("checkout", "-q", "-b", "work")
    commit("first.txt")
    commit("second.txt")
    mkdirSync(bundled(), { recursive: true })
    writeFileSync(bundled("old.md"), "앞서 묶은 자료\n")
  }, CLI_TIMEOUT)
  afterEach(() => rmSync(root, { recursive: true, force: true }))

  function expectRefused(args: Array<string>, reason: string): void {
    const r = run(args)
    expect(r.status, r.out).toBe(1)
    expect(r.out).toContain(reason)
    expect(existsSync(bundled())).toBe(false)
  }

  it("bundles the branch's commits with the draft, in place of the old bundle", () => {
    const r = run(["--body", draft])
    expect(r.status, r.out).toBe(0)
    expect(read("index.md")).toContain(`- HEAD: ${git("rev-parse", "HEAD")}`)
    expect(read("pr-body.md")).toBe("PR 본문 초안\n")
    expect(read("commits.md")).toMatch(/add first\.txt[^]*add second\.txt/)
    expect(read("diff.patch")).toContain("first.txt")
    expect(read("diff.patch")).toContain("second.txt")
    expect(read("diff.patch")).not.toContain("base.txt")
    expect(existsSync(bundled("old.md"))).toBe(false)
  })

  it.each([
    ["main", []],
    ["parent", ["--base", "origin/parent"]],
  ])(
    "reads where %s is on the remote now, not where this clone last saw it",
    (branch, args) => {
      git("push", "-q", "origin", `HEAD~1:refs/heads/${branch}`)
      git("update-ref", `refs/remotes/origin/${branch}`, "main")
      const r = run(["--body", draft, ...args])
      expect(r.status, r.out).toBe(0)
      expect(read("diff.patch")).toContain("second.txt")
      expect(read("diff.patch")).not.toContain("first.txt")
    }
  )

  it("takes a base that is no branch of the remote as this clone has it", () => {
    const r = run(["--body", draft, "--base", "HEAD~1"])
    expect(r.status, r.out).toBe(0)
    expect(read("diff.patch")).toContain("second.txt")
    expect(read("diff.patch")).not.toContain("first.txt")
  })

  it.each([
    ["an option it does not know", ["--sicne", "HEAD~1"], "--sicne"],
    [
      "both a draft and a PR",
      ["--body", "../body.md", "--pr", "12"],
      "--body 와 --pr 은 하나만 준다.",
    ],
    [
      "a PR that is no number",
      ["--pr", "https://github.com/o/r/pull/12"],
      "--pr 은 PR 번호다.",
    ],
    ["a draft that is not there", ["--body", "../none.md"], "none.md"],
    [
      "a folder of originals with no file",
      ["--body", "../body.md", "--originals", "../originals"],
      "../originals 에 파일이 없다.",
    ],
  ])("refuses %s and leaves no bundle", (_, args, reason) => {
    mkdirSync(join(root, "originals/empty"), { recursive: true })
    expectRefused(args, reason)
  })

  it("refuses to look for the PR when a commit, not a branch, is checked out", () => {
    git("checkout", "-q", "--detach")
    expectRefused([], "브랜치가 아니라 커밋이 체크아웃되어 있다.")
  })

  describe("--since, on a branch that merged main and amended its last commit", () => {
    beforeEach(() => {
      git("checkout", "-q", "main")
      commit("from-main.txt")
      git("push", "-q", "origin", "main")
      git("checkout", "-q", "work")
      git("merge", "-q", "-m", "merge main", "main")
      commit("after.txt")
      git("commit", "-q", "--amend", "-m", "add after.txt again")
    }, CLI_TIMEOUT)

    it.each([
      ["a commit of the branch", "HEAD~2"],
      ["the merge of main", "HEAD~1"],
    ])("adds only the branch's own commits after %s", (_, ref) => {
      const r = run(["--body", draft, "--since", git("rev-parse", ref)])
      expect(r.status, r.out).toBe(0)
      expect(read("since.patch")).toContain("+after.txt")
      expect(read("since.patch")).not.toContain("+second.txt")
      expect(read("since.patch")).not.toContain("+from-main.txt")
    })

    it.each([
      ["HEAD", "HEAD"],
      ["the commit of main that the branch merged", "main"],
      ["the commit of main that the branch left from", "main~1"],
      ["the commit that was amended away", "HEAD@{1}"],
    ])("refuses %s and leaves no bundle", (_, ref) => {
      const sha = git("rev-parse", ref)
      expectRefused(
        ["--body", draft, "--since", sha],
        `--since ${sha} 는 HEAD 보다 앞선 이 브랜치의 커밋이 아니다.`
      )
    })
  })

  // Windows starts no script by the name `gh`, only an executable.
  describe.skipIf(process.platform === "win32")(
    "with a stand-in for gh",
    () => {
      const post = {
        html_url: "https://github.com/o/r/issues/7",
        author_association: "OWNER",
        created_at: "2026-01-01T00:00:00Z",
        updated_at: "2026-01-01T00:00:00Z",
        user: { login: "t" },
      }
      const answers = {
        "repos/{owner}/{repo}/pulls": [
          { number: 11, body: "Closes #7", head: { ref: "work" } },
        ],
        "repos/{owner}/{repo}/pulls/12": { number: 12, body: "Fixes #7" },
        "repos/{owner}/{repo}/issues/7": {
          ...post,
          title: "이슈 제목",
          body: "이슈 본문",
        },
        "repos/{owner}/{repo}/issues/7/comments": [
          { ...post, id: 1, body: "이슈 댓글" },
        ],
      }

      it.each([
        ["the open PR of the branch", [], "Closes #7"],
        ["the PR it is given", ["--pr", "12"], "Fixes #7"],
      ])("bundles the body of %s and the issue it closes", (_, args, body) => {
        const bin = join(root, "bin")
        mkdirSync(bin)
        writeFileSync(
          join(bin, "gh"),
          `#!${process.execPath}
const answer = ${JSON.stringify(answers)}[process.argv[3].split("?")[0]]
if (answer === undefined) process.exit(1)
console.log(JSON.stringify(answer))
`,
          { mode: 0o755 }
        )
        const r = run(args, {
          ...ENV,
          PATH: `${bin}${delimiter}${process.env.PATH}`,
        })
        expect(r.status, r.out).toBe(0)
        expect(read("pr-body.md")).toBe(body)
        expect(read("closes-7.md")).toContain("이슈 본문")
        expect(read("closes-7.md")).toContain("이슈 댓글")
      })
    }
  )
})
