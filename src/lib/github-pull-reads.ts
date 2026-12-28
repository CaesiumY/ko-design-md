/**
 * The GitHub reads the trailer checks and `check:pull-reads` make, passed in so
 * their judgment does not reach the network itself.
 */
export interface PullRequestReads {
  /**
   * The PRs GitHub links to a commit: whether each was merged, and the commit
   * its merge made on the base (`merge_commit_sha`; for a squash, the squash).
   */
  pullsOf: (
    sha: string
  ) => Promise<
    Array<{ number: number; merged: boolean; mergeCommit: string | null }>
  >
  /** A PR's commits, each with its message and how many parents it has. */
  commitsOf: (
    pull: number
  ) => Promise<Array<{ sha: string; message: string; parents: number }>>
  /** The paths a commit changed against its first parent. */
  filesOf: (sha: string) => Promise<Array<string>>
}

/** The PR a squash commit came from, with its commits. */
export type PullBehind =
  | {
      ok: true
      pull: number
      commits: Awaited<ReturnType<PullRequestReads["commitsOf"]>>
    }
  | { ok: false; reason: string }

/** A failed read, as the reason a check prints. */
// eslint-disable-next-line no-restricted-syntax -- A caught value has no type.
export function unreadable(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error)
  return `the GitHub API could not be read: ${message}`
}

/**
 * The one PR whose merge made this very commit. GitHub also links a commit to
 * PRs that merely contain it, so those do not count. Anything but exactly one,
 * or a read that fails, answers `ok: false`.
 */
export async function pullBehind(
  squash: string,
  reads: PullRequestReads
): Promise<PullBehind> {
  try {
    const merged = (await reads.pullsOf(squash)).filter(
      (p) => p.merged && p.mergeCommit === squash
    )
    const [pull] = merged
    if (pull === undefined || merged.length > 1) {
      return {
        ok: false,
        reason:
          `commit ${squash} was made by ${merged.length} PR merge(s), ` +
          "and only one can be read for trailers",
      }
    }
    return {
      ok: true,
      pull: pull.number,
      commits: await reads.commitsOf(pull.number),
    }
  } catch (error) {
    return { ok: false, reason: unreadable(error) }
  }
}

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
 * `PullRequestReads` against the run's repository with its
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
