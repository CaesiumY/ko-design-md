import { readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { defined } from "./defined"

const ROOT = process.cwd()
const TEMPLATE_DIR = join(ROOT, ".github/ISSUE_TEMPLATE")

function readRepoFile(path: string): string {
  return readFileSync(join(ROOT, path), "utf8")
}

// GitHub issue forms silently drop any `labels:` entry that doesn't match an
// existing repo label, with no error. .github/labels.json is a checked-in
// snapshot of `gh label list`; refresh it whenever a label changes on GitHub
// (CONTRIBUTING.md §6), or this test passes against a stale roster.
describe("issue template labels", () => {
  const knownLabels = new Set<string>(
    (
      JSON.parse(readRepoFile(".github/labels.json")) as Array<{
        name: string
      }>
    ).map((l) => l.name)
  )

  const templateFiles = readdirSync(TEMPLATE_DIR).filter((f) =>
    f.endsWith(".yml")
  )

  it("finds issue templates to check", () => {
    // Guards against the corpus silently going empty (e.g. the directory
    // moving) and this whole describe block passing on zero assertions.
    expect(templateFiles.length).toBeGreaterThan(0)
  })

  for (const file of templateFiles) {
    const raw = readFileSync(join(TEMPLATE_DIR, file), "utf8")
    // A bare presence check, independent of format — config.yml (the
    // template chooser) genuinely has no `labels:` line and is the only file
    // meant to skip the assertion below.
    if (!/^labels:/m.test(raw)) continue

    // Issue forms declare labels as a top-level `labels: [...]` line — a
    // JSON-ish array of double-quoted strings. A checker that skipped what it
    // can't parse would leave a label unverified with no signal, so any other
    // `labels:` shape (multi-line array, single quotes, …) fails here.
    it(`${file}'s declared labels all exist on the repo`, () => {
      const match = raw.match(/^labels:\s*(\[.*\])\s*$/m)
      expect(
        match,
        `${file} has a labels: field this checker doesn't understand ` +
          `(expected a single-line, double-quoted JSON array) — rewrite it ` +
          `in that form, or extend the regex in this test to parse it`
      ).not.toBeNull()

      let declared: Array<string>
      try {
        declared = JSON.parse(
          defined(match?.[1], `${file}'s labels array`)
        ) as Array<string>
      } catch (err) {
        // A regex match doesn't guarantee valid JSON inside the brackets
        // (trailing comma, single-quoted strings, …); fail with a message, not
        // a JSON.parse stack trace.
        throw new Error(
          `${file}'s labels: array matched the expected shape but isn't ` +
            `valid JSON: ${(err as Error).message}`
        )
      }

      const missing = declared.filter((label) => !knownLabels.has(label))
      expect(
        missing,
        `${file} names a label GitHub doesn't have — issues filed from it ` +
          `will silently get created without it`
      ).toEqual([])
    })
  }
})
