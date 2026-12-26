// Board prep, the check before approval: every line of the finished draft that
// says a value is not known is looked up in the stylesheets the screen
// collection kept, so a value the site has does not reach approval as unknown.
//
// Usage:
//   tsx source-check.ts list  --cache <repo>/.claude/cache/design-md/{slug}
//   tsx source-check.ts check --cache <same>
//
// `list` gathers those lines of `{cache}/draft.md` and the kept originals into
// `{cache}/board-prep/source-check.json`, keeping the answers of lines already
// answered. The main session fills in each line's answer. `check` holds the
// answers (`board-prep/source-check.ts`). When a value was found it writes
// `{cache}/review-source.json`, a review for the draft author, and sends the
// draft back once; a value still found after that is printed for the approval.
//
// Exit codes: 0 listed, or the draft may go to approval, 3 a line is not
// answered or its answer does not hold (PROBLEM lines), 4 back to the author
// with review-source.json, 2 a bad call, 1 failed.

import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import {
  COLLECT_DIR,
  DONE_FILE,
  doneTargets,
  entryCache,
} from "./board-prep/plan"
import {
  CHECK_FILE,
  RETURN_FILE,
  checkFile,
  judge,
  returnReview,
  sheetsOfRecords,
} from "./board-prep/source-check"
import type { CheckFile, Originals } from "./board-prep/source-check"

// This file sits in .claude/skills/design-md/scripts/.
const REPO_ROOT = fileURLToPath(new URL("../../../../", import.meta.url))

const readOrNull = (path: string) =>
  existsSync(path) ? readFileSync(path, "utf8") : null

// Only the pages the marker lists as done are the brand's screens.
function originalsOf(cacheDir: string): Originals {
  const dir = join(cacheDir, COLLECT_DIR)
  return sheetsOfRecords(
    doneTargets(readOrNull(join(dir, DONE_FILE))).map((t) =>
      JSON.parse(readFileSync(join(dir, `${t.name}-${t.width}.json`), "utf8"))
    )
  )
}

// The file as the main session left it: null when there is none, a line saying
// why when it does not read.
function filledIn(cacheDir: string): CheckFile | string | null {
  const text = readOrNull(join(cacheDir, CHECK_FILE))
  if (text === null) return null
  try {
    const file = JSON.parse(text) as Partial<CheckFile> | null
    if (
      Array.isArray(file?.sheets) &&
      Array.isArray(file.lines) &&
      file.lines.every((line: unknown) => line !== null)
    )
      return file as CheckFile
  } catch {
    // said below
  }
  return `${CHECK_FILE} does not read; mend it, or delete it and call list again`
}

function reviewedSince(cacheDir: string, returnPath: string): boolean {
  if (!existsSync(returnPath)) return false
  const sent = statSync(returnPath).mtimeMs
  return readdirSync(cacheDir).some(
    (name) =>
      /^review-\d+\.json$/.test(name) &&
      statSync(join(cacheDir, name)).mtimeMs > sent
  )
}

function blocked(problems: Array<string>): number {
  for (const problem of problems)
    console.error(`[source-check] PROBLEM ${problem}`)
  console.error(
    `[source-check] BLOCKED: ${problems.length} to mend before approval`
  )
  return 3
}

function printUnread({ unread }: Originals): void {
  for (const { page, url, error } of unread)
    console.log(`[source-check] UNREAD ${url} of ${page}: ${error}`)
}

function list(cacheDir: string, draft: string): number {
  const before = filledIn(cacheDir)
  if (typeof before === "string") return blocked([before])
  const file = checkFile(draft, originalsOf(cacheDir), before)
  const out = join(cacheDir, CHECK_FILE)
  mkdirSync(dirname(out), { recursive: true })
  writeFileSync(out, `${JSON.stringify(file, null, 2)}\n`)
  printUnread(file)
  const open = file.lines.filter((line) => line.result === "").length
  console.log(
    `[source-check] LISTED: ${file.lines.length} lines, ${open} to answer, ${file.sheets.length} originals, in ${out}`
  )
  return 0
}

function check(cacheDir: string, draft: string): number {
  const file = filledIn(cacheDir)
  if (file === null) return blocked([`${CHECK_FILE} is missing; call list`])
  if (typeof file === "string") return blocked([file])
  const originals = originalsOf(cacheDir)
  const returnPath = join(cacheDir, RETURN_FILE)
  const sentBack = readOrNull(returnPath)
  const { step, problems, found, unread } = judge(file, {
    draft,
    originals,
    sheetText: (path) => readOrNull(join(cacheDir, path)),
    returnedFor:
      sentBack === null
        ? null
        : (JSON.parse(sentBack) as { draft_sha256: string }).draft_sha256,
    reviewedSince: reviewedSince(cacheDir, returnPath),
  })
  if (step === "blocked") return blocked(problems)
  for (const line of found)
    console.log(
      `[source-check] FOUND line ${line.line} "${line.text}": ${line.found.map((f) => f.value).join(", ")}`
    )
  for (const line of unread)
    console.log(
      `[source-check] NOT_READ line ${line.line} "${line.text}": ${line.note}`
    )
  printUnread(originals)
  if (step === "fix") {
    writeFileSync(
      returnPath,
      `${JSON.stringify(returnReview(draft, found, originals), null, 2)}\n`
    )
    console.log(
      `[source-check] BACK_TO_AUTHOR: ${found.length} lines, in ${returnPath}`
    )
    return 4
  }
  console.log(
    `[source-check] GO_ON: ${found.length} lines still found, ${unread.length} not read`
  )
  return 0
}

function main(): number {
  const [mode, flag, given, ...rest] = process.argv.slice(2)
  if (
    (mode !== "list" && mode !== "check") ||
    flag !== "--cache" ||
    given === undefined ||
    rest.length > 0
  ) {
    console.error("[source-check] usage: list|check --cache <entry cache>")
    return 2
  }
  let cacheDir: string
  try {
    cacheDir = entryCache(given, REPO_ROOT)
  } catch (error) {
    console.error(`[source-check] ${(error as Error).message}`)
    return 2
  }
  const draft = readOrNull(join(cacheDir, "draft.md"))
  if (draft === null) {
    console.error(`[source-check] there is no draft.md in ${cacheDir}`)
    return 2
  }
  return mode === "list" ? list(cacheDir, draft) : check(cacheDir, draft)
}

try {
  process.exit(main())
} catch (error) {
  console.error("[source-check] failed:", error)
  process.exit(1)
}
