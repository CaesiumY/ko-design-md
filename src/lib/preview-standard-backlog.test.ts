import { describe, expect, it } from "vitest"
import { defined } from "./defined"
import {
  PREVIEW_STANDARD_BACKLOG,
  backlogProblem,
  standardBlocks,
  standardSeverity,
} from "./preview-standard-backlog"
import type { ValidationIssue } from "./draft-validator"

const issue = (
  rule: string,
  severity: ValidationIssue["severity"]
): ValidationIssue => ({
  severity,
  rule,
  section: "preview.html",
  fix: "…",
})

// The slugs whose previews were written before the standard came in, as the
// list stood on its first day. A second copy on purpose, and one that is never
// added to: it is what "the list only shrinks" is held against. A slug that
// leaves the list stays here, so this does not stop a slug that left from
// being put back: that is for the reviewer of the PR that does it.
const WRITTEN_BEFORE_THE_STANDARD: ReadonlyArray<string> = [
  "11st",
  "baemin",
  "banksalad",
  "bezier",
  "chzzk",
  "class101",
  "codeit",
  "gmarket",
  "greeting",
  "gs-retail",
  "gs-shop",
  "kbstar",
  "krds",
  "kyobobook",
  "laftel",
  "lg-electronics",
  "likelion",
  "line-design-system",
  "nol",
  "remember",
  "ridi",
  "samsung-one-ui",
  "seed-design",
  "socar",
  "teamsparta",
  "toss",
  "vapor-ui",
  "wanted",
  "yeogi",
  "zigbang",
]

describe("the preview-standard backlog — the list only shrinks", () => {
  it("lists no slug that was not on it when the standard came in", () => {
    const added = PREVIEW_STANDARD_BACKLOG.filter(
      (slug) => !WRITTEN_BEFORE_THE_STANDARD.includes(slug)
    )
    expect(
      added,
      `added to PREVIEW_STANDARD_BACKLOG: ${added.join(", ")}. Nothing is added to the list: a preview that does not follow the preview standard is fixed, not listed. Take the line out of src/lib/preview-standard-backlog.ts and run \`pnpm validate:previews --slug <slug> --verbose\` for what to fix.`
    ).toEqual([])
  })
})

describe("the preview-standard backlog — who is held to what", () => {
  it("warns a slug on the list and blocks every other", () => {
    expect(
      standardSeverity(
        defined(PREVIEW_STANDARD_BACKLOG[0], "a slug on the backlog")
      )
    ).toBe("warn")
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
