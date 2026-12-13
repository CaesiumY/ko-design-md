// The incremental `noUncheckedIndexedAccess` check: tsc runs over the whole
// repository with the flag on (tsconfig.unchecked-index.json), and only errors
// in paths on the migration list (unchecked-index-paths.txt) fail. Filtering
// the output, rather than narrowing the tsconfig's include, keeps errors that
// an imported unlisted file would otherwise drag in out of the verdict.
// CLI wrapper: scripts/typecheck-unchecked-index.ts.

/** The migration list, relative to the repository root. */
export const MIGRATION_LIST_FILE = "unchecked-index-paths.txt"

/** tsconfig.json with the flag on, relative to the repository root. */
export const UNCHECKED_INDEX_TSCONFIG = "tsconfig.unchecked-index.json"

/** What tsc left behind: its exit status and everything it printed. */
export interface TscRun {
  status: number | null
  output: string
}

export interface TscVerdict {
  /** Diagnostics that fail the check, as tsc printed them. Empty = pass. */
  failures: Array<string>
  /** Diagnostics in paths not yet on the list. */
  ignored: number
}

/** `path(line,col): error TSnnnn: message`, as `tsc --pretty false` prints. */
const LOCATED = /^(.+?)\(\d+,\d+\): error TS\d+: /

/** A single file entry: no `/` or `*` at the end, so it must name a file. */
const CODE_FILE = /\.(?:ts|tsx|js|mjs)$/

/**
 * The entries of the migration list. A line is a directory (`src/og/`), a
 * file-name prefix inside one directory (`src/lib/contrast-*`), or one file
 * (`src/lib/defined.ts`); blank lines and `#` lines are skipped. Throws on an
 * entry that could silently cover the wrong files, and on a list that is not
 * sorted (JavaScript's default string order) or holds an entry twice.
 */
export function parseMigrationList(text: string): Array<string> {
  const entries: Array<string> = []
  for (const line of text.split(/\r?\n/)) {
    if (line.trim() === "" || line.startsWith("#")) continue
    refuseEntry(line)
    const previous = entries.at(-1)
    if (previous === line) {
      throw new Error(`migration list holds \`${line}\` twice`)
    }
    if (previous !== undefined && previous > line) {
      throw new Error(
        `migration list entry \`${line}\` comes after \`${previous}\`; keep the list sorted`
      )
    }
    entries.push(line)
  }
  return entries
}

// In order: the first that applies names the problem.
const ENTRY_PROBLEMS: ReadonlyArray<[(entry: string) => boolean, string]> = [
  [(e) => e !== e.trim(), "has leading or trailing spaces"],
  [(e) => e.includes("\\"), "must use forward slashes"],
  [
    (e) => e.startsWith("/") || e.startsWith("./"),
    "must be repository-relative, with no leading `/` or `./`",
  ],
  [
    (e) => e.includes("*") && e.indexOf("*") !== e.length - 1,
    "may hold `*` only at the end, as a file-name prefix",
  ],
  [
    (e) => e.endsWith("*") && !e.includes("/"),
    "needs its directory before `*`, or it reads the whole repository's top level",
  ],
  [
    (e) => !e.endsWith("/") && !e.endsWith("*") && !CODE_FILE.test(e),
    "must end with `/` for a directory, `*` for a file-name prefix, or name a code file",
  ],
]

function refuseEntry(entry: string): void {
  const problem = ENTRY_PROBLEMS.find(([applies]) => applies(entry))
  if (problem !== undefined) {
    throw new Error(`migration list entry \`${entry}\` ${problem[1]}`)
  }
}

/** True for a file tsc and ESLint read; a listed JSON file is never linted. */
export function isCodeFile(path: string): boolean {
  return CODE_FILE.test(path)
}

/** The entries no path in `files` falls under. */
export function entriesMatchingNothing(
  entries: ReadonlyArray<string>,
  files: ReadonlyArray<string>
): Array<string> {
  return entries.filter(
    (entry) => !files.some((file) => isMigrated(file, [entry]))
  )
}

/** True when `path` falls under a list entry. */
export function isMigrated(
  path: string,
  entries: ReadonlyArray<string>
): boolean {
  const file = path.replaceAll("\\", "/")
  return entries.some((entry) => {
    if (entry.endsWith("/")) return file.startsWith(entry)
    if (entry.endsWith("*")) {
      const prefix = entry.slice(0, -1)
      return file.startsWith(prefix) && !file.slice(prefix.length).includes("/")
    }
    return file === entry
  })
}

/** Sorts tsc's diagnostics into those that fail the check and those ignored. */
export function judgeTscRun(
  run: TscRun,
  entries: ReadonlyArray<string>
): TscVerdict {
  const failures: Array<string> = []
  let ignored = 0
  const found = diagnostics(run.output)
  // Either way the output cannot be trusted to hold every error, so filtering
  // it down to nothing must not read as a pass.
  if (run.status === null) {
    failures.push("tsc ended with no exit status (killed, or never started)")
  } else if (run.status !== 0 && found.length === 0) {
    failures.push(`tsc failed (exit ${run.status}) without printing an error`)
  }
  for (const diagnostic of found) {
    const file = LOCATED.exec(diagnostic)?.[1]
    if (file !== undefined && !isMigrated(file, entries)) {
      ignored++
      continue
    }
    failures.push(diagnostic)
  }
  return { failures, ignored }
}

/**
 * tsc's output split into diagnostics. An indented line continues the one
 * above it (the "Type 'undefined' is not assignable" detail), so it is kept
 * or dropped with that diagnostic.
 */
function diagnostics(output: string): Array<string> {
  const found: Array<string> = []
  for (const line of output.split(/\r?\n/)) {
    if (line.trim() === "") continue
    const last = found.at(-1)
    if (/^\s/.test(line) && last !== undefined) {
      found[found.length - 1] = `${last}\n${line}`
    } else {
      found.push(line)
    }
  }
  return found
}
