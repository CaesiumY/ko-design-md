import type { PullRequestReads } from "./last-updated-check"

// GitHub lists at most 250 commits for a PR and 3000 files for a commit. A list
// at its cap may be cut, and a commit or file left unread could be the unmarked
// edit that keeps a file from being exempt, so a read at the cap throws.
export const PR_COMMIT_CAP = 250
export const COMMIT_FILE_CAP = 3000
const PAGE = 100

/** A parsed GitHub API response, as it comes before a read picks its fields. */
// eslint-disable-next-line no-restricted-syntax -- Parsed GitHub API JSON, untyped until read here.
export type ApiJson = unknown

/** The part of `fetch` these reads use, so a test can stand in for GitHub. */
export type FetchJson = (
  url: string,
  init: { headers: Record<string, string> }
) => Promise<{ ok: boolean; status: number; json: () => Promise<ApiJson> }>

/**
 * The reads `pullRequestMarks` makes, against the run's repository with its
 * token. Null unless `GITHUB_EVENT_NAME` is `push`, so a PR run or a local run
 * reads nothing.
 */
export function githubReads(
  env: Readonly<Record<string, string | undefined>>,
  fetchJson: FetchJson = fetch
): PullRequestReads | null {
  if (env.GITHUB_EVENT_NAME !== "push") return null
  const api = env.GITHUB_API_URL ?? "https://api.github.com"
  const repo = env.GITHUB_REPOSITORY ?? ""
  const token = env.GITHUB_TOKEN ?? ""
  const get = async (path: string): Promise<ApiJson> => {
    if (!repo || !token) {
      throw new Error("GITHUB_REPOSITORY or GITHUB_TOKEN is not set")
    }
    const response = await fetchJson(`${api}/repos/${repo}${path}`, {
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "X-GitHub-Api-Version": "2022-11-28",
      },
    })
    if (!response.ok) throw new Error(`GET ${path}: HTTP ${response.status}`)
    return response.json()
  }
  const pages = async <T>(
    path: string,
    pick: (body: ApiJson) => Array<T>
  ): Promise<Array<T>> => {
    const all: Array<T> = []
    for (let page = 1; ; page++) {
      const sep = path.includes("?") ? "&" : "?"
      const items = pick(
        await get(`${path}${sep}per_page=${PAGE}&page=${page}`)
      )
      all.push(...items)
      if (items.length < PAGE) return all
    }
  }
  const list = <T>(body: ApiJson, what: string): Array<T> => {
    if (!Array.isArray(body)) throw new Error(`${what} is not a list`)
    return body as Array<T>
  }
  return {
    // One page only: a squash commit is linked to the PR that made it and
    // rarely another, and a PR left off the page counts as none, which fails.
    pullsOf: async (sha) =>
      list<{
        number: number
        merged_at?: string | null
        merge_commit_sha: string | null
      }>(await get(`/commits/${sha}/pulls`), `the PRs of ${sha}`).map((p) => ({
        number: p.number,
        merged: typeof p.merged_at === "string",
        mergeCommit: p.merge_commit_sha,
      })),
    commitsOf: async (pull) => {
      const commits = await pages(`/pulls/${pull}/commits`, (body) =>
        list<{
          sha: string
          commit: { message: string }
          parents: Array<ApiJson>
        }>(body, `the commits of PR ${pull}`)
      )
      if (commits.length >= PR_COMMIT_CAP) {
        throw new Error(
          `PR ${pull} lists ${commits.length} commits, GitHub's cap, so some may be missing`
        )
      }
      return commits.map((c) => ({
        sha: c.sha,
        message: c.commit.message,
        parents: c.parents.length,
      }))
    },
    filesOf: async (sha) => {
      const files = await pages(`/commits/${sha}`, (body) =>
        list<{ filename: string }>(
          (body as { files?: ApiJson } | null)?.files,
          `the files of ${sha}`
        )
      )
      if (files.length >= COMMIT_FILE_CAP) {
        throw new Error(
          `commit ${sha} lists ${files.length} files, GitHub's cap, so some may be missing`
        )
      }
      return files.map((f) => f.filename)
    },
  }
}
