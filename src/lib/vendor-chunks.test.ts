import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { afterEach, describe, expect, it } from "vitest"
import { packageClosure, packageOf } from "./vendor-chunks"

// The vendor split reads shiki's dependencies from the install so they leave
// the chunk every page loads up front (#901).

describe("packageOf", () => {
  it("names the package from the last node_modules segment", () => {
    expect(
      packageOf(
        "/repo/node_modules/.pnpm/hast-util-to-html@9.0.5/node_modules/hast-util-to-html/lib/index.js"
      )
    ).toBe("hast-util-to-html")
    expect(
      packageOf(
        "/repo/node_modules/.pnpm/@shikijs+core@4.6.0/node_modules/@shikijs/core/dist/index.mjs"
      )
    ).toBe("@shikijs/core")
  })

  it("is undefined outside node_modules", () => {
    expect(packageOf("/repo/src/lib/shiki.ts")).toBeUndefined()
  })
})

describe("packageClosure", () => {
  let root: string | undefined
  afterEach(() => {
    if (root !== undefined) rmSync(root, { recursive: true, force: true })
    root = undefined
  })

  const ranges = (names: Array<string>) =>
    Object.fromEntries(names.map((d) => [d, "1.0.0"]))

  function install(
    dir: string,
    name: string,
    deps: Array<string> = [],
    other: { optional?: Array<string>; peer?: Array<string> } = {}
  ) {
    const pkg = join(dir, "node_modules", name)
    mkdirSync(pkg, { recursive: true })
    writeFileSync(
      join(pkg, "package.json"),
      JSON.stringify({
        name,
        dependencies: ranges(deps),
        optionalDependencies: ranges(other.optional ?? []),
        peerDependencies: ranges(other.peer ?? []),
      })
    )
    return pkg
  }

  it("follows dependencies through pnpm's nested layout", () => {
    root = mkdtempSync(join(tmpdir(), "closure-"))
    const store = join(root, "node_modules", ".pnpm")
    // .pnpm/a@1/node_modules/{a, b}: b sits beside a, as pnpm links it.
    const aHome = join(store, "a@1")
    const a = install(aHome, "a", ["@s/b"])
    install(aHome, "@s/b", ["c"])
    install(root, "c")
    install(root, "unrelated")
    symlinkSync(a, join(root, "node_modules", "a"))

    expect([...packageClosure(root, "a")].sort()).toEqual(["@s/b", "a", "c"])
  })

  it("throws when a listed dependency is not installed", () => {
    root = mkdtempSync(join(tmpdir(), "closure-"))
    install(root, "a", ["missing"])
    expect(() => packageClosure(root!, "a")).toThrow(/missing \(needed by a\)/)
  })

  it("follows optional and peer dependencies only when installed", () => {
    root = mkdtempSync(join(tmpdir(), "closure-"))
    install(root, "a", [], {
      optional: ["opt-here", "opt-gone"],
      peer: ["peer-here", "peer-gone"],
    })
    install(root, "opt-here", ["c"])
    install(root, "peer-here")
    install(root, "c")

    expect([...packageClosure(root, "a")].sort()).toEqual([
      "a",
      "c",
      "opt-here",
      "peer-here",
    ])
  })

  it("reaches shiki's own dependencies in this install", () => {
    const repo = join(dirname(fileURLToPath(import.meta.url)), "../..")
    const shiki = packageClosure(repo, "shiki")
    expect(shiki).toContain("@shikijs/core")
    expect(shiki).toContain("hast-util-to-html")
    expect(shiki).not.toContain("react")
  })
})
