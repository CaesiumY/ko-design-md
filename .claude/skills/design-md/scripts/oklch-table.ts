// Colour table entry point (#786), run by the /design-md skill after research.
//
// Usage:
//   tsx oklch-table.ts <research.md> <oklch-table.md>
//
// Converts the hex and rgb()/rgba() colours of the research document to OKLCH
// and writes them as a table. A table that already exists is kept, so a resumed
// run does not rebuild it; delete it when the research is written again.
//
// Exit 0 — the table is there (written now, or kept).
// Exit 1 — the research file could not be read or the table not written.
// Exit 2 — wrong arguments.

import { writeOklchTable } from "./oklch-table/table"

const [researchPath, tablePath, ...rest] = process.argv.slice(2)

if (!researchPath || !tablePath || rest.length > 0) {
  console.error("usage: pnpm build:oklch-table <research.md> <oklch-table.md>")
  process.exit(2)
}

try {
  const outcome = writeOklchTable(researchPath, tablePath)
  console.log(`oklch table ${outcome}: ${tablePath}`)
} catch (error) {
  console.error(
    `oklch table failed: ${error instanceof Error ? error.message : error}`
  )
  process.exit(1)
}
