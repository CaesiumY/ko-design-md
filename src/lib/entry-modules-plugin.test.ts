import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { entryModulesPlugin } from "./entry-modules-plugin"
import type { Plugin } from "vite"

// The plugin is driven through the hooks Vite calls, against a throwaway
// project root. What the real catalog gets is pinned in entry-catalog.test.ts;
// these are the cases the catalog does not hold.

let root: string

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "entry-modules-"))
  mkdirSync(join(root, "services"))
  writeFileSync(
    join(root, "services", "toss.md"),
    ["---", "name: 토스", "slug: toss", "---", "", "소개 [src:1]."].join("\n")
  )
})

afterEach(() => {
  rmSync(root, { recursive: true, force: true })
})

// eslint-disable-next-line no-restricted-syntax -- Vite hooks are typed as unions of function/object forms; the test calls the function form.
type AnyHook = (this: unknown, ...args: Array<any>) => unknown

function plugin(): Plugin {
  const p = entryModulesPlugin()
  ;(p.configResolved as AnyHook).call({}, { root })
  return p
}

function loadEntryModule(): string {
  const context = {
    addWatchFile: () => {},
    error: (message: string): never => {
      throw new Error(message)
    },
  }
  return (plugin().load as AnyHook).call(
    context,
    `${root.replace(/\\/g, "/")}/services/toss.md?entry`
  ) as string
}

describe("entry modules plugin", () => {
  it("fails the build on a malformed token sidecar, as the server would", () => {
    writeFileSync(
      join(root, "services", "toss.tokens.json"),
      JSON.stringify({ colors: [{ name: "primary" }] })
    )
    expect(() => loadEntryModule()).toThrow(
      /toss\.tokens\.json: every colors entry needs a string name and value/
    )
  })

  it("leaves a file that is not an entry to Vite", () => {
    const load = plugin().load as AnyHook
    expect(load.call({}, `${root}/src/notes.md?entry`)).toBeNull()
    expect(load.call({}, `${root}/services/toss.md?raw`)).toBeNull()
  })

  it("drops the summaries in dev when an entry file changes, and only then", () => {
    const p = plugin()
    const virtual = { id: "\0virtual:entry-summaries" }
    const invalidated: Array<typeof virtual> = []
    const context = {
      environment: {
        moduleGraph: {
          getModuleById: (id: string) => (id === virtual.id ? virtual : null),
          invalidateModule: (mod: typeof virtual) => invalidated.push(mod),
        },
      },
    }
    const hotUpdate = (file: string) =>
      (p.hotUpdate as AnyHook).call(context, { file, modules: [] })
    const posixRoot = root.replace(/\\/g, "/")

    expect(hotUpdate(`${posixRoot}/src/lib/foo.md`)).toBeUndefined()
    expect(invalidated).toEqual([])
    expect(hotUpdate(`${posixRoot}/services/toss.md`)).toEqual([virtual])
  })
})
