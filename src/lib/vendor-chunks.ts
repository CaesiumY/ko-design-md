import { existsSync, readFileSync, realpathSync } from "node:fs"
import { dirname, join } from "node:path"

// Shiki is split into its own vendor chunk so only the detail page's
// DESIGN.md tab loads it (#901). That has to cover the packages shiki itself
// depends on (hast-util-to-html, regex, ...): left to the catch-all vendor
// chunk, which every page loads up front, they would ship to every page while
// shiki itself did not. The set is read from the installed package.json files,
// so a shiki upgrade that adds or drops a dependency moves it without anyone
// editing a list.
//
// The match is by package name. If code every page loads up front imports a
// package in the set (a generic one such as unist-util-visit or dequal), the
// whole vendor-shiki chunk becomes an up-front import; `pnpm test:http`
// (scripts/check-page-code.ts) fails on that.

const NODE_MODULES = "/node_modules/"

/**
 * The package a module id belongs to (`@scope/name` or `name`), from the last
 * `node_modules` segment of its path, or undefined for a module outside one.
 */
export function packageOf(id: string): string | undefined {
  const at = id.lastIndexOf(NODE_MODULES)
  if (at === -1) return undefined
  const [first, second] = id.slice(at + NODE_MODULES.length).split("/")
  if (!first) return undefined
  return first.startsWith("@") && second ? `${first}/${second}` : first
}

function packageDir(name: string, from: string): string | undefined {
  for (let dir = from; ; dir = dirname(dir)) {
    const candidate = join(dir, "node_modules", name)
    if (existsSync(join(candidate, "package.json"))) {
      return realpathSync(candidate)
    }
    if (dirname(dir) === dir) return undefined
  }
}

/**
 * `name` and every package it depends on, directly or not, by package name.
 * Each dependency is found the way Node finds it, from the directory of the
 * package that lists it, so pnpm's nested layout resolves. `dependencies` must
 * be installed, or this throws, since the chunk split would then be built from
 * a partial set. `optionalDependencies` and `peerDependencies` are followed
 * when installed and skipped when not (an optional one may be left out on a
 * platform, and a peer is the host's to provide).
 */
export function packageClosure(root: string, name: string): Set<string> {
  const names = new Set<string>()
  const visit = (pkg: string, from: string, by: string, required: boolean) => {
    if (names.has(pkg)) return
    const dir = packageDir(pkg, from)
    if (dir === undefined) {
      if (!required) return
      throw new Error(`${pkg} (needed by ${by}) is not installed under ${from}`)
    }
    names.add(pkg)
    const manifest = JSON.parse(
      readFileSync(join(dir, "package.json"), "utf8")
    ) as Partial<
      Record<
        "dependencies" | "optionalDependencies" | "peerDependencies",
        Record<string, string>
      >
    >
    for (const dep of Object.keys(manifest.dependencies ?? {})) {
      visit(dep, dir, pkg, true)
    }
    for (const dep of Object.keys({
      ...manifest.optionalDependencies,
      ...manifest.peerDependencies,
    })) {
      visit(dep, dir, pkg, false)
    }
  }
  visit(name, root, root, true)
  return names
}
