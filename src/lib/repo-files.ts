import { execFileSync } from "node:child_process"
import { statSync } from "node:fs"
import { join } from "node:path"

/**
 * The files on disk under `root` that git tracks or would offer to add, so a
 * check that reads the repository judges a new file before `git add`.
 * `pathspecs` narrows the list as `git ls-files` does; an empty one lists all.
 */
export function repoFiles(pathspecs: Array<string>, root = "."): Array<string> {
  // `-z`, because git quotes a non-ASCII path otherwise, and it would not open.
  const args = ["-z", "--cached", "--others", "--exclude-standard", "--"]
  const listed = execFileSync("git", ["ls-files", ...args, ...pathspecs], {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 64 << 20,
  })
  // A Set, because git lists a file in a merge conflict once for each stage it has.
  return [...new Set(listed.split("\0"))].filter(
    (file) =>
      file !== "" &&
      // A tracked file can be gone, and a nested repository is listed as a folder.
      statSync(join(root, file), { throwIfNoEntry: false })?.isFile()
  )
}
