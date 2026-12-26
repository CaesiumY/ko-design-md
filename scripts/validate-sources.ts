// CI guard: audits source-citation integrity across every services/*.md.
//
// Reuses buildDoc() (the site's reading of an entry) and auditSourceCitations()
// (the rule engine) so the check matches exactly what the unit tests cover.
// Run with `pnpm validate:sources`. Exits 1 if any blocking issue is found.
//
// A plain Node script (tsx) rather than a vitest test: vitest hangs ~10s on
// cleanup in this repo, so a script gives a fast, hang-free CI gate over the
// whole catalog. The unit tests run separately via `pnpm test`, which still
// exits 0 despite the hang.

import { readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { splitFrontmatter } from "../src/lib/frontmatter-fence"
import { buildDoc } from "../src/lib/site-frontmatter"
import { auditSourceCitations } from "../src/lib/source-citations"

const SERVICES_DIR = fileURLToPath(new URL("../services", import.meta.url))

function main(): void {
  const files = readdirSync(SERVICES_DIR)
    // No `_` exemption: the site publishes `_`-prefixed files, and
    // `validate:catalog` blocks them (`underscore-entry-file`).
    .filter((f) => f.endsWith(".md"))
    .sort()

  let blockCount = 0
  let warnCount = 0

  for (const file of files) {
    const raw = readFileSync(join(SERVICES_DIR, file), "utf8")

    let doc: ReturnType<typeof buildDoc>
    try {
      doc = buildDoc(`/services/${file}`, raw)
    } catch (e) {
      console.log(`FAIL ${file}  (frontmatter parse error)`)
      console.error(`       ${(e as Error).message}`)
      blockCount++
      continue
    }

    const issues = auditSourceCitations(
      doc.frontmatter.slug,
      doc.body,
      splitFrontmatter(raw)?.frontmatter ?? ""
    )
    const blocks = issues.filter((i) => i.severity === "block")
    const warns = issues.filter((i) => i.severity === "warn")
    blockCount += blocks.length
    warnCount += warns.length

    if (blocks.length) {
      console.log(
        `FAIL ${file}  (${blocks.length} block, ${warns.length} warn)`
      )
    } else if (warns.length) {
      console.log(`warn ${file}  (${warns.length} warn)`)
    } else {
      console.log(`ok   ${file}`)
    }
    for (const i of blocks) console.log(`       BLOCK [${i.rule}] ${i.message}`)
    for (const i of warns) console.log(`       warn  [${i.rule}] ${i.message}`)
  }

  console.log(
    `\n${files.length} files — ${blockCount} blocking, ${warnCount} warning issue(s).`
  )

  if (blockCount > 0) {
    console.error(
      `\nFAILED: ${blockCount} blocking source-citation issue(s) above must be fixed.`
    )
    process.exit(1)
  }
  console.log("\nPASSED: no blocking source-citation issues.")
}

main()
