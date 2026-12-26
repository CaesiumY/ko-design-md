import { describe, expect, it } from "vitest"
import {
  COMMIT_FILE_CAP,
  PR_COMMIT_CAP,
  githubReads,
} from "./github-pull-reads"
import { defined } from "./defined"
import { PUSH, fakeGithub } from "./fake-github"
import type { FetchJson } from "./github-pull-reads"

const reads = (fetchJson: FetchJson) =>
  defined(githubReads(PUSH, fetchJson), "reads on a push")

describe("githubReads", () => {
  it("reads nothing off a push, as on a PR run or a local run", () => {
    expect(githubReads({ ...PUSH, GITHUB_EVENT_NAME: "pull_request" })).toBe(
      null
    )
    expect(githubReads({})).toBe(null)
  })

  it("reports each linked PR as merged or not, with the commit its merge made", async () => {
    const { fetchJson } = fakeGithub({
      "/commits/sq/pulls": () => [
        {
          number: 1,
          merged_at: "2026-12-12T00:00:00Z",
          merge_commit_sha: "sq",
        },
        { number: 2, merged_at: null, merge_commit_sha: "x" },
        { number: 3, merge_commit_sha: "y" },
      ],
    })
    expect(await reads(fetchJson).pullsOf("sq")).toEqual([
      { number: 1, merged: true, mergeCommit: "sq" },
      { number: 2, merged: false, mergeCommit: "x" },
      { number: 3, merged: false, mergeCommit: "y" },
    ])
  })

  it("reads every page of a commit's files and stops at a short page", async () => {
    const full = Array.from({ length: 100 }, (_, i) => ({ filename: `f${i}` }))
    const { fetchJson, paths } = fakeGithub({
      "/commits/c1": (page) => ({
        files: page === 1 ? full : [{ filename: "last" }],
      }),
    })
    const files = await reads(fetchJson).filesOf("c1")
    expect(files).toHaveLength(101)
    expect(files.at(-1)).toBe("last")
    expect(paths).toHaveLength(2)
  })

  it("throws when a commit's file list is missing, rather than reading it as empty", async () => {
    const { fetchJson } = fakeGithub({ "/commits/c1": () => ({}) })
    await expect(reads(fetchJson).filesOf("c1")).rejects.toThrow(
      "the files of c1 is not a list"
    )
  })

  it("throws when a list reaches GitHub's cap, which may have cut it", async () => {
    const itemsOnPage = (total: number) => (p: number) =>
      Array.from({ length: Math.max(0, Math.min(100, total - (p - 1) * 100)) })
    const commit = { sha: "c", commit: { message: "m" }, parents: [{}] }
    const file = { filename: "f" }
    const { fetchJson } = fakeGithub({
      "/pulls/7/commits": (p) =>
        itemsOnPage(PR_COMMIT_CAP)(p).map(() => commit),
      "/commits/c1": (p) => ({
        files: itemsOnPage(COMMIT_FILE_CAP)(p).map(() => file),
      }),
    })
    await expect(reads(fetchJson).commitsOf(7)).rejects.toThrow("GitHub's cap")
    await expect(reads(fetchJson).filesOf("c1")).rejects.toThrow("GitHub's cap")
  })

  it("throws on an HTTP error, or with no token to read with", async () => {
    const { fetchJson } = fakeGithub({ "/commits/sq/pulls": () => [] }, 403)
    await expect(reads(fetchJson).pullsOf("sq")).rejects.toThrow("HTTP 403")
    const noToken = defined(
      githubReads({ ...PUSH, GITHUB_TOKEN: undefined }, fetchJson),
      "reads"
    )
    await expect(noToken.pullsOf("sq")).rejects.toThrow("GITHUB_TOKEN")
  })
})
