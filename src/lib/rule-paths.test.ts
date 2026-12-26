import { readdirSync } from "node:fs"
import { posix } from "node:path"
import { describe, expect, it } from "vitest"
import { parse } from "yaml"
import {
  CATALOG_RULES,
  DESIGN_MD_AFTER_RESEARCH_SCRIPT,
  DESIGN_MD_APPROVE_BOARD_SCRIPT,
  DESIGN_MD_BOARD_LIST_SCRIPT,
  DESIGN_MD_BOARD_PREP_AFTER_RESEARCH_SOURCE,
  DESIGN_MD_BOARD_PREP_APPROVAL_SOURCE,
  DESIGN_MD_BOARD_PREP_ARTBOARD_TEMPLATE,
  DESIGN_MD_BOARD_PREP_BOARD_LIST_SOURCE,
  DESIGN_MD_BOARD_PREP_DIGEST_SOURCE,
  DESIGN_MD_BOARD_PREP_LEDGER_SOURCE,
  DESIGN_MD_BOARD_PREP_LEDGER_TEMPLATE,
  DESIGN_MD_BOARD_PREP_LOGO_SOURCE,
  DESIGN_MD_BOARD_PREP_REFUTE_TEMPLATE,
  DESIGN_MD_BOARD_PREP_REPORT_SOURCE,
  DESIGN_MD_BOARD_PREP_REVIEW_SOURCE,
  DESIGN_MD_BOARD_PREP_REVIEW_TEMPLATE,
  DESIGN_MD_BOARD_PREP_REVISE_SOURCE,
  DESIGN_MD_INVENTORY_TEST,
  DESIGN_MD_LOGO_CANDIDATES_SCRIPT,
  DESIGN_MD_OKLCH_TABLE_SCRIPT,
  DESIGN_MD_OKLCH_TABLE_SOURCE,
  DESIGN_MD_REFERENCES_DIR,
  DESIGN_MD_RESEARCH_DIGEST_SCRIPT,
  DESIGN_MD_RESEARCH_REPORT_SCRIPT,
  DESIGN_MD_REVIEW_PREP_SCRIPT,
  DESIGN_MD_REVISE_BOARD_SCRIPT,
  DESIGN_MD_SKILL,
  DESIGN_MD_SKILL_DIR,
  DESIGN_MD_VALUE_LEDGER_SCRIPT,
  PREVIEW_RULES,
  readRepoFile,
} from "./skill-asset-paths"

// Claude Code loads a rule file whole when a file matching its `paths:` is
// opened, so a glob wider than the rules costs every session that opens an
// unrelated file. Its matcher cannot be called from here;
// `posix.matchesGlob` stands in for it.

function globsOf(rules: string): Array<string> {
  const frontmatter = readRepoFile(rules).split(/^---$/m)[1] ?? ""
  return (parse(frontmatter) as { paths: Array<string> }).paths
}

const reads = (rules: string, file: string) =>
  globsOf(rules).some((glob) => posix.matchesGlob(file, glob))

describe.each([PREVIEW_RULES, CATALOG_RULES])("paths of %s", (rules) => {
  it("leaves out a board prep script the rules do not cover", () => {
    expect(reads(rules, DESIGN_MD_INVENTORY_TEST)).toBe(false)
  })

  // A renamed script would otherwise drop out of the rules without a sound. A
  // test left behind under the old name does not keep its glob alive.
  it("names no onboarding skill path that matches nothing", () => {
    const files = readdirSync(DESIGN_MD_SKILL_DIR, {
      recursive: true,
      withFileTypes: true,
    })
      .filter((entry) => entry.isFile() && !entry.name.endsWith(".test.ts"))
      .map((entry) =>
        posix.join(entry.parentPath.replaceAll("\\", "/"), entry.name)
      )
    const dead = globsOf(rules)
      .filter((glob) => glob.startsWith(`${DESIGN_MD_SKILL_DIR}/`))
      .filter((glob) => !files.some((file) => posix.matchesGlob(file, glob)))
    expect(dead).toEqual([])
  })

  it("takes in the onboarding skill's body and references", () => {
    const references = readdirSync(DESIGN_MD_REFERENCES_DIR).map((name) =>
      posix.join(DESIGN_MD_REFERENCES_DIR, name)
    )
    expect(references).not.toEqual([])
    const missed = [DESIGN_MD_SKILL, ...references].filter(
      (file) => !reads(rules, file)
    )
    expect(missed).toEqual([])
  })
})

it("keeps the catalog rules on the scripts and modules that write down or judge value grades, logo and policy choices", () => {
  const missed = [
    DESIGN_MD_OKLCH_TABLE_SCRIPT,
    DESIGN_MD_VALUE_LEDGER_SCRIPT,
    DESIGN_MD_RESEARCH_DIGEST_SCRIPT,
    DESIGN_MD_AFTER_RESEARCH_SCRIPT,
    DESIGN_MD_RESEARCH_REPORT_SCRIPT,
    DESIGN_MD_LOGO_CANDIDATES_SCRIPT,
    DESIGN_MD_BOARD_LIST_SCRIPT,
    DESIGN_MD_APPROVE_BOARD_SCRIPT,
    DESIGN_MD_REVIEW_PREP_SCRIPT,
    DESIGN_MD_REVISE_BOARD_SCRIPT,
    DESIGN_MD_OKLCH_TABLE_SOURCE,
    DESIGN_MD_BOARD_PREP_LEDGER_SOURCE,
    DESIGN_MD_BOARD_PREP_DIGEST_SOURCE,
    DESIGN_MD_BOARD_PREP_AFTER_RESEARCH_SOURCE,
    DESIGN_MD_BOARD_PREP_REPORT_SOURCE,
    DESIGN_MD_BOARD_PREP_LOGO_SOURCE,
    DESIGN_MD_BOARD_PREP_BOARD_LIST_SOURCE,
    DESIGN_MD_BOARD_PREP_APPROVAL_SOURCE,
    DESIGN_MD_BOARD_PREP_REVIEW_SOURCE,
    DESIGN_MD_BOARD_PREP_REVISE_SOURCE,
  ].filter((file) => !reads(CATALOG_RULES, file))
  expect(missed).toEqual([])
})

it("keeps the catalog rules on the board prep templates", () => {
  const missed = [
    DESIGN_MD_BOARD_PREP_ARTBOARD_TEMPLATE,
    DESIGN_MD_BOARD_PREP_REVIEW_TEMPLATE,
    DESIGN_MD_BOARD_PREP_REFUTE_TEMPLATE,
    DESIGN_MD_BOARD_PREP_LEDGER_TEMPLATE,
  ].filter((file) => !reads(CATALOG_RULES, file))
  expect(missed).toEqual([])
})

it("keeps the preview rules on the templates that draw and review artboards", () => {
  const missed = [
    DESIGN_MD_BOARD_PREP_ARTBOARD_TEMPLATE,
    DESIGN_MD_BOARD_PREP_REVIEW_TEMPLATE,
  ].filter((file) => !reads(PREVIEW_RULES, file))
  expect(missed).toEqual([])
})
