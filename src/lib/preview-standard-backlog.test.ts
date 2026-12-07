import { describe, expect, it } from "vitest"
import {
  PREVIEW_STANDARD_BACKLOG,
  backlogProblem,
  standardBlocks,
  standardSeverity,
} from "./preview-standard-backlog"
import type { ValidationIssue } from "./draft-validator"

const issue = (rule: string, severity: "block" | "warn"): ValidationIssue => ({
  severity,
  rule,
  section: "preview.html",
  fix: "…",
})

describe("the preview-standard backlog — who is held to what", () => {
  it("warns a slug on the list and blocks every other", () => {
    expect(standardSeverity(PREVIEW_STANDARD_BACKLOG[0])).toBe("warn")
    expect(standardSeverity("a-new-entry")).toBe("block")
  })
})

describe("the preview-standard backlog — what counts against a slug", () => {
  it("counts the standard's findings that would block", () => {
    expect(
      standardBlocks([
        issue("standard-page", "block"),
        issue("standard-frame-link", "block"),
      ])
    ).toEqual(["standard-page", "standard-frame-link"])
  })

  it("does not count a finding that only ever warns", () => {
    expect(
      standardBlocks([issue("standard-inline-style-repeat", "warn")])
    ).toEqual([])
  })

  it("does not count the validator's other rules", () => {
    expect(standardBlocks([issue("missing-tokens-css", "block")])).toEqual([])
  })
})

describe("the preview-standard backlog — the three cases", () => {
  it("is quiet about a slug on the list that does not follow the standard", () => {
    expect(backlogProblem("toss", true, ["standard-page"])).toBeNull()
  })

  it("is quiet about a slug off the list that follows the standard", () => {
    expect(backlogProblem("toss", false, [])).toBeNull()
  })

  it("fails a slug off the list that does not follow the standard, and names what it breaks", () => {
    const problem = backlogProblem("toss", false, [
      "standard-page",
      "standard-frame-link",
      "standard-page",
    ])
    expect(problem).toContain("toss")
    expect(problem).toContain("standard-page, standard-frame-link")
    expect(problem).toContain("pnpm validate:previews --slug toss --verbose")
    expect(problem).toContain("only shrinks")
  })

  it("fails a slug on the list that already follows the standard, and says to take it off", () => {
    const problem = backlogProblem("toss", true, [])
    expect(problem).toContain('"toss"')
    expect(problem).toContain("PREVIEW_STANDARD_BACKLOG")
    expect(problem).toContain("src/lib/preview-standard-backlog.ts")
  })
})
