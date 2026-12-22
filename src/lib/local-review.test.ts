import { describe, expect, it } from "vitest"
import { lastReviewed, readLocalReview, reviewLine } from "./local-review"

const HEAD = "a".repeat(40)
const OLDER = "b".repeat(40)

const owner = (body: string) => ({ body, association: "OWNER" })

describe("lastReviewed", () => {
  it("reads the commit on the first line, whatever follows it", () => {
    expect(lastReviewed([owner(reviewLine(HEAD))])).toBe(HEAD)
    expect(lastReviewed([owner(`${reviewLine(HEAD)}\r\n\r\n남은 지적`)])).toBe(
      HEAD
    )
  })

  it("takes the last record, and keeps it past comments that are none", () => {
    const comments = [
      owner(reviewLine(OLDER)),
      owner(reviewLine(HEAD)),
      owner("고맙습니다"),
    ]
    expect(lastReviewed(comments)).toBe(HEAD)
  })

  it("counts a record only from an owner, member or collaborator", () => {
    for (const association of ["OWNER", "MEMBER", "COLLABORATOR"]) {
      const comments = [{ body: reviewLine(HEAD), association }]
      expect(lastReviewed(comments), association).toBe(HEAD)
    }
    for (const association of ["CONTRIBUTOR", "NONE", "FIRST_TIMER"]) {
      const comments = [
        owner(reviewLine(OLDER)),
        { body: reviewLine(HEAD), association },
      ]
      expect(lastReviewed(comments), association).toBe(OLDER)
    }
  })

  it("does not take a quote, a mention or a shortened commit for a record", () => {
    for (const body of [
      "",
      `> ${reviewLine(HEAD)}`,
      `아래처럼 적습니다.\n${reviewLine(HEAD)}`,
      `${reviewLine(HEAD)} 까지`,
      reviewLine(HEAD.slice(0, 8)),
      reviewLine(`${HEAD}a`),
      `Local-Reviewer: ${HEAD}`,
    ]) {
      expect(lastReviewed([owner(body)]), body).toBeNull()
    }
  })
})

describe("readLocalReview", () => {
  const pull = (number: number, sha: string, over = {}) => ({
    number,
    state: "open",
    head: { sha },
    base: { ref: "main" },
    ...over,
  })
  const closed = { state: "closed" }
  const stacked = { base: { ref: "claude/other" } }
  const comment = (body: string | null) => ({
    body,
    author_association: "OWNER",
  })
  /** GitHub serving these lists, a page of 100 at a time. */
  function github(lists: Record<string, Array<object>>) {
    return (path: string) => {
      const [list = "", query] = path.split("?")
      const page = Number(new URLSearchParams(query).get("page"))
      return lists[list]?.slice((page - 1) * 100, page * 100)
    }
  }
  const PULLS = `commits/${HEAD}/pulls`

  it("reads the record of the open PR that merges the commit into the base", () => {
    const get = github({
      [PULLS]: [
        pull(1, HEAD, closed),
        pull(2, OLDER),
        pull(4, HEAD, stacked),
        pull(3, HEAD),
      ],
      "issues/3/comments": [comment(null), comment(reviewLine(HEAD))],
    })
    expect(readLocalReview(HEAD, "main", get)).toEqual({
      pull: 3,
      reviewed: HEAD,
    })
  })

  it("is null when no open PR has the commit as its head", () => {
    const get = github({ [PULLS]: [pull(1, HEAD, closed), pull(2, OLDER)] })
    expect(readLocalReview(HEAD, "main", get)).toBeNull()
  })

  it("finds a record past the first page of comments", () => {
    const talk = Array.from({ length: 100 }, () => comment("이야기"))
    const get = github({
      [PULLS]: [pull(3, HEAD)],
      "issues/3/comments": [...talk, comment(reviewLine(HEAD))],
    })
    expect(readLocalReview(HEAD, "main", get)?.reviewed).toBe(HEAD)
  })

  it("throws on a response it cannot read, instead of reporting no record", () => {
    expect(() => readLocalReview(HEAD, "main", github({}))).toThrow(PULLS)
    const get = github({
      [PULLS]: [pull(3, HEAD)],
      "issues/3/comments": [{ body: reviewLine(HEAD) }],
    })
    expect(() => readLocalReview(HEAD, "main", get)).toThrow(
      "author_association"
    )
  })
})
