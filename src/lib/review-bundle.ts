// `pnpm review:bundle` — what a local review is given, read anew for every
// round and written to one folder. CLI wrapper: scripts/review-bundle.ts, which
// runs `git` and `gh`; what is read, named and compared is decided here, where
// it is unit-tested.
import { createHash } from "node:crypto"
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { dirname, join } from "node:path"
import { visibleLines } from "./issues-frontier"
import { readAll } from "./local-review"
import type { ApiJson } from "./github-pull-reads"

/** Answers a `gh api` path; `{owner}` and `{repo}` stand for this repository. */
export type GetJson = (path: string) => ApiJson

/** An issue as a text names it. */
export interface IssueRef {
  /** `owner/repo` when the text gives one, null for this repository. */
  repo: string | null
  number: number
}

// A bare `#` before a zero or six digits is a colour (`#000`, `#767676`), and
// one after a letter, a digit, a `.` or a `/` is part of an address
// (`x.com/page#3`), which also leaves out the second of `#12/#13`. A range
// (`#12~#14`) names its two ends.
const REF = new RegExp(
  "(?<![a-z0-9/.])" +
    "(?:https://github\\.com/(?<linked>[a-z0-9-]+/[\\w.-]+)/issues/" +
    "|(?<repo>[a-z0-9-]+/[\\w.-]+)#|#(?!0|\\d{6})|GH-)" +
    "(?<number>\\d+)(?![a-z0-9])",
  "gi"
)

// Emphasis, a link's `[` or an address's `<` may stand around the keyword and
// the reference, and one line break between them. One keyword closes one issue:
// GitHub leaves the second of `Closes #1, #2` open.
const CLOSING = new RegExp(
  "(?<![a-z0-9])(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)[*_:]*" +
    `(?!\\s*\\n\\s*\\n)\\s+[*_[<]*${REF.source}`,
  "gi"
)

function refsIn(text: string, pattern: RegExp): Array<IssueRef> {
  return [...text.matchAll(pattern)].map(({ groups = {} }) => ({
    repo: groups.linked ?? groups.repo ?? null,
    number: Number(groups.number),
  }))
}

/** The issues GitHub closes when `text` is merged. */
export function closingRefs(text: string): Array<IssueRef> {
  return refsIn(text, CLOSING)
}

const REFS = /(?<![a-z0-9])refs?(?![a-z0-9])[^]*?(?=\n {0,3}#{1,6}\s|(?![^]))/gi

/**
 * The issues `text` names from `Refs` to the next heading. It reads too much
 * rather than too little: what is older than the branch or no issue at all is
 * left out by `buildBundle`. A subheading under `Refs` ends it too.
 */
export function mentionedRefs(text: string): Array<IssueRef> {
  return [...text.matchAll(REFS)].flatMap(([section]) => refsIn(section, REF))
}

// A span may run over a line's end, but not past a blank line or into the next
// list item, heading, quote or table row.
const CODE_SPAN =
  /(?<!`)(`+)(?!`)(?:(?!\n\s*(?:[\n>|]|(?:#+|[*+-]|\d+[.)])\s))[^])*?[^`]\1(?!`)/g

/**
 * A PR body without the code spans, fences and comments in which GitHub reads no
 * keyword. A mark stays where a code span was, so the words around it do not
 * meet.
 */
function bodyProse(body: string): string {
  return visibleLines(body).join("\n").replace(CODE_SPAN, "``")
}

/** What a shortened coordinate list ends with; its length and a hash follow. */
export const SHORTENED = "…[좌표 줄임:"
const KEPT = 40

// A path's data right after a quote (`d="M…"`, `path('M…')`), or a `points`
// list, longer than what would replace it. A value that goes on over the line's
// end is shortened up to there, and its next lines stay whole.
const COORDINATES =
  /(?:(?<=["'`])M|(?<=points=["']))[-+.,\d \tMZLHVCSQTAE]{80,}/gi

/**
 * `diff` with long SVG coordinate lists cut to their start, every line kept. A
 * hash stands for the rest, so two lists that differ stay different.
 */
export function shortenCoordinates(diff: string): string {
  return diff.replace(
    COORDINATES,
    (list) =>
      `${list.slice(0, KEPT)}${SHORTENED} ${list.length}자, ${hashOf(list)}]`
  )
}

const hashOf = (text: string): string =>
  createHash("sha256").update(text).digest("hex").slice(0, 8)

interface Comment {
  id: number
  url: string
  author: string
  association: string
  created: string
  updated: string
  body: string
}

interface Issue extends Omit<Comment, "id"> {
  name: string
  title: string
  isPull: boolean
  comments: Array<Comment>
}

/**
 * By issue address: when each comment was last edited, by its id, and under
 * `body` a hash of the issue's own text. An issue's `updated_at` moves with
 * every comment and label, so it does not tell an edited body.
 */
export type Seen = Record<string, Record<string, string>>

type Fields = Partial<Record<string, ApiJson>>

/** The fields both an issue and a comment carry; throws when one is missing. */
function readPost(json: ApiJson, what: string): Omit<Comment, "id"> {
  const post = (json ?? {}) as Fields
  const text = (key: string): string => {
    const value = post[key]
    if (typeof value !== "string") throw new Error(`${what} 에 ${key} 가 없다`)
    return value
  }
  // GitHub gives an empty body as null, and a deleted account's post no user.
  if (post.body === undefined) throw new Error(`${what} 에 body 가 없다`)
  return {
    url: text("html_url"),
    association: text("author_association"),
    created: text("created_at"),
    updated: text("updated_at"),
    body: post.body === null ? "" : text("body"),
    author: (post.user as { login?: string } | null)?.login ?? "(없는 계정)",
  }
}

const nameOf = (ref: IssueRef): string => `${ref.repo ?? ""}#${ref.number}`

function readIssue(ref: IssueRef, get: GetJson): Issue {
  const name = nameOf(ref)
  const path = `repos/${ref.repo ?? "{owner}/{repo}"}/issues/${ref.number}`
  const json = get(path)
  const { title, pull_request } = (json ?? {}) as Fields
  const post = readPost(json, name)
  if (typeof title !== "string") throw new Error(`${name} 에 title 이 없다`)
  const comments = readAll<Fields>(`${path}/comments`, get).map((comment) => {
    const { id } = comment
    if (typeof id !== "number") throw new Error(`${name} 의 댓글에 id 가 없다`)
    return { id, ...readPost(comment, `${name} 의 댓글 ${id}`) }
  })
  return { ...post, name, title, comments, isPull: pull_request !== undefined }
}

/** Each issue once, however many ways the texts name it. */
function readIssues(
  refs: ReadonlyArray<IssueRef>,
  read: (ref: IssueRef) => Issue | null
) {
  const named = new Map(refs.map((ref) => [nameOf(ref), ref]))
  const issues = new Map<string, Issue>()
  for (const ref of named.values()) {
    const issue = read(ref)
    if (issue !== null && !issues.has(issue.url)) issues.set(issue.url, issue)
  }
  return issues
}

/** The body of the one open PR from `branch` of this repository. */
export function readPullBody(
  branch: string,
  get: GetJson
): { text: string; from: string } {
  const head = `{owner}:${encodeURIComponent(branch)}`
  const list = get(
    `repos/{owner}/{repo}/pulls?state=open&head=${head}&per_page=100`
  )
  if (!Array.isArray(list)) throw new Error("PR 목록이 목록이 아니다")
  // GitHub ignores a `head` it cannot read and lists every open PR.
  const pulls = (
    list as Array<{
      number: number
      body?: string | null
      head: { ref: string }
    }>
  ).filter((pull) => pull.head.ref === branch)
  const [pull] = pulls
  if (pull === undefined || pulls.length > 1) {
    throw new Error(
      `브랜치 ${branch} 에서 연 PR 이 ${pulls.length}개다. ` +
        "--pr <번호> 나 --body <초안 파일> 을 준다."
    )
  }
  return pullBody(pull)
}

const pullBody = (pull: { number: number; body?: string | null }) => ({
  text: pull.body ?? "",
  from: `PR #${pull.number} 의 본문`,
})

/** The body of PR `number`, for one whose branch is in a fork. */
export function readNumberedPullBody(
  number: number,
  get: GetJson
): { text: string; from: string } {
  return pullBody(
    get(`repos/{owner}/{repo}/pulls/${number}`) as {
      number: number
      body?: string | null
    }
  )
}

export interface BundleInput {
  /** Absolute path of the work tree the reviewer reads. */
  tree: string
  base: { ref: string; commit: string }
  head: string
  /**
   * Oldest first, each with its whole message and author date. The author date
   * and not the committer's: amending or rebasing moves the latter past the
   * issues the branch brought up.
   */
  commits: ReadonlyArray<{ sha: string; message: string; authored: string }>
  diff: string
  /** The commit an earlier round reviewed, and the commits after it with diffs. */
  since: { commit: string; diff: string } | null
  pull: { text: string; from: string }
  /** Absolute paths of the files copied shapes came from. */
  originals: ReadonlyArray<string>
  at: string
}

export interface Bundle {
  files: Array<{ name: string; text: string }>
  seen: Seen
  /** What the CLI prints. */
  report: Array<string>
}

// Every line of a post is quoted, so that no comment can pass for the heading
// of another one and its author's association.
const quoted = (body: string): string =>
  body.trim() === ""
    ? "> (빈 글)"
    : body
        .split(/\r\n|[\r\n\u2028\u2029]/)
        .map((line) => `> ${line}`.trimEnd())
        .join("\n")

const postText = (heading: string, post: Omit<Comment, "id">): string =>
  [
    `## ${heading}: ${post.author} (${post.association})`,
    "",
    post.url,
    `올림 ${post.created}, 고침 ${post.updated}`,
    "",
    quoted(post.body),
  ].join("\n")

const issueText = (issue: Issue, role: string): string =>
  [
    `# ${issue.name} ${issue.title}`,
    role,
    postText("본문", issue),
    ...issue.comments.map((c, i) => postText(`댓글 ${i + 1}`, c)),
  ].join("\n\n") + "\n"

// What gh prints for a number that is no issue, a deleted one, or one this
// account may not see. Only `Refs` may name such, because the text after it can
// hold numbers that are not issues. If gh words it otherwise, the run fails.
const NOT_THERE = /\(HTTP (?:404|410)\)/

const CLOSES_ROLE =
  "닫는 이슈다. 본문과, `OWNER`, `MEMBER`, `COLLABORATOR` 가 쓴 댓글의 기준이 이 PR 의 수용 기준이다."
const SPAWNED_ROLE =
  "이 PR 에서 나온 이슈다. 할 일은 이 PR 의 수용 기준이 아니다. 이 PR 의 상태를 적은 문장이 지금 커밋과 맞는지만 본다."

// `/` cannot stand in a file name, and `~` in no owner's or repository's name,
// so no two repositories share one.
const fileName = (role: string, issue: Issue): string =>
  `${role}-${issue.name.replace("/", "~").replace("#", "-").replace(/^-/, "")}.md`

const seenOf = (issue: Issue): Seen[string] => ({
  body: hashOf(issue.body),
  ...Object.fromEntries(issue.comments.map((c) => [c.id, c.updated])),
})

/** What differs from the last bundle that held each issue, by link. */
function changedPosts(issues: ReadonlyArray<Issue>, seen: Seen): Array<string> {
  return issues.flatMap((issue) => {
    const before = seen[issue.url]
    if (before === undefined) return [`처음 묶는 이슈: ${issue.url}`]
    const now = seenOf(issue)
    return [
      ...(before.body === now.body ? [] : [`고친 본문: ${issue.url}`]),
      ...issue.comments.flatMap(({ id, updated, url }) => {
        const last = before[id]
        if (last === updated) return []
        return [`${last === undefined ? "새 댓글" : "고친 댓글"}: ${url}`]
      }),
      ...Object.keys(before)
        .filter((id) => now[id] === undefined)
        .map((id) => `지운 댓글: ${issue.url}#issuecomment-${id}`),
    ]
  })
}

/** `date` in milliseconds; throws on one that cannot be compared. */
function time(date: string): number {
  const ms = Date.parse(date)
  if (Number.isNaN(ms)) throw new Error(`날짜를 읽지 못했다: ${date}`)
  return ms
}

const list = (items: ReadonlyArray<string>, none: string): string =>
  items.length === 0 ? none : items.map((item) => `- ${item}`).join("\n")

function diffFiles(name: string, what: string, diff: string) {
  const file = { name: `${name}.patch`, what, text: diff }
  const short = shortenCoordinates(diff)
  if (short === diff) return [file]
  const note =
    `# ${file.name} 에서 SVG 좌표 값만 줄인 것이다. 줄은 하나도 빼지 않았다.\n` +
    `# 줄인 자리는 \`${SHORTENED} <원래 글자 수>자, <원래 값의 해시>]\` 로 끝난다.\n` +
    `# 지금 값의 전문은 작업 트리에, 지운 값까지는 ${file.name} 에 있다.\n\n`
  return [
    file,
    {
      name: `${name}-short.patch`,
      what: `${file.name} 에서 SVG 좌표 값만 줄인 것. 둘 가운데 하나만 읽으면 된다`,
      text: note + short,
    },
  ]
}

/**
 * Everything a reviewer is given, with the issues read through `get`. Throws
 * when a read fails or a text that cannot be empty is, so a bundle is whole or
 * not there. A number after `Refs` that GitHub does not have, or does not show
 * this account, is the exception: index.md lists it.
 */
export function buildBundle(
  input: BundleInput,
  seen: Seen,
  get: GetJson
): Bundle {
  const { commits, pull } = input
  const prose = bodyProse(pull.text)
  // Messages are read with their code: a keyword missed would hide criteria.
  const closing = readIssues(
    [prose, ...commits.map((c) => c.message)].flatMap(closingRefs),
    (ref) => readIssue(ref, get)
  )
  const absent: Array<string> = []
  const mentioned = [
    ...readIssues(mentionedRefs(prose), (ref) => {
      try {
        return readIssue(ref, get)
      } catch (error) {
        if (!NOT_THERE.test((error as Error).message)) throw error
        absent.push(nameOf(ref))
        return null
      }
    }).values(),
  ].filter((issue) => !closing.has(issue.url))
  const firstCommit = Math.min(...commits.map((c) => time(c.authored)))
  const closes = [...closing.values()].filter((issue) => !issue.isPull)
  const spawned = mentioned.filter(
    (issue) => !issue.isPull && time(issue.created) >= firstCommit
  )
  const leftOut = [...closing.values(), ...mentioned].filter(
    (issue) => !closes.includes(issue) && !spawned.includes(issue)
  )
  const issues = [...closes, ...spawned]
  const changed = changedPosts(issues, seen)

  const parts = [
    ...diffFiles("diff", "base 와 HEAD 사이의 diff 전문", input.diff),
    ...(input.since === null
      ? []
      : diffFiles(
          "since",
          `앞서 리뷰한 ${input.since.commit} 뒤의 커밋과 그 diff`,
          input.since.diff
        )),
    {
      name: "commits.md",
      what: "커밋마다 SHA 와 메시지 전문, 오래된 것부터",
      text: commits
        .map(({ sha, message }) => `## ${sha}\n\n${quoted(message.trim())}\n`)
        .join("\n"),
    },
    { name: "pr-body.md", what: pull.from, text: pull.text },
    ...closes.map((issue) => ({
      name: fileName("closes", issue),
      what: `닫는 이슈 ${issue.name} 의 본문과 댓글`,
      text: issueText(issue, CLOSES_ROLE),
    })),
    ...spawned.map((issue) => ({
      name: fileName("spawned", issue),
      what: `이 PR 에서 나온 이슈 ${issue.name} 의 본문과 댓글. 수용 기준이 아니다`,
      text: issueText(issue, SPAWNED_ROLE),
    })),
  ]
  for (const { name, what, text } of parts) {
    if (text.trim() === "") throw new Error(`${name} (${what}) 이 비었다`)
  }

  const index = [
    "# 로컬 리뷰 자료",
    [
      `- 작업 트리: ${input.tree}`,
      `- base: ${input.base.ref} (${input.base.commit})`,
      `- HEAD: ${input.head}`,
      `- 묶은 때: ${input.at}`,
    ].join("\n"),
    "## 파일",
    list(
      parts.map(({ name, what }) => `${name}: ${what}`),
      ""
    ),
    "## 닫는 이슈",
    list(
      closes.map((issue) => issue.name),
      "없다."
    ),
    "## 넣지 않은 이슈와 PR",
    list(
      [
        ...leftOut.map(
          ({ name, isPull }) =>
            `${name}: ${isPull ? "PR 이다" : "이 브랜치의 첫 커밋보다 먼저 만들어졌고 닫지 않는다"}`
        ),
        ...absent.map((name) => `${name}: GitHub 에 없거나 볼 수 없다`),
      ],
      "없다."
    ),
    "## 앞서 묶은 자료와 달라진 글",
    list(changed, "없다."),
    "## 옮긴 도형의 원본",
    list(input.originals, "받지 않았다."),
  ].join("\n\n")

  return {
    files: [
      { name: "index.md", text: `${index}\n` },
      ...parts.map(({ name, text }) => ({ name, text })),
    ],
    seen: {
      ...seen,
      ...Object.fromEntries(issues.map((issue) => [issue.url, seenOf(issue)])),
    },
    report:
      changed.length === 0 ? [] : ["앞서 묶은 자료와 달라진 글:", ...changed],
  }
}

function readSeen(file: string): Seen {
  if (!existsSync(file)) return {}
  try {
    return JSON.parse(readFileSync(file, "utf8")) as Seen
  } catch {
    throw new Error(
      `${file} 을 읽지 못했다. 지우고 다시 돌린다(바뀐 글은 그다음부터 찍힌다).`
    )
  }
}

/**
 * Replaces the bundle in `dir` with what `build` makes of the posts seen so far.
 * The old one goes first, so a failed run leaves no bundle to review by.
 * `seenFile` stays outside `dir` to outlive that.
 */
export function replaceBundle(
  dir: string,
  seenFile: string,
  build: (seen: Seen) => Bundle
): Bundle {
  rmSync(dir, { recursive: true, force: true })
  const seen = readSeen(seenFile)
  const bundle = build(seen)
  try {
    mkdirSync(dir, { recursive: true })
    for (const { name, text } of bundle.files) {
      writeFileSync(join(dir, name), text)
    }
    mkdirSync(dirname(seenFile), { recursive: true })
    writeFileSync(seenFile, JSON.stringify(bundle.seen))
  } catch (error) {
    rmSync(dir, { recursive: true, force: true })
    throw error
  }
  return bundle
}
