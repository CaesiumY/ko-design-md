import {
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  symlinkSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { packagesOutside } from "./linked-packages"

describe("packagesOutside", () => {
  let dir = ""
  let tree = ""
  beforeEach(() => {
    dir = realpathSync(mkdtempSync(join(tmpdir(), "linked-packages-")))
    tree = join(dir, "tree")
    mkdirSync(tree)
  })
  afterEach(() => rmSync(dir, { recursive: true, force: true }))

  // "junction" because Windows asks for a privilege to make any other link.
  const linkPackages = (target: string) =>
    symlinkSync(target, join(tree, "node_modules"), "junction")

  it("names the folder a link leads to in another checkout", () => {
    const other = join(dir, "other", "node_modules")
    mkdirSync(other, { recursive: true })
    linkPackages(other)
    expect(packagesOutside(tree)).toBe(other)
  })

  it("names it for a link written as a relative path", () => {
    const other = join(dir, "other", "node_modules")
    mkdirSync(other, { recursive: true })
    linkPackages(join("..", "other", "node_modules"))
    expect(packagesOutside(tree)).toBe(other)
  })

  it("names it for a sibling whose path only starts like the tree's", () => {
    const sibling = join(dir, "tree-2")
    mkdirSync(sibling)
    linkPackages(sibling)
    expect(packagesOutside(tree)).toBe(sibling)
  })

  it("names it when the folder the link leads to is gone", () => {
    const gone = join(dir, "removed", "node_modules")
    for (const written of [gone, join("..", "removed", "node_modules")]) {
      linkPackages(written)
      expect(packagesOutside(tree), written).toBe(gone)
      rmSync(join(tree, "node_modules"))
    }
  })

  it("names the path a link holds when it leads round to itself", () => {
    const self = join(tree, "node_modules")
    linkPackages(self)
    expect(packagesOutside(tree)).toBe(self)
  })

  it("is null for the tree's own folder, also when the tree is reached by a link", () => {
    mkdirSync(join(tree, "node_modules"))
    const alias = join(dir, "alias")
    symlinkSync(tree, alias, "junction")
    expect(packagesOutside(tree)).toBeNull()
    expect(packagesOutside(alias)).toBeNull()
  })

  it("is null for a link that stays inside the tree, dots in its name or not", () => {
    const inside = join(tree, "..packages")
    mkdirSync(inside)
    linkPackages(inside)
    expect(packagesOutside(tree)).toBeNull()
  })

  it("is null when there is no node_modules", () => {
    expect(packagesOutside(tree)).toBeNull()
  })
})
