import { existsSync, readFileSync } from "node:fs"
import { posix } from "node:path"
import ts from "typescript"
import { defined } from "./defined"

/**
 * `entries` and every file of this repository they import, however far down,
 * as paths from the repository root. Packages are left out. For the tests that
 * hold a written list of files to what the code loads.
 */
export function importClosure(entries: Array<string>): Array<string> {
  const seen = new Set<string>()
  const visit = (file: string): void => {
    if (seen.has(file)) return
    seen.add(file)
    const { importedFiles } = ts.preProcessFile(readFileSync(file, "utf8"))
    for (const { fileName } of importedFiles) {
      const path = fileName.startsWith("@/")
        ? posix.join("src", fileName.slice(2))
        : posix.join(posix.dirname(file), fileName)
      if (!fileName.startsWith(".") && !fileName.startsWith("@/")) continue
      visit(
        defined(
          [`${path}.ts`, `${path}.tsx`, path].find((p) => existsSync(p)),
          `the file ${file} imports as ${fileName}`
        )
      )
    }
  }
  entries.forEach(visit)
  return [...seen]
}
