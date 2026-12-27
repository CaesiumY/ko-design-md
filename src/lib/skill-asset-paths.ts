import { readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"

// Prompt tests take the section cutters from here, beside the readers.
export { markdownIntro, markdownSection } from "./markdown-section"

// Every repo-relative path under `.claude/` that a test asserts against, plus the
// one skill-owned asset that deliberately lives outside it (the eval suite), in
// one place. Deliberately NOT a path builder — the visible literal list is itself
// the contract. Assembling paths from segments would let a renamed directory
// slip through as a plausible-looking string; a literal here fails
// `skill-asset-paths.test.ts` on the next run instead.

export const DESIGN_MD_SKILL_DIR = ".claude/skills/design-md"
export const DESIGN_MD_SKILL = ".claude/skills/design-md/SKILL.md"
export const DESIGN_MD_TEMPLATE =
  ".claude/skills/design-md/references/design-md-template.md"
export const DESIGN_MD_RUBRIC_DESIGN =
  ".claude/skills/design-md/references/rubric-design.md"
export const DESIGN_MD_RUBRIC_PREVIEW =
  ".claude/skills/design-md/references/rubric-preview.md"
export const DESIGN_MD_STITCH_FORMAT =
  ".claude/skills/design-md/references/stitch-format.md"

// The skill's reference docs: the stage references below, and all of them read
// for the saved workflows their prose runs.
export const DESIGN_MD_REFERENCES_DIR = ".claude/skills/design-md/references"

// The stage references: each holds one stage's detail, and the body names it
// with a pointer line inside that stage (`design-md-skill-references.test.ts`).
export const DESIGN_MD_STAGE_4_INPUTS =
  ".claude/skills/design-md/references/stage-4-inputs.md"
export const DESIGN_MD_STAGE_6_SOURCE_CHECK =
  ".claude/skills/design-md/references/stage-6-source-check.md"
export const DESIGN_MD_STAGE_9_GATHER_ART =
  ".claude/skills/design-md/references/stage-9-gather-art.md"
export const DESIGN_MD_STAGE_9_OBSERVE_REVIEW =
  ".claude/skills/design-md/references/stage-9-observe-and-review.md"
export const DESIGN_MD_STAGE_10_REGISTRATIONS =
  ".claude/skills/design-md/references/stage-10-registrations.md"
export const DESIGN_MD_STAGE_11_OG =
  ".claude/skills/design-md/references/stage-11-og.md"
export const DESIGN_MD_STAGE_12_VERIFICATION =
  ".claude/skills/design-md/references/stage-12-verification.md"
export const DESIGN_MD_STAGE_13_REPORT =
  ".claude/skills/design-md/references/stage-13-report.md"

export const DESIGN_MD_STAGE_REFERENCES = [
  { path: DESIGN_MD_STAGE_4_INPUTS, stage: "## Stage 4 —" },
  { path: DESIGN_MD_STAGE_6_SOURCE_CHECK, stage: "## Stage 6 —" },
  { path: DESIGN_MD_STAGE_9_GATHER_ART, stage: "## Stage 9 —" },
  { path: DESIGN_MD_STAGE_9_OBSERVE_REVIEW, stage: "## Stage 9 —" },
  { path: DESIGN_MD_STAGE_10_REGISTRATIONS, stage: "## Stage 10 —" },
  { path: DESIGN_MD_STAGE_11_OG, stage: "## Stage 11 —" },
  { path: DESIGN_MD_STAGE_12_VERIFICATION, stage: "## Stage 12 —" },
  { path: DESIGN_MD_STAGE_13_REPORT, stage: "## Stage 13 —" },
] as const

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
// The usage terms check: it shows the record and keeps the user's answer.
export const DESIGN_MD_USAGE_TERMS_SCRIPT =
  ".claude/skills/design-md/scripts/usage-terms.ts"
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
export const DESIGN_MD_VALUE_LEDGER_SCRIPT =
  ".claude/skills/design-md/scripts/value-ledger.ts"
export const DESIGN_MD_RESEARCH_DIGEST_SCRIPT =
  ".claude/skills/design-md/scripts/research-digest.ts"
export const DESIGN_MD_RESEARCH_SCRIPT =
  ".claude/skills/design-md/scripts/research.ts"
export const DESIGN_MD_AFTER_RESEARCH_SCRIPT =
  ".claude/skills/design-md/scripts/after-research.ts"
export const DESIGN_MD_RESEARCH_REPORT_SCRIPT =
  ".claude/skills/design-md/scripts/research-report.ts"
export const DESIGN_MD_BOARD_LIST_SCRIPT =
  ".claude/skills/design-md/scripts/board-list.ts"
export const DESIGN_MD_CHECK_BOARDS_SCRIPT =
  ".claude/skills/design-md/scripts/check-boards.ts"
export const DESIGN_MD_COMPARE_IMPORTED_SCRIPT =
  ".claude/skills/design-md/scripts/compare-imported.ts"
// The board approval: the decision table, the approval file with the board's
// hash, the approved decisions document and the published board's check.
export const DESIGN_MD_APPROVE_BOARD_SCRIPT =
  ".claude/skills/design-md/scripts/approve-board.ts"
// The reading copies of an approved board, which the research agent reads.
export const DESIGN_MD_COPY_BOARD_SCRIPT =
  ".claude/skills/design-md/scripts/copy-board.ts"
// The pictures uploaded before the artboards are drawn, and their table.
export const DESIGN_MD_BOARD_PICTURES_SCRIPT =
  ".claude/skills/design-md/scripts/board-pictures.ts"
// The logo candidates: the pick waiting for approval, the list the collection
// saved, and the pick made on a brought board's approval screen.
export const DESIGN_MD_LOGO_CANDIDATES_SCRIPT =
  ".claude/skills/design-md/scripts/logo-candidates.ts"
export const DESIGN_MD_REVIEW_PREP_SCRIPT =
  ".claude/skills/design-md/scripts/review-prep.ts"
// The steps between review rounds: the findings check, the fix targets, the
// round markers and the user's corrections.
export const DESIGN_MD_REVISE_BOARD_SCRIPT =
  ".claude/skills/design-md/scripts/revise-board.ts"
// The check of a finished draft against the kept stylesheets, before approval.
export const DESIGN_MD_SOURCE_CHECK_SCRIPT =
  ".claude/skills/design-md/scripts/source-check.ts"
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
// The entry cache the value ledger's CLI test makes for itself and removes
// after, for the same reason as the collector's above. Not in
// `ALL_SKILL_ASSET_PATHS`.
export const DESIGN_MD_VALUE_LEDGER_TEST_CACHE =
  ".claude/cache/design-md/zz-value-ledger-test"
// The entry cache the research digest's CLI test makes for itself and removes
// after, for the same reason as the collector's above. Not in
// `ALL_SKILL_ASSET_PATHS`.
export const DESIGN_MD_RESEARCH_DIGEST_TEST_CACHE =
  ".claude/cache/design-md/zz-research-digest-test"
// The entry cache the research steps' CLI test makes for itself and removes
// after, for the same reason. Not in `ALL_SKILL_ASSET_PATHS`.
export const DESIGN_MD_RESEARCH_TEST_CACHE =
  ".claude/cache/design-md/zz-research-test"
// The entry cache the research report check's CLI test makes for itself and
// removes after, for the same reason. Not in `ALL_SKILL_ASSET_PATHS`.
export const DESIGN_MD_RESEARCH_REPORT_TEST_CACHE =
  ".claude/cache/design-md/zz-research-report-test"
// The entry cache the after-research check's CLI test makes for itself and
// removes after, for the same reason. Not in `ALL_SKILL_ASSET_PATHS`.
export const DESIGN_MD_AFTER_RESEARCH_TEST_CACHE =
  ".claude/cache/design-md/zz-after-research-test"
// The entry cache the imported-board comparison's CLI test makes for itself
// and removes after, for the same reason. Not in `ALL_SKILL_ASSET_PATHS`.
export const DESIGN_MD_COMPARE_IMPORTED_TEST_CACHE =
  ".claude/cache/design-md/zz-compare-imported-test"
// The entry cache the board approval's CLI test makes for itself and removes
// after, for the same reason. Not in `ALL_SKILL_ASSET_PATHS`.
export const DESIGN_MD_APPROVE_BOARD_TEST_CACHE =
  ".claude/cache/design-md/zz-approve-board-test"
// The same for the reading copies' CLI test.
export const DESIGN_MD_COPY_BOARD_TEST_CACHE =
  ".claude/cache/design-md/zz-copy-board-test"
// The entry cache the board pictures' CLI test makes for itself and removes
// after, for the same reason. Not in `ALL_SKILL_ASSET_PATHS`.
export const DESIGN_MD_BOARD_PICTURES_TEST_CACHE =
  ".claude/cache/design-md/zz-board-pictures-test"
// The entry cache the logo candidates' CLI test makes for itself and removes
// after, for the same reason. Not in `ALL_SKILL_ASSET_PATHS`.
export const DESIGN_MD_LOGO_CANDIDATES_TEST_CACHE =
  ".claude/cache/design-md/zz-logo-candidates-test"
// The same for the usage terms' CLI test.
export const DESIGN_MD_USAGE_TERMS_TEST_CACHE =
  ".claude/cache/design-md/zz-usage-terms-test"
// The same for the board revision's CLI test.
export const DESIGN_MD_REVISE_BOARD_TEST_CACHE =
  ".claude/cache/design-md/zz-revise-board-test"
// The same for the artboard format check's CLI test.
export const DESIGN_MD_CHECK_BOARDS_TEST_CACHE =
  ".claude/cache/design-md/zz-check-boards-test"
// The same for the CLI test of the check against the kept stylesheets.
export const DESIGN_MD_SOURCE_CHECK_TEST_CACHE =
  ".claude/cache/design-md/zz-source-check-test"
// The research half of board prep's procedure, which Stage 4b2 points at.
export const DESIGN_MD_BOARD_PREP_RESEARCH =
  ".claude/skills/design-md/references/board-prep-research.md"
// Where to look for a brand's usage terms and how to judge them, read before
// Stage 4a and wherever a brand is recommended.
export const DESIGN_MD_USAGE_TERMS =
  ".claude/skills/design-md/references/usage-terms.md"
// The board half: the artboard and canvas formats and the board's two
// commands, which Stage 4's inputs reference points at.
export const DESIGN_MD_BOARD_PREP_BOARD =
  ".claude/skills/design-md/references/board-prep-board.md"
// Where the board commands' flags are parsed.
export const DESIGN_MD_BOARD_PREP_BOARD_FILES_SOURCE =
  ".claude/skills/design-md/scripts/board-prep/board-files.ts"

// The board prep templates, the OKLCH table module and the board prep script
// modules the catalog rules cover, held inside that rule file's `paths:` by
// `rule-paths.test.ts`, which holds the first two templates inside the preview
// rules' `paths:` as well.
export const DESIGN_MD_BOARD_PREP_ARTBOARD_TEMPLATE =
  ".claude/skills/design-md/board-prep/templates/artboard-author-and-revise.md"
export const DESIGN_MD_BOARD_PREP_REVIEW_TEMPLATE =
  ".claude/skills/design-md/board-prep/templates/board-review.md"
export const DESIGN_MD_BOARD_PREP_REFUTE_TEMPLATE =
  ".claude/skills/design-md/board-prep/templates/cluster-and-refute.md"
export const DESIGN_MD_BOARD_PREP_LEDGER_TEMPLATE =
  ".claude/skills/design-md/board-prep/templates/value-ledger.md"
export const DESIGN_MD_OKLCH_TABLE_SOURCE =
  ".claude/skills/design-md/scripts/oklch-table/table.ts"
export const DESIGN_MD_BOARD_PREP_LEDGER_SOURCE =
  ".claude/skills/design-md/scripts/board-prep/ledger.ts"
export const DESIGN_MD_BOARD_PREP_DIGEST_SOURCE =
  ".claude/skills/design-md/scripts/board-prep/digest.ts"
export const DESIGN_MD_BOARD_PREP_AFTER_RESEARCH_SOURCE =
  ".claude/skills/design-md/scripts/board-prep/after-research.ts"
export const DESIGN_MD_BOARD_PREP_REPORT_SOURCE =
  ".claude/skills/design-md/scripts/board-prep/report.ts"
export const DESIGN_MD_BOARD_PREP_LOGO_SOURCE =
  ".claude/skills/design-md/scripts/board-prep/logo.ts"
export const DESIGN_MD_BOARD_PREP_BOARD_LIST_SOURCE =
  ".claude/skills/design-md/scripts/board-prep/board-list.ts"
export const DESIGN_MD_BOARD_PREP_APPROVAL_SOURCE =
  ".claude/skills/design-md/scripts/board-prep/approval.ts"
export const DESIGN_MD_BOARD_PREP_REVIEW_SOURCE =
  ".claude/skills/design-md/scripts/board-prep/review.ts"
export const DESIGN_MD_BOARD_PREP_REVISE_SOURCE =
  ".claude/skills/design-md/scripts/board-prep/revise.ts"

// Saved workflow scripts. The workflow wiring test holds every script in this
// folder to the shared tier table and its file name to its meta.name, and
// checks that each name the skill runs has a script here.
export const WORKFLOWS_DIR = ".claude/workflows"
// The one-agent check board prep runs before anything else, by this name.
export const BOARD_PREP_ENV_CHECK_WORKFLOW =
  ".claude/workflows/board-prep-env-check.js"
// The layer agents that write the value ledger from the screen records.
export const BOARD_PREP_VALUE_LEDGER_WORKFLOW =
  ".claude/workflows/board-prep-value-ledger.js"
// Research design and per-angle extraction, each round of the research half.
export const BOARD_PREP_RESEARCH_DESIGN_WORKFLOW =
  ".claude/workflows/board-prep-research-design.js"
export const BOARD_PREP_EXTRACT_WORKFLOW =
  ".claude/workflows/board-prep-extract.js"
// Clustering, the refute lenses and the absence re-checks, per claim bundle.
export const BOARD_PREP_REFUTE_WORKFLOW =
  ".claude/workflows/board-prep-refute.js"
// The gap check after each round's adoption: the next round's tasks.
export const BOARD_PREP_GAPS_WORKFLOW = ".claude/workflows/board-prep-gaps.js"
// The research report's writer and its value checker, after the last round.
export const BOARD_PREP_REPORT_WORKFLOW =
  ".claude/workflows/board-prep-report.js"
// The board brief (decision candidates and the board list) and the artboard
// authors, the first steps of the board half.
export const BOARD_PREP_BRIEF_WORKFLOW = ".claude/workflows/board-prep-brief.js"
export const BOARD_PREP_ARTBOARDS_WORKFLOW =
  ".claude/workflows/board-prep-artboards.js"
// The board review's four axes and the merge into a round file, run by the
// review and revision loop.
export const BOARD_PREP_REVIEW_WORKFLOW =
  ".claude/workflows/board-prep-review.js"
// The fixes after a review round: the ledger and the decisions, then the
// artboards the revision script picked.
export const BOARD_PREP_REVISE_WORKFLOW =
  ".claude/workflows/board-prep-revise.js"

// The script Stage 5b runs through its package script.
export const DESIGN_MD_OKLCH_TABLE_SCRIPT =
  ".claude/skills/design-md/scripts/oklch-table.ts"
// The script Stage 6b runs through its package script.
export const DESIGN_MD_OMITTED_COLOURS_SCRIPT =
  ".claude/skills/design-md/scripts/omitted-colours.ts"

// A board prep script's test that has nothing to do with catalog or preview
// rules, held outside both rule files' `paths:` by `rule-paths.test.ts`.
export const DESIGN_MD_INVENTORY_TEST =
  ".claude/skills/design-md/scripts/board-prep/inventory.test.ts"

export const DOCS_CRAWLER_SKILL = ".claude/skills/docs-crawler/SKILL.md"
export const PREVIEW_PROSE_AUDIT_SKILL =
  ".claude/skills/preview-prose-audit/SKILL.md"
export const USE_DESIGN_MD_SKILL = ".claude/skills/use-design-md/SKILL.md"
export const USE_DESIGN_MD_APPLY_GUIDE =
  ".claude/skills/use-design-md/references/apply-guide.md"

// A rule file that restates a preview prompt's rule (the closed list of text a
// preview may carry) and the browser install command, read by the tagline and
// board prep contract tests.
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

// The agent types the board prep workflows run as, one per set of tools.
export const BOARD_PREP_FILES_AGENT = ".claude/agents/board-prep-files.md"
export const BOARD_PREP_WEB_AGENT = ".claude/agents/board-prep-web.md"
export const BOARD_PREP_BROWSER_AGENT = ".claude/agents/board-prep-browser.md"
export const BOARD_PREP_AGENT_PATHS = [
  BOARD_PREP_FILES_AGENT,
  BOARD_PREP_WEB_AGENT,
  BOARD_PREP_BROWSER_AGENT,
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
  DESIGN_MD_SKILL_DIR,
  DESIGN_MD_SKILL,
  DESIGN_MD_TEMPLATE,
  DESIGN_MD_RUBRIC_DESIGN,
  DESIGN_MD_RUBRIC_PREVIEW,
  DESIGN_MD_STITCH_FORMAT,
  DESIGN_MD_REFERENCES_DIR,
  ...DESIGN_MD_STAGE_REFERENCES.map((r) => r.path),
  DESIGN_MD_BOARD_PREP_DIR,
  DESIGN_MD_BOARD_PREP_README,
  DESIGN_MD_BOARD_PREP_TEMPLATES,
  DESIGN_MD_BOARD_PREP_ARTBOARD_TEMPLATE,
  DESIGN_MD_BOARD_PREP_REVIEW_TEMPLATE,
  DESIGN_MD_BOARD_PREP_REFUTE_TEMPLATE,
  DESIGN_MD_BOARD_PREP_LEDGER_TEMPLATE,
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
  DESIGN_MD_INVENTORY_TEST,
  DESIGN_MD_USAGE_TERMS,
  DESIGN_MD_USAGE_TERMS_SCRIPT,
  DESIGN_MD_CHECK_BROWSER_SCRIPT,
  DESIGN_MD_COLLECT_SCREENS_SCRIPT,
  DESIGN_MD_ENV_CHECK_SCRIPT,
  DESIGN_MD_LIST_CACHE_FILES_SCRIPT,
  DESIGN_MD_RENDER_BOARD_SCRIPT,
  DESIGN_MD_PLACE_CANVAS_SCRIPT,
  DESIGN_MD_VALUE_LEDGER_SCRIPT,
  DESIGN_MD_RESEARCH_DIGEST_SCRIPT,
  DESIGN_MD_RESEARCH_SCRIPT,
  DESIGN_MD_AFTER_RESEARCH_SCRIPT,
  DESIGN_MD_RESEARCH_REPORT_SCRIPT,
  DESIGN_MD_BOARD_LIST_SCRIPT,
  DESIGN_MD_CHECK_BOARDS_SCRIPT,
  DESIGN_MD_COMPARE_IMPORTED_SCRIPT,
  DESIGN_MD_APPROVE_BOARD_SCRIPT,
  DESIGN_MD_COPY_BOARD_SCRIPT,
  DESIGN_MD_BOARD_PICTURES_SCRIPT,
  DESIGN_MD_LOGO_CANDIDATES_SCRIPT,
  DESIGN_MD_REVIEW_PREP_SCRIPT,
  DESIGN_MD_REVISE_BOARD_SCRIPT,
  DESIGN_MD_SOURCE_CHECK_SCRIPT,
  DESIGN_MD_BOARD_PREP_PLAN_SOURCE,
  DESIGN_MD_BOARD_PREP_RESEARCH,
  DESIGN_MD_BOARD_PREP_BOARD,
  DESIGN_MD_BOARD_PREP_BOARD_FILES_SOURCE,
  DESIGN_MD_BOARD_PREP_LEDGER_SOURCE,
  DESIGN_MD_BOARD_PREP_DIGEST_SOURCE,
  DESIGN_MD_BOARD_PREP_AFTER_RESEARCH_SOURCE,
  DESIGN_MD_BOARD_PREP_REPORT_SOURCE,
  DESIGN_MD_BOARD_PREP_LOGO_SOURCE,
  DESIGN_MD_BOARD_PREP_BOARD_LIST_SOURCE,
  DESIGN_MD_BOARD_PREP_APPROVAL_SOURCE,
  DESIGN_MD_BOARD_PREP_REVIEW_SOURCE,
  DESIGN_MD_BOARD_PREP_REVISE_SOURCE,
  DESIGN_MD_OKLCH_TABLE_SCRIPT,
  DESIGN_MD_OMITTED_COLOURS_SCRIPT,
  DESIGN_MD_OKLCH_TABLE_SOURCE,
  DESIGN_MD_REFERENCES_DIR,
  WORKFLOWS_DIR,
  BOARD_PREP_ENV_CHECK_WORKFLOW,
  BOARD_PREP_VALUE_LEDGER_WORKFLOW,
  BOARD_PREP_RESEARCH_DESIGN_WORKFLOW,
  BOARD_PREP_EXTRACT_WORKFLOW,
  BOARD_PREP_REFUTE_WORKFLOW,
  BOARD_PREP_GAPS_WORKFLOW,
  BOARD_PREP_REPORT_WORKFLOW,
  BOARD_PREP_BRIEF_WORKFLOW,
  BOARD_PREP_ARTBOARDS_WORKFLOW,
  BOARD_PREP_REVIEW_WORKFLOW,
  BOARD_PREP_REVISE_WORKFLOW,
  DOCS_CRAWLER_SKILL,
  PREVIEW_PROSE_AUDIT_SKILL,
  USE_DESIGN_MD_SKILL,
  USE_DESIGN_MD_APPLY_GUIDE,
  PREVIEW_RULES,
  CATALOG_RULES,
  USE_DESIGN_MD_SKILL_DIR,
  USE_DESIGN_MD_EVALS,
  ...DESIGN_MD_AGENT_PATHS,
  ...BOARD_PREP_AGENT_PATHS,
] as const

export function readRepoFile(path: string): string {
  return readFileSync(join(process.cwd(), path), "utf8")
}

// A line in a skill body that hands the agent a stage reference to read there,
// by its path from the repository root like the body's other read steps.
export const STAGE_REFERENCE_POINTER =
  /^Read `(\.claude\/[a-z0-9/-]+\/references\/[a-z0-9-]+\.md)` now\b[^\n]*$/gm

// The one reference the body sends the agent to in passing. It answers a
// question a user asks before there is a brand, which no stage's detail covers.
const READ_IN_PASSING = { path: DESIGN_MD_USAGE_TERMS, stage: "## Stage 2 —" }

/**
 * The lines of a skill body that have the agent read a `references/` document
 * other than through a pointer line to a registered stage reference. It looks
 * at one line at a time. A document named after the word `read` in the same
 * sentence counts as read, even when the sentence only cites it or says that a
 * subagent reads it: put such a mention in a sentence of its own. One that is
 * listed, passed in a field or cited elsewhere does not count.
 */
export function strayReferenceReads(body: string): Array<string> {
  const registered: Array<string> = DESIGN_MD_STAGE_REFERENCES.map(
    (r) => r.path
  )
  let stage = ""
  return body.split(/\r?\n/).filter((line) => {
    if (line.startsWith("## ")) stage = line
    const read = line
      // These abbreviations end no sentence here. A document after any other
      // one is missed.
      .split(/(?<=[.!?])(?<!\b(?:e\.g|i\.e|cf|vs|etc)\.)\s+/)
      .flatMap((sentence) => /\bread\b(.*)/i.exec(sentence)?.[1] ?? [])
      .flatMap((rest) => rest.match(/[\w./-]*references\/[\w-]+\.md/g) ?? [])
    const pointed = [...line.matchAll(STAGE_REFERENCE_POINTER)][0]?.[1]
    return read.some(
      (path) =>
        !(path === pointed && registered.includes(path)) &&
        !(
          path === READ_IN_PASSING.path &&
          stage.startsWith(READ_IN_PASSING.stage)
        )
    )
  })
}

/** A stage reference's text below its `# ` title line, as the body takes it in. */
export function stageReferenceBody(path: string): string {
  return readRepoFile(path)
    .replace(/^# [^\n]*\n\r?\n/, "")
    .replace(/\r?\n$/, "")
}

/**
 * A prompt file as the agent reads it: each pointer line replaced by the
 * reference it names, through `stageReferenceBody`. Wiring tests read prompts
 * this way, so a rule keeps its stage and its order wherever its text is
 * stored. A pointer to a path missing from `DESIGN_MD_STAGE_REFERENCES` throws.
 */
export function readAsAgentReads(path: string): string {
  return readRepoFile(path).replace(STAGE_REFERENCE_POINTER, (_line, named) => {
    const ref = DESIGN_MD_STAGE_REFERENCES.find((r) => r.path === named)
    if (ref === undefined)
      throw new Error(`${named} is not in DESIGN_MD_STAGE_REFERENCES`)
    return stageReferenceBody(ref.path)
  })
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
