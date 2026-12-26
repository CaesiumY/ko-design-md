// Colour table entry point, run by the /design-md skill after research.
//
// Usage:
//   tsx oklch-table.ts <tokens.json> <research.md> <oklch-table.md> [<path>...]
//
// Converts the hex, rgb()/rgba(), hsl()/hsla(), oklab() and color(srgb …)
// colours of the value ledger (board prep's `tokens.json`) to OKLCH, carries
// its oklch() colours as written, and writes them as a table; with no ledger
// written, the colours of the research document instead. The paths after the
// three are a board the user brought (files, or folders read with everything
// under them) or the source check's review. A board's colours get rows only
// with a ledger; the review's do either way, those of the values it found. A
// table that already exists is kept, so a resumed run does not rebuild it;
// delete it when the research is written again.
//
// Exit 0 — the table is there (written now, or kept).
// Exit 1 — the material could not be read or the table not written.
// Exit 2 — wrong arguments.

import { readTextFiles } from "./board-prep/inventory"
import { writeOklchTable } from "./oklch-table/table"

const [ledgerPath, researchPath, tablePath, ...brought] = process.argv.slice(2)

if (!ledgerPath || !researchPath || !tablePath) {
  console.error(
    "usage: pnpm build:oklch-table <tokens.json> <research.md> <oklch-table.md> [<brought board path>...]"
  )
  process.exit(2)
}

try {
  const outcome = writeOklchTable(
    ledgerPath,
    researchPath,
    tablePath,
    readTextFiles(brought)
  )
  console.log(`oklch table ${outcome}: ${tablePath}`)
} catch (error) {
  console.error(
    `oklch table failed: ${error instanceof Error ? error.message : error}`
  )
  process.exit(1)
}
