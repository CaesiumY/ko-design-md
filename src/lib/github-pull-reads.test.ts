import { describe, expect, it } from "vitest"
import {
  COMMIT_FILE_CAP,
  PR_COMMIT_CAP,
  githubReads,
} from "./github-pull-reads"
import { defined } from "./defined"
import type { ApiJson, FetchJson } from "./github-pull-reads"

const PUSH = {
  GITHUB_EVENT_NAME: "push",
  GITHUB_REPOSITORY: "owner/repo",
  GITHUB_TOKEN: "t",
}

/** A stand-in for GitHub: each route answers its path (query left off) by page. */
function api(
  routes: Record<string, (page: number) => ApiJson>,
  status = 200
): { fetchJson: FetchJson; urls: Array<string> } {
  const urls: Array<string> = []
  const fetchJson: FetchJson = (url) => {
    urls.push(url)
    const { pathname, searchParams } = new URL(url)
    const path = pathname.replace("/repos/owner/repo", "")
    const page = Number(searchParams.get("page") ?? "1")
    const route = defined(routes[path], `a route for ${path}`)
    return Promise.resolve({
      ok: status === 200,
      status,
      json: () => Promise.resolve(route(page)),
    })
  }
  return { fetchJson, urls }
}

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
    const { fetchJson } = api({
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
    const { fetchJson, urls } = api({
      "/commits/c1": (page) => ({
        files: page === 1 ? full : [{ filename: "last" }],
      }),
    })
    const files = await reads(fetchJson).filesOf("c1")
    expect(files).toHaveLength(101)
    expect(files.at(-1)).toBe("last")
    expect(urls).toHaveLength(2)
  })

  it("throws when a commit's file list is missing, rather than reading it as empty", async () => {
    const { fetchJson } = api({ "/commits/c1": () => ({}) })
    await expect(reads(fetchJson).filesOf("c1")).rejects.toThrow(
      "the files of c1 is not a list"
    )
  })

  it("throws when a list reaches GitHub's cap, which may have cut it", async () => {
    const itemsOnPage = (total: number) => (p: number) =>
      Array.from({ length: Math.max(0, Math.min(100, total - (p - 1) * 100)) })
    const commit = { sha: "c", commit: { message: "m" }, parents: [{}] }
    const file = { filename: "f" }
    const { fetchJson } = api({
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
    const { fetchJson } = api({ "/commits/sq/pulls": () => [] }, 403)
    await expect(reads(fetchJson).pullsOf("sq")).rejects.toThrow("HTTP 403")
    const noToken = defined(
      githubReads({ ...PUSH, GITHUB_TOKEN: undefined }, fetchJson),
      "reads"
    )
    await expect(noToken.pullsOf("sq")).rejects.toThrow("GITHUB_TOKEN")
  })
})
