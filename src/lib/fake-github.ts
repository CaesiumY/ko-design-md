import { defined } from "./defined"
import type { ApiJson, FetchJson } from "./github-pull-reads"

// Tests only: GitHub's REST API stood in for, so a test reads PRs and commits
// without a network.

/** The environment of a push run, under which `githubReads` reads. */
export const PUSH = {
  GITHUB_EVENT_NAME: "push",
  GITHUB_REPOSITORY: "owner/repo",
  GITHUB_TOKEN: "t",
}

/**
 * Answers each path under `/repos/owner/repo` from `routes`, given the page asked
 * for, and records every path it was called with. A path with no route throws.
 */
export function fakeGithub(
  routes: Record<string, (page: number) => ApiJson>,
  status = 200
): { fetchJson: FetchJson; paths: Array<string> } {
  const paths: Array<string> = []
  const fetchJson: FetchJson = (url) => {
    const { pathname, searchParams } = new URL(url)
    const path = pathname.replace(`/repos/${PUSH.GITHUB_REPOSITORY}`, "")
    paths.push(path)
    const page = Number(searchParams.get("page") ?? "1")
    const route = defined(routes[path], `a route for ${path}`)
    return Promise.resolve({
      ok: status === 200,
      status,
      json: () => Promise.resolve(route(page)),
    })
  }
  return { fetchJson, paths }
}
