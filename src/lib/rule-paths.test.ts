import { spawnSync } from "node:child_process"
import { readdirSync } from "node:fs"
import { posix } from "node:path"
import { describe, expect, it } from "vitest"
import { parse } from "yaml"
import { splitFrontmatter } from "./frontmatter-fence"
import { repoFiles } from "./repo-files"
import {
  CATALOG_RULES,
  DESIGN_MD_AFTER_RESEARCH_SCRIPT,
  DESIGN_MD_APPROVE_SCRIPT,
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
  DESIGN_MD_DIGEST_SCRIPT,
  DESIGN_MD_INVENTORY_TEST,
  DESIGN_MD_LEDGER_SCRIPT,
  DESIGN_MD_LOGO_SCRIPT,
  DESIGN_MD_OKLCH_TABLE_SCRIPT,
  DESIGN_MD_OKLCH_TABLE_SOURCE,
  DESIGN_MD_REFERENCES_DIR,
  DESIGN_MD_REPORT_SCRIPT,
  DESIGN_MD_REVIEW_PREP_SCRIPT,
  DESIGN_MD_REVISE_SCRIPT,
  DESIGN_MD_SKILL,
  DESIGN_MD_SKILL_DIR,
  PREVIEW_RULES,
  RULES_DIR,
  readRepoFile,
} from "./skill-asset-paths"

// Claude Code loads a rule file whole when a file matching its `paths:` is
// opened, so a glob wider than the rules costs every session that opens an
// unrelated file. Its matcher cannot be called from here;
// `posix.matchesGlob` stands in for it. Three forms Claude Code takes fail here
// though a file is there, so a rule file writes them another way: several globs
// in one comma-separated string as a list, `*.md` for every folder as
// `**/*.md`, and `/src/a.ts` without its leading slash.

// Claude Code loads a rule file without `paths:` in every session, so having
// none is no fault.
function globsIn(text: string): Array<string> {
  const { frontmatter = "" } = splitFrontmatter(text) ?? {}
  const parsed = parse(frontmatter) as { paths?: string | Array<string> } | null
  return [parsed?.paths ?? []].flat()
}

const globsOf = (rules: string) => globsIn(readRepoFile(rules))

const reads = (rules: string, file: string) =>
  globsOf(rules).some((glob) => posix.matchesGlob(file, glob))

// Takes the glob as written: an ignored folder takes in any path below it.
function ignoredByGit(glob: string): boolean {
  const args = ["check-ignore", "-q", "--", glob]
  const { status, stderr, error } = spawnSync("git", args, { encoding: "utf8" })
  // Git answers 0 or 1; any other status is a failure to answer.
  if (status !== 0 && status !== 1) {
    throw new Error(`git ${args.join(" ")} failed: ${stderr}`, {
      cause: error,
    })
  }
  return status === 0
}

// `files` comes from git, which lists nothing in a place it ignores, such as a
// cache folder, so a line for one is right to match no file.
function deadGlobs(globs: Array<string>, files: Array<string>): Array<string> {
  return globs.filter((glob) => {
    // In the onboarding skill, a test left behind under a renamed script's old
    // name does not count. Elsewhere it does: some lines name a test itself.
    const inSkill = glob.startsWith(`${DESIGN_MD_SKILL_DIR}/`)
    const matched = files.some(
      (file) =>
        posix.matchesGlob(file, glob) && !(inSkill && file.endsWith(".test.ts"))
    )
    return !matched && !ignoredByGit(glob)
  })
}

describe("a `paths:` line", () => {
  it("is read from the frontmatter, and from nowhere else", () => {
    expect(
      globsIn('---\npaths:\n  - "a/**"\n  - b.ts\n---\n# Rules\n')
    ).toEqual(["a/**", "b.ts"])
    expect(globsIn('---\npaths: "a/**"\n---\n')).toEqual(["a/**"])
    expect(globsIn("# Rules\n\n---\n\n- **a**: b\n\n---\n")).toEqual([])
  })

  it("is dead when it matches no file, except where git ignores", () => {
    const files = ["src/lib/kept.ts", "src/lib/a.test.ts"]
    const alive = [
      "src/lib/kept*",
      "src/lib/a.test.ts",
      ".claude/cache/design-md/**",
    ]
    const dead = ["src/lib/gone.ts", "src/lib/gone*", "src/gone/**"]
    expect(deadGlobs([...alive, ...dead], files)).toEqual(dead)
  })

  it("is dead in the onboarding skill when only a test is left to match", () => {
    const scripts = `${DESIGN_MD_SKILL_DIR}/scripts`
    const files = [`${scripts}/kept.ts`, `${scripts}/renamed.test.ts`]
    const dead = [`${scripts}/renamed*`]
    expect(deadGlobs([`${scripts}/kept*`, ...dead], files)).toEqual(dead)
  })

  // When the last file a line matches is renamed, the file would otherwise drop
  // out of its rules without a sound.
  it("names a file that is there, in every rule file", () => {
    const ruleFiles = repoFiles([`${RULES_DIR}/*.md`])
    expect(ruleFiles).toEqual(
      expect.arrayContaining([PREVIEW_RULES, CATALOG_RULES])
    )
    const files = repoFiles([])
    const dead = ruleFiles.flatMap((rules) =>
      deadGlobs(globsOf(rules), files).map((glob) => `${rules}: ${glob}`)
    )
    expect(dead).toEqual([])
  }, 60_000)
})

describe.each([PREVIEW_RULES, CATALOG_RULES])("paths of %s", (rules) => {
  it("leaves out a board prep script the rules do not cover", () => {
    expect(reads(rules, DESIGN_MD_INVENTORY_TEST)).toBe(false)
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
    DESIGN_MD_LEDGER_SCRIPT,
    DESIGN_MD_DIGEST_SCRIPT,
    DESIGN_MD_AFTER_RESEARCH_SCRIPT,
    DESIGN_MD_REPORT_SCRIPT,
    DESIGN_MD_LOGO_SCRIPT,
    DESIGN_MD_BOARD_LIST_SCRIPT,
    DESIGN_MD_APPROVE_SCRIPT,
    DESIGN_MD_REVIEW_PREP_SCRIPT,
    DESIGN_MD_REVISE_SCRIPT,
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
