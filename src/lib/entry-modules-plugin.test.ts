import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { entryModulesPlugin, moduleLiteral } from "./entry-modules-plugin"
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

// The server reads every sidecar through an eager glob, so one written while
// dev runs shows at once; an entry's own module must follow it too.
describe("entry modules plugin in dev", () => {
  it("drops an entry's module when its sidecar is created, even one that did not exist when it loaded", () => {
    const p = plugin()
    const posixRoot = root.replace(/\\/g, "/")
    const entry = { id: `${posixRoot}/services/toss.md?entry` }
    ;(p.load as AnyHook).call(
      { addWatchFile: () => {}, error: () => {} },
      entry.id
    )
    const invalidated: Array<typeof entry> = []
    const context = {
      environment: {
        moduleGraph: {
          getModuleById: (id: string) => (id === entry.id ? entry : null),
          invalidateModule: (mod: typeof entry) => invalidated.push(mod),
        },
      },
    }
    const hotUpdate = (file: string) =>
      (p.hotUpdate as AnyHook).call(context, { file, modules: [] })

    expect(hotUpdate(`${posixRoot}/services/krds.tokens.json`)).toBeUndefined()
    expect(invalidated).toEqual([])
    expect(hotUpdate(`${posixRoot}/services/toss.tokens.json`)).toEqual([entry])
    expect(invalidated).toEqual([entry])
  })

  it("finds the sidecar by the entry's slug, not its file name", () => {
    writeFileSync(
      join(root, "services", "toss-bank.md"),
      [
        "---",
        "name: 토스뱅크",
        "slug: tossbank",
        "---",
        "",
        "소개 [src:1].",
      ].join("\n")
    )
    const p = plugin()
    const posixRoot = root.replace(/\\/g, "/")
    const entry = { id: `${posixRoot}/services/toss-bank.md?entry` }
    ;(p.load as AnyHook).call(
      { addWatchFile: () => {}, error: () => {} },
      entry.id
    )
    const context = {
      environment: {
        moduleGraph: {
          getModuleById: (id: string) => (id === entry.id ? entry : null),
          invalidateModule: () => {},
        },
      },
    }
    const hotUpdate = (file: string) =>
      (p.hotUpdate as AnyHook).call(context, { file, modules: [] })

    expect(
      hotUpdate(`${posixRoot}/services/toss-bank.tokens.json`)
    ).toBeUndefined()
    expect(hotUpdate(`${posixRoot}/services/tossbank.tokens.json`)).toEqual([
      entry,
    ])
  })

  it("still drops the summaries for an entry file once entries have loaded", () => {
    const p = plugin()
    const posixRoot = root.replace(/\\/g, "/")
    ;(p.load as AnyHook).call(
      { addWatchFile: () => {}, error: () => {} },
      `${posixRoot}/services/toss.md?entry`
    )
    const virtual = { id: "\0virtual:entry-summaries" }
    const context = {
      environment: {
        moduleGraph: {
          getModuleById: (id: string) => (id === virtual.id ? virtual : null),
          invalidateModule: () => {},
        },
      },
    }
    expect(
      (p.hotUpdate as AnyHook).call(context, {
        file: `${posixRoot}/services/toss.md`,
        modules: [],
      })
    ).toEqual([virtual])
  })
})

describe("moduleLiteral", () => {
  // A loader's return value is serialized into the page key by key, so the
  // browser's copy of an entry must keep the server's unset keys, in order.
  it("keeps keys whose value is undefined, where JSON would drop them", () => {
    const literal = moduleLiteral({
      name: "토스",
      design_system_name: undefined,
      nested: [{ a: undefined, b: 'quote " and \\ backslash' }],
    })
    expect(literal).toBe(
      '{"name":"토스","design_system_name":undefined,"nested":[{"a":undefined,"b":"quote \\" and \\\\ backslash"}]}'
    )
    // eslint-disable-next-line no-restricted-syntax -- Evaluates the literal as the module would.
    const value = new Function(`return ${literal}`)() as Record<string, unknown>
    expect(Object.keys(value)).toEqual(["name", "design_system_name", "nested"])
    expect(value).toStrictEqual({
      name: "토스",
      design_system_name: undefined,
      nested: [{ a: undefined, b: 'quote " and \\ backslash' }],
    })
  })
})
