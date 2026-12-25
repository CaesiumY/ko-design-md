import { describe, expect, it } from "vitest"
import { parse } from "yaml"
import {
  COMPONENT_ATTRIBUTE,
  RENDER_VALUES_PREFIX,
} from "@/lib/component-values"
import {
  APPROVAL_FILE,
  DECISIONS_DOCUMENT,
} from "../../.claude/skills/design-md/scripts/board-prep/approval"
import { DIGEST_FILE } from "../../.claude/skills/design-md/scripts/board-prep/digest"
import { captured, defined } from "./defined"
// Derived, not restated: the skeleton is checked against the same list the
// section gate enforces, so adding a required section can never leave the
// template behind.
import {
  BARE_REFERENCE,
  COMPONENT_DIMENSION_UNITS,
  COMPONENT_PROPERTIES,
  REQUIRED_SECTIONS,
  validateDraft,
} from "./draft-validator"
import * as contrastBaseline from "./contrast-baseline"
import { DESIGN_MD_AGENT_TIERS } from "./design-md-agent-models"
import { EXTERNAL_FONT_LIST_HEADING } from "./preview-external-fonts"
import { STANDARD_RULES } from "./preview-standard"
import { markdownSection } from "./markdown-section"
import { reducedMotionBlock } from "./reduced-motion-block"
import {
  STAGED_CELL_OVERFLOW_RULE,
  STAGED_CONTRAST_RULE,
  STAGED_OVERFLOW_RULE,
  STAGED_THIN_RULE,
  STAGED_UNUSED_FONT_RULE,
  observedRender,
  skippedRender,
} from "./staged-contrast-report"
import {
  DESIGN_MD_AGENT_PATHS,
  DESIGN_MD_AUTHOR_AGENT,
  DESIGN_MD_BOARD_PREP_RESEARCH,
  DESIGN_MD_OKLCH_TABLE_SCRIPT,
  DESIGN_MD_RESEARCH_DIGEST_SCRIPT,
  DESIGN_MD_REVIEWER_AGENT,
  DESIGN_MD_RUBRIC_DESIGN,
  DESIGN_MD_RUBRIC_PREVIEW,
  DESIGN_MD_SKILL,
  DESIGN_MD_STITCH_FORMAT,
  DESIGN_MD_TEMPLATE,
  PREVIEW_HTML_AUTHOR_AGENT,
  PREVIEW_HTML_REVIEWER_AGENT,
  PREVIEW_RULES,
  RESEARCH_COLLECTOR_AGENT,
  readAsAgentReads,
  readPreviewValidator,
  readRepoFile,
} from "./skill-asset-paths"

// Contract tests pinning the /design-md machine-gate WIRING: each one holds
// something the skill prose says — a threshold, a rule id, a command, a file
// path, a code identifier — against the code or repo fact it names, so a
// change on the code side makes the prompt follow. Sentences that merely have
// to be present are not pinned here: rewording a prompt should not
// break a test, and keeping a rule is the job of the validators and the
// reviewer agents.

const LINTER_SPEC_CONFIG =
  "node_modules/@google/design.md/dist/linter/spec-config.yaml"

function rubricItem(n: number): string {
  const rubric = readRepoFile(DESIGN_MD_RUBRIC_PREVIEW)
  const start = rubric.indexOf(`## Item ${n}`)
  return rubric.slice(start, rubric.indexOf("\n## ", start + 1))
}

function skillBetween(heading: string, next: string): string {
  const skill = readAsAgentReads(DESIGN_MD_SKILL)
  const start = skill.indexOf(heading)
  const end = skill.indexOf(next, start + 1)
  // The last section has no heading after it: it runs to the end.
  return skill.slice(start, end < 0 ? undefined : end)
}

function readFrontmatter(path: string): string {
  const raw = readRepoFile(path)
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/)
  return match?.[1] ?? ""
}

// The docs state their counts in words ("these six patterns", "four follow-up
// text inputs") because that is how the prose reads. The tests below turn one
// back into a number to compare it against what the file actually lists, so the
// map lives here rather than inside any of them.
const NUMBER_WORDS: Partial<Record<string, number>> = {
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
}

// Reads a threshold out of the validator rather than restating it, so
// the doc assertions below are derived from the gate instead of duplicating
// it. Hardcoding the numbers here would leave the tests green while the
// prompts went stale on the next recalibration — the same drift this file
// exists to catch, just on the numeric axis instead of the prose one.
// Handles both `= 24` and `= 40 * 1024` forms; the latter is reported in KiB.
function validatorThreshold(source: string, name: string): number {
  const kib = source.match(new RegExp(`const ${name} = (\\d+) \\* 1024\\b`))
  if (kib) return Number(kib[1])
  const plain = source.match(new RegExp(`const ${name} = ([\\d.]+)`))
  if (!plain)
    throw new Error(`${name} not found in the preview-validator*.ts modules`)
  return Number(plain[1])
}

// Every advisory section of the preview rubric declares itself in this one
// heading form. The roll-call test holds the skill's list to the headings found.
const ADVISORY_HEADING =
  /^## (.+?) \(advisory [^)]*emits `warn` issues, does NOT change the 10-point score\)$/gm

describe("/design-md machine gates", () => {
  it("names the gate commands the skill runs", () => {
    const skill = readAsAgentReads(DESIGN_MD_SKILL)
    // The commands the skill runs; the next test holds them to package.json.
    expect(skill).toContain("pnpm validate:draft")
    expect(skill).toContain("pnpm validate:previews")
  })

  it("keeps the CLI entrypoints the skill invokes available in package.json", () => {
    const pkg = JSON.parse(readRepoFile("package.json")) as {
      scripts: Record<string, string>
    }
    expect(pkg.scripts["validate:draft"]).toContain("validate-draft")
    expect(pkg.scripts["validate:catalog"]).toContain("--services")
    expect(pkg.scripts["validate:previews"]).toContain("validate-preview")
  })

  // Stage 5b builds the colour table and 6a, 6b and 9a hand it on. Each
  // check joins a name on one side to the same name on the other — the package
  // script to the file it runs, the table the command writes to the one the
  // re-research step removes and the dispatches pass, and the dispatch field to
  // what the agents and the rubric say they read.
  it("wires the colour table from its script to the agents that read it", () => {
    const at5b = readAsAgentReads(DESIGN_MD_SKILL).indexOf("### Stage 5b")
    expect(at5b, "Stage 5b must exist").toBeGreaterThan(-1)
    const research = skillBetween("## Stage 5 —", "### Stage 5b")
    const build = skillBetween("### Stage 5b", "## Stage 6 —")

    const arg = String.raw` \\\r?\n\s*"([^"]+)"`
    const buildCommand = defined(
      new RegExp(`pnpm (build:[a-z-]+)${arg}${arg}${arg}`).exec(build),
      "Stage 5b's package script command"
    )
    const script = captured(buildCommand, 1)
    const ledger = captured(buildCommand, 2)
    const source = captured(buildCommand, 3)
    const table = captured(buildCommand, 4)
    const pkg = JSON.parse(readRepoFile("package.json")) as {
      scripts: Record<string, string>
    }
    expect(pkg.scripts[script]).toBe(`tsx ${DESIGN_MD_OKLCH_TABLE_SCRIPT}`)
    // The value ledger is the material when it is written (Stage 4b2), the
    // research document otherwise.
    expect(ledger.endsWith("/board-prep/ledger/tokens.json")).toBe(true)
    expect(source.endsWith("/research.md")).toBe(true)
    const file = table.slice(table.lastIndexOf("/") + 1)

    // A kept table outlives the research it was built from, so the stage that
    // writes research again has to remove the same file.
    expect(research).toContain(`rm -f "${table}"`)

    const handedTo = (from: string, to: string): string => {
      const block = skillBetween(from, to)
      const field = new RegExp(`^(\\w+_path): \\S+/${file}$`, "m").exec(block)
      return captured(
        defined(field, `${from} handing ${file} over in a field`),
        1
      )
    }
    const field = handedTo("### 6a. Dispatch", "### 6a2.")
    expect(handedTo("### 6b. Dispatch", "### 6c.")).toBe(field)
    expect(handedTo("### 9a. Dispatch", "### 9a2.")).toBe(field)
    for (const path of [
      DESIGN_MD_AUTHOR_AGENT,
      DESIGN_MD_REVIEWER_AGENT,
      PREVIEW_HTML_AUTHOR_AGENT,
    ]) {
      const agent = readRepoFile(path)
      const received = agent.slice(
        agent.indexOf("## What you receive"),
        agent.indexOf("## What you produce")
      )
      expect(received, `${path} does not receive ${field}`).toContain(
        `\`${field}\``
      )
    }
    expect(readRepoFile(DESIGN_MD_RUBRIC_DESIGN)).toContain(`\`${field}\``)
  })

  it("pins every pipeline agent to its model and effort from the table", () => {
    for (const path of DESIGN_MD_AGENT_PATHS) {
      const frontmatter = readFrontmatter(path)
      const tier = DESIGN_MD_AGENT_TIERS[path]
      const models = [...frontmatter.matchAll(/^model:\s*(.*)$/gm)]
      expect(models, `${path} needs exactly one model line`).toHaveLength(1)
      const model = captured(defined(models[0], `${path} model line`), 1)
      expect(model.trim(), `${path} model`).toBe(tier.model)
      const efforts = [...frontmatter.matchAll(/^effort:\s*(.*)$/gm)]
      expect(efforts, `${path} needs exactly one effort line`).toHaveLength(1)
      const effort = captured(defined(efforts[0], `${path} effort line`), 1)
      expect(effort.trim(), `${path} effort`).toBe(tier.effort)
    }
  })

  // The drift gate only compares a preview token whose name it can reach, and
  // previews namespace their custom properties (`--tds-primary` for md
  // `primary`), so each slug needs a rewrite rule declared in `src/lib`. A new
  // entry without one contributes nothing and the corpus test fails — on the
  // PR, in CI, with a message the person onboarding has never seen, because the
  // skill never runs `pnpm test`. These assertions pin both ends: the skill
  // names the two tables, and the two tables still exist under those names.
  it("tells onboarding to register a preview token alias rule", () => {
    const skill = readAsAgentReads(DESIGN_MD_SKILL)

    // Naming the symbols is the whole point — a reader who cannot find them
    // cannot act on the failure.
    expect(skill).toContain("PREVIEW_TOKEN_ALIASES")
    expect(skill).toContain("MATCH_FLOOR")
    // And the step has to actually run, or the failure still lands in CI.
    expect(skill).toContain("oklch-drift-corpus.test.ts")

    // Without these, a rename in src/lib leaves the skill pointing at symbols
    // that do not exist and the prose rots silently.
    expect(readRepoFile("src/lib/oklch-drift.ts")).toContain(
      "PREVIEW_TOKEN_ALIASES"
    )
    expect(readRepoFile("src/lib/oklch-drift-corpus.test.ts")).toContain(
      "MATCH_FLOOR"
    )
  })

  // A new entry owes the token gates' coverage ratchet a row the same way it
  // owes MATCH_FLOOR one. If the pointer goes missing, the message lands in CI
  // on a person who never saw the table. In its own test so a failure names
  // which of the two tables the skill stopped mentioning.
  it("tells onboarding to record the entry's token coverage, in a table that exists under that name", () => {
    const skill = readAsAgentReads(DESIGN_MD_SKILL)
    expect(skill).toContain("TOKEN_COVERAGE")
    expect(skill).toContain("token-coverage.test.ts")
    expect(readRepoFile("src/lib/token-coverage.test.ts")).toContain(
      "TOKEN_COVERAGE"
    )
  })

  // The template invites `{{alias-name}}: "{colors.x}"` rows,
  // and an alias named like a role in the entry's own `## Colors` table trips
  // the role-reference-rows guard, which wants a hand-written comparison in
  // CASES.
  it("tells onboarding, in the skill and the format reference, when role reference rows owe a CASES comparison, in a table that exists under that name", () => {
    const skill = readAsAgentReads(DESIGN_MD_SKILL)
    const format = readRepoFile(DESIGN_MD_STITCH_FORMAT)

    // The symbol and its file on one line, so an unrelated "CASES" or a file
    // path named elsewhere cannot keep this green after the pointer is gone.
    for (const doc of [skill, format]) {
      expect(doc).toMatch(/`CASES`[^\n]*role-reference-rows\.test\.ts/)
    }
    expect(readRepoFile("src/lib/role-reference-rows.test.ts")).toContain(
      "const CASES"
    )
  })

  // A preview that loads an external font owes NOTICE a row per address. The
  // skill points at the list by its heading, so the heading it names has to be
  // the one NOTICE carries and the reader looks for.
  it("tells onboarding to list a preview's external fonts in NOTICE", () => {
    const skill = readAsAgentReads(DESIGN_MD_SKILL)
    // Same line: the section name alone could survive elsewhere in the file.
    expect(skill).toMatch(
      new RegExp(
        `\`NOTICE\`[^\\n]*"${EXTERNAL_FONT_LIST_HEADING}"[^\\n]*license-notice-consistency\\.test\\.ts`
      )
    )
    expect(readRepoFile("NOTICE")).toContain(EXTERNAL_FONT_LIST_HEADING)
  })

  it("states a remaining per-slug registry count equal to its bullet count", () => {
    const skill = readAsAgentReads(DESIGN_MD_SKILL)
    const section =
      /^### The rest of the per-slug rows\n([\s\S]*?)^#{2,3} /m.exec(skill)
    if (section === null)
      throw new Error(
        "SKILL.md must keep its 'The rest of the per-slug rows' section"
      )
    const sectionBody = captured(section, 1)
    const stated = /\b(\w+) more registries remain/.exec(sectionBody)
    if (stated === null)
      throw new Error("the section must state how many registries remain")
    const statedWord = captured(stated, 1)
    const expected = NUMBER_WORDS[statedWord.toLowerCase()]
    if (expected === undefined)
      throw new Error(
        `the section says "${statedWord} more registries" — a count this test cannot read; extend NUMBER_WORDS`
      )
    const bullets = sectionBody.match(/^- \*\*/gm) ?? []
    expect(
      bullets.length,
      `the section says "${statedWord} more registries" but lists ${bullets.length}`
    ).toBe(expected)
  })

  it("tells onboarding to record a components map's count", () => {
    const skill = readAsAgentReads(DESIGN_MD_SKILL)
    // Same line: the missing-primary bullet already names this file.
    expect(skill).toMatch(
      /`COMPONENT_COUNTS`[^\n]*google-designmd-corpus\.test\.ts/
    )
    expect(readRepoFile("src/lib/google-designmd-corpus.test.ts")).toContain(
      "COMPONENT_COUNTS"
    )
  })

  // The authoring spec names the properties a `components:` row may
  // carry; the pinned linter decides which it reads — any other is reported
  // as "not a recognized component sub-token" and dropped by standard tools.
  // Read from the linter's own spec config, so an upgrade that changes the
  // list fails here until the prompt follows. The examples the template and
  // the spec show must stay inside it too. The draft gate holds its own copy of
  // the list and of the Dimension units (the package exports neither),
  // pinned to the same file so the gate and the prompt cannot part.
  it("names the component properties the pinned linter reads", () => {
    const specConfig = readRepoFile(LINTER_SPEC_CONFIG)
    const block = /^component_sub_tokens:\r?\n((?:[ \t]+.*\r?\n)+)/m.exec(
      specConfig
    )?.[1]
    expect(
      block,
      "the linter config must list component_sub_tokens"
    ).toBeDefined()
    const linter = [...(block ?? "").matchAll(/- name: (\w+)/g)].map(
      (m) => m[1]
    )
    expect(linter.length).toBeGreaterThan(0)
    expect([...COMPONENT_PROPERTIES].sort()).toEqual([...linter].sort())

    const unitBlock = /^units:\r?\n((?:[ \t]+- .*\r?\n)+)/m.exec(
      specConfig
    )?.[1]
    expect(unitBlock, "the linter config must list units").toBeDefined()
    const units = [...(unitBlock ?? "").matchAll(/- (\w+)/g)].map((m) => m[1])
    expect([...COMPONENT_DIMENSION_UNITS].sort()).toEqual([...units].sort())

    // The gate's copy of the linter's `isTokenReference` (block-scalar component
    // values are judged by it) — not exported either, so read its body.
    const linterSource = readRepoFile(
      "node_modules/@google/design.md/dist/linter/index.js"
    )
    const reference =
      /function isTokenReference\(\w+\) \{\s*return \/(.+)\/\.test\(/.exec(
        linterSource
      )?.[1]
    expect(
      reference,
      "the linter must define isTokenReference as one regex test"
    ).toBeDefined()
    expect(BARE_REFERENCE.source).toBe(reference)

    const stitch = readRepoFile(DESIGN_MD_STITCH_FORMAT)
    const stated = /\*\*Only the spec's \w+ properties:\*\* ([^\n]+?)\. /.exec(
      stitch
    )?.[1]
    expect(stated, "stitch-format must list the eight properties").toBeDefined()
    const named = [...(stated ?? "").matchAll(/`(\w+)`/g)].map((m) => m[1])
    expect([...named].sort()).toEqual([...linter].sort())

    // Every property an example `components:` block uses is one of them.
    for (const [doc, text] of [
      [DESIGN_MD_STITCH_FORMAT, stitch],
      [DESIGN_MD_TEMPLATE, readRepoFile(DESIGN_MD_TEMPLATE)],
    ] as const) {
      const example = /^components:\r?\n((?: {2}.*\r?\n)+)/m.exec(text)?.[1]
      expect(example, `${doc} must show a components: example`).toBeDefined()
      const used = [...(example ?? "").matchAll(/^ {4}(\w+):/gm)].map(
        (m) => m[1]
      )
      expect(used.length).toBeGreaterThan(0)
      for (const p of used) expect(linter, `${doc} uses ${p}`).toContain(p)
    }
  })

  // The template tells the author which heading stands for which spec section,
  // and the linter checks the order of the headings it knows. Read from the
  // linter's own spec config, so an upgrade that adds, renames or moves a
  // section fails here until the table, or the list of unused ones, follows.
  it("maps the template's sections onto the ones the pinned linter knows, in its order", () => {
    // Spec sections this catalog has no heading for, each with the reason.
    const unused: Partial<Record<string, string>> = {
      "Voice & Content Strategy":
        "the standard sections have no place of their own for a brand's copy or tone",
    }
    // Headings that stand for a spec section under a name the linter does not know.
    const split: Partial<Record<string, string>> = {
      Spacing: "Layout",
      Rounded: "Layout",
    }

    const { sections } = parse(readRepoFile(LINTER_SPEC_CONFIG)) as {
      sections: Array<{ canonical: string; aliases?: Array<string> }>
    }
    const canonicalOf = new Map(
      sections.flatMap(({ canonical, aliases = [] }) =>
        [canonical, ...aliases].map((name) => [name, canonical] as const)
      )
    )

    const table = markdownSection(
      readRepoFile(DESIGN_MD_TEMPLATE),
      "## Google DESIGN.md 정규명 대응"
    )
    const rows = [...table.matchAll(/^\| (?!-)(.+?) \| (.+?) \|/gm)]
      .slice(1)
      .map((row) => ({
        headings: [...captured(row, 1).matchAll(/`([^`]+)`/g)].map((m) =>
          captured(m, 1)
        ),
        section: /^`([^`]+)`$/.exec(captured(row, 2))?.[1],
      }))

    for (const { headings, section } of rows) {
      expect(headings, "a table row naming no heading").not.toEqual([])
      for (const heading of headings) {
        expect(
          canonicalOf.get(heading) ?? split[heading],
          `the linter's section for \`${heading}\`, against the table's`
        ).toBe(section)
      }
    }
    const canonicals = sections.map((s) => s.canonical)
    expect(
      rows.flatMap(({ section }) => section ?? []),
      "the table's spec sections, against the linter's less the unused ones"
    ).toEqual(canonicals.filter((name) => !(name in unused)))

    // An exception that excuses nothing has to go, or it outlives its reason.
    for (const name of Object.keys(unused)) {
      expect(canonicals, "an unused section").toContain(name)
    }
    const listed = rows.flatMap(({ headings }) => headings)
    for (const name of Object.keys(split)) {
      expect(listed, "a split heading").toContain(name)
      expect(canonicalOf.has(name), `the linter knows \`${name}\``).toBe(false)
    }
  })

  // The prompts hand the components map's form checks to the draft gate
  // by rule id — the reviewer adopts them instead of judging — so every id they
  // name has to be one the gate actually raises.
  it("names component rule ids the draft gate raises", () => {
    // The ids the gate raises, from its `block(`/`warn(` calls — not any
    // string in the file, which a comment or a set would also satisfy.
    const raised = new Set(
      [
        ...readRepoFile("src/lib/draft-validator.ts").matchAll(
          /(?:block|warn)\(\s*\n?\s*"([a-z0-9-]+)"/g
        ),
      ].map((m) => m[1])
    )
    let named = 0
    for (const doc of [
      DESIGN_MD_STITCH_FORMAT,
      DESIGN_MD_TEMPLATE,
      DESIGN_MD_RUBRIC_DESIGN,
      DESIGN_MD_REVIEWER_AGENT,
    ]) {
      // Any kebab id with a `component…` part — loose on purpose, so a
      // misspelling (`empty-components`) is caught rather than skipped.
      const ids = new Set(
        [...readRepoFile(doc).matchAll(/`([a-z]+(?:-[a-z]+)+)`/g)]
          .map((m) => captured(m, 1))
          .filter((id) => id.split("-").some((p) => p.startsWith("component")))
      )
      named += ids.size
      for (const id of ids) {
        expect(raised.has(id), `${doc} names \`${id}\``).toBe(true)
      }
    }
    // Guards the extraction, not the prose: a regex that matched nothing
    // would pass every doc.
    expect(raised.has("component-value-form")).toBe(true)
    expect(named).toBeGreaterThan(0)
  })

  // created_at is the catalog's sort key, but nothing in the pipeline would
  // notice its absence: an entry missing it still renders, just pinned to the
  // bottom of the list. These assertions pin the three places that have to
  // agree.
  it("wires created_at through the author template, the rubric, and the draft gate", () => {
    const author = readRepoFile(DESIGN_MD_AUTHOR_AGENT)
    const rubric = readRepoFile(DESIGN_MD_RUBRIC_DESIGN)
    const validator = readRepoFile("src/lib/draft-validator.ts")

    // The frontmatter template must emit the field, or every skill-onboarded
    // entry lands undated.
    expect(author).toMatch(/^created_at:/m)
    // The reviewer scores against the required-key list, so it must include it.
    expect(rubric).toMatch(/All required keys present:.*created_at/)
    // And the deterministic gate must actually block a draft that omits it.
    expect(validator).toContain("missing-created-at")
  })

  // The draft gate blocks a `lang` other than the one it accepts, but a draft
  // with no `lang:` line passes it — only the rubric asks for the key. So the
  // author template's line is what puts the value in every onboarded entry,
  // and it has to be the value the gate compares against.
  it("has the author template emit the lang the draft gate accepts", () => {
    const author = readRepoFile(DESIGN_MD_AUTHOR_AGENT)
    const validator = readRepoFile("src/lib/draft-validator.ts")
    const emitted = /^lang: (\S+)$/m.exec(author)?.[1]
    expect(emitted, "the author template must emit a lang: line").toBeDefined()
    const accepted = /single\.has\("lang"\) && lang !== "([^"]+)"/.exec(
      validator
    )?.[1]
    expect(
      accepted,
      "draft-validator must keep its bad-lang check"
    ).toBeDefined()
    expect(emitted).toBe(accepted)
  })

  // The fill-in skeleton is only useful if the author subagent is actually
  // handed it. A template nobody is pointed at is a file that rots. These
  // assertions pin the three places that have to agree for the skeleton to
  // reach the author.
  it("wires the design.md template through the skill and the author agent", () => {
    const skill = readAsAgentReads(DESIGN_MD_SKILL)
    const author = readRepoFile(DESIGN_MD_AUTHOR_AGENT)
    const template = readRepoFile(DESIGN_MD_TEMPLATE)

    // Stage 6 must pass the path, alongside the format reference.
    expect(skill).toContain(
      "template_path: ${repo_root}/.claude/skills/design-md/references/design-md-template.md"
    )
    // The author must be told to read it, and which file wins on a conflict.
    expect(author).toContain("references/design-md-template.md")
    expect(author).toContain("references/stitch-format.md")

    // The skeleton has to carry every section the author is required to emit,
    // or following it produces a draft the section gate rejects.
    for (const heading of REQUIRED_SECTIONS) {
      expect(template, `template omits ## ${heading}`).toContain(
        `## ${heading}`
      )
    }
  })

  // Stage 9a3 renders the preview at the catalog's widths, the detail page's
  // embed width among them. Those widths are a code constant, so the prose is
  // held to it rather than to numbers written here.
  it("names the widths the render observation measures", () => {
    const stage = skillBetween("### 9a3.", "### 9b.")
    const widths = /same widths \(([\d/]+)\)/.exec(stage)?.[1]
    expect(
      widths,
      "stage-9-observe-and-review.md must state the 9a3 widths"
    ).toBe(contrastBaseline.BASELINE_WIDTHS.join("/"))
  })

  it("reports a clean result over the widths the render observation measures", () => {
    const reported = [
      ...skillBetween("## Stage 13", "\n## Stage ").matchAll(
        /\d+(?:\/\d+){2,}/g
      ),
    ].map((m) => m[0])
    expect(reported, "Stage 13 must state the widths").not.toEqual([])
    expect(new Set(reported)).toEqual(
      new Set([contrastBaseline.BASELINE_WIDTHS.join("/")])
    )
  })

  // The preview size gate measures brotli, with a raw backstop. The byte
  // figures the prompts give are read out of the gate, so a recalibration
  // that leaves a prompt citing the old number fails here.
  it("states the size gate's own thresholds in the rubric and author prompt", () => {
    const previewAuthor = readRepoFile(PREVIEW_HTML_AUTHOR_AGENT)
    const rubric = readRepoFile(DESIGN_MD_RUBRIC_PREVIEW)
    const validator = readPreviewValidator()

    // The rubric is the surface that states the gate in its real unit, so its
    // three byte figures must be the gate's own. The author deliberately gets
    // only the raw backstop — brotli is not a number it can aim at.
    const blockBrotli = validatorThreshold(validator, "BLOCK_BROTLI_BYTES")
    const warnBrotli = validatorThreshold(validator, "WARN_BROTLI_BYTES")
    const blockRaw = validatorThreshold(validator, "BLOCK_RAW_BYTES")
    expect(rubric).toContain(`${blockBrotli} KiB`)
    expect(rubric).toContain(`${warnBrotli} KiB`)
    expect(rubric).toContain(`${blockRaw} KiB`)
    expect(previewAuthor).toContain(`${blockRaw} KiB`)

    // Rule ids stay on the validator side — no doc under .claude/ cites one,
    // and the validator's block messages quote the rubric prose instead.
    expect(validator).toContain("file-too-large")
    expect(validator).toContain("file-too-large-raw")
    expect(validator).toContain("file-size-budget")
  })

  // Two content rules the validator mechanizes. Each validator block message
  // quotes a rubric phrase back at the reader ("component demo, not a swatch
  // catalog" / "standalone type-scale showcase") — that quotation is how a
  // reviewer maps a machine block onto a rubric item without either side
  // naming a rule id. Reword one side alone and the block stops pointing at a
  // rule the reader can find.
  it("joins the swatch-catalog and type-scale blocks to the rubric and author", () => {
    const previewAuthor = readRepoFile(PREVIEW_HTML_AUTHOR_AGENT)
    const rubric = readRepoFile(DESIGN_MD_RUBRIC_PREVIEW)
    const validator = readPreviewValidator()

    expect(rubric).toContain("not a swatch catalog")
    expect(validator).toContain("not a swatch catalog")
    expect(rubric).toContain("standalone type-scale showcase")
    expect(validator).toContain("standalone type-scale showcase")

    // The thresholds, derived from the gate rather than restated. Both the
    // author (which must not build the showcase) and the rubric (which scores
    // it) have to carry the same numbers the validator enforces.
    const fillLimit = validatorThreshold(validator, "SWATCH_FILL_LIMIT")
    const labelFloor = validatorThreshold(validator, "TYPE_SCALE_LABEL_FLOOR")
    const labelPercent = Math.round(
      validatorThreshold(validator, "TYPE_SCALE_LABEL_RATIO") * 100
    )
    for (const [name, text] of [
      ["preview-html-author.md", previewAuthor],
      ["rubric-preview.md", rubric],
    ] as const) {
      expect(text, `${name} must cite the swatch limit`).toContain(
        `${fillLimit} or more`
      )
      expect(text, `${name} must cite the label floor`).toContain(
        `${labelFloor} or more`
      )
      expect(text, `${name} must cite the label ratio`).toContain(
        `${labelPercent}% or more`
      )
    }

    expect(validator).toContain("swatch-catalog")
    expect(validator).toContain("type-scale-showcase")
  })

  // The swap-anchor block joins the author prompt the same way: the
  // prompt states the convention in prose, the validator's message quotes the
  // phrase, and no rule id crosses over. Reword one side alone and the block
  // stops pointing at the sentence the author was given.
  it("joins the dark swap-anchor block to the author prompt by phrase", () => {
    const previewAuthor = readRepoFile(PREVIEW_HTML_AUTHOR_AGENT)
    const validator = readPreviewValidator()
    // A phrase only this rule uses: a phrase another bullet also carries stays
    // green with the rule's own bullet deleted. It is looked for in the block
    // call, not the whole file, because the rule's header comment says it too —
    // a reworded message would still match.
    const call =
      /block\(\s*"dark-swap-anchor",[\s\S]*?\n\s*\)/.exec(validator)?.[0] ?? ""
    expect(call, "the dark-swap-anchor block call").not.toBe("")
    expect(previewAuthor).toContain("a class in common")
    expect(call).toContain("a class in common")
  })

  // The raw self-check line the docs give an agent that cannot compute brotli.
  // It is a derived number — back-calculated from the brotli caps at the
  // corpus's worst observed compression ratio — so nothing in the validator
  // states it and the constant-derived assertions above cannot reach it.
  //
  // Two halves are machine-checkable without re-deriving the ratio, and they
  // are the halves that actually break: the three surfaces must agree with
  // each other (updating two and forgetting the third is the realistic
  // mistake), and the line must sit inside the raw hard cap it is supposed to
  // keep an author away from. The ratio-based reasoning behind the line
  // lives beside the brotli constants in preview-validator-size.ts, where a
  // recalibration will be read.
  it("keeps the raw self-check line consistent and inside the raw cap", () => {
    const validator = readPreviewValidator()
    const rawCapKib = validatorThreshold(validator, "BLOCK_RAW_BYTES")

    const surfaces = [
      DESIGN_MD_RUBRIC_PREVIEW,
      PREVIEW_HTML_AUTHOR_AGENT,
      PREVIEW_HTML_REVIEWER_AGENT,
    ]
    const cited = surfaces.map((path) => {
      const m = readRepoFile(path).match(/roughly \*{0,2}(\d+) KiB/)
      if (!m) throw new Error(`${path} states no raw self-check line`)
      return { path, kib: Number(m[1]) }
    })

    for (const { path, kib } of cited) {
      expect(
        kib,
        `${path} puts the self-check line at or above the ${rawCapKib} KiB raw cap, so following it would not keep a file inside the gate`
      ).toBeLessThan(rawCapKib)
    }

    const distinct = [...new Set(cited.map((c) => c.kib))]
    expect(
      distinct,
      `the three surfaces disagree on the self-check line: ${cited
        .map((c) => `${c.path}=${c.kib}`)
        .join(", ")}`
    ).toHaveLength(1)
  })

  // The join between docs and validator is prose, deliberately: a doc names
  // the behaviour ("not a swatch catalog") and the validator's block message
  // quotes that phrase back, so a reader can map a machine block onto a rubric
  // item without either side knowing a rule id. Leaking an id into a prompt
  // breaks that in a way nothing would notice — the prompt starts naming an
  // implementation detail it cannot act on, and the phrase-level join stops
  // being the only thing holding the two surfaces together.
  //
  // An id slips in easily ("the swatch-catalog clause above"). Deriving the id
  // list from the validator keeps the guard honest as rules are added.
  it("keeps validator rule ids out of the skill prompts and rubrics", () => {
    // The validator is split over the `preview-validator*.ts` modules, and
    // each one names the ids it reports, so all of them are read.
    const validator = readPreviewValidator()
    // The CLI defines a few ids of its own inline, as `rule: "…"` (a missing
    // preview file, an unreadable merged preview). They reach the same machine
    // report, so they must stay out of the same docs.
    const cli = readRepoFile("scripts/validate-preview.ts")
    const ruleIds = [
      ...new Set([
        ...[
          ...validator.matchAll(/(?:block|warn)\(\s*\n?\s*"([a-z0-9-]+)"/g),
        ].map((m) => captured(m, 1)),
        ...[...cli.matchAll(/rule: "([a-z0-9-]+)"/g)].map((m) =>
          captured(m, 1)
        ),
        // Stage 9a3 adds its contrast items to the same machine report, so its
        // id is held to the same rule. Imported, not grepped: the constant is
        // the one the report is built with.
        STAGED_CONTRAST_RULE,
        // Its thin-preview item too. The docs find that item by its section,
        // as they find every other one — see "names the thin-preview
        // item by the section the 9a3 report gives it".
        STAGED_THIN_RULE,
        // And the unused-font item, found in the docs by its section
        // as the thin-preview item is.
        STAGED_UNUSED_FONT_RULE,
        // And the page-overflow item, likewise.
        STAGED_OVERFLOW_RULE,
        // The preview standard's findings are built in a module of their own
        // and reach the report through the validator, so the pattern above
        // sees none of them. Imported for the same reason as the ones above.
        ...STANDARD_RULES,
      ]),
    ]
    expect(ruleIds).toContain("unreadable-merged-preview")
    expect(ruleIds).toContain("standard-zone-order")
    expect(ruleIds).toContain("dark-sheet-copy")
    expect(ruleIds).toContain("stray-closing-brace")
    // A regex that silently matched nothing would make this test vacuous.
    expect(ruleIds.length).toBeGreaterThan(10)

    const docs = [
      DESIGN_MD_SKILL,
      DESIGN_MD_RUBRIC_PREVIEW,
      PREVIEW_HTML_AUTHOR_AGENT,
      PREVIEW_HTML_REVIEWER_AGENT,
    ]
    for (const doc of docs) {
      const text = readAsAgentReads(doc)
      const leaked = ruleIds.filter((id) => text.includes(id))
      expect(
        leaked,
        `${doc} names validator rule ids (${leaked.join(", ")}) — describe the behaviour in prose instead; the validator's block message quotes the doc, not the other way round`
      ).toEqual([])
    }
  })

  // The draft gate's frontmatter is read by one module (docs/adr/0011), and
  // the rules that reconciled two readers are gone. A prompt that
  // still teaches one would send the author after a block that never comes —
  // or, worse, to re-quote and re-indent a file that was fine.
  it("names none of the draft-gate rules #589 retired", () => {
    const retired = [
      "misread-frontmatter-value",
      "nonbare-frontmatter-key",
      "quoted-token-value",
      "unreadable-token-map",
      "block-scalar-token-value",
    ]
    const validator = readRepoFile("src/lib/draft-validator.ts")
    const raised = new Set(
      [...validator.matchAll(/(?:block|warn)\(\s*\n?\s*"([a-z0-9-]+)"/g)].map(
        (m) => m[1]
      )
    )
    expect(raised.size, "the rule-id scan matched nothing").toBeGreaterThan(10)
    // A rule raised again is a decision to revisit with this list, not a slip.
    expect(retired.filter((id) => raised.has(id))).toEqual([])
    for (const doc of [
      DESIGN_MD_SKILL,
      DESIGN_MD_TEMPLATE,
      DESIGN_MD_RUBRIC_DESIGN,
      DESIGN_MD_STITCH_FORMAT,
      ...DESIGN_MD_AGENT_PATHS,
    ]) {
      const text = readAsAgentReads(doc)
      expect(
        retired.filter((id) => text.includes(id)),
        `${doc} still names a retired draft-gate rule`
      ).toEqual([])
    }
  })

  it("keeps the rubric's stated static-scan pattern count equal to its bullet count", () => {
    const rubric = readRepoFile(DESIGN_MD_RUBRIC_PREVIEW)
    // The section runs to the next heading, whichever it is, so a section
    // inserted after it cannot lend its own bold bullets to the count.
    const start = rubric.indexOf("## Mobile overflow")
    expect(start, "the Mobile overflow section must exist").toBeGreaterThan(-1)
    const next = rubric.indexOf("\n## ", start + 1)
    const section = rubric.slice(start, next === -1 ? undefined : next)
    const stated = /[Ss]can for these (\w+) patterns/.exec(section)
    if (stated === null)
      throw new Error("the section must state its pattern count")
    const statedCount = captured(stated, 1)
    const expected = /^\d+$/.test(statedCount)
      ? Number(statedCount)
      : NUMBER_WORDS[statedCount]
    if (expected === undefined)
      throw new Error(
        `the rubric says "${statedCount} patterns" — a count this test cannot read; extend NUMBER_WORDS`
      )
    // Counts every bold bullet in the section — the list is the only bold
    // bullets it has. A non-pattern bold bullet would have to be fenced off.
    const bullets = section.match(/^- \*\*/gm)?.length ?? 0
    expect(
      bullets,
      `the rubric says "${stated[1]} patterns" but lists ${bullets} bold bullets`
    ).toBe(expected)
  })

  // An intake agent asks as many questions as the sentence says, so a stale
  // count drops the last one. The research-collector's tool list is why Stage
  // 4c's handover has to expand a directory into files.
  it("keeps Stage 2's question count equal to its list, and the Stage 4c directory expansion true to the collector's tools", () => {
    const skill = readAsAgentReads(DESIGN_MD_SKILL)

    // Sliced to the follow-up block: the file has other bullet lists.
    const start = skill.indexOf("Then ask ")
    const end = skill.indexOf("Capture the answers as:")
    expect(
      start,
      "Stage 2 must introduce its follow-up inputs"
    ).toBeGreaterThan(-1)
    expect(end, "the capture line must follow them").toBeGreaterThan(start)
    const block = skill.slice(start, end)
    const stated = /Then ask (\w+) follow-up text inputs/.exec(block)?.[1]
    const expected = stated === undefined ? undefined : NUMBER_WORDS[stated]
    if (expected === undefined)
      throw new Error(
        `Stage 2 says "${stated} follow-up text inputs" — a count this test cannot read; extend NUMBER_WORDS`
      )
    const bullets = block.match(/^- \*\*/gm)?.length ?? 0
    expect(
      bullets,
      `Stage 2 says "${stated} follow-up text inputs" but lists ${bullets}`
    ).toBe(expected)

    const gate = skill.slice(
      skill.indexOf("### Stage 4c"),
      skill.indexOf("## Stage 5")
    )
    expect(gate, "Stage 4c must exist ahead of Stage 5").not.toBe("")

    // Stage 2 accepts a directory for convenience, so the handover has to
    // expand it. research-collector has no `Bash` to list a directory and
    // `Read` cannot open one, which makes a directory string a source that is
    // silently never read — the value is right, the place is wrong. Both
    // halves are asserted: if the agent ever
    // gains `Bash`, the first fails and whoever added it reads this comment
    // before deciding the prose can relax.
    const collectorTools = /^tools: (.+)$/m.exec(
      readRepoFile(RESEARCH_COLLECTOR_AGENT)
    )?.[1]
    expect(
      collectorTools,
      "research-collector must declare a tool list"
    ).toBeDefined()
    expect(
      collectorTools,
      "research-collector gained Bash — Stage 4c's directory expansion may no longer be load-bearing"
    ).not.toContain("Bash")
    // Scoped to the handover paragraph, not the whole stage: 4c's preflight
    // already says a directory is expanded and its files read, so a
    // stage-wide match stays green with the handover's own sentence deleted.
    const handover = /\*\*On approval[\s\S]*?(?=\n\n)/.exec(gate)?.[0] ?? ""
    expect(handover, "Stage 4c must have an on-approval handover").not.toBe("")
    expect(
      handover,
      "the handover must say a directory is expanded into its files"
    ).toMatch(/director(?:y|ies)/)
  })

  it("expects as many research.md sections as research-collector declares", () => {
    // Stage 5 counts `^## ` lines in research.md to catch a malformed file.
    // Derived, not restated: the expected count is read from the collector's
    // own list (`## Sources` included), so a well-formed file matches it.
    // Only the list under `## What you produce`: the agent's other numbered
    // lists (its reading order, its steps) are not sections.
    const declared = markdownSection(
      readRepoFile(RESEARCH_COLLECTOR_AGENT),
      "## What you produce"
    ).match(/^\d+\. `## /gm)
    expect(declared, "research-collector must list its sections").not.toBeNull()
    const skill = readAsAgentReads(DESIGN_MD_SKILL)
    const expected = /Expected output is `(\d+)`/.exec(skill)?.[1]
    expect(expected, "Stage 5 must state the expected section count").toBe(
      String(declared?.length)
    )
  })

  // Board prep hands the research agent the digest of its value ledger in a
  // field of its own. Each check joins the two ends of one name: the command
  // the research reference runs to the package script, the file it writes to
  // the field Stage 5 passes, and the field to what the agent receives, reads
  // in order (board, digest, corpus) and counts when it halts for sources.
  it("wires the research digest from its command to research-collector", () => {
    const pkg = JSON.parse(readRepoFile("package.json")) as {
      scripts: Record<string, string>
    }
    const command = defined(
      /pnpm (board-prep:digest) --cache "\$\{repo_root\}\/(\S+)\/\{slug\}"/.exec(
        readRepoFile(DESIGN_MD_BOARD_PREP_RESEARCH)
      ),
      "the research reference running the digest on the entry cache"
    )
    expect(pkg.scripts[captured(command, 1)]).toBe(
      `tsx ${DESIGN_MD_RESEARCH_DIGEST_SCRIPT}`
    )

    const dispatch = skillBetween("## Stage 5 —", "### Stage 5b")
    const field = defined(
      /^research_digest_path: (.+)$/m.exec(dispatch),
      "Stage 5 passing research_digest_path"
    )
    expect(captured(field, 1)).toContain(
      `${captured(command, 2)}/{slug}/${DIGEST_FILE}`
    )
    expect(captured(field, 1)).toContain('"none"')

    const agent = readRepoFile(RESEARCH_COLLECTOR_AGENT)
    expect(markdownSection(agent, "## What you receive")).toContain(
      "`research_digest_path`"
    )
    expect(markdownSection(agent, "## Halt conditions")).toContain(
      "`research_digest_path`"
    )
    const inOrder = (text: string, where: string) => {
      const at = [
        "board_source_paths",
        "research_digest_path",
        "crawl_corpus_path",
      ].map((name) => text.indexOf(name))
      expect(at, `${where} must name all three inputs`).not.toContain(-1)
      expect(
        [...at].sort((a, b) => a - b),
        `${where} reads them in order`
      ).toEqual(at)
    }
    inOrder(markdownSection(agent, "## How to work"), "research-collector")
    inOrder(
      defined(
        /^Follow your agent definition\..*$/m.exec(dispatch),
        "Stage 5's closing instruction"
      )[0],
      "Stage 5's instruction"
    )
  })

  // The board approval writes the approved decisions; the draft author, its
  // reviewer and the preview author receive them in one field of the same
  // name. Joined end to end: the file the script writes, the field every
  // dispatch passes with "none" for a run without a built board, and the field
  // each agent receives.
  it("wires the approved decisions from the approval to every agent that follows them", () => {
    for (const [from, to, path] of [
      ["### 6a. Dispatch", "### 6a2.", DESIGN_MD_AUTHOR_AGENT],
      ["### 6b. Dispatch", "### 6c.", DESIGN_MD_REVIEWER_AGENT],
      ["### 9a. Dispatch", "### 9a2.", PREVIEW_HTML_AUTHOR_AGENT],
    ] as const) {
      const value = captured(
        defined(
          /^decisions_path: (.+)$/m.exec(skillBetween(from, to)),
          `${from} passing decisions_path`
        ),
        1
      )
      expect(value).toContain(`/${DECISIONS_DOCUMENT} when`)
      expect(value).toContain('"none"')
      expect(
        markdownSection(readRepoFile(path), "## What you receive"),
        `${path} does not receive decisions_path`
      ).toContain("`decisions_path`")
    }
  })

  // The skill's prose sends comparing the finished preview back against the
  // board to Stage 12. Prose naming a stage is the only pointer a reader has;
  // when the stage does not carry it, the reader believes the comparison is
  // automatic and stops looking. This pins that Stage 12 holds the step and that
  // its pointer resolves.
  it("keeps the board cross-check the prose promises inside Stage 12", () => {
    const skill = readAsAgentReads(DESIGN_MD_SKILL)

    const stage12 = skill.slice(
      skill.indexOf("## Stage 12 —"),
      skill.indexOf("## Stage 13 —")
    )
    expect(stage12, "Stage 12 must exist ahead of Stage 13").not.toBe("")

    // Scoped to the step, not the stage: the page checks name the theme and the
    // fallback paragraph names the board, so a stage-wide match would stay
    // green with the cross-check deleted (see the dark-swap anchor note).
    const step =
      /^\d+\. \*\*Design-board cross-check[\s\S]*?(?=^\d+\. )/m.exec(
        stage12
      )?.[0] ?? ""
    expect(step, "the cross-check must be its own numbered step").not.toBe("")
    // It runs for a board the skill built too, which leaves no
    // design_board_paths behind: its approval file is the trigger.
    const trigger = step.slice(0, step.indexOf("otherwise"))
    expect(trigger).toContain("design_board_paths")
    expect(trigger).toContain(APPROVAL_FILE)

    // Its cross-reference has to resolve. A pointer naming a stage that does
    // not hold the thing is the exact defect this step exists to end, so the
    // pointer is checked here instead of being left to a reader who will
    // believe it.
    const pointer = /see \*\*([^*]+)\*\* in (Stage \d+)/.exec(step)
    if (pointer === null)
      throw new Error(
        "the step must name the heading stating the WHERE blind spot, and the stage that holds it"
      )
    const [, heading, stage] = pointer
    const headingAt = skill.indexOf(`### ${heading}`)
    expect(
      headingAt,
      `the step points at "${heading}", which is not a heading in the skill`
    ).toBeGreaterThan(-1)
    const stageAt = skill.indexOf(`## ${stage} —`)
    expect(
      stageAt,
      `the step points into ${stage}, which is not a stage heading in the skill`
    ).toBeGreaterThan(-1)
    const nextStageAt = skill.indexOf("\n## Stage ", stageAt + 1)
    expect(
      headingAt > stageAt && (nextStageAt === -1 || headingAt < nextStageAt),
      `the step says "${heading}" is in ${stage}, but that heading sits outside it`
    ).toBe(true)
  })

  // ADR 0009: Stage 9a3 renders the staged preview and writes its
  // contrast observation into the machine report 9a2 just wrote. Each check
  // here joins the skill's command to something outside the prose — the script
  // package.json runs, the flags that script parses, the report path the
  // reviewer is handed — so editing the wording leaves them alone and breaking
  // the wiring does not.
  it("wires the render observation (9a3) between the preview gate and the reviewer", () => {
    const skill = readAsAgentReads(DESIGN_MD_SKILL)
    const at9a2 = skill.indexOf("### 9a2.")
    const at9a3 = skill.indexOf("### 9a3.")
    const at9b = skill.indexOf("### 9b.")
    expect(
      at9a2 < at9a3 && at9a3 < at9b,
      "9a3 must sit between the preview gate (9a2) and the reviewer dispatch (9b)"
    ).toBe(true)
    const gate = skill.slice(at9a2, at9a3)
    const observe = skill.slice(at9a3, at9b)
    expect(observe, "Stage 9a3 must exist").not.toBe("")

    const script = defined(
      /pnpm ([a-z:-]+)/.exec(observe)?.[1],
      "the pnpm script 9a3 runs"
    )
    const pkg = JSON.parse(readRepoFile("package.json")) as {
      scripts: Record<string, string>
    }
    const command = defined(
      pkg.scripts[script],
      `a "${script}" script in package.json`
    )
    const source = defined(
      /scripts\/[\w-]+\.ts/.exec(command)?.[0],
      `a script under scripts/ run by "${script}"`
    )
    const cli = readRepoFile(source)
    const flags = [...new Set(observe.match(/--[a-z][a-z-]*/g) ?? [])]
    expect(flags.length).toBeGreaterThan(0)
    for (const flag of flags) {
      expect(cli, `${source} does not parse ${flag}`).toContain(`"${flag}"`)
    }

    // Same file as 9a2's report, which is the file the reviewer is handed —
    // that sameness is the whole "no second channel" decision.
    const reportOf = (text: string): string | undefined =>
      /--json-out "([^"]+)"/.exec(text)?.[1]
    expect(reportOf(observe)).toBeDefined()
    expect(reportOf(observe)).toBe(reportOf(gate))
    expect(reportOf(observe)?.endsWith("preview-review-machine-{M}.json")).toBe(
      true
    )
  })

  // The reviewer reads both its own prompt and the rubric (`rubric_path`), so a
  // scoring rule written in each drifts into two rules that score the same
  // measurement in opposite directions. The rule lives once, in the rubric's
  // Item 5; the prompt only points
  // at it, and this pins that the pointer lands inside Item 5.
  it("points the reviewer at the rubric's render-observation rule instead of restating it", () => {
    const reviewer = readRepoFile(PREVIEW_HTML_REVIEWER_AGENT)
    const label = /the rubric's \*\*([^*]+)\*\* paragraph under Item 5/.exec(
      reviewer
    )?.[1]
    expect(
      label,
      "the reviewer's Item 5 must point at a rubric paragraph"
    ).toBeDefined()

    const item5 = rubricItem(5)
    expect(item5, "rubric Item 5 must exist").not.toBe("")
    expect(
      item5,
      `rubric Item 5 has no **${label}** paragraph for the reviewer's pointer to land on`
    ).toContain(`**${label}.**`)
  })

  // The thin-preview item is scored under Item 4 and reported on its
  // own line at Stage 13. Like every other machine item, the docs find it by
  // the words its `section` starts with, never by its rule id (which the
  // guard above keeps out of them) — so those words are the join, and a
  // section reworded in code would leave the rubric and the orchestrator
  // looking for an item that does not exist, and reading its absence as a
  // preview that clears the floor.
  it("names the thin-preview item by the section the 9a3 report gives it", () => {
    const [firstIssue] = observedRender([], {
      widths: [976],
      themes: ["light", "dark"],
      states: ["default"],
    }).issues
    const thin = defined(firstIssue, "the thin-preview issue")
    expect(thin.rule).toBe(STAGED_THIN_RULE)

    // Only the reviewer's Item 4 instruction: another item pointed at by the
    // same words elsewhere in the prompt is not this one.
    const reviewer = readRepoFile(PREVIEW_HTML_REVIEWER_AGENT)
    const reviewerAt = reviewer.indexOf("**Item 4 (")
    const reviewerItem4 = reviewer.slice(
      reviewerAt,
      reviewer.indexOf("**Item 5 (", reviewerAt)
    )

    for (const [where, text] of [
      ["rubric Item 4", rubricItem(4)],
      [
        "stage-9-observe-and-review.md Stage 9a3",
        skillBetween("### 9a3.", "### 9b."),
      ],
      // 9b's dispatch prompt hands the same pointer to the reviewer.
      [
        "stage-9-observe-and-review.md Stage 9b",
        skillBetween("### 9b.", "### 9c."),
      ],
      [`${PREVIEW_HTML_REVIEWER_AGENT} Item 4`, reviewerItem4],
    ] as const) {
      // The unused-font and overflow items are found by the same kind of words
      // (below) and are not this one.
      const quoted = [
        ...text.matchAll(
          /`section` starts with `((?!unused font|responsive|cell overflow|render values)[^`]+)`/g
        ),
      ].map((m) => captured(m, 1))
      expect(
        quoted,
        `${where} must say which section the item has`
      ).not.toEqual([])
      for (const words of quoted) {
        expect(
          thin.section.startsWith(words),
          `${where} looks for a section starting "${words}", but the 9a3 report writes "${thin.section}"`
        ).toBe(true)
      }
    }
  })

  // The unused-font item is described in 9a3 and, like the
  // thin-preview item, found by the words its section is headed with and not
  // by its rule id. Nothing scores it; 9b, the reviewer and the rubric name it
  // only to have it copied on (the next test).
  it("names the unused-font item by the section the 9a3 report gives it", () => {
    const item = observedRender(
      [],
      { widths: [976], themes: ["light", "dark"], states: ["default"] },
      20,
      { unusedFonts: ["BM HANNA Air"] }
    ).issues.find((i) => i.rule === STAGED_UNUSED_FONT_RULE)
    expect(item).toBeDefined()

    const stage = skillBetween("### 9a3.", "### 9b.")
    const quoted = [...stage.matchAll(/section is headed `([^`]+)`/g)].map(
      (m) => captured(m, 1)
    )
    expect(
      quoted,
      "stage-9-observe-and-review.md Stage 9a3 must say which section the unused-font item has"
    ).not.toEqual([])
    for (const words of quoted) {
      expect(
        item?.section.startsWith(words),
        `stage-9-observe-and-review.md Stage 9a3 looks for a section headed "${words}", but the 9a3 report writes "${item?.section ?? "(no item)"}"`
      ).toBe(true)
    }
  })

  // The item only reaches anyone if the reviewer is told to copy it.
  it("finds the unused-font item by the section words the 9a3 report writes, in 9b, the reviewer and the rubric", () => {
    const item = observedRender(
      [],
      { widths: [976], themes: ["light", "dark"], states: ["default"] },
      20,
      { unusedFonts: ["BM HANNA Air"] }
    ).issues.find((i) => i.rule === STAGED_UNUSED_FONT_RULE)
    expect(item).toBeDefined()

    const sites: Array<[string, string]> = [
      [
        "stage-9-observe-and-review.md Stage 9b",
        skillBetween("### 9b.", "### 9c."),
      ],
      [PREVIEW_HTML_REVIEWER_AGENT, readRepoFile(PREVIEW_HTML_REVIEWER_AGENT)],
      [DESIGN_MD_RUBRIC_PREVIEW, readRepoFile(DESIGN_MD_RUBRIC_PREVIEW)],
    ]
    for (const [where, text] of sites) {
      const quoted = [
        ...text.matchAll(/`section` starts with `(unused font[^`]+)`/g),
      ].map((m) => captured(m, 1))
      expect(
        quoted,
        `${where} must say how the reviewer finds the unused-font item`
      ).not.toEqual([])
      for (const words of quoted) {
        expect(
          item?.section.startsWith(words),
          `${where} looks for a section starting "${words}", but the 9a3 report writes "${item?.section ?? "(no item)"}"`
        ).toBe(true)
      }
    }
  })

  // The author fixes every page-overflow item although it is a `warn`, the
  // reviewer copies it and Stage 13 keeps it out of the warn list. All three find
  // it by how its section starts, so a section reworded in code would leave the
  // item optional.
  it("finds the page-overflow items by the section words the 9a3 report writes", () => {
    const item = defined(
      observedRender(
        [],
        { widths: [375], themes: ["light"], states: ["default"] },
        20,
        {
          overflow: [
            { theme: "light", width: 375, overflowPx: 12, culprits: ["h1"] },
          ],
        }
      ).issues.find((i) => i.rule === STAGED_OVERFLOW_RULE),
      "the page-overflow item"
    )
    const author = readRepoFile(PREVIEW_HTML_AUTHOR_AGENT)

    for (const [where, text] of [
      ["Stage 9a3", skillBetween("### 9a3.", "### 9b.")],
      ["Stage 9b", skillBetween("### 9b.", "### 9c.")],
      ["Stage 13", skillBetween("## Stage 13", "\n## Stage ")],
      [PREVIEW_HTML_AUTHOR_AGENT, author],
      [PREVIEW_HTML_REVIEWER_AGENT, readRepoFile(PREVIEW_HTML_REVIEWER_AGENT)],
      [DESIGN_MD_RUBRIC_PREVIEW, readRepoFile(DESIGN_MD_RUBRIC_PREVIEW)],
    ] as const) {
      const quoted = [
        ...text.matchAll(/`section` starts with `(responsive[^`]*)`/g),
      ].map((m) => captured(m, 1))
      expect(
        quoted,
        `${where} must say how the page-overflow items are found`
      ).not.toEqual([])
      for (const words of quoted) {
        expect(
          item.section.startsWith(words),
          `${where} looks for a section starting "${words}", but the 9a3 report writes "${item.section}"`
        ).toBe(true)
      }
    }

    // The fix sends the author to a section of its own prompt by name.
    const guard = /per the author's (.+?) — /.exec(item.fix)?.[1]
    expect(guard, "the fix must name the author's section").toBeDefined()
    expect(author).toContain(`\n## ${guard}\n`)
  })

  // Both reviewers and their rubrics write the pass rule out, and 6c and 9c
  // decide their loops on it. While the copies read the score alone, a review
  // could list a `block` and still leave the loop as passed — so every site is
  // held to one expression.
  it("holds every reviewer, rubric and loop decision to one pass rule", () => {
    const stated = [
      DESIGN_MD_REVIEWER_AGENT,
      DESIGN_MD_RUBRIC_DESIGN,
      PREVIEW_HTML_REVIEWER_AGENT,
      DESIGN_MD_RUBRIC_PREVIEW,
    ].map((path) => {
      const rules = [...readRepoFile(path).matchAll(/`passed = ([^`]+)`/g)].map(
        (m) => captured(m, 1)
      )
      expect(rules, `${path} must write the pass rule once`).toHaveLength(1)
      return [path, defined(rules[0], `the pass rule in ${path}`)] as const
    })
    const [, rule] = defined(stated[0], "the first pass rule")
    for (const [path, other] of stated) {
      expect(other, `${path} writes a different pass rule`).toBe(rule)
    }

    // The severity the rule shuts out is the word the draft gate writes, so a
    // machine issue the reviewer mirrors is shut out by the same rule.
    const shutOut = /severity !== "(\w+)"/.exec(rule)?.[1]
    expect(shutOut, "the pass rule must shut out a severity").toBeDefined()
    const emptyDraft = validateDraft("", { filePath: "services/empty.md" })
    expect(emptyDraft.issues.map((i) => i.severity)).toContain(shutOut)

    for (const [where, decision, gate] of [
      [
        "SKILL.md Stage 6c",
        skillBetween("### 6c.", "## Stage 7"),
        skillBetween("### 6a2.", "### 6b."),
      ],
      [
        "SKILL.md Stage 9c",
        skillBetween("### 9c.", "## Stage 10"),
        skillBetween("### 9a2.", "### 9a3."),
      ],
    ] as const) {
      // The first bullet of a loop decision is the way out as passed.
      const exit = /^- If `([^`]+)`.*$/m.exec(decision)
      // 6c names the fields through the review it read; 9c names them bare.
      expect(
        exit?.[1]?.replaceAll("review.", ""),
        `${where} must leave its loop on the pass rule`
      ).toBe(`passed && ${rule}`)

      // The reviewer is asked to mirror the gate's blocks; the way out reads
      // the report the gate wrote too, so one left unmirrored still counts.
      const report = /--json-out "[^"]*\/([^"/]+\.json)"/.exec(gate)?.[1]
      expect(
        report,
        `the gate ahead of ${where} must write a report`
      ).toBeDefined()
      expect(
        exit?.[0],
        `${where} must read the report its gate writes, ${report}`
      ).toContain(`\`${report}\``)
    }
  })

  // The floor's number is written in one place (ADR 0013) and the docs name
  // the constant instead. A renamed constant would leave them naming nothing.
  it("names the text-element floor by a constant the gate exports", () => {
    const docs = [
      ["rubric Item 4", rubricItem(4)],
      [DESIGN_MD_SKILL, readAsAgentReads(DESIGN_MD_SKILL)],
    ] as const
    const exported = new Map(Object.entries(contrastBaseline))
    for (const [where, text] of docs) {
      const named = [...text.matchAll(/`(MIN_[A-Z_]+)`/g)].map((m) =>
        captured(m, 1)
      )
      expect(named, `${where} must name the floor's constant`).not.toEqual([])
      for (const name of named) {
        expect(
          typeof exported.get(name),
          `${where} names \`${name}\`, which contrast-baseline.ts does not export as a number`
        ).toBe("number")
      }
    }
  })

  // Same reason as the Item 5 pointer above: the cap lives once, in the
  // rubric, and the reviewer's prompt only points at it.
  it("points the reviewer at the rubric's thin-preview rule instead of restating it", () => {
    const reviewer = readRepoFile(PREVIEW_HTML_REVIEWER_AGENT)
    const label = /the rubric's \*\*([^*]+)\*\* paragraph under Item 4/.exec(
      reviewer
    )?.[1]
    expect(
      label,
      "the reviewer's Item 4 must point at a rubric paragraph"
    ).toBeDefined()

    expect(
      rubricItem(4),
      `rubric Item 4 has no **${label}** paragraph for the reviewer's pointer to land on`
    ).toContain(`**${label}.**`)
  })

  // 9c reads the size result 9a3 records to decide whether the author gets
  // another pass, and Stage 13 picks its line by it. A value read there that
  // 9a3 never records is a branch nothing takes — for 9c, a thin preview that
  // exits the loop on its score anyway.
  it("reads only the size results Stage 9a3 records", () => {
    const values = (text: string): Array<string> => [
      ...new Set(
        [...text.matchAll(/`size_result = (\w+)`/g)].map((m) => captured(m, 1))
      ),
    ]
    const recorded = values(skillBetween("### 9a3.", "### 9b."))
    expect(recorded, "Stage 9a3 must record size_result").not.toEqual([])
    for (const [where, text] of [
      ["SKILL.md Stage 9c", skillBetween("### 9c.", "## Stage 10")],
      [
        "SKILL.md Stage 13 with stage-13-report.md",
        skillBetween("## Stage 13", "\n## Stage "),
      ],
    ] as const) {
      const read = values(text)
      expect(read, `${where} must read size_result`).not.toEqual([])
      for (const value of read) {
        expect(
          recorded,
          `${where} reads size_result = ${value}, which Stage 9a3 never records`
        ).toContain(value)
      }
    }
  })

  // Stage 13 picks its responsive line by the result 9a3 records.
  it("reports exactly the overflow results Stage 9a3 records", () => {
    const values = (text: string): Array<string> =>
      [
        ...new Set(
          [...text.matchAll(/`responsive_result = (\w+)`/g)].map((m) =>
            captured(m, 1)
          )
        ),
      ].sort()
    const recorded = values(skillBetween("### 9a3.", "### 9b."))
    expect(recorded, "Stage 9a3 must record responsive_result").not.toEqual([])
    expect(values(skillBetween("## Stage 13", "\n## Stage "))).toEqual(recorded)
  })

  // A part that leaves its cell buys the author another pass, as a thin preview
  // does: 9a3 records the result off the item it finds by its section, and the
  // way out in 9c turns that result down. The rest of the readers find the item
  // by the same words.
  it("gives the author another pass for a cell overflow", () => {
    const item = defined(
      observedRender(
        [],
        { widths: [976], themes: ["light"], states: ["default"] },
        20,
        {
          cellOverflow: {
            places: [
              {
                slug: "x",
                theme: "light",
                width: 976,
                label: "Tabs",
                element: "div.seg",
                side: "right",
                px: 18,
              },
            ],
          },
        }
      ).issues.find((i) => i.rule === STAGED_CELL_OVERFLOW_RULE),
      "the cell-overflow item"
    )
    for (const [where, text] of [
      ["Stage 9a3", skillBetween("### 9a3.", "### 9b.")],
      ["Stage 9b", skillBetween("### 9b.", "### 9c.")],
      ["Stage 13", skillBetween("## Stage 13", "\n## Stage ")],
      [PREVIEW_HTML_AUTHOR_AGENT, readRepoFile(PREVIEW_HTML_AUTHOR_AGENT)],
      [PREVIEW_HTML_REVIEWER_AGENT, readRepoFile(PREVIEW_HTML_REVIEWER_AGENT)],
      [DESIGN_MD_RUBRIC_PREVIEW, readRepoFile(DESIGN_MD_RUBRIC_PREVIEW)],
    ] as const) {
      const quoted = [
        ...text.matchAll(
          /`section` starts with (?:`[^`]*` or )?`(cell overflow[^`]*)`/g
        ),
      ].map((m) => captured(m, 1))
      expect(
        quoted,
        `${where} must say how the cell-overflow items are found`
      ).not.toEqual([])
      for (const words of quoted) {
        expect(
          item.section.startsWith(words),
          `${where} looks for a section starting "${words}", but the 9a3 report writes "${item.section}"`
        ).toBe(true)
      }
    }

    const values = (text: string): Array<string> =>
      [
        ...new Set(
          [...text.matchAll(/`cell_result = (\w+)`/g)].map((m) =>
            captured(m, 1)
          )
        ),
      ].sort()
    const recorded = values(skillBetween("### 9a3.", "### 9b."))
    expect(values(skillBetween("## Stage 13", "\n## Stage "))).toEqual(recorded)

    const onItem =
      /`section` starts with `cell overflow[^`]*`, record `cell_result = (\w+)`/.exec(
        skillBetween("### 9a3.", "### 9b.")
      )?.[1]
    expect(
      onItem,
      "9a3 must record a result when the item is there"
    ).toBeDefined()
    const exit = /^- If .*exit loop.*$/m.exec(
      skillBetween("### 9c.", "## Stage 10")
    )?.[0]
    expect(
      exit,
      "the way out of 9c must turn down the result 9a3 records for the item"
    ).toMatch(new RegExp(`did not record [^→]*\`cell_result = ${onItem}\``))
  })

  // The item reaches the loop decision only if the code that writes the marks
  // item, the reviewer that writes the mismatches, 9c and the author all key on
  // the same words, and the table exists only if the author writes the
  // attribute the page is read for.
  it("gives the author another pass for a drawn value that is not the document's", () => {
    const quotedAs = (text: string): Array<string> =>
      [
        ...text.matchAll(
          /`section`\s+(?:starts with|is|as)\s+(?:`[^`]*` or )?`(render values[^`]*)`/g
        ),
      ].map((m) => captured(m, 1))
    const sites = [
      ["Stage 9a3", skillBetween("### 9a3.", "### 9b.")],
      ["Stage 9b", skillBetween("### 9b.", "### 9c.")],
      ["Stage 9c", skillBetween("### 9c.", "## Stage 10")],
      ["Stage 13", skillBetween("## Stage 13", "\n## Stage ")],
      [PREVIEW_HTML_AUTHOR_AGENT, readRepoFile(PREVIEW_HTML_AUTHOR_AGENT)],
      [PREVIEW_HTML_REVIEWER_AGENT, readRepoFile(PREVIEW_HTML_REVIEWER_AGENT)],
      [DESIGN_MD_RUBRIC_PREVIEW, readRepoFile(DESIGN_MD_RUBRIC_PREVIEW)],
    ] as const
    for (const [where, text] of sites) {
      const quoted = quotedAs(text)
      expect(quoted, `${where} must name the items' section`).not.toEqual([])
      for (const words of quoted) {
        expect(
          words.startsWith(RENDER_VALUES_PREFIX),
          `${where} looks for "${words}", but the items start "${RENDER_VALUES_PREFIX}"`
        ).toBe(true)
      }
    }

    const exit = /^- If .*exit loop.*$/m.exec(
      skillBetween("### 9c.", "## Stage 10")
    )?.[0]
    expect(quotedAs(exit ?? "")).toEqual([RENDER_VALUES_PREFIX])

    for (const [where, text] of [
      ["Stage 9a3", skillBetween("### 9a3.", "### 9b.")],
      [PREVIEW_HTML_AUTHOR_AGENT, readRepoFile(PREVIEW_HTML_AUTHOR_AGENT)],
      [DESIGN_MD_RUBRIC_PREVIEW, readRepoFile(DESIGN_MD_RUBRIC_PREVIEW)],
      [PREVIEW_RULES, readRepoFile(PREVIEW_RULES)],
    ] as const) {
      const attributes = new Set(
        [...text.matchAll(/`(data-comp[\w-]*)/g)].map((m) => captured(m, 1))
      )
      expect([...attributes], where).toEqual([COMPONENT_ATTRIBUTE])
    }
  })

  it("hands 9a3 the document the marks are held against", () => {
    const command = /```bash\n([\s\S]*?)```/.exec(
      skillBetween("### 9a3.", "### 9b.")
    )?.[1]
    expect(command).toMatch(
      /--design-md "?\$\{repo_root\}\/services\/\{slug\}\.md/
    )
  })

  // The skill, the rubric and both preview agents tell a model to read named
  // fields of the 9a3 report (`render.observed.omittedDarkText` decides
  // whether the reviewer goes back to the CSS). A field renamed in code would
  // leave those instructions pointing at nothing, and the model would read
  // the absence as zero.
  it("names only render-report fields the 9a3 report actually carries", () => {
    const emitted = {
      observed: Object.keys(
        observedRender([], { widths: [], themes: [], states: [] }).render
          .observed
      ),
      skipped: Object.keys(skippedRender("x").render.skipped),
    }
    const docs = [
      DESIGN_MD_SKILL,
      DESIGN_MD_RUBRIC_PREVIEW,
      PREVIEW_HTML_AUTHOR_AGENT,
      PREVIEW_HTML_REVIEWER_AGENT,
    ]
    let named = 0
    for (const doc of docs) {
      const text = readAsAgentReads(doc)
      for (const m of text.matchAll(/render\.(observed|skipped)\.(\w+)/g)) {
        named += 1
        const outcome = m[1] as keyof typeof emitted
        expect(
          emitted[outcome],
          `${doc} names render.${outcome}.${m[2]}, which the 9a3 report does not carry`
        ).toContain(m[2])
      }
    }
    // A pattern that matched nothing would make this test vacuous.
    expect(named).toBeGreaterThan(2)
  })

  // The report is the only place the board cross-check's output reaches a
  // person, and three of its four states are non-findings that read identically
  // if they collapse: "no board existed", "compared, nothing disagreed", "never
  // ran". stage-13-report.md hands this rule to this test in so many words ("that is what
  // the contract test pins"), so it stays though it reads the skill alone — with
  // it gone, nothing would hold the rule the prompt says is held.
  it("reports the board cross-check's four states distinctly", () => {
    const skill = readAsAgentReads(DESIGN_MD_SKILL)
    const report = skill.slice(
      skill.indexOf("## Stage 13 —"),
      skill.indexOf("## Edge cases")
    )
    expect(report, "Stage 13 must precede the edge cases").not.toBe("")

    const lines = report.match(/^ {2}- `board_result = [^\n]*$/gm) ?? []
    expect(
      lines.length,
      "four states: ok, discrepancies, skipped (no board), skipped (no preview MCP)"
    ).toBe(4)

    const outputs = lines.map((line) => /→ `([^`]+)`/.exec(line)?.[1])
    expect(
      outputs.filter((o) => o !== undefined).length,
      "every state must name the line it prints"
    ).toBe(4)
    expect(
      new Set(outputs).size,
      "two states printing the same line makes a skipped run read as a clean one"
    ).toBe(4)
  })

  // Stage 12 reports every advisory warn because those sections add no points
  // — a preview can carry all of them and still pass on the first iteration.
  // The closing report names them, so a section the rubric adds and the skill
  // does not name is a warn the report has no line for. The roll call is
  // derived from the rubric's own headings, so the next section is caught too.
  it("names every advisory rubric section where the skill reports their warns", () => {
    const rubric = readRepoFile(DESIGN_MD_RUBRIC_PREVIEW)
    const skill = readAsAgentReads(DESIGN_MD_SKILL)
    const headings = [...rubric.matchAll(ADVISORY_HEADING)].map((m) => m[1])
    // A heading regex that silently matched nothing would make this vacuous.
    expect(headings.length).toBeGreaterThan(0)

    const rollCall = /The rubric's (\w+) advisory sections — (.+?) — /.exec(
      skill
    )
    if (rollCall === null)
      throw new Error(
        "stage-13-report.md must name the rubric's advisory sections where it reports their warns"
      )
    const statedWord = captured(rollCall, 1)
    const stated = NUMBER_WORDS[statedWord]
    if (stated === undefined)
      throw new Error(
        `stage-13-report.md says "${statedWord} advisory sections" — a count this test cannot read; extend NUMBER_WORDS`
      )
    expect(
      stated,
      `stage-13-report.md says "${statedWord} advisory sections" but the rubric declares ${headings.length}`
    ).toBe(headings.length)
    expect(
      [...captured(rollCall, 2).matchAll(/`([^`]+)`/g)].map((m) => m[1]),
      "stage-13-report.md must name the rubric's advisory sections, in the rubric's order"
    ).toEqual(headings)
  })

  // A preview must not run animations for readers who asked for none, and the
  // skill teaches ONE form for that: a single global `!important` reset outside
  // the dark sheet, spinners included. Two facts carry it. `!important` beats
  // any ordinary `[data-theme="dark"]` rule that sets motion, whatever the
  // specificity, so the block need not be written twice — which is why no
  // motion declaration is itself `!important`. And the contrast sweep renders
  // under reduce: an animation left running changes the row counts from run to
  // run, which is why there are no exceptions. The block's content is held to
  // that decision below; the rubric and the reviewer are compared against the
  // author's fence rather than against a third copy kept here.
  it("teaches one reduced-motion form on the author, the rubric, and the reviewer", () => {
    const author = readRepoFile(PREVIEW_HTML_AUTHOR_AGENT)
    const block = reducedMotionBlock(author, "preview-html-author.md")

    const shape =
      /^@media \(prefers-reduced-motion: reduce\) \{ ([^{}]+?) \{ ([^{}]+?) \} \}$/.exec(
        block
      )
    if (shape === null)
      throw new Error(
        `the author's block must be one reduce media query around one rule, got: ${block}`
      )
    const selector = captured(shape, 1)
    const body = captured(shape, 2)
    // Global, not named: a named rule loses to any dark-sheet rule that sets
    // motion on the same element, so it holds only until the next dark-only
    // restyle — or until it is written a second time in that sheet.
    expect(selector, "the reset must reach every element").toBe(
      "*, *::before, *::after"
    )
    // No exceptions: every declaration stops motion outright. A slowed
    // spinner (`animation-duration: 3s`) is the exception most likely to be
    // written.
    const declarations = body
      .split(";")
      .map((d) => d.trim())
      .filter(Boolean)
    expect(
      declarations,
      "animation and transition, each `none !important` and nothing else"
    ).toEqual(["animation: none !important", "transition: none !important"])

    // The rubric is what the reviewer scores against, so it has to ask for
    // the block the author was told to write — the same fence, not a
    // paraphrase of it.
    const rubric = readRepoFile(DESIGN_MD_RUBRIC_PREVIEW)
    expect(
      reducedMotionBlock(rubric, "rubric-preview.md"),
      "the rubric must prescribe the author's block exactly"
    ).toBe(block)

    // The reviewer is sent to the rubric for the conditions, but it is the
    // surface that writes the warn, so it carries the declarations itself —
    // the ones read out of the author's fence above.
    const reviewer = readRepoFile(PREVIEW_HTML_REVIEWER_AGENT)
    expect(
      reviewer,
      "the reviewer must check for the author's declarations"
    ).toContain(declarations.join("; "))

    // The "no exceptions" reason is that the sweep renders under reduce. If
    // the sweep stops doing that, the prompt is defending a rule with a reason
    // that does not hold — this is where that becomes visible.
    expect(
      readRepoFile("scripts/audit-contrast-sweep.ts"),
      "the author prompt justifies no exceptions by the contrast sweep rendering under reduce"
    ).toMatch(/reducedMotion: "reduce"/)
  })
})
