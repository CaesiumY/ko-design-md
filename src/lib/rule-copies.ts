// `pnpm check:rule-copies` — holds the documents that state one rule in several
// places to each other: a branch that changes one marked copy has to change the
// rest, or say in a commit trailer that they were checked. CLI wrapper:
// scripts/check-rule-copies.ts.
//
// docs/rule-copies.md lists the groups and says how to mark a copy. The check
// sees only that the copies changed together, not that they mean the same.

import { pullBehind } from "./github-pull-reads"
import type { PullRequestReads } from "./github-pull-reads"

/** One place a rule is written, as the table names it. */
export interface CopyLocation {
  file: string
  /** A heading or lead that stands somewhere above the marked text. */
  section: string
}

export interface CopyGroup {
  name: string
  /** The canonical place first, then its copies. */
  locations: Array<CopyLocation>
}

const GROUP_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const LOCATION = /`([^`]+)` 「([^」]+)」/g

const show = (l: CopyLocation): string => `\`${l.file}\` 「${l.section}」`

/** The locations a table cell lists; null when it holds anything else too. */
function locationsIn(cell: string): Array<CopyLocation> | null {
  const rest = cell.replace(LOCATION, "").replace(/<br>/g, "").trim()
  if (rest !== "") return null
  return [...cell.matchAll(LOCATION)].map(([, file = "", section = ""]) => ({
    file,
    section,
  }))
}

/** Reads the group table: name, canonical place, copies joined by `<br>`. */
export function parseCopyTable(markdown: string): {
  groups: Array<CopyGroup>
  problems: Array<string>
} {
  const groups: Array<CopyGroup> = []
  const problems: Array<string> = []
  const lines = markdown.split(/\r?\n/)
  const isRule = (line: string | undefined): boolean =>
    line !== undefined && /^\|[\s:|-]+\|\s*$/.test(line)
  lines.forEach((line, i) => {
    if (!line.startsWith("|") || isRule(line) || isRule(lines[i + 1])) return
    const [nameCell = "", canonicalCell = "", copiesCell = ""] = line
      .split("|")
      .slice(1)
      .map((cell) => cell.trim())
    const name = /^`([^`]+)`$/.exec(nameCell)?.[1] ?? ""
    const canonical = locationsIn(canonicalCell)
    const copies = locationsIn(copiesCell)
    if (
      !GROUP_NAME.test(name) ||
      canonical?.length !== 1 ||
      copies === null ||
      copies.length === 0
    ) {
      problems.push(
        `표의 행을 읽지 못했다: ${line}\n` +
          "    묶음은 `영문-소문자`, 정본은 `파일` 「절」 하나, 사본은 `파일` 「절」 을 <br> 로 이어 적는다."
      )
      return
    }
    const locations = [...canonical, ...copies]
    if (new Set(locations.map((l) => l.file)).size < locations.length) {
      problems.push(`묶음 \`${name}\` 이 같은 파일을 두 번 적었다.`)
      return
    }
    if (groups.some((g) => g.name === name)) {
      problems.push(`묶음 \`${name}\` 이 표에 두 번 있다.`)
      return
    }
    groups.push({ name, locations })
  })
  return { groups, problems }
}

export interface CopyRegion {
  /** The marked text, with every run of white space read as one space. A
   *  document that marks a group in several places has them joined. */
  text: string
  /** Where the first opening marker starts in the document. */
  start: number
}

// The name takes anything but `<` and `>`, so a mistyped one is still reported,
// and a document can write the form with a `<placeholder>` in it.
const MARKER = /<!--\s*(\/?)copy:\s*([^\s<>]+)\s*-->/g

/**
 * The marked text of each group in one document. Markers are read wherever they
 * stand, code included; one inside another group's text is not part of it.
 */
export function readCopyRegions(text: string): {
  regions: Map<string, CopyRegion>
  problems: Array<string>
} {
  const regions = new Map<string, CopyRegion>()
  const problems: Array<string> = []
  const open = new Map<string, { start: number; from: number }>()
  for (const match of text.matchAll(MARKER)) {
    const [marker, closing, name = ""] = match
    const at = open.get(name)
    if (closing === "") {
      if (at) {
        problems.push(`\`${name}\` 표시를 닫기 전에 다시 열었다.`)
      }
      open.set(name, { start: match.index, from: match.index + marker.length })
    } else if (at) {
      open.delete(name)
      const body = text
        .slice(at.from, match.index)
        .replace(MARKER, "")
        .replace(/\s+/g, " ")
        .trim()
      if (body === "") problems.push(`\`${name}\` 표시 안이 비어 있다.`)
      const before = regions.get(name)
      regions.set(name, {
        text: before ? `${before.text}\n${body}` : body,
        start: before?.start ?? at.start,
      })
    } else {
      problems.push(`\`${name}\` 의 여는 표시가 없다.`)
    }
  }
  for (const name of open.keys()) {
    problems.push(`\`${name}\` 의 닫는 표시가 없다.`)
  }
  return { regions, problems }
}

/** A group of which the branch changed some copies and left others. */
export interface PartialChange {
  group: string
  changed: Array<string>
  unchanged: Array<string>
  /** Every file of the group. */
  files: Array<string>
}

/**
 * Judges the documents now against the base.
 *
 * `broken` is the table and the markers not matching each other, which no
 * trailer waives. `partial` compares only the copies marked both now and at the
 * base, so a document gaining or losing its marks asks nothing of the others. A copy
 * reworded while it is first marked or moved to another file is therefore not
 * caught, while a marked document that only marks more, fewer or split places
 * reads as changed and takes the trailer.
 */
export function checkRuleCopies(input: {
  /** The text of the group table's document. */
  table: string
  /** Every markdown document now, by path. */
  files: ReadonlyMap<string, string>
  /** A document's text at the base; null when it was not there. */
  baseText: (file: string) => string | null
}): { broken: Array<string>; partial: Array<PartialChange> } {
  const { groups, problems: broken } = parseCopyTable(input.table)
  if (groups.length === 0 && broken.length === 0) {
    broken.push("표에 묶음이 하나도 없다.")
  }

  const now = new Map<string, Map<string, CopyRegion>>()
  for (const [file, text] of input.files) {
    const { regions, problems } = readCopyRegions(text)
    now.set(file, regions)
    broken.push(...problems.map((p) => `\`${file}\`: ${p}`))
    for (const name of regions.keys()) {
      const group = groups.find((g) => g.name === name)
      if (!group?.locations.some((l) => l.file === file)) {
        broken.push(`\`${file}\`: \`${name}\` 표시가 있는데 표에 없다.`)
      }
    }
  }

  const partial: Array<PartialChange> = []
  for (const { name, locations } of groups) {
    const changed: Array<string> = []
    const unchanged: Array<string> = []
    for (const location of locations) {
      const { file, section } = location
      const text = input.files.get(file)
      const region = now.get(file)?.get(name)
      if (text === undefined || region === undefined) {
        const what = text === undefined ? "파일이 없다" : "표시가 없다"
        broken.push(`묶음 \`${name}\`: 표에 적은 \`${file}\` 에 ${what}.`)
        continue
      }
      if (!text.slice(0, region.start).includes(section)) {
        broken.push(
          `묶음 \`${name}\`: \`${file}\` 의 표시 위에 「${section}」 이 없다.`
        )
      }
      const base = readCopyRegions(input.baseText(file) ?? "").regions.get(name)
      if (base === undefined) continue
      ;(base.text === region.text ? unchanged : changed).push(show(location))
    }
    if (changed.length > 0 && unchanged.length > 0) {
      partial.push({
        group: name,
        changed,
        unchanged,
        files: locations.map((l) => l.file),
      })
    }
  }
  return { broken, partial }
}

/**
 * The groups a commit message waives, one `Copies-Checked: <group>` a line.
 * Like the date check's trailer it must start its line, so a sentence about it
 * does not count, and a line in the middle of the body does. Words after the
 * name are a reason for the reader.
 */
export function checkedGroups(message: string): Array<string> {
  return [
    ...message.matchAll(/^Copies-Checked:[ \t]*([a-z0-9-]+)(?=\s|$)/gm),
  ].map(([, name = ""]) => name)
}

/**
 * Splits partial changes into waived and failed by the trailer, read from the
 * commits in range and else from the commits of the PR behind each commit that
 * touched the group's files (a squash commit can lose its PR's trailers).
 * A merge commit's trailer counts too: resolving a conflict in a copy is one
 * way to have read them.
 *
 * One trailer covers the group for the whole branch, because the check compares
 * the branch's end state with the base and not commit by commit. A copy edited
 * again after the trailer is therefore not caught; review reads that.
 */
export async function settleCheckedCopies(
  partial: ReadonlyArray<PartialChange>,
  commits: ReadonlyArray<{ sha: string; message: string }>,
  /** The commits in range that touched any of `files`. */
  touching: (files: ReadonlyArray<string>) => Array<string>,
  /** Null off a push to main (see `githubReads`). */
  reads: PullRequestReads | null,
  log: (line: string) => void
): Promise<{ waived: Array<PartialChange>; failed: Array<PartialChange> }> {
  const inRange = new Set(commits.flatMap((c) => checkedGroups(c.message)))
  const waivedByPull = async (
    change: PartialChange,
    from: PullRequestReads
  ): Promise<boolean> => {
    for (const sha of touching(change.files)) {
      const behind = await pullBehind(sha, from)
      log(
        behind.ok
          ? `[rule-copies] commit ${sha} lacks the trailer; read PR #${behind.pull}'s commits for it.`
          : `[rule-copies] commit ${sha} lacks the trailer, and its PR was not read: ${behind.reason}.`
      )
      if (
        behind.ok &&
        behind.commits.some((c) =>
          checkedGroups(c.message).includes(change.group)
        )
      ) {
        return true
      }
    }
    return false
  }

  const waived: Array<PartialChange> = []
  const failed: Array<PartialChange> = []
  for (const change of partial) {
    const covered =
      inRange.has(change.group) ||
      (reads !== null && (await waivedByPull(change, reads)))
    ;(covered ? waived : failed).push(change)
  }
  return { waived, failed }
}
