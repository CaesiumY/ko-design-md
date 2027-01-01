// The record a finished local review leaves on its PR, and how
// `pnpm gates:premerge` reads it. CODING_STANDARDS.md 「수정 커밋」 says when to
// write one. It is a comment, not a line of the PR body: the body would go
// stale with every commit, and the CI review judges the body but reads no
// comments.
import type { ApiJson } from "./github-pull-reads"

/** What a record's first line starts with; the reviewed commit follows. */
export const REVIEW_MARK = "Local-Review:"

/** A record to copy, for the message that asks for one. */
export const reviewLine = (sha: string): string => `${REVIEW_MARK} ${sha}`

// Anyone can comment on a public repository, so only these may record a review.
const TRUSTED = new Set(["OWNER", "MEMBER", "COLLABORATOR"])

// The full commit id only: an abbreviated one can name two commits.
const RECORD = new RegExp(`^${REVIEW_MARK} ([0-9a-f]{40})$`)

/** A PR comment, oldest first where a list is asked for. */
export interface ReviewComment {
  body: string
  /** GitHub's `author_association`. */
  association: string
}

/** The commit the last trusted record names, or null when there is none. */
export function lastReviewed(
  comments: ReadonlyArray<ReviewComment>
): string | null {
  let reviewed: string | null = null
  for (const { body, association } of comments) {
    if (!TRUSTED.has(association)) continue
    const [first = ""] = body.split(/\r?\n/, 1)
    reviewed = RECORD.exec(first.trimEnd())?.[1] ?? reviewed
  }
  return reviewed
}

// A code block's fence, as CommonMark has it: a backtick opener takes no
// further backtick on its line, and only a bare run of the same character, at
// least as long, closes it.
const FENCE_OPEN = /^ {0,3}(`{3,}(?=[^`]*$)|~{3,})/
const FENCE_CLOSE = /^ {0,3}(`{3,}|~{3,})\s*$/

/**
 * Whether a trusted comment records `head` on a line past its first, where
 * `lastReviewed` does not look. It knows `>` lines and fences, not all of
 * Markdown: a fence opened on a list marker's line, an unmarked line that
 * continues a quote, and an HTML block or comment can bring the advice or cost
 * it. Only advice hangs on this, never whether the run stops.
 */
function hasMisplacedRecord(
  comments: ReadonlyArray<ReviewComment>,
  head: string
): boolean {
  return comments.some(({ body, association }) => {
    if (!TRUSTED.has(association)) return false
    let fence: string | null = null
    for (const [i, line] of body.split(/\r?\n/).entries()) {
      if (fence !== null) {
        const close = FENCE_CLOSE.exec(line)?.[1]
        if (close?.startsWith(fence)) fence = null
        continue
      }
      fence = FENCE_OPEN.exec(line)?.[1] ?? null
      if (i > 0 && RECORD.exec(line.trimEnd())?.[1] === head) return true
    }
    return false
  })
}

/** An open PR, and the commit its last record names. */
export interface LocalReview {
  pull: number
  reviewed: string | null
  /** A record of the PR's head is in a comment, but not on its first line. */
  misplaced: boolean
}

const PAGE = 100

/** Every item of a list endpoint; throws when a response is not a list. */
export function readAll<T>(
  path: string,
  get: (path: string) => ApiJson
): Array<T> {
  const all: Array<T> = []
  for (let page = 1; ; page++) {
    const items = get(`${path}?per_page=${PAGE}&page=${page}`)
    if (!Array.isArray(items)) throw new Error(`${path} 가 목록이 아니다`)
    all.push(...(items as Array<T>))
    if (items.length < PAGE) return all
  }
}

/**
 * The review record of the open PR that merges `head` into `base`, or null
 * when there is none. `get` answers a path under the repository's API; for a
 * commit that was never pushed GitHub answers an error, not an empty list.
 * Throws when `get` does, when an answer is not a list, and when a comment
 * comes without its author's association.
 */
export function readLocalReview(
  head: string,
  base: string,
  get: (path: string) => ApiJson
): LocalReview | null {
  // The endpoint also lists PRs that merely contain the commit, such as one
  // stacked on this branch.
  const pull = readAll<{
    number: number
    state: string
    head: { sha: string }
    base: { ref: string }
  }>(`commits/${head}/pulls`, get).find(
    (p) => p.state === "open" && p.head.sha === head && p.base.ref === base
  )
  if (pull === undefined) return null
  const comments = readAll<{
    body?: string | null
    author_association?: string
  }>(`issues/${pull.number}/comments`, get).map((c) => {
    if (typeof c.author_association !== "string") {
      throw new Error("댓글에 author_association 이 없다")
    }
    return { body: c.body ?? "", association: c.author_association }
  })
  return {
    pull: pull.number,
    reviewed: lastReviewed(comments),
    misplaced: hasMisplacedRecord(comments, head),
  }
}
