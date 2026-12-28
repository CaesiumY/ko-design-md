// Runs the tests that read a shipped preview, for after an edit under
// public/preview/:
//
//   pnpm test:previews
//
// It is a shorter first look, not a stand-in for `pnpm gates`.
import { spawnSync } from "node:child_process"
import { SHIPPED_PREVIEW_TESTS } from "../src/lib/shipped-preview-tests"

if (process.argv.length > 2) {
  console.error(
    "usage: pnpm test:previews (no arguments; for one file or test name, use pnpm vitest run <file> -t <name>)"
  )
  process.exit(2)
}

const run = spawnSync(
  process.execPath,
  ["node_modules/vitest/vitest.mjs", "run", ...SHIPPED_PREVIEW_TESTS],
  { stdio: "inherit" }
)
if (run.error) throw run.error
process.exit(run.status ?? 1)
