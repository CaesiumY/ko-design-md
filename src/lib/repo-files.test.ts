import { execFileSync } from "node:child_process"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { repoFiles } from "./repo-files"

let root: string

const write = (file: string, text = "") => {
  const path = join(root, file)
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, text)
}
const git = (...args: Array<string>) =>
  execFileSync("git", args, { cwd: root, stdio: "ignore" })

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "repo-files-"))
  write(".gitignore", "zz-*\ncache/\n")
  write("src/added.ts")
  git("init")
  git("add", ".")
})
afterEach(() => rmSync(root, { recursive: true, force: true }))

describe("repoFiles", () => {
  it("lists a file not added yet beside the added ones, and no ignored one", () => {
    write("src/new.ts")
    write("src/zz-probe.ts")
    write("cache/a.ts")
    expect(repoFiles(["*.ts"], root).sort()).toEqual([
      "src/added.ts",
      "src/new.ts",
    ])
  })

  it("leaves out an added file that is gone from disk", () => {
    rmSync(join(root, "src/added.ts"))
    expect(repoFiles(["*.ts"], root)).toEqual([])
  })

  it("lists a Korean file name as it is on disk", () => {
    write("src/새 파일.ts")
    expect(repoFiles(["*.ts"], root)).toContain("src/새 파일.ts")
  })

  it("lists a file in a merge conflict once", () => {
    const id = execFileSync("git", ["hash-object", "src/added.ts"], {
      cwd: root,
      encoding: "utf8",
    }).trim()
    execFileSync("git", ["update-index", "--index-info"], {
      cwd: root,
      input:
        `0 ${"0".repeat(40)}\tsrc/added.ts\n` +
        `100644 ${id} 2\tsrc/added.ts\n100644 ${id} 3\tsrc/added.ts\n`,
    })
    expect(repoFiles(["*.ts"], root)).toEqual(["src/added.ts"])
  })

  it("leaves out a repository nested in a folder it was asked for", () => {
    write("docs/a.md")
    write("docs/other/b.md")
    git("init", "docs/other")
    expect(repoFiles(["docs"], root)).toEqual(["docs/a.md"])
  })
})
