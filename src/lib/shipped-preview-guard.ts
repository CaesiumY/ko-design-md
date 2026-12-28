// A vitest setup file: a test file that reads a shipped preview through
// `node:fs` and is not in SHIPPED_PREVIEW_TESTS fails, so that
// `pnpm test:previews` does not leave it out unnoticed.
//
// It does not see a read by a script the test starts as a child process, or a
// file Vite loads (`?raw`, `import.meta.glob`): add such a test to the list by
// hand. A file whose tests are all skipped is not judged.
import fs from "node:fs"
import { syncBuiltinESMExports } from "node:module"
import { isAbsolute, relative, resolve, sep } from "node:path"
import { fileURLToPath } from "node:url"
import { afterAll, expect } from "vitest"
import { SHIPPED_PREVIEW_TESTS } from "./shipped-preview-tests"
import type { PathOrFileDescriptor } from "node:fs"

const ROOT = process.cwd()
const PREVIEWS = resolve(ROOT, "public/preview")

const READERS = [
  "readFileSync",
  "readFile",
  "openSync",
  "open",
  "createReadStream",
  "openAsBlob",
  "copyFileSync",
  "copyFile",
  "cpSync",
  "cp",
]

const fromRoot = (path: string) => relative(ROOT, path).split(sep).join("/")

const reads = new Set<string>()

type Target = PathOrFileDescriptor | fs.promises.FileHandle

function note(target: Target): void {
  if (
    typeof target !== "string" &&
    !(target instanceof URL) &&
    !Buffer.isBuffer(target)
  ) {
    return
  }
  const path = resolve(
    target instanceof URL ? fileURLToPath(target) : String(target)
  )
  const fromPreviews = relative(PREVIEWS, path)
  // On Windows a path on another drive stays absolute.
  if (isAbsolute(fromPreviews)) return
  const inside = fromPreviews.split(sep)
  // A folder above the previews counts: only a copy can name one.
  const above = inside.every((part) => part === ".." || part === "")
  const shipped = inside[0] !== ".." && !inside[0]?.startsWith("_")
  if (above || shipped) reads.add(fromRoot(path))
}

type Reader = (target: Target, ...rest: Array<never>) => void

function watch(module: object): void {
  const functions = module as Record<string, Reader | undefined>
  for (const name of READERS) {
    const original = functions[name]
    if (original === undefined) continue
    const watched: Reader = (target, ...rest) => {
      note(target)
      return original(target, ...rest)
    }
    functions[name] = Object.assign(watched, original)
  }
}

watch(fs)
watch(fs.promises)
// Named imports of a builtin follow its default export only after this call.
syncBuiltinESMExports()

afterAll(() => {
  const file = fromRoot(expect.getState().testPath ?? "")
  const [read] = reads
  if (read === undefined || SHIPPED_PREVIEW_TESTS.includes(file)) return
  throw new Error(
    `${file} reads ${read}, but \`pnpm test:previews\` does not run it. Add "${file}" to SHIPPED_PREVIEW_TESTS in src/lib/shipped-preview-tests.ts.`
  )
})
