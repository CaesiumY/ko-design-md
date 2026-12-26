import { execFileSync, spawn, spawnSync } from "node:child_process"
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { copyWorkTree, removeCopy, sweepCopies } from "./work-tree-copy"

let dir: string
let tree: string
let parent: string

const write = (path: string, text: string) => {
  mkdirSync(join(path, ".."), { recursive: true })
  writeFileSync(path, text)
}

beforeEach(() => {
  dir = realpathSync(mkdtempSync(join(tmpdir(), "work-tree-copy-")))
  tree = join(dir, "tree")
  parent = join(dir, "tmp")
  mkdirSync(parent)
  write(join(tree, ".gitignore"), "node_modules\nignored/\n")
  write(join(tree, "src/edited.ts"), "committed")
  write(join(tree, "src/deleted.ts"), "committed")
  write(join(tree, "node_modules/pkg/index.js"), "package")
  const git = (...args: Array<string>) =>
    execFileSync("git", args, { cwd: tree, stdio: "ignore" })
  git("init")
  git("add", ".")
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

describe("copyWorkTree", () => {
  it("holds the tree as it is now: edits and new files in, deleted and ignored ones out", () => {
    write(join(tree, "src/edited.ts"), "edited")
    write(join(tree, "src/새 파일.ts"), "new")
    write(join(tree, "ignored/a.txt"), "ignored")
    rmSync(join(tree, "src/deleted.ts"))

    const copy = copyWorkTree(tree, parent)

    expect(readFileSync(join(copy, "src/edited.ts"), "utf8")).toBe("edited")
    expect(readFileSync(join(copy, "src/새 파일.ts"), "utf8")).toBe("new")
    expect(existsSync(join(copy, "src/deleted.ts"))).toBe(false)
    expect(existsSync(join(copy, "ignored"))).toBe(false)
  })

  it("reaches the tree's packages, and changes nothing in the tree when the copy changes", () => {
    const copy = copyWorkTree(tree, parent)
    expect(readFileSync(join(copy, "node_modules/pkg/index.js"), "utf8")).toBe(
      "package"
    )
    writeFileSync(join(copy, "src/edited.ts"), "broken")
    expect(readFileSync(join(tree, "src/edited.ts"), "utf8")).toBe("committed")
  })
})

describe("removeCopy", () => {
  it("removes the copy and leaves the packages it linked to", () => {
    const copy = copyWorkTree(tree, parent)
    removeCopy(copy)
    expect(existsSync(copy)).toBe(false)
    expect(readFileSync(join(tree, "node_modules/pkg/index.js"), "utf8")).toBe(
      "package"
    )
  })
})

describe("sweepCopies", () => {
  // The name copyWorkTree gives a copy, for another process.
  const copyOf = (pid: number) => {
    const own = copyWorkTree(tree, parent)
    const other = own.replace(`-${process.pid}-`, `-${pid}-`)
    renameSync(own, other)
    return other
  }

  it("removes a copy whose process is gone, packages untouched, and keeps a live one's", () => {
    const dead = spawnSync(process.execPath, ["-e", ""]).pid
    const live = spawn(process.execPath, ["-e", "setInterval(() => {}, 1e3)"])
    try {
      const left = copyOf(dead)
      const used = copyOf(live.pid ?? 0)
      const unrelated = [
        `other-tool-${dead}-abc`,
        `old-ko-design-md-copy-${dead}-abc`,
        `ko-design-md-copy-${dead}`,
        `ko-design-md-copy-v${dead}-abc`,
        `ko-design-md-${dead}-abc`,
      ]
      for (const name of unrelated) mkdirSync(join(parent, name))

      expect(sweepCopies(parent)).toEqual([])

      expect(existsSync(left)).toBe(false)
      expect(existsSync(join(used, "src/edited.ts"))).toBe(true)
      expect(readdirSync(parent)).toEqual(expect.arrayContaining(unrelated))
      expect(existsSync(join(tree, "node_modules/pkg/index.js"))).toBe(true)
    } finally {
      live.kill()
    }
  })

  it("removes a copy left under this process's own id, which a past process had", () => {
    const left = copyWorkTree(tree, parent)
    sweepCopies(parent)
    expect(existsSync(left)).toBe(false)
  })
})
