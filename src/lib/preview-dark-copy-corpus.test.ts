import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import { readPreviewSlugs } from "../../scripts/audit-contrast-slugs"
import { DARK_OVERRIDE_RULES } from "./dark-sheet-backlog"
import { readPreviewHalves } from "./preview-halves"
import { darkSheetReport } from "./preview-validator-dark-sheet"
import type { DarkSheetReport } from "./preview-validator-dark-sheet"

// The dark sheets of the shipped previews, held to ADR 0015's dark rule.
//
// `validate:previews` already blocks a preview whose dark sheet restates a
// light rule; the same is asserted here so that `pnpm test` names the slug.
// What `validate:previews` cannot see at all is the record in
// `dark-sheet-backlog.ts`: the number of dark rules written outside tokens is
// not a property of one document being right or wrong, it is a number that
// must not move unannounced.

const ROOT = fileURLToPath(new URL("../..", import.meta.url))
const PREVIEW = join(ROOT, "public", "preview")

describe("the dark sheets of the shipped catalogue", () => {
  // Merged previews only: a split pair has no dark sheet to read against light
  // (see `checkDarkSheetCopy`). So that a preview cannot leave these checks by
  // shipping as two files, none may: "ships no preview as two files" below. A
  // directory with no usable preview at all is `missing-preview-file` in
  // `validate:previews`.
  const { slugs, split } = readPreviewSlugs(PREVIEW)

  const reports = new Map<string, DarkSheetReport>()
  function reportOf(slug: string): DarkSheetReport {
    const cached = reports.get(slug)
    if (cached !== undefined) return cached
    const halves = readPreviewHalves(join(PREVIEW, slug))
    if (halves === null) throw new Error(`${slug}: no usable preview layout`)
    const report = darkSheetReport(halves.light, halves.dark)
    reports.set(slug, report)
    return report
  }

  it("finds previews to check", () => {
    // A silent zero here would make every assertion below vacuous.
    expect(slugs.length).toBeGreaterThan(0)
  })

  it("ships no preview as two files", () => {
    expect(
      split,
      `shipped as light.html + dark.html: ${split.join(", ")}. Ship one preview.html carrying both themes instead: the light rules written bare, and a last <style> that says only what dark changes, under [data-theme="dark"] (.claude/rules/preview.md). The dark-sheet checks (dark-sheet-copy, dark-scope-unread, the rule count recorded in DARK_OVERRIDE_RULES) read one document and judge nothing in a pair, where dark.html is the whole page written again. The site's preview frame asks for preview.html as well, so a pair is a preview no visitor is shown.`
    ).toEqual([])
  })

  it("records a rule count only for slugs that ship a merged preview", () => {
    const orphans = Object.keys(DARK_OVERRIDE_RULES).filter(
      (s) => !slugs.includes(s)
    )
    expect(
      orphans,
      `counted in DARK_OVERRIDE_RULES with no merged preview behind the number: ${orphans.join(", ")}. Take the lines out of src/lib/dark-sheet-backlog.ts.`
    ).toEqual([])
  })

  for (const slug of slugs) {
    it(`${slug}: the dark sheet restates no light rule`, () => {
      const { copies } = reportOf(slug)
      expect(
        copies,
        `${slug}: the [data-theme="dark"] sheet restates ${copies.length} light rule(s). \`pnpm validate:previews --slug ${slug} --verbose\` names them and says how to fix them.`
      ).toEqual([])
    })

    it(`${slug}: the number of dark rules written outside tokens is the recorded one`, () => {
      const recorded = DARK_OVERRIDE_RULES[slug] ?? 0
      const { overrideRules } = reportOf(slug)
      const line =
        overrideRules === 0
          ? `remove the "${slug}" line from`
          : `set "${slug}": ${overrideRules} in`
      expect(
        overrideRules,
        overrideRules > recorded
          ? `${slug}: ${overrideRules} [data-theme="dark"] rule(s) set something other than a custom property to a value light does not give it, and ${recorded} are recorded. Write the colour as a token redefined under [data-theme="dark"] instead. Where a token cannot carry the change, ${line} DARK_OVERRIDE_RULES (src/lib/dark-sheet-backlog.ts) and say in the PR what the rule is for. Before recording it, check that the rules are not light rules written again: a dark rule that finds no light rule to be read against is counted here whatever it says, so a copy behind a selector the copy check cannot pair (a scope that does not name the dark theme, a renamed class, a light rule written under [data-theme="light"], one selector out of a light rule's list) arrives as this number and not as dark-sheet-copy. Such a rule is a copy all the same and is not recorded. Where the light rule sits under a scope of its own, write it bare so that dark has it too, and the dark rule is left with what it changes; where the dark rule repeats one selector of a light list, move what differs into a token redefined under [data-theme="dark"] and let the rest go. Either way open the preview in dark before and after, at every width and with hover, press and focus, and check that nothing moved. What is counted is defined at darkSheetReport (src/lib/preview-validator-dark-sheet.ts).`
          : `${slug}: ${overrideRules} [data-theme="dark"] rule(s) set something other than a custom property to a value light does not give it, fewer than the ${recorded} recorded. The record follows the preview down: ${line} DARK_OVERRIDE_RULES (src/lib/dark-sheet-backlog.ts).`
      ).toBe(recorded)
    })
  }
})
