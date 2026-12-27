import { describe, expect, it } from "vitest"
import { OMITTED_COLOUR } from "../../.claude/skills/design-md/scripts/board-prep/source-check"
import { captured, defined } from "./defined"
import { markdownSection } from "./markdown-section"
import {
  DESIGN_MD_AUTHOR_AGENT,
  DESIGN_MD_OMITTED_COLOURS_SCRIPT,
  DESIGN_MD_REVIEWER_AGENT,
  DESIGN_MD_RUBRIC_DESIGN,
  DESIGN_MD_SKILL,
  DESIGN_MD_STAGE_6_SOURCE_CHECK,
  DESIGN_MD_STITCH_FORMAT,
  readAsAgentReads,
  readRepoFile,
} from "./skill-asset-paths"

describe("/design-md omitted colours", () => {
  it("hands the list the command writes to the reviewer that judges it", () => {
    const dispatch = markdownSection(
      readAsAgentReads(DESIGN_MD_SKILL),
      "### 6b. Dispatch"
    )
    const arg = String.raw` \\\r?\n\s*"[^"]*/([^"/]+)"`
    const command = defined(
      new RegExp(`pnpm (list:[a-z-]+)${arg}${arg}${arg}`).exec(dispatch),
      "6b's command with its three paths"
    )
    const pkg = JSON.parse(readRepoFile("package.json")) as {
      scripts: Record<string, string>
    }
    expect(pkg.scripts[captured(command, 1)]).toBe(
      `tsx ${DESIGN_MD_OMITTED_COLOURS_SCRIPT}`
    )
    expect(captured(command, 2)).toBe("research.md")
    expect(captured(command, 3)).toBe("draft.md")

    const handed = defined(
      /^(omitted\w+_path): \S+\/(\S+)$/m.exec(dispatch),
      "the dispatch field that hands the list over"
    )
    expect(captured(handed, 2)).toBe(captured(command, 4))
    expect(command.index).toBeLessThan(handed.index)
    for (const path of [DESIGN_MD_REVIEWER_AGENT, DESIGN_MD_RUBRIC_DESIGN])
      expect(readRepoFile(path), path).toContain(`\`${captured(handed, 1)}\``)
  })

  it("has the reviewer and the rubric write the verdicts under one key", () => {
    for (const path of [DESIGN_MD_REVIEWER_AGENT, DESIGN_MD_RUBRIC_DESIGN])
      expect(readRepoFile(path), path).toMatch(
        /"omitted_colours": \[\s*\{[^}]*"verdict": /
      )
  })

  // The source check reads this form to tell a colour left out on purpose from
  // a value that is not known.
  it("gives the Known Gaps form the source check reads wherever it is asked for", () => {
    for (const path of [
      DESIGN_MD_RUBRIC_DESIGN,
      DESIGN_MD_STITCH_FORMAT,
      DESIGN_MD_AUTHOR_AGENT,
      DESIGN_MD_STAGE_6_SOURCE_CHECK,
    ])
      expect(readRepoFile(path), path).toContain(`\`${OMITTED_COLOUR}\``)
  })
})
