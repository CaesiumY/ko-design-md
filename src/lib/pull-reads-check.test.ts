import { describe, expect, it } from "vitest"
import { githubReads } from "./github-pull-reads"
import { checkPullReads } from "./pull-reads-check"
import { PUSH, fakeGithub } from "./fake-github"

const KNOWN = {
  squash: "sq",
  pull: 7,
  services: ["services/a.md", "services/b.md"],
}

const github = ({
  pull = 7,
  files = ["public/logo.webp", "services/a.md", "services/b.md"],
  fileField = "filename",
  status = 200,
} = {}) =>
  fakeGithub(
    {
      "/commits/sq/pulls": () => [
        {
          number: pull,
          merged_at: "2026-12-12T01:01:35Z",
          merge_commit_sha: "sq",
        },
      ],
      [`/pulls/${pull}/commits`]: () => [
        {
          sha: "c1",
          commit: { message: "Rename\n\nSkip-Last-Updated: logos only" },
          parents: [{}],
        },
      ],
      "/commits/c1": () => ({
        files: files.map((f) => ({ [fileField]: f })),
      }),
    },
    status
  )

describe("checkPullReads", () => {
  it("passes when the reads find the known PR and exempt its services files", async () => {
    const { fetchJson } = github()
    expect(await checkPullReads(githubReads(PUSH, fetchJson), KNOWN)).toEqual({
      outcome: "passed",
      lines: ["read PR #7 behind commit sq: all 2 services files are exempt."],
    })
  })

  it.each([
    [
      "another PR",
      github({ pull: 8 }),
      ["commit sq was read as PR #8, not PR #7."],
    ],
    [
      "too few services files",
      github({ files: ["services/a.md"] }),
      ["not exempt, though PR #7 marks it: services/b.md"],
    ],
    [
      "too many services files",
      github({ files: [...KNOWN.services, "services/c.md"] }),
      ["exempt, though PR #7 does not mark it: services/c.md"],
    ],
    [
      "a renamed field",
      github({ fileField: "path" }),
      [
        "not exempt, though PR #7 marks it: services/a.md",
        "not exempt, though PR #7 marks it: services/b.md",
      ],
    ],
    [
      "no answer",
      github({ status: 403 }),
      ["the GitHub API could not be read: GET /commits/sq/pulls: HTTP 403"],
    ],
  ])("fails, saying what differed, on %s", async (_, { fetchJson }, lines) => {
    expect(await checkPullReads(githubReads(PUSH, fetchJson), KNOWN)).toEqual({
      outcome: "failed",
      lines,
    })
  })

  it("skips when there is nothing to read with, as off a push", async () => {
    expect(await checkPullReads(githubReads({}), KNOWN)).toEqual({
      outcome: "skipped",
      lines: ["not a push run, so no PR is read."],
    })
  })
})
