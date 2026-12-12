import { readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import { readPreviewSlugs } from "../../scripts/audit-contrast-slugs"
import { readPreviewHalves } from "./preview-halves"
import {
  PREVIEW_STANDARD_BACKLOG,
  backlogProblem,
  standardBlocks,
} from "./preview-standard-backlog"
import { validatePreviewPair } from "./preview-validator"

// The shipped previews against the preview-standard backlog. `validate:previews`
// warns a listed slug and blocks any other; what it cannot see is the list
// being wrong, which is what this holds: a slug listed that already follows
// the standard, and a line with no preview behind it.

const ROOT = fileURLToPath(new URL("../..", import.meta.url))
const PREVIEW = join(ROOT, "public", "preview")
const SERVICES = join(ROOT, "services")

describe("the shipped previews and the preview-standard backlog", () => {
  const { slugs } = readPreviewSlugs(PREVIEW)

  it("finds previews to check", () => {
    expect(slugs.length).toBeGreaterThan(0)
  })

  it("lists only slugs that ship a preview, each once", () => {
    const orphans = PREVIEW_STANDARD_BACKLOG.filter((s) => !slugs.includes(s))
    expect(
      orphans,
      `on PREVIEW_STANDARD_BACKLOG with no preview behind the line: ${orphans.join(", ")}. Take the lines out of src/lib/preview-standard-backlog.ts.`
    ).toEqual([])
    expect(new Set(PREVIEW_STANDARD_BACKLOG).size).toBe(
      PREVIEW_STANDARD_BACKLOG.length
    )
  })

  for (const slug of slugs) {
    it(`${slug}: the list and the preview agree`, () => {
      const halves = readPreviewHalves(join(PREVIEW, slug))
      if (halves === null) throw new Error(`${slug}: no usable preview layout`)
      // Held to "block" whatever the list says: the question is what the
      // standard would stop, and the list is what is being checked.
      const { issues } = validatePreviewPair({
        slug,
        lightRaw: halves.light,
        darkRaw: halves.dark,
        lightBytes: halves.lightBytes,
        darkBytes: halves.darkBytes,
        served: halves.served,
        variantAnchors: halves.variantAnchors,
        designMdRaw: readFileSync(join(SERVICES, `${slug}.md`), "utf8"),
        standard: "block",
      })
      expect(
        backlogProblem(
          slug,
          PREVIEW_STANDARD_BACKLOG.includes(slug),
          standardBlocks(issues)
        )
      ).toBeNull()
    })
  }
})
