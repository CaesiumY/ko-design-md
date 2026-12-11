// Shows that a change touched only comments:
//
//   pnpm comments:compare [--base <ref>]
//
// Compares each code file the working tree changed since the merge-base with `--base`
// (default `origin/main`), with comments taken out. Exits 1 when code differs; renamed
// test names are listed but do not fail. The comparison lives in src/lib/comment-compare.ts.
import { execFileSync } from "node:child_process"
import { existsSync, readFileSync } from "node:fs"
import { compareSources, parseCompareArgs } from "../src/lib/comment-compare"
import type { TestNameChange } from "../src/lib/comment-compare"

const CODE_FILE = /\.(ts|tsx|js|mjs)$/

function git(...args: Array<string>): string {
  return execFileSync("git", args, { encoding: "utf8", maxBuffer: 256 << 20 })
}

function changedFiles(base: string): Array<string> {
  const tracked = git("diff", "--name-only", "--no-renames", "-z", base)
  const untracked = git("ls-files", "--others", "--exclude-standard", "-z")
  const files = new Set(
    (tracked + untracked).split("\0").filter((file) => CODE_FILE.test(file))
  )
  return [...files].sort()
}

function atBase(base: string, file: string): string | null {
  try {
    return execFileSync("git", ["show", `${base}:${file}`], {
      encoding: "utf8",
      maxBuffer: 64 << 20,
      stdio: ["ignore", "pipe", "ignore"],
    })
  } catch {
    return null
  }
}

const baseRef = parseCompareArgs(process.argv.slice(2))
if (baseRef === null) {
  console.error("usage: pnpm comments:compare [--base <ref>]")
  process.exit(2)
}
let base: string
try {
  base = execFileSync("git", ["merge-base", baseRef, "HEAD"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  }).trim()
} catch {
  console.error(`comments:compare: no merge-base between ${baseRef} and HEAD`)
  process.exit(2)
}

const codeChanges: Array<string> = []
const testNames: Array<{ file: string; change: TestNameChange }> = []
let same = 0
const files = changedFiles(base)
for (const file of files) {
  const before = atBase(base, file)
  const after = existsSync(file) ? readFileSync(file, "utf8") : null
  if (before === null || after === null) {
    codeChanges.push(`${file}: ${before === null ? "added" : "deleted"}`)
    continue
  }
  const result = compareSources(file, before, after)
  if (result.kind === "same") same++
  else if (result.kind === "testNames") {
    same++
    testNames.push(...result.changes.map((change) => ({ file, change })))
  } else if (result.kind === "parseError") {
    codeChanges.push(
      `${file}:${result.line}: does not parse: ${result.message}`
    )
  } else {
    codeChanges.push(
      `${file}:${result.afterLine} (base line ${result.beforeLine}): ` +
        `${result.before} -> ${result.after}`
    )
  }
}

console.log(
  `Compared ${files.length} code files with ${baseRef} (${base.slice(0, 7)}).`
)
console.log(`Same code once comments are out: ${same}`)
if (testNames.length > 0) {
  console.log(`\nTest names changed: ${testNames.length}`)
  for (const { file, change } of testNames) {
    console.log(`  ${file}:${change.line}: ${change.before} -> ${change.after}`)
  }
}
if (codeChanges.length > 0) {
  console.log(`\nCode differs: ${codeChanges.length}`)
  for (const line of codeChanges) console.log(`  ${line}`)
  process.exit(1)
}
