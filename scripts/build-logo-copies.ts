import path from "node:path"
import { buildLogoCopies, checkLogoCopies } from "../src/lib/logo-copies-build"

// Codegen for the small WebP logo copies (public/logos/w72, w240). Which
// originals have one is read from those folders at build time
// (virtual:logo-copies). Spec: issue #895.
//
//   pnpm logos:build   # rewrite every copy
//   pnpm logos:check   # CI gate: fail if a copy drifted from the originals

const DIR = path.resolve(process.cwd(), "public/logos")

async function main() {
  if (process.argv.includes("--check")) {
    const problems = await checkLogoCopies(DIR)
    if (problems.length > 0) {
      for (const p of problems) console.error(`  ✗ ${p}`)
      console.error(`\n[logos] ${problems.length} problem(s)`)
      process.exit(1)
    }
    console.log("[logos] copies in sync with public/logos originals")
    return
  }
  const list = await buildLogoCopies(DIR)
  console.log(
    `[logos] copies: ${Object.entries(list)
      .map(([w, n]) => `${w}px × ${n.length}`)
      .join(", ")}`
  )
}

void main()
