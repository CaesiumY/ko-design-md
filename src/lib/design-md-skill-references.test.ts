import { readdirSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import {
  DESIGN_MD_BOARD_PREP_README,
  DESIGN_MD_REFERENCES_DIR,
  DESIGN_MD_SKILL,
  DESIGN_MD_STAGE_REFERENCES,
  STAGE_REFERENCE_POINTER,
  markdownSection,
  readAsAgentReads,
  readRepoFile,
  stageReferenceBody,
  strayReferenceReads,
} from "./skill-asset-paths"

// The /design-md body keeps the pipeline's shape and hands each stage's detail
// to a reference file the agent reads when it reaches that stage. A reference
// the body never names is a rule nobody reads, and one named in the wrong
// stage is read at the wrong time, so each is held to a pointer line inside
// the stage it belongs to.

function pointersIn(text: string): Array<string> {
  return [...text.matchAll(STAGE_REFERENCE_POINTER)].map((m) => m[1] ?? "")
}

describe("/design-md stage references", () => {
  it("names each stage reference once, inside the stage it belongs to", () => {
    const body = readRepoFile(DESIGN_MD_SKILL)
    for (const { path, stage } of DESIGN_MD_STAGE_REFERENCES) {
      expect(pointersIn(markdownSection(body, stage)), stage).toContain(path)
      expect(
        pointersIn(body).filter((p) => p === path),
        `${path} is named once`
      ).toHaveLength(1)
    }
  })

  // A stage reference missing from the registry is never expanded, so the
  // contract tests would not read the rules in it.
  it("registers every stage reference file", () => {
    const onDisk = readdirSync(join(process.cwd(), DESIGN_MD_REFERENCES_DIR))
      .filter((f) => /^stage-/i.test(f))
      .map((f) => `${DESIGN_MD_REFERENCES_DIR}/${f}`)
      .sort()
    const registered = DESIGN_MD_STAGE_REFERENCES.map((r) => r.path).sort()
    expect(onDisk).toEqual(registered)
  })

  // A mention in another form (indented, other casing) is neither expanded
  // nor checked against the registry.
  it("names stage references only in pointer lines", () => {
    for (const line of readRepoFile(DESIGN_MD_SKILL).split(/\r?\n/)) {
      if (!/references\/stage-/i.test(line)) continue
      expect(line.match(STAGE_REFERENCE_POINTER), line).not.toBeNull()
    }
  })

  // Which document the body may send the agent to is not left to a reviewer.
  it("sends the agent to a reference only through a pointer line to a stage reference", () => {
    expect(
      strayReferenceReads(readRepoFile(DESIGN_MD_SKILL)),
      "these lines have the agent read a reference in the middle of a stage: move the step into that stage's references/stage-*.md, and leave its pointer line in the body"
    ).toEqual([])
  })

  // A pointer glued under a list item reads as that item's aside.
  it("sets each pointer apart as its own paragraph", () => {
    const lines = readRepoFile(DESIGN_MD_SKILL).split(/\r?\n/)
    lines.forEach((line, i) => {
      if (line.match(STAGE_REFERENCE_POINTER) === null) return
      expect([lines[i - 1], lines[i + 1]], line).toEqual(["", ""])
    })
  })

  // The agent reads the whole body on every call; the stage detail waits in
  // the references until its stage.
  it("keeps the body at 500 lines or fewer", () => {
    const lines = readRepoFile(DESIGN_MD_SKILL).trimEnd().split("\n")
    expect(lines.length).toBeLessThanOrEqual(500)
  })

  it("leaves no reference that nothing in the skill names", () => {
    const dir = join(process.cwd(), DESIGN_MD_REFERENCES_DIR)
    const files = readdirSync(dir).filter((f) => f.endsWith(".md"))
    const read = (f: string) => readRepoFile(`${DESIGN_MD_REFERENCES_DIR}/${f}`)
    const skillTexts = [
      readRepoFile(DESIGN_MD_SKILL),
      readRepoFile(DESIGN_MD_BOARD_PREP_README),
      ...files.map(read),
    ]
    for (const file of files) {
      const own = read(file)
      expect(
        skillTexts.some((t) => t !== own && t.includes(`references/${file}`)),
        file
      ).toBe(true)
    }
  })

  it("reads with every pointer replaced by the reference it names", () => {
    const asRead = readAsAgentReads(DESIGN_MD_SKILL)
    expect(asRead.match(STAGE_REFERENCE_POINTER)).toBeNull()
    for (const { path } of DESIGN_MD_STAGE_REFERENCES) {
      expect(asRead, path).toContain(stageReferenceBody(path))
    }
  })
})

describe("strayReferenceReads", () => {
  const ref = (name: string) => `.claude/skills/design-md/references/${name}.md`
  const pointer = `Read \`${ref("stage-4-inputs")}\` now and follow it: it holds Stage 4.`

  it.each([
    [
      // The paragraph the body had before its text moved to stage-4-inputs.md.
      "a paragraph that sends the agent off in its middle",
      `**Workflow check, before Stage 4a.** Board prep's agents will run through saved workflows (\`.claude/workflows/\`), so check once, right after the cache exists, that this session can run one. Read \`${ref("board-prep-research")}\` now and follow its 「환경 시험」 section: it says when the run stops, and what each result of the check calls for.`,
    ],
    [
      "a pointer line to a document that is no stage reference",
      `Read \`${ref("board-prep-research")}\` now and follow it.`,
    ],
    [
      "a stage reference outside a pointer line",
      `First read \`${ref("stage-4-inputs")}\` now.`,
    ],
    ["a list step", `3. \`Read\` \`${ref("stitch-format")}\`.`],
    ["a short path", "Then read `references/stitch-format.md`."],
    [
      "a second document in a sentence",
      `Read \`draft.md\` and \`${ref("rubric-design")}\`.`,
    ],
    [
      "a second document on a pointer line",
      `${pointer} Then read \`${ref("board-prep-board")}\`.`,
    ],
    ...[
      "e.g. Step 2",
      "i.e. Step 2",
      "cf. Step 2",
      "1 vs. 2",
      "1, 2, etc.",
    ].map((aside) => [
      `a document after "${aside}"`,
      `Read the section (${aside} ) of \`${ref("board-prep-research")}\`.`,
    ]),
    [
      "the usage terms outside Stage 2",
      `Read \`${ref("usage-terms")}\` first.`,
    ],
  ])("finds %s", (_what, line) => {
    expect(strayReferenceReads(`## Stage 4 —\n\n${line}\n`)).toEqual([line])
  })

  it.each([
    ["a pointer line to a stage reference", pointer],
    ["a file handed to a subagent", `- \`${ref("rubric-design")}\``],
    [
      "a dispatch field",
      `format_reference_path: \${repo_root}/${ref("stitch-format")}`,
    ],
    [
      "a rule's source",
      'The one sentence readers meet (rules: `references/stitch-format.md`, "Standard section order").',
    ],
    [
      "a source cited after another file is read",
      "Read `draft.md`. The rules are in `references/stitch-format.md`.",
    ],
    [
      "a source that opens the next sentence",
      "Read `draft.md`. `references/stitch-format.md` holds the rules.",
    ],
  ])("leaves %s alone", (_what, line) => {
    expect(strayReferenceReads(`## Stage 4 —\n\n${line}\n`)).toEqual([])
  })

  it("leaves Stage 2 to read the usage terms", () => {
    expect(
      strayReferenceReads(
        `## Stage 2 —\n\nWhen asked, read \`${ref("usage-terms")}\` first.`
      )
    ).toEqual([])
  })
})
