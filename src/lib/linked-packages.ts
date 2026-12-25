// Whether this working tree's packages live outside it, as when `node_modules`
// links to another checkout's. `pnpm install` follows such a link and rebuilds
// the folder behind it, so src/lib/gates-premerge.ts asks here before it installs.
import { lstatSync, readlinkSync, realpathSync } from "node:fs"
import { isAbsolute, join, relative, resolve, sep } from "node:path"

/**
 * The folder `node_modules` of the working tree at `root` leads to when that
 * is outside the tree, through a symbolic link or a Windows junction; null
 * when the packages are the tree's own or there are none. A link that leads
 * nowhere counts as outside, named by the path it holds.
 */
export function packagesOutside(root: string): string | null {
  const path = join(root, "node_modules")
  const entry = lstatSync(path, { throwIfNoEntry: false })
  if (entry === undefined) return null
  let target: string
  try {
    target = realpathSync(path)
  } catch (error) {
    if (!entry.isSymbolicLink()) throw error
    return resolve(root, readlinkSync(path))
  }
  const fromRoot = relative(realpathSync(root), target)
  // `isAbsolute`: Windows has no relative path from one drive to another.
  const outside =
    fromRoot === ".." || fromRoot.startsWith(`..${sep}`) || isAbsolute(fromRoot)
  return outside ? target : null
}
