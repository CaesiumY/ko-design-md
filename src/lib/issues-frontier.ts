// `pnpm issues:frontier` — the open issues a session can start, and which of
// them another session may already be on. CLI wrapper:
// scripts/issues-frontier.ts, which runs `gh` and `git`; what counts as
// blocked or taken is decided here, where it is unit-tested.
import { defined } from "./defined"

/**
 * True when `text` (a branch name or a commit subject) names issue `n`: the
 * number stands with no ASCII letter or digit on either side.
 */
export function mentionsIssue(text: string, n: number): boolean {
  // Letters count as part of the number's neighbourhood so that hex runs in
  // worktree names (`be0838`, `a6d243f`) and units (`375px`) are not issues.
  // Korean and punctuation do not, so `이슈 123`, `(#123)` and `-123` match.
  // The cost: a date, width or version can name an issue (`2026-12-09` holds
  // 12, a 976px width written `976 폭` holds 976). A clue is a reason to look.
  return new RegExp(`(?<![0-9A-Za-z])${n}(?![0-9A-Za-z])`).test(text)
}

/** An open issue as the frontier reads it. */
export interface OpenIssue {
  number: number
  title: string
  body: string
  labels: Array<string>
  assignees: Array<string>
  /** Open issues blocking this one through GitHub's issue dependencies. */
  openBlockers: number
}

/** One page of open issues, and where the next page starts. */
export interface IssuePage {
  issues: Array<OpenIssue>
  /** Open issues in the repository, to check that every page was read. */
  totalCount: number
  /** The cursor for the next page; null on the last one. */
  endCursor: string | null
}

// `issueDependenciesSummary.blockedBy` counts open blockers only, so a
// blocker that is closed stops counting without any reading on this side.
// `$owner` and `$name` are filled by `gh api graphql -F owner='{owner}'`,
// which takes the repository from the clone's remote.
export const FRONTIER_QUERY = `query($owner: String!, $name: String!, $after: String) {
  repository(owner: $owner, name: $name) {
    issues(states: OPEN, first: 100, after: $after, orderBy: {field: CREATED_AT, direction: ASC}) {
      totalCount
      pageInfo { hasNextPage endCursor }
      nodes {
        number
        title
        body
        labels(first: 30) { nodes { name } }
        assignees(first: 10) { nodes { login } }
        issueDependenciesSummary { blockedBy }
      }
    }
  }
}`

interface IssueNode {
  number: number
  title: string
  body: string | null
  labels: { nodes: Array<{ name: string }> }
  assignees: { nodes: Array<{ login: string }> }
  issueDependenciesSummary: { blockedBy: number }
}

interface FrontierResponse {
  data?: {
    repository?: {
      issues?: {
        totalCount: number
        pageInfo: { hasNextPage: boolean; endCursor: string | null }
        nodes: Array<IssueNode>
      }
    } | null
  }
  errors?: Array<{ message: string }>
}

/** Reads one `gh api graphql` response to `FRONTIER_QUERY`; throws on anything else. */
// eslint-disable-next-line no-restricted-syntax -- Parsed `gh` JSON, untyped until read here.
export function readIssuePage(response: unknown): IssuePage {
  const { data, errors } = (response ?? {}) as FrontierResponse
  if (errors && errors.length > 0) {
    throw new Error(
      `GitHub GraphQL: ${errors.map((e) => e.message).join("; ")}`
    )
  }
  const issues = data?.repository?.issues
  if (!issues)
    throw new Error("GitHub GraphQL: the response has no repository.issues")
  return {
    totalCount: issues.totalCount,
    endCursor: issues.pageInfo.hasNextPage ? issues.pageInfo.endCursor : null,
    issues: issues.nodes.map((n) => ({
      number: n.number,
      title: n.title,
      body: n.body ?? "",
      labels: n.labels.nodes.map((l) => l.name),
      assignees: n.assignees.nodes.map((a) => a.login),
      openBlockers: n.issueDependenciesSummary.blockedBy,
    })),
  }
}

/** Where a local commit or branch lives: its branch, and the worktree it is checked out in. */
export interface Place {
  /** Null for a worktree on a detached HEAD. */
  branch: string | null
  /** The worktree folder's name; null when no worktree has it checked out. */
  worktree: string | null
}

/** Local work that may belong to an issue another session is on. */
export interface LocalWork {
  branches: Array<{
    name: string
    /** Commits not in origin/main; null when git's output gave no count to read. */
    ahead: number | null
    worktree: string | null
  }>
  /** Commits on local branches or worktree HEADs that origin/main does not have. */
  commits: Array<{ subject: string; place: Place }>
}

interface Worktree {
  name: string
  head: string
  branch: string | null
}

const outputLines = (out: string): Array<string> =>
  out.split(/\r?\n/).filter((line) => line !== "")

/** A line split at its first tab; the rest is empty when there is none. */
function atFirstTab(line: string): [string, string] {
  const tab = line.indexOf("\t")
  return tab === -1 ? [line, ""] : [line.slice(0, tab), line.slice(tab + 1)]
}

function readWorktrees(porcelain: string): Array<Worktree> {
  return porcelain
    .split(/\r?\n\r?\n/)
    .map((block) => {
      const field = (key: string) =>
        outputLines(block)
          .find((line) => line.startsWith(`${key} `))
          ?.slice(key.length + 1) ?? null
      const path = field("worktree")
      const head = field("HEAD")
      if (path === null || head === null) return null
      return {
        name: path.split(/[\\/]/).pop() ?? path,
        head,
        branch: field("branch")?.replace(/^refs\/heads\//, "") ?? null,
      }
    })
    .filter((w): w is Worktree => w !== null)
}

/**
 * The commits of worktrees on a detached HEAD, from `git worktree list
 * --porcelain`. No branch reaches them, so `git log --branches` misses them
 * unless they are passed as revisions too.
 */
export function detachedHeads(worktreePorcelain: string): Array<string> {
  return readWorktrees(worktreePorcelain)
    .filter((w) => w.branch === null)
    .map((w) => w.head)
}

/**
 * Reads the three git outputs the CLI collects: `git for-each-ref refs/heads
 * --format=%(refname:short)%09%(ahead-behind:origin/main)`, `git log --source
 * --format=%S%x09%s --branches <detached heads> --not origin/main`, and `git
 * worktree list --porcelain`.
 */
export function readLocalWork(
  branchesOut: string,
  logOut: string,
  worktreePorcelain: string
): LocalWork {
  const worktrees = readWorktrees(worktreePorcelain)
  const checkedOut = (branch: string) =>
    worktrees.find((w) => w.branch === branch)?.name ?? null
  const branches = outputLines(branchesOut).map((line) => {
    const [name, counts] = atFirstTab(line)
    const ahead = /^(\d+) \d+$/.exec(counts)
    return {
      name,
      ahead: ahead ? Number(ahead[1]) : null,
      worktree: checkedOut(name),
    }
  })
  // `%S` names the revision the walk reached the commit from: a branch's short
  // name, or the commit id passed for a detached HEAD. The subject may itself
  // hold a tab, so only the first one separates.
  const commits = outputLines(logOut).map((line) => {
    const [source, subject] = atFirstTab(line)
    const detached = worktrees.find(
      (w) => w.branch === null && w.head === source
    )
    const place: Place = detached
      ? { branch: null, worktree: detached.name }
      : { branch: source, worktree: checkedOut(source) }
    return { subject, place }
  })
  return { branches, commits }
}

/** An unblocked open issue, and the traces that another session may be on it. */
export interface FrontierRow {
  issue: OpenIssue
  /** Empty when nothing points at the issue being taken. */
  clues: Array<string>
}

export interface Frontier {
  rows: Array<FrontierRow>
  /** Open issues left out because an open issue blocks them. */
  blocked: Array<OpenIssue>
}

// The wayfinder fallback for repositories without issue dependencies: a line
// that starts with `Blocked by` (any case, `Blocked-by`, bold with `*` or `_`;
// as a list or checkbox item, or in a quote). With a colon after `by` (spaces before it
// too) every issue reference on the line counts. Without one the next word
// has to be a reference, bold or in a link or code, which keeps prose out
// (`Blocked by design, ...`); the price is that such a line counts later
// references too (`Blocked by #1's author, #2`).
const BLOCKED_BY_LINE =
  /^[ \t>]*(?:(?:[-*+]|\d+[.)])[ \t]+(?:\[[ xX]\][ \t]+)?)?[*_]*blocked[ \t-]+by(?![0-9A-Za-z])[*_]*[ \t]*(:?)[*_]*[ \t]*(.*)$/gim
const STARTS_WITH_REF = /^[[(`*_]*(?:[\w.-]+\/[\w.-]+)?#\d/
// `#123` and not `owner/repo#123`. The full form and the address of this
// repository's own issues are not read either: this module does not know the
// repository's name.
const ISSUE_REF = /(?<![0-9A-Za-z/])#(\d+)/g
// The form most tickets here use: a `Blocked by` heading with the blockers on
// the lines under it. The section runs to the next heading of the same or a
// higher level, or a rule; a section with no reference (`None - can start
// immediately`) blocks nothing. A setext heading (text underlined with `===`)
// does not end it.
// `#123` alone on a line is not a heading: a heading needs a space after `#`.
const BLOCKED_BY_HEADING =
  /^ {0,3}(#{1,6})[ \t]+[*_]*blocked[ \t-]+by(?![0-9A-Za-z])(.*)$/i
const HEADING = /^ {0,3}(#{1,6})(?:[ \t]|$)/
const RULE = /^ {0,3}(?:(?:-[ \t]*){3,}|(?:\*[ \t]*){3,}|(?:_[ \t]*){3,})$/
// A fence opens at the start of a line, in a quote, or right after a list
// marker, as in "- ```" or "1. ```bash". A backtick fence opens only if no
// backtick follows on its line, as CommonMark reads it; "```pnpm x```" is inline code,
// and the lines after it stay text.
const FENCE =
  /^(?:[ \t]*>[ \t]?)*(?: {0,3}|[ \t]*(?:[-*+]|\d+[.)])[ \t]+)(`{3,}(?=[^`]*$)|~{3,})/
// A closing fence carries nothing after its marks; `` ``` js `` inside a block
// opened by ``` is a line of code, as CommonMark reads it. It may be indented
// or quoted, as one closing a block in a list item or a quote is. A fence line
// indented four spaces inside a block also closes it, which shows more text.
const CLOSING_FENCE = /^[ \t>]*(`{3,}|~{3,})[ \t]*$/

const namesOpen = (text: string, open: ReadonlySet<number>) =>
  [...text.matchAll(ISSUE_REF)].some(([, n]) => open.has(Number(n)))

// Code spans and comment marks, in the order they open on a line.
const SPAN_OR_COMMENT = /`+|<!--/g

/**
 * What a reader sees of one line outside fenced code, and whether an HTML
 * comment is still open after it, as GitHub shows them. `<!--` inside a code
 * span is text. A comment opening a line hides up to its `-->` or the end of
 * the body; one opened mid-line hides only if a `-->` follows somewhere in
 * the body, else it stays text. GitHub ends such a comment with its paragraph;
 * here a `-->` past a blank line still closes it, even one in fenced code such
 * as `A --> B`, which is a limit. `<!-->` and `<!--->` close themselves.
 * Code indented four spaces is read as text, as a fence indented so is.
 */
function stripComments(
  line: string,
  inComment: boolean,
  closesLater: boolean
): [string, boolean] {
  let seen = ""
  let at = 0
  while (at <= line.length) {
    if (inComment) {
      const end = line.indexOf("-->", at)
      if (end === -1) return [seen, true]
      at = end + 3
      inComment = false
      continue
    }
    SPAN_OR_COMMENT.lastIndex = at
    const mark = SPAN_OR_COMMENT.exec(line)
    if (!mark) break
    const [token] = mark
    if (token === "<!--") {
      const opensLine = /^ {0,3}$/.test(line.slice(0, mark.index))
      const closes = line.includes("-->", mark.index + 2) || closesLater
      if (!opensLine && !closes) {
        seen += line.slice(at, mark.index + token.length)
        at = mark.index + token.length
        continue
      }
      seen += line.slice(at, mark.index)
      at = mark.index + 2
      inComment = true
      continue
    }
    const close = line.indexOf(token, mark.index + token.length)
    const spanEnd =
      close === -1 ? mark.index + token.length : close + token.length
    seen += line.slice(at, spanEnd)
    at = spanEnd
  }
  return [seen + line.slice(at), inComment]
}

// A block opened in a quote or a list item ends with it, closed or not: at a
// line without `>`, or at a non-blank line indented less than the item's text.
// That line is read again as text.
type OpenFence = { mark: string; quoted: boolean; indent: number | null }
const AFTER_LIST_MARKER = /(?:[-*+]|\d+[.)])[ \t]+$/
// A fence indented more than three spaces opens a block in the list item
// above when it sits within three spaces of that item's text column.
// An item starts at most three spaces in, or nested in the item above; a rule
// such as `- - -` is not one. Five or more spaces after the marker make its
// text start one space after it, the rest being indented code.
const ITEM_TEXT = /^( *)([-*+]|\d+[.)])([ \t]+)/
const itemTextColumn = (line: string, above: number | null) => {
  const item = RULE.test(line) ? null : ITEM_TEXT.exec(line)
  if (item === null) return null
  const indent = defined(item[1], "the item's indent").length
  if (indent > 3 && (above === null || indent >= above + 4)) return null
  const spaces = defined(item[3], "the space after the list marker").length
  const gap = spaces >= 5 ? 1 : spaces
  return indent + defined(item[2], "the list marker").length + gap
}
const INDENTED_FENCE = /^( +)(`{3,}(?=[^`]*$)|~{3,})/
const leavesContainer = (line: string, fence: OpenFence) =>
  fence.quoted
    ? !/^[ \t]*>/.test(line)
    : fence.indent !== null &&
      line.trim() !== "" &&
      line.length - line.trimStart().length < fence.indent

/**
 * The body's lines a reader sees: HTML comments and fenced code removed, so
 * that a template or an example quoted in code names no issue. Both forms of
 * the Blocked by fallback and the review bundle's keywords read only these.
 */
export function visibleLines(body: string): Array<string> {
  const lines: Array<string> = []
  let fence: OpenFence | null = null
  let inComment = false
  let itemText: number | null = null
  const all = body.split(/\r?\n/)
  for (const [i, line] of all.entries()) {
    if (fence !== null && leavesContainer(line, fence)) fence = null
    // A list inside an HTML comment is not drawn, so it sets no item column.
    if (fence === null && !inComment && line.trim() !== "") {
      const column = itemTextColumn(line, itemText)
      const indent = line.length - line.trimStart().length
      if (column !== null) itemText = column
      else if (itemText !== null && indent < itemText) itemText = null
    }
    if (fence !== null) {
      const closer = CLOSING_FENCE.exec(line)?.[1] ?? null
      const closes =
        closer !== null &&
        closer[0] === fence.mark[0] &&
        closer.length >= fence.mark.length
      if (closes) fence = null
      continue
    }
    const opener = inComment ? null : FENCE.exec(line)
    if (opener !== null) {
      const mark = defined(opener[1], "the opening fence's mark")
      const prefix = line.slice(0, opener[0].length - mark.length)
      fence = {
        mark,
        quoted: prefix.includes(">"),
        indent: AFTER_LIST_MARKER.test(prefix) ? prefix.length : null,
      }
      continue
    }
    const indented = inComment ? null : INDENTED_FENCE.exec(line)
    if (
      indented !== null &&
      itemText !== null &&
      defined(indented[1], "the fence's indent").length <= itemText + 3
    ) {
      fence = {
        mark: defined(indented[2], "the indented fence's mark"),
        quoted: false,
        indent: itemText,
      }
      continue
    }
    const closesLater = all.slice(i + 1).some((later) => later.includes("-->"))
    const [seen, open] = stripComments(line, inComment, closesLater)
    inComment = open
    lines.push(seen)
  }
  return lines
}

// A `Blocked by` line naming nothing (`Blocked by:`, `**Blocked by**`, or
// bare) leads a list on the lines below, to a heading or a rule. Blank lines
// do not end it, as GitHub draws a list with blank lines between its items as
// one list; the first line after a blank one has to be a list item or
// indented under one, so a paragraph that follows is not read.
const LIST_ITEM = /^[ \t>]*(?:[-*+]|\d+[.)])[ \t]/
const ITEM_CONTINUATION = /^(?: {2,}|\t)\S/
const BLOCKED_BY_LEAD = new RegExp(BLOCKED_BY_LINE.source, "i")
const leadsList = (line: string) => {
  const match = BLOCKED_BY_LEAD.exec(line)
  if (match === null) return false
  return (
    defined(match[2], "the text after `Blocked by`").replace(/[*_:\s]/g, "") ===
    ""
  )
}

function blockedBySection(
  lines: Array<string>,
  open: ReadonlySet<number>
): boolean {
  let sectionLevel: number | null = null
  let lead: { gap: boolean } | null = null
  for (const line of lines) {
    const blank = line.trim() === ""
    const ends =
      HEADING.test(line) ||
      RULE.test(line) ||
      (lead?.gap === true &&
        !blank &&
        !LIST_ITEM.test(line) &&
        !ITEM_CONTINUATION.test(line))
    if (lead !== null && !ends) {
      lead.gap = blank
      if (namesOpen(line, open)) return true
      continue
    }
    lead = leadsList(line) ? { gap: false } : null
    const blockedBy = BLOCKED_BY_HEADING.exec(line)
    const heading = HEADING.exec(line)
    if (blockedBy) {
      // A Blocked by heading nested in a section keeps the outer level.
      const level = defined(blockedBy[1], "the heading's # marks").length
      sectionLevel = Math.min(sectionLevel ?? 6, level)
      if (namesOpen(defined(blockedBy[2], "the heading's text"), open)) {
        return true
      }
    } else if (heading && sectionLevel !== null) {
      if (defined(heading[1], "the heading's # marks").length <= sectionLevel) {
        sectionLevel = null
      } else if (namesOpen(line, open)) return true
    } else if (RULE.test(line)) {
      sectionLevel = null
    } else if (sectionLevel !== null && namesOpen(line, open)) {
      return true
    }
  }
  return false
}

function blockedByBody(body: string, open: ReadonlySet<number>): boolean {
  const lines = visibleLines(body)
  for (const match of lines.join("\n").matchAll(BLOCKED_BY_LINE)) {
    const colon = defined(match[1], "the colon after `Blocked by`")
    const rest = defined(match[2], "the text after `Blocked by`")
    if (colon === "" && !STARTS_WITH_REF.test(rest)) continue
    if (namesOpen(rest, open)) return true
  }
  return blockedBySection(lines, open)
}

function where(place: Place): string {
  const at = place.branch ?? "분리된 HEAD"
  return place.worktree === null ? at : `${at} (워크트리 ${place.worktree})`
}

function cluesFor(issue: OpenIssue, work: LocalWork): Array<string> {
  const clues: Array<string> = []
  if (issue.assignees.length > 0)
    clues.push(`담당자 ${issue.assignees.join(", ")}`)
  for (const branch of work.branches) {
    if (!mentionsIssue(branch.name, issue.number)) continue
    const facts = [
      branch.ahead === null
        ? "main 과 비교 못 함"
        : `main 에 없는 커밋 ${branch.ahead}개`,
    ]
    if (branch.worktree !== null) facts.push(`워크트리 ${branch.worktree}`)
    clues.push(`브랜치 ${branch.name} (${facts.join(", ")})`)
  }
  const perPlace = new Map<string, number>()
  for (const commit of work.commits) {
    if (!mentionsIssue(commit.subject, issue.number)) continue
    const key = where(commit.place)
    perPlace.set(key, (perPlace.get(key) ?? 0) + 1)
  }
  for (const [place, count] of perPlace) clues.push(`커밋 ${count}개 ${place}`)
  return clues
}

/**
 * Splits the open issues into those blocked by another open issue and the
 * rest, each with the traces (assignee, local branch, local commit) that it
 * may already be taken. Assigned issues stay in the rows, marked, so a person
 * can see who has them; the wayfinder frontier drops them instead.
 */
export function buildFrontier(
  issues: Array<OpenIssue>,
  work: LocalWork
): Frontier {
  const open = new Set(issues.map((i) => i.number))
  const rows: Array<FrontierRow> = []
  const blocked: Array<OpenIssue> = []
  for (const issue of issues) {
    if (issue.openBlockers > 0 || blockedByBody(issue.body, open))
      blocked.push(issue)
    else rows.push({ issue, clues: cluesFor(issue, work) })
  }
  return { rows, blocked }
}

// Terminal columns a string takes: Hangul syllables and jamo take two, which
// `padEnd` does not know about.
function displayWidth(text: string): number {
  let width = 0
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0
    const wide =
      (code >= 0x1100 && code <= 0x115f) ||
      (code >= 0x3130 && code <= 0x318f) ||
      (code >= 0xac00 && code <= 0xd7a3)
    width += wide ? 2 : 1
  }
  return width
}

const pad = (text: string, width: number) =>
  text + " ".repeat(Math.max(0, width - displayWidth(text)))

const FREE = "시작 가능"
const MAYBE_TAKEN = "진행 중일 수 있음"

/** The frontier as the lines `pnpm issues:frontier` prints. */
export function formatFrontier(frontier: Frontier): Array<string> {
  const { rows, blocked } = frontier
  const blockedList = blocked.map((i) => `#${i.number}`).join(", ")
  const lines = [
    `열린 이슈 ${rows.length + blocked.length}개: 시작할 수 있는 것 ${rows.length}개, ` +
      `열린 선행 이슈에 막혀 뺀 것 ${blocked.length}개${blocked.length > 0 ? `(${blockedList})` : ""}`,
    "",
  ]
  if (rows.length === 0) return [...lines, "막히지 않은 열린 이슈가 없다."]

  const byNumber = (a: FrontierRow, b: FrontierRow) =>
    a.issue.number - b.issue.number
  const ordered = [
    ...rows.filter((r) => r.clues.length === 0).sort(byNumber),
    ...rows.filter((r) => r.clues.length > 0).sort(byNumber),
  ]
  const table = [
    ["번호", "상태", "라벨", "제목"],
    ...ordered.map((r) => [
      `#${r.issue.number}`,
      r.clues.length === 0 ? FREE : MAYBE_TAKEN,
      r.issue.labels.join(", "),
      r.issue.title,
    ]),
  ]
  const cell = (row: Array<string>, col: number) =>
    defined(row[col], `column ${col} of a table row`)
  const widths = [0, 1, 2].map((col) =>
    Math.max(...table.map((row) => displayWidth(cell(row, col))))
  )
  const render = (row: Array<string>) =>
    [...widths.map((w, col) => pad(cell(row, col), w + 2)), cell(row, 3)].join(
      ""
    )
  lines.push(render(defined(table[0], "the table's header row")))
  ordered.forEach((r, index) => {
    lines.push(render(defined(table[index + 1], `table row ${index + 1}`)))
    for (const clue of r.clues) lines.push(`        - ${clue}`)
  })
  return lines
}

/**
 * Null when `issues` holds each of the `totalCount` open issues once; else
 * why the read cannot be trusted. Counting distinct numbers catches a page
 * shift that repeats one issue and drops another, which a plain length check
 * reads as complete. `totalCount` is null for a REST read, which gives no
 * count; then only a repeat is caught, and an issue lost in a shift is not.
 */
export function checkComplete(
  issues: Array<OpenIssue>,
  totalCount: number | null
): string | null {
  const read = new Set(issues.map((i) => i.number)).size
  const again = "페이지를 읽는 사이 이슈가 바뀌었을 수 있으니 다시 돌린다."
  if (totalCount === null) {
    if (read === issues.length) return null
    return `REST 로 읽은 ${issues.length}건에 같은 이슈가 겹쳤다(서로 다른 이슈 ${read}개). ${again}`
  }
  if (read === totalCount && issues.length === totalCount) return null
  return (
    `GitHub 이 열린 이슈 ${totalCount}개를 알렸는데 ` +
    `${issues.length}건(서로 다른 이슈 ${read}개)을 읽었다. ${again}`
  )
}

interface RestIssue {
  number: number
  title: string
  body: string | null
  labels: Array<{ name: string }>
  assignees: Array<{ login: string }>
  issue_dependencies_summary?: { blocked_by: number } | null
  pull_request?: object
}

/**
 * Reads `gh api --paginate --slurp 'repos/{owner}/{repo}/issues?state=open'`,
 * the REST read for sessions where GraphQL is refused. The endpoint lists
 * pull requests too; they are left out.
 */
// eslint-disable-next-line no-restricted-syntax -- Parsed `gh` JSON, untyped until read here.
export function readRestIssues(pages: unknown): Array<OpenIssue> {
  if (!Array.isArray(pages) || !pages.every((page) => Array.isArray(page))) {
    throw new Error("GitHub REST: the response is not a list of issue pages")
  }
  return (pages as Array<Array<RestIssue>>)
    .flat()
    .filter((item) => item.pull_request === undefined)
    .map((item) => ({
      number: item.number,
      title: item.title,
      body: item.body ?? "",
      labels: item.labels.map((l) => l.name),
      assignees: item.assignees.map((a) => a.login),
      openBlockers: item.issue_dependencies_summary?.blocked_by ?? 0,
    }))
}
