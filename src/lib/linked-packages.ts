// Whether this working tree's packages are another checkout's. `pnpm install`
// follows a linked `node_modules` and rebuilds the folder behind it, so
// src/lib/gates-premerge.ts asks here before it installs.
import { lstatSync, readlinkSync, realpathSync } from "node:fs"
import { isAbsolute, join, relative, resolve, sep } from "node:path"

/** Where `path` leads, or null when nothing is there. */
function leadsTo(path: string): string | null {
  const entry = lstatSync(path, { throwIfNoEntry: false })
  if (entry === undefined) return null
  try {
    return realpathSync(path)
  } catch (error) {
    // A link whose target is gone has no real path, only the one it names.
    if (!entry.isSymbolicLink()) throw error
    return resolve(path, "..", readlinkSync(path))
  }
}

/**
 * The folder `node_modules` of the working tree at `root` leads to when that
 * is outside the tree, through a symbolic link or a Windows junction; null
 * when the packages are the tree's own or there are none.
 */
export function packagesOutside(root: string): string | null {
  const target = leadsTo(join(root, "node_modules"))
  if (target === null) return null
  const path = relative(realpathSync(root), target)
  // `isAbsolute`: Windows has no relative path from one drive to another.
  const outside =
    path === ".." || path.startsWith(`..${sep}`) || isAbsolute(path)
  return outside ? target : null
}
