// Board prep, research design: the angle list one agent writes after the
// collection, checked before any extractor runs. Each angle names the files
// its extractor reads; a path that is not in the entry cache would send an
// extractor to read nothing and report it as found. The extraction workflow
// takes the checked list as its args, since a workflow script cannot read
// files itself.

import { existsSync } from "node:fs"
import { join, posix } from "node:path"
import { readJson } from "./board-files"
import { SCRATCH_DIR } from "./inventory"
import { COLLECT_DIR, DONE_FILE, captureFile, pageName } from "./plan"

/** What the research design agent writes, relative to the entry cache. */
export const DESIGN_DRAFT_FILE = "board-prep/research/design-draft.json"

/** One angle: what one extractor (two, when read twice) looks at. */
export interface Angle {
  /** File-safe name; the claim file is `claims/{id}.json`. */
  id: string
  /** What to look for, in a sentence or two. */
  focus: string
  /** The layer the angle's material belongs to (web, app, group CI, …). */
  layer: string
  /** Files or folders under the entry cache, forward-slash, relative. */
  files: Array<string>
  /** Read by two extractors that do not see each other's answer. */
  double_read: boolean
}

/** A "there is none" claim to re-check, and where to look. */
export interface AbsenceCheck {
  statement: string
  files: Array<string>
}

export interface ResearchDesign {
  angles: Array<Angle>
  absence_checks: Array<AbsenceCheck>
}

export interface DesignCheck {
  /** The design, only when there is no problem. */
  design?: ResearchDesign
  problems: Array<string>
}

const filesOfPage = (page: { name: string; width: number }) => [
  `${COLLECT_DIR}/${page.name}-${page.width}.json`,
  captureFile(page),
]

// The files of the pages the collection marker lists as finished: each one's
// record and its capture. Any other file
// in the collect folder is left by a call that stopped or failed, and the
// research reference says only listed pages are research material.
function listedFiles(cacheDir: string): Set<string> {
  const marker = join(cacheDir, COLLECT_DIR, DONE_FILE)
  if (!existsSync(marker)) return new Set()
  try {
    const { done } = readJson<{
      done?: Array<{ url?: string; width?: number } | null>
    }>(marker)
    return new Set(
      (Array.isArray(done) ? done : []).flatMap((t) =>
        typeof t?.url === "string" && typeof t.width === "number"
          ? filesOfPage({ name: pageName(t.url), width: t.width })
          : []
      )
    )
  } catch {
    return new Set()
  }
}

function pathProblem(
  cacheDir: string,
  listed: Set<string>,
  path: string
): string | undefined {
  const normal = posix.normalize(path)
  if (
    path.includes("\\") ||
    posix.isAbsolute(path) ||
    /^[a-z]:/i.test(path) ||
    normal !== path.replace(/\/$/, "") ||
    normal === "." ||
    normal.startsWith("../")
  )
    return `${path} is not a forward-slash path inside the entry cache`
  if (!existsSync(join(cacheDir, path)))
    return `${path} is not in the entry cache`
  // Windows and macOS find a file whatever the case of its path.
  const folder = `${normal.toLowerCase()}/`
  if (folder.startsWith(`${SCRATCH_DIR}/`))
    return `${path} is an agent's working file, not research material`
  if (`${SCRATCH_DIR}/`.startsWith(folder))
    return `${path} holds agents' working files (${SCRATCH_DIR}); name the folders or files inside it`
  if (
    posix.dirname(normal) === COLLECT_DIR &&
    normal !== `${COLLECT_DIR}/${DONE_FILE}` &&
    !listed.has(normal)
  )
    return `${path} is a screen file ${DONE_FILE} does not list`
  return undefined
}

const ANGLE_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

const isSentence = (v: unknown): v is string =>
  typeof v === "string" && v.trim() !== ""

// The paths of a files field, or a problem when it lists none.
function filesOf(v: unknown): Array<string> | string {
  if (!Array.isArray(v) || v.length === 0)
    return "files must list at least one path"
  if (!v.every((f) => typeof f === "string"))
    return "files must list paths as strings"
  return v
}

// One line per problem in a list of angles; `filesProblems` judges each
// angle's files field.
function angleProblems(
  angles: Array<unknown>,
  filesProblems: (files: unknown) => Array<string>
): Array<string> {
  const problems: Array<string> = []
  const seen = new Set<string>()
  for (const a of angles as Array<Record<string, unknown> | null>) {
    const id = typeof a?.id === "string" ? a.id : ""
    const at = (problem: string) => problems.push(`angle "${id}": ${problem}`)
    if (!ANGLE_ID.test(id))
      at("id must be lowercase letters, digits and single hyphens")
    if (!isSentence(a?.focus)) at("focus must be a sentence")
    if (!isSentence(a?.layer)) at("layer must be a name")
    for (const problem of filesProblems(a?.files)) at(problem)
    if (typeof a?.double_read !== "boolean")
      at("double_read must be true or false")
    if (seen.has(id)) at("id is used more than once")
    seen.add(id)
  }
  return problems
}

const isStringList = (v: unknown) =>
  Array.isArray(v) && v.every((f) => typeof f === "string")

// The collector opens a gap task's address whole, so it must be absolute.
function isWebAddress(url: string): boolean {
  try {
    return ["http:", "https:"].includes(new URL(url).protocol)
  } catch {
    return false
  }
}

/**
 * Checks the shape of the gap check's tasks, as an angle's but without the
 * paths: a task may name addresses only, still to be collected, and the last
 * round's tasks never run, so their paths need not be in the entry cache.
 */
export function checkGapTaskShape(tasks: Array<unknown>): Array<string> {
  return angleProblems(tasks, (files) =>
    isStringList(files) ? [] : ["files must list paths as strings"]
  ).concat(
    tasks.flatMap((t, i) => {
      const urls = (t as { urls?: unknown } | null)?.urls
      if (urls === undefined) return []
      if (!isStringList(urls))
        return [`task ${i + 1}: urls must list addresses as strings`]
      return urls
        .filter((url) => !isWebAddress(url))
        .map((url) => `task ${i + 1}: ${url} is not an http(s) address`)
    })
  )
}

/**
 * Checks the design agent's draft (its text) against the entry cache at
 * `cacheDir`. Every problem is one line naming the angle or absence check.
 */
export function checkResearchDesign(
  cacheDir: string,
  text: string
): DesignCheck {
  let draft: { angles?: unknown; absence_checks?: unknown }
  try {
    draft = JSON.parse(text) as typeof draft
  } catch {
    return { problems: ["design-draft.json is not JSON"] }
  }
  const problems: Array<string> = []
  const listed = listedFiles(cacheDir)
  const angles = Array.isArray(draft.angles) ? draft.angles : []
  if (angles.length === 0) problems.push("the design has no angles")
  if (!Array.isArray(draft.absence_checks))
    problems.push(
      "absence_checks must be a list (empty when there is nothing to re-check)"
    )
  problems.push(
    ...angleProblems(angles, (field) => {
      const files = filesOf(field)
      if (typeof files === "string") return [files]
      return files.flatMap((f) => pathProblem(cacheDir, listed, f) ?? [])
    })
  )
  const checks = Array.isArray(draft.absence_checks)
    ? (draft.absence_checks as Array<Record<string, unknown> | null>)
    : []
  checks.forEach((c, i) => {
    const at = (problem: string) =>
      problems.push(`absence check ${i + 1}: ${problem}`)
    if (!isSentence(c?.statement)) at("statement must be a sentence")
    const files = filesOf(c?.files)
    if (typeof files === "string") at(files)
    else
      for (const path of files) {
        const problem = pathProblem(cacheDir, listed, path)
        if (problem) at(problem)
      }
  })
  if (problems.length > 0) return { problems }
  return {
    design: {
      angles: angles as Array<Angle>,
      absence_checks: checks as unknown as Array<AbsenceCheck>,
    },
    problems,
  }
}

/**
 * The one line said when an extraction round starts: how many angles and how
 * many extractors run. A twice-read angle runs two.
 */
export function roundLine(angles: Array<Pick<Angle, "double_read">>): string {
  const agents = angles.reduce((n, a) => n + (a.double_read ? 2 : 1), 0)
  return `이번 라운드: 각도 ${angles.length}개, 뽑기 에이전트 ${agents}개`
}
