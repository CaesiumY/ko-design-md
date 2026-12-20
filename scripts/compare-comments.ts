// Temporary, for the comment cleanup only: its last PR deletes this, its module and test.
import { execFileSync } from "node:child_process"
import { existsSync, readFileSync } from "node:fs"
import { compareSources } from "../src/lib/comment-compare"
import { commentLines } from "../src/lib/comment-lint"

const USAGE = "usage: pnpm cleanup:comments-compare [--base <ref>] [--total]"
const CODE_FILE = /\.(ts|tsx|js|mjs)$/
const GENERATED = new Set(["src/routeTree.gen.ts"])

// Null when git fails, which here means a missing ref or a file the base does not have.
function git(...args: Array<string>): string | null {
  try {
    return execFileSync("git", args, {
      encoding: "utf8",
      maxBuffer: 256 << 20,
      stdio: ["ignore", "pipe", "ignore"],
    })
  } catch {
    return null
  }
}

function codeFiles(listed: string): Array<string> {
  const files = listed
    .split("\0")
    .filter((file) => CODE_FILE.test(file) && !GENERATED.has(file))
  return [...new Set(files)].sort()
}

function parseArgs(argv: ReadonlyArray<string>) {
  let base = "origin/main"
  let total = false
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === "--total") total = true
    else if (arg === "--base" && i + 1 < argv.length) base = argv[++i] ?? ""
    else return null
  }
  return base === "" || base.startsWith("-") ? null : { base, total }
}

const args = parseArgs(process.argv.slice(2))
if (args === null) {
  console.error(USAGE)
  process.exit(2)
}

const untracked = git("ls-files", "--others", "--exclude-standard", "-z") ?? ""
const read = (file: string) =>
  existsSync(file) ? readFileSync(file, "utf8") : null
const count = (file: string, text: string | null) =>
  text === null ? 0 : commentLines(file, text).size

if (args.total) {
  const commit = git("rev-parse", "--verify", `${args.base}^{commit}`)?.trim()
  if (commit === undefined) {
    console.error(`cleanup:comments-compare: no commit ${args.base}`)
    process.exit(2)
  }
  const baseFiles = codeFiles(
    git("ls-tree", "-r", "--name-only", "-z", commit) ?? ""
  )
  const treeFiles = codeFiles((git("ls-files", "-z") ?? "") + untracked).filter(
    (file) => existsSync(file)
  )
  let before = 0
  for (const file of baseFiles) {
    before += count(file, git("show", `${commit}:${file}`))
  }
  let after = 0
  for (const file of treeFiles) after += count(file, read(file))
  const change = after - before
  console.log(`Comment lines in all code files (generated files left out):`)
  console.log(
    `  ${args.base} (${commit.slice(0, 7)}): ${before} in ${baseFiles.length} files`
  )
  console.log(`  working tree: ${after} in ${treeFiles.length} files`)
  console.log(`  change: ${change > 0 ? "+" : ""}${change}`)
  process.exit(0)
}

const base = git("merge-base", args.base, "HEAD")?.trim()
if (base === undefined) {
  console.error(
    `cleanup:comments-compare: no merge-base of ${args.base} and HEAD`
  )
  process.exit(2)
}

const files = codeFiles(
  (git("diff", "--name-only", "--no-renames", "-z", base) ?? "") + untracked
)
let codeChanged = 0
let linesBefore = 0
let linesAfter = 0
console.log(
  `Compared ${files.length} code files with ${args.base} (${base.slice(0, 7)}).`
)
for (const file of files) {
  const before = git("show", `${base}:${file}`)
  const after = read(file)
  if (before === null || after === null) {
    codeChanged++
    const what = before === null ? "added" : "deleted"
    console.log(
      `code changed  ${file}: ${what}, comment lines ${count(file, before)} -> ${count(file, after)}`
    )
    continue
  }
  const result = compareSources(file, before, after)
  if (result.kind === "same" || result.kind === "testNames") {
    const { before: from, after: to } = result.commentLines
    linesBefore += from
    linesAfter += to
    const label = result.kind === "same" ? "same" : "test names only"
    console.log(`${label}  ${file}: comment lines ${from} -> ${to}`)
    if (result.kind === "testNames") {
      for (const change of result.changes) {
        console.log(
          `    line ${change.line}: ${change.before} -> ${change.after}`
        )
      }
    }
  } else if (result.kind === "parseError") {
    codeChanged++
    console.log(`does not parse  ${file}:${result.line}: ${result.message}`)
  } else {
    codeChanged++
    console.log(
      `code changed  ${file}:${result.afterLine} (base line ${result.beforeLine}): ` +
        `${result.before} -> ${result.after}`
    )
  }
}
console.log(
  `\nComment lines in files whose code is the same: ${linesBefore} -> ${linesAfter}`
)
if (codeChanged > 0) {
  console.log(`Files whose code changed or does not parse: ${codeChanged}`)
  process.exit(1)
}
