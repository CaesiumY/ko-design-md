import { execFileSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { ESLint } from "eslint"
import { describe, expect, it } from "vitest"
import {
  MIGRATION_LIST_FILE,
  UNCHECKED_INDEX_TSCONFIG,
  entriesMatchingNothing,
  isCodeFile,
  isMigrated,
  parseMigrationList,
} from "./unchecked-index"

const entries = parseMigrationList(readFileSync(MIGRATION_LIST_FILE, "utf8"))
const tracked = execFileSync("git", ["ls-files"], { encoding: "utf8" })
  .split("\n")
  .filter((line) => line !== "")

describe("the migration list", () => {
  it("names only entries that cover at least one tracked file", () => {
    expect(entriesMatchingNothing(entries, tracked)).toEqual([])
  })
})

// eslint.config.js is loaded by plain Node, so it turns the list into globs on
// its own instead of importing this TypeScript module. This holds the two
// readings to the same files. Every tracked file is walked, not only code: a
// glob that also matched a listed JSON file would make ESLint parse it.
describe("eslint.config.js", () => {
  const eslint = new ESLint()
  const nearMisses = entries.flatMap((entry) => {
    const stem = entry.replace(/[/*]$/, "")
    return [
      `${stem}x/a.ts`,
      `${stem}.ts`,
      `${stem}-x.ts`,
      `${stem}-x.json`,
      `${stem}/sub/a.ts`,
    ]
  })

  it("types exactly the listed code files with the flagged tsconfig", async () => {
    const mismatched: Array<string> = []
    for (const file of [...tracked, ...nearMisses]) {
      const config:
        | { languageOptions?: { parserOptions?: { project?: string } } }
        | undefined = await eslint.calculateConfigForFile(file)
      const flagged =
        config?.languageOptions?.parserOptions?.project ===
        `./${UNCHECKED_INDEX_TSCONFIG}`
      const listed = isMigrated(file, entries) && isCodeFile(file)
      if (flagged !== listed) {
        mismatched.push(`${file}: lint ${flagged}, list ${listed}`)
      }
    }
    expect(mismatched).toEqual([])
  }, 60_000)
})
