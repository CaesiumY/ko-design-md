// Reads one known PR through the real GitHub API — CI only, on a push to main:
//
//   pnpm check:pull-reads
//
// Fails, printing what differed, unless GitHub's responses read the way the date
// check needs. Prints that it skipped when run anywhere else.
//
// The judgment and the known PR live in src/lib/pull-reads-check.ts; the reads
// are src/lib/github-pull-reads.ts.
import { githubReads } from "../src/lib/github-pull-reads"
import { KNOWN_PULL, checkPullReads } from "../src/lib/pull-reads-check"

const { outcome, lines } = await checkPullReads(
  githubReads(process.env),
  KNOWN_PULL
)
const print = outcome === "failed" ? console.error : console.log
for (const line of lines) print(`[pull-reads] ${line}`)
print(`[pull-reads] ${outcome.toUpperCase()}`)
if (outcome === "failed") process.exit(1)
