// The list of hex colours in the research's colour and component sections that
// the draft does not have, written by the /design-md skill for the reviewer.
//
// Usage:
//   tsx omitted-colours.ts <research.md> <draft.md> <omitted-colours.json>
//
// The list is of one draft, so it is written anew at every call.
//
// Exit 0: the list is written, empty or not (it blocks nothing).
// Exit 1: a file could not be read or written, or the research lacks a section.
// Exit 2: wrong arguments, one path given twice among them. A link to the
//   same file, or its name in another letter case, is not seen as the same path.

import { readFileSync, writeFileSync } from "node:fs"
import { resolve } from "node:path"
import { omittedColours } from "./oklch-table/omitted"

const [researchPath, draftPath, listPath, ...rest] = process.argv.slice(2)

if (!researchPath || !draftPath || !listPath || rest.length > 0) {
  console.error(
    "usage: pnpm list:omitted-colours <research.md> <draft.md> <omitted-colours.json>"
  )
  process.exit(2)
}
const paths = [researchPath, draftPath, listPath].map((path) => resolve(path))
if (new Set(paths).size < paths.length) {
  console.error(
    "omitted colours: the research, the draft and the list must be three files, " +
      `got ${[researchPath, draftPath, listPath].join(", ")}`
  )
  process.exit(2)
}

try {
  const items = omittedColours(
    readFileSync(researchPath, "utf8"),
    readFileSync(draftPath, "utf8")
  )
  writeFileSync(listPath, `${JSON.stringify({ items }, null, 2)}\n`, "utf8")
  console.log(`omitted colours: ${items.length} items in ${listPath}`)
} catch (error) {
  console.error(
    `omitted colours failed: ${error instanceof Error ? error.message : error}`
  )
  process.exit(1)
}
