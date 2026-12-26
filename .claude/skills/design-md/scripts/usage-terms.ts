// Usage terms: shows what the brand's own terms say about using its logo,
// colours, text, pictures and fonts, says whether collection may start, and
// keeps the user's answer to the terms that forbid or condition a use. The
// record is `{cache}/usage-terms.json`; its form and where to look are in
// `.claude/skills/design-md/references/usage-terms.md`.
//
// Usage:
//   tsx usage-terms.ts check --cache <repo>/.claude/cache/design-md/{slug}
//   tsx usage-terms.ts answer --cache <same> --said "<the user's words>"
//                                           [--without <subject,subject>]
//
// Exit codes: 0 settled (answer: kept), 3 no record or one that does not read
// (answer: nothing to answer too), 4 the user has to be asked, 5 the terms
// forbid automated collection and the run stops, 2 a bad call, 1 failed.

import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { entryCache } from "./board-prep/plan"
import {
  TERMS_FILE,
  readTerms,
  termsStop,
  termsWithAnswer,
} from "./board-prep/usage-terms"
import type { TermsRow } from "./board-prep/usage-terms"

// This file sits in .claude/skills/design-md/scripts/.
const REPO_ROOT = fileURLToPath(new URL("../../../../", import.meta.url))

const oneLine = (text: string) => text.replace(/\s+/g, " ")

function rowLine(row: TermsRow): string {
  const where = [row.url, row.read_on].filter(Boolean).join(" ")
  const words = row.quote === "" ? "" : ` "${oneLine(row.quote)}"`
  const note = row.note === "" ? "" : ` (${oneLine(row.note)})`
  return `${row.verdict} | ${row.place} | ${row.about.join(", ")} | ${where}${words}${note}`
}

function main(): number {
  const [mode, ...rest] = process.argv.slice(2)
  const flags = new Map<string, string>()
  let bad = rest.length % 2 !== 0
  for (let i = 0; i + 1 < rest.length; i += 2) {
    const flag = rest[i] ?? ""
    if (!["--cache", "--said", "--without"].includes(flag) || flags.has(flag))
      bad = true
    flags.set(flag, rest[i + 1] ?? "")
  }
  const cache = flags.get("--cache")
  const said = flags.get("--said")
  // An empty item is refused: dropped, it would read as allowing every use.
  const without = flags
    .get("--without")
    ?.split(",")
    .map((s) => s.trim())
  const ok =
    !bad &&
    cache !== undefined &&
    ((mode === "check" && said === undefined && without === undefined) ||
      (mode === "answer" && said !== undefined && said.trim() !== ""))
  if (!ok) {
    console.error(
      '[terms] usage: check --cache <entry cache> | answer --cache <entry cache> --said "<the user\'s words>" [--without <subject,subject>]'
    )
    return 2
  }
  let path: string
  try {
    path = join(entryCache(cache, REPO_ROOT), TERMS_FILE)
  } catch (error) {
    console.error(`[terms] ${(error as Error).message}`)
    return 2
  }

  const text = existsSync(path) ? readFileSync(path, "utf8") : null
  const terms = readTerms(text)
  if (terms.status === "missing") {
    console.log(`[terms] TERMS_MISSING: ${path} is not written yet`)
    return 3
  }
  if (terms.status === "broken") {
    for (const problem of terms.problems)
      console.log(`[terms] PROBLEM ${problem}`)
    return 3
  }

  if (terms.status === "stop") {
    for (const row of terms.rows) console.log(`[terms] ROW ${rowLine(row)}`)
    console.log(`[terms] STOP: ${termsStop(terms)}`)
    return 5
  }

  if (mode === "answer") {
    if (terms.blocking.length === 0) {
      console.log("[terms] PROBLEM no term forbids or conditions a use")
      return 3
    }
    let answered: string
    try {
      const now = new Date().toISOString()
      answered = termsWithAnswer(text, said ?? "", without ?? [], now)
    } catch (error) {
      console.error(`[terms] --without: ${(error as Error).message}`)
      return 2
    }
    writeFileSync(path, answered)
    console.log(`[terms] ANSWER_KEPT in ${path}`)
    return 0
  }

  for (const row of terms.rows) console.log(`[terms] ROW ${rowLine(row)}`)
  if (terms.unknown.length > 0)
    console.log(`[terms] NOT_FOUND ${terms.unknown.join(", ")}`)
  if (terms.status === "ask") {
    console.log(
      `[terms] ASK: show the user the ${terms.blocking.length} rows that forbid or condition a use, and stop until they answer`
    )
    return 4
  }
  if (terms.answer !== null) {
    const { answered_at, said: words, without: left } = terms.answer
    console.log(`[terms] ANSWER ${answered_at} "${oneLine(words)}"`)
    if (left.length > 0) console.log(`[terms] WITHOUT ${left.join(", ")}`)
  }
  console.log("[terms] SETTLED")
  return 0
}

try {
  process.exit(main())
} catch (error) {
  console.error("[terms] failed:", error)
  process.exit(1)
}
