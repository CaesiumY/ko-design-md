// Write which commit this checkout measured, for CI's `contrast` job to upload
// beside its numbers. `pnpm audit:contrast:rebaseline` compares it with HEAD.
//
//   pnpm exec tsx scripts/record-contrast-commit.ts <folder>
//
// The record and what it is for are in `src/lib/rebaseline-run.ts`. Reads the
// event from GITHUB_EVENT_NAME, and exits non-zero without it.

import { execFileSync } from "node:child_process"
import { mkdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { COMMIT_FILE, recordCommit } from "../src/lib/rebaseline-run"
import { fail } from "./contrast-artifact-io"

const git = (...args: Array<string>): string =>
  execFileSync("git", args, { encoding: "utf8" })

const dir = process.argv[2]
if (dir === undefined || dir === "") {
  fail("Error: usage: tsx scripts/record-contrast-commit.ts <folder>")
}
const commit = git("rev-parse", "HEAD").trim()
const text = recordCommit(
  process.env["GITHUB_EVENT_NAME"] ?? "",
  commit,
  git("cat-file", "commit", commit)
)
mkdirSync(dir, { recursive: true })
writeFileSync(join(dir, COMMIT_FILE), text, "utf8")
console.log(text)
