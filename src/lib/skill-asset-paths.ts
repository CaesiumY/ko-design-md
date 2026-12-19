import { readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"

// Every repo-relative path under `.claude/` that a test asserts against, plus the
// one skill-owned asset that deliberately lives outside it (the eval suite), in
// one place. Deliberately NOT a path builder — the visible literal list is itself
// the contract. Assembling paths from segments would let a renamed directory
// slip through as a plausible-looking string; a literal here fails
// `skill-asset-paths.test.ts` on the next run instead.

export const DESIGN_MD_SKILL = ".claude/skills/design-md/SKILL.md"
export const DESIGN_MD_TEMPLATE =
  ".claude/skills/design-md/references/design-md-template.md"
export const DESIGN_MD_RUBRIC_DESIGN =
  ".claude/skills/design-md/references/rubric-design.md"
export const DESIGN_MD_RUBRIC_PREVIEW =
  ".claude/skills/design-md/references/rubric-preview.md"
export const DESIGN_MD_STITCH_FORMAT =
  ".claude/skills/design-md/references/stitch-format.md"

// The board-prep reference inputs and templates, read by the guard test
// beside them. A directory here is one that test walks or lists, taking
// whatever files it finds. Every file the test opens by name has its own
// literal below, so renaming one fails the existence check in
// `skill-asset-paths.test.ts` rather than surfacing as a missing-file error.
export const DESIGN_MD_BOARD_PREP_DIR = ".claude/skills/design-md/board-prep"
export const DESIGN_MD_BOARD_PREP_README =
  ".claude/skills/design-md/board-prep/README.md"
export const DESIGN_MD_BOARD_PREP_TEMPLATES =
  ".claude/skills/design-md/board-prep/templates"
export const DESIGN_MD_BOARD_PREP_FIXTURES =
  ".claude/skills/design-md/board-prep/fixtures"
export const DESIGN_MD_BOARD_PREP_SAMPLE_BOARD =
  ".claude/skills/design-md/board-prep/fixtures/sample-board/Sample.dc.html"
export const DESIGN_MD_BOARD_PREP_KB_CLAIMS =
  ".claude/skills/design-md/board-prep/fixtures/kbstar/claims"
export const DESIGN_MD_BOARD_PREP_KB_VERIFY =
  ".claude/skills/design-md/board-prep/fixtures/kbstar/verify"
export const DESIGN_MD_BOARD_PREP_KB_ADOPTED =
  ".claude/skills/design-md/board-prep/fixtures/kbstar/verify/adopted.json"
export const DESIGN_MD_BOARD_PREP_KB_LEDGER =
  ".claude/skills/design-md/board-prep/fixtures/kbstar/ledger/tokens.json"
export const DESIGN_MD_BOARD_PREP_KB_LEDGER_CHECK =
  ".claude/skills/design-md/board-prep/fixtures/kbstar/ledger/tokens-check.json"
export const DESIGN_MD_BOARD_PREP_KB_OKLCH_TABLE =
  ".claude/skills/design-md/board-prep/fixtures/kbstar/ledger/oklch-table.md"
export const DESIGN_MD_BOARD_PREP_KB_CANVAS =
  ".claude/skills/design-md/board-prep/fixtures/kbstar/board/canvas.json"
export const DESIGN_MD_BOARD_PREP_KB_REVIEW =
  ".claude/skills/design-md/board-prep/fixtures/kbstar/review/board-review-1.json"
export const DESIGN_MD_BOARD_PREP_KB_BOARD_KEYS =
  ".claude/skills/design-md/board-prep/fixtures/kbstar/review/board-keys.json"
export const DESIGN_MD_BOARD_PREP_KB_CHANGED_KEYS =
  ".claude/skills/design-md/board-prep/fixtures/kbstar/review/changed-keys-r1.json"

// The screen-collection results both brands produced. The collector's
// unit test tallies samples rebuilt from each file and expects the file's own
// lines back. The kbstar files are the record shape the collector writes; a
// nol file is that record's `collected` block on its own.
export const DESIGN_MD_BOARD_PREP_KB_COLLECT_BRANCH_1440 =
  ".claude/skills/design-md/board-prep/fixtures/kbstar/collect/render-branch-1440.json"
export const DESIGN_MD_BOARD_PREP_KB_COLLECT_BRANCH_375 =
  ".claude/skills/design-md/board-prep/fixtures/kbstar/collect/render-branch-375.json"
export const DESIGN_MD_BOARD_PREP_KB_COLLECT_OBANK_1440 =
  ".claude/skills/design-md/board-prep/fixtures/kbstar/collect/render-obank-main-1440.json"
export const DESIGN_MD_BOARD_PREP_NOL_COLLECT_1440 =
  ".claude/skills/design-md/board-prep/fixtures/nol/collect/home1440_collect.json"
export const DESIGN_MD_BOARD_PREP_NOL_COLLECT_375 =
  ".claude/skills/design-md/board-prep/fixtures/nol/collect/home375_collect.json"

// Board prep's scripts. The collector's CLI test runs the browser check and the
// collector with no browser installed; the board-prep contract test holds the
// skill's `pnpm board-prep:*` commands to the package scripts that run these.
export const DESIGN_MD_CHECK_BROWSER_SCRIPT =
  ".claude/skills/design-md/scripts/check-browser.ts"
export const DESIGN_MD_COLLECT_SCREENS_SCRIPT =
  ".claude/skills/design-md/scripts/collect-screens.ts"
export const DESIGN_MD_ENV_CHECK_SCRIPT =
  ".claude/skills/design-md/scripts/env-check.ts"
export const DESIGN_MD_LIST_CACHE_FILES_SCRIPT =
  ".claude/skills/design-md/scripts/list-cache-files.ts"
export const DESIGN_MD_RENDER_BOARD_SCRIPT =
  ".claude/skills/design-md/scripts/render-board.ts"
export const DESIGN_MD_PLACE_CANVAS_SCRIPT =
  ".claude/skills/design-md/scripts/place-canvas.ts"
// Where the collector's flags are parsed, read for the flags the prose passes.
export const DESIGN_MD_BOARD_PREP_PLAN_SOURCE =
  ".claude/skills/design-md/scripts/board-prep/plan.ts"
// An entry cache the collector's CLI test makes for itself and removes after
// (the cache folder is gitignored). The collector only writes directly under
// this repository's `.claude/cache/design-md`, so the test cannot use a temp
// folder. Not in `ALL_SKILL_ASSET_PATHS`: it exists only while that test runs.
export const DESIGN_MD_COLLECT_TEST_CACHE =
  ".claude/cache/design-md/zz-collect-screens-test"
// The entry cache the env-check CLI test makes for itself and removes after,
// for the same reason as the collector's above. Not in `ALL_SKILL_ASSET_PATHS`.
export const DESIGN_MD_ENV_CHECK_TEST_CACHE =
  ".claude/cache/design-md/zz-env-check-test"
// The research half of board prep's procedure, which Stage 4b2 points at.
export const DESIGN_MD_BOARD_PREP_RESEARCH =
  ".claude/skills/design-md/references/board-prep-research.md"
// The board half: the artboard and canvas formats and the board's two
// commands. The skill does not point to it yet.
export const DESIGN_MD_BOARD_PREP_BOARD =
  ".claude/skills/design-md/references/board-prep-board.md"
// Where the board commands' flags are parsed.
export const DESIGN_MD_BOARD_PREP_BOARD_FILES_SOURCE =
  ".claude/skills/design-md/scripts/board-prep/board-files.ts"

// The skill's reference docs, all read for the saved workflows their prose runs.
export const DESIGN_MD_REFERENCES_DIR = ".claude/skills/design-md/references"
// Saved workflow scripts. The workflow wiring test holds every script in this
// folder to the shared tier table and its file name to its meta.name, and
// checks that each name the skill runs has a script here.
export const WORKFLOWS_DIR = ".claude/workflows"
// The one-agent check board prep runs before anything else, by this name.
export const BOARD_PREP_ENV_CHECK_WORKFLOW =
  ".claude/workflows/board-prep-env-check.js"

// The script Stage 5b runs through its package script.
export const DESIGN_MD_OKLCH_TABLE_SCRIPT =
  ".claude/skills/design-md/scripts/oklch-table.ts"

export const DOCS_CRAWLER_SKILL = ".claude/skills/docs-crawler/SKILL.md"
export const PREVIEW_PROSE_AUDIT_SKILL =
  ".claude/skills/preview-prose-audit/SKILL.md"
export const USE_DESIGN_MD_SKILL = ".claude/skills/use-design-md/SKILL.md"
export const USE_DESIGN_MD_APPLY_GUIDE =
  ".claude/skills/use-design-md/references/apply-guide.md"

// A rule file that restates a preview prompt's rule (the closed list of text a
// preview may carry), read by the tagline contract test.
export const PREVIEW_RULES = ".claude/rules/preview.md"
// The catalog rule file, which restates the `logo` URL form the draft gate
// takes, read by the logo policy test.
export const CATALOG_RULES = ".claude/rules/catalog.md"

// The consumer skill's `claude plugin eval` suite. It lives OUTSIDE the skill
// directory because skills.sh copies that directory wholesale into consumer
// projects. Cases reach the skill through their own `plugins:` path;
// `use-design-md-eval-suite.test.ts` checks that every case still does.
export const USE_DESIGN_MD_EVALS = "evals/use-design-md"
export const USE_DESIGN_MD_SKILL_DIR = ".claude/skills/use-design-md"

export const RESEARCH_COLLECTOR_AGENT = ".claude/agents/research-collector.md"
export const DESIGN_MD_AUTHOR_AGENT = ".claude/agents/design-md-author.md"
export const DESIGN_MD_REVIEWER_AGENT = ".claude/agents/design-md-reviewer.md"
export const PREVIEW_HTML_AUTHOR_AGENT = ".claude/agents/preview-html-author.md"
export const PREVIEW_HTML_REVIEWER_AGENT =
  ".claude/agents/preview-html-reviewer.md"

// The five agents the /design-md pipeline drives. Order matches the pipeline's
// own stage order, which is how the machine-gate test reads it.
export const DESIGN_MD_AGENT_PATHS = [
  RESEARCH_COLLECTOR_AGENT,
  DESIGN_MD_AUTHOR_AGENT,
  DESIGN_MD_REVIEWER_AGENT,
  PREVIEW_HTML_AUTHOR_AGENT,
  PREVIEW_HTML_REVIEWER_AGENT,
] as const

export const SKILLS_DIR = ".claude/skills"

// Which project skills leave this repo and which never do. `skill-distribution.
// test.ts` cross-checks these two lists against the directories on disk, each
// SKILL.md's `metadata.internal` flag, and the marketplace manifest — so adding
// a skill without declaring it here fails rather than shipping by accident.
export const PUBLIC_SKILLS = ["use-design-md"] as const
export const INTERNAL_SKILLS = [
  "design-md",
  "docs-crawler",
  "preview-prose-audit",
] as const

export const ALL_SKILL_ASSET_PATHS = [
  DESIGN_MD_SKILL,
  DESIGN_MD_TEMPLATE,
  DESIGN_MD_RUBRIC_DESIGN,
  DESIGN_MD_RUBRIC_PREVIEW,
  DESIGN_MD_STITCH_FORMAT,
  DESIGN_MD_BOARD_PREP_DIR,
  DESIGN_MD_BOARD_PREP_README,
  DESIGN_MD_BOARD_PREP_TEMPLATES,
  DESIGN_MD_BOARD_PREP_FIXTURES,
  DESIGN_MD_BOARD_PREP_SAMPLE_BOARD,
  DESIGN_MD_BOARD_PREP_KB_CLAIMS,
  DESIGN_MD_BOARD_PREP_KB_VERIFY,
  DESIGN_MD_BOARD_PREP_KB_ADOPTED,
  DESIGN_MD_BOARD_PREP_KB_LEDGER,
  DESIGN_MD_BOARD_PREP_KB_LEDGER_CHECK,
  DESIGN_MD_BOARD_PREP_KB_OKLCH_TABLE,
  DESIGN_MD_BOARD_PREP_KB_CANVAS,
  DESIGN_MD_BOARD_PREP_KB_REVIEW,
  DESIGN_MD_BOARD_PREP_KB_BOARD_KEYS,
  DESIGN_MD_BOARD_PREP_KB_CHANGED_KEYS,
  DESIGN_MD_BOARD_PREP_KB_COLLECT_BRANCH_1440,
  DESIGN_MD_BOARD_PREP_KB_COLLECT_BRANCH_375,
  DESIGN_MD_BOARD_PREP_KB_COLLECT_OBANK_1440,
  DESIGN_MD_BOARD_PREP_NOL_COLLECT_1440,
  DESIGN_MD_BOARD_PREP_NOL_COLLECT_375,
  DESIGN_MD_CHECK_BROWSER_SCRIPT,
  DESIGN_MD_COLLECT_SCREENS_SCRIPT,
  DESIGN_MD_ENV_CHECK_SCRIPT,
  DESIGN_MD_LIST_CACHE_FILES_SCRIPT,
  DESIGN_MD_RENDER_BOARD_SCRIPT,
  DESIGN_MD_PLACE_CANVAS_SCRIPT,
  DESIGN_MD_BOARD_PREP_PLAN_SOURCE,
  DESIGN_MD_BOARD_PREP_RESEARCH,
  DESIGN_MD_BOARD_PREP_BOARD,
  DESIGN_MD_BOARD_PREP_BOARD_FILES_SOURCE,
  DESIGN_MD_OKLCH_TABLE_SCRIPT,
  DESIGN_MD_REFERENCES_DIR,
  WORKFLOWS_DIR,
  BOARD_PREP_ENV_CHECK_WORKFLOW,
  DOCS_CRAWLER_SKILL,
  PREVIEW_PROSE_AUDIT_SKILL,
  USE_DESIGN_MD_SKILL,
  USE_DESIGN_MD_APPLY_GUIDE,
  PREVIEW_RULES,
  CATALOG_RULES,
  USE_DESIGN_MD_SKILL_DIR,
  USE_DESIGN_MD_EVALS,
  ...DESIGN_MD_AGENT_PATHS,
] as const

export function readRepoFile(path: string): string {
  return readFileSync(join(process.cwd(), path), "utf8")
}

/**
 * The preview validator's source, read across every `preview-validator*.ts`
 * module (tests aside), so a test that looks for a rule id, a message or a
 * threshold finds it in whichever module holds that check.
 */
export function readPreviewValidator(): string {
  return readdirSync(join(process.cwd(), "src/lib"))
    .filter((f) => /^preview-validator.*(?<!\.test)\.ts$/.test(f))
    .sort()
    .map((f) => readRepoFile(`src/lib/${f}`))
    .join("\n")
}
