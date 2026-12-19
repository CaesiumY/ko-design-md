import { readdirSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { markdownSection } from "./markdown-section"
import {
  DESIGN_MD_BOARD_PREP_README,
  DESIGN_MD_REFERENCES_DIR,
  DESIGN_MD_SKILL,
  DESIGN_MD_STAGE_REFERENCES,
  STAGE_REFERENCE_POINTER,
  readAsAgentReads,
  readRepoFile,
} from "./skill-asset-paths"

// The /design-md body keeps the pipeline's shape and hands each stage's detail
// to a reference file the agent reads when it reaches that stage. A reference
// the body never names is a rule nobody reads, and one named in the wrong
// stage is read at the wrong time, so each is held to a pointer line inside
// the stage it belongs to.

function pointersIn(text: string): Array<string> {
  return [...text.matchAll(STAGE_REFERENCE_POINTER)].map(
    (m) => `references/${m[1]}`
  )
}

describe("/design-md stage references", () => {
  it("names each stage reference once, inside the stage it belongs to", () => {
    const body = readRepoFile(DESIGN_MD_SKILL)
    for (const { path, stage } of DESIGN_MD_STAGE_REFERENCES) {
      const name = path.slice(path.indexOf("references/"))
      expect(pointersIn(markdownSection(body, stage)), stage).toContain(name)
      expect(
        pointersIn(body).filter((p) => p === name),
        `${name} is named once`
      ).toHaveLength(1)
    }
  })

  // The agent reads the whole body on every call; the stage detail waits in
  // the references until its stage.
  it("keeps the body at 500 lines or fewer", () => {
    const lines = readRepoFile(DESIGN_MD_SKILL).trimEnd().split("\n")
    expect(lines.length).toBeLessThanOrEqual(500)
  })

  it("leaves no reference that nothing in the skill names", () => {
    const skillTexts = [
      readRepoFile(DESIGN_MD_SKILL),
      readRepoFile(DESIGN_MD_BOARD_PREP_README),
      ...readdirSync(join(process.cwd(), DESIGN_MD_REFERENCES_DIR)).map((f) =>
        readRepoFile(`${DESIGN_MD_REFERENCES_DIR}/${f}`)
      ),
    ]
    for (const file of readdirSync(
      join(process.cwd(), DESIGN_MD_REFERENCES_DIR)
    )) {
      const own = readRepoFile(`${DESIGN_MD_REFERENCES_DIR}/${file}`)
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
      const body = readRepoFile(path).split("\n").slice(2).join("\n").trimEnd()
      expect(asRead, path).toContain(body)
    }
  })
})
