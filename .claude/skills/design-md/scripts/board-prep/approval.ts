// Board prep, board approval: the hash of the board the user approved, the
// decision table shown with it, the choices the user made, and the approved
// decisions document the draft author, its reviewer and the preview author
// follow. A board whose files change after approval hashes differently, so the
// next call asks again.

import { createHash } from "node:crypto"
import { checkDecisions } from "./board-list"

/** The approval file, under the entry cache, holding the board's hash. */
export const APPROVAL_FILE = "board-prep/approval.json"

/** The approved decisions document, at the entry cache root. */
export const DECISIONS_DOCUMENT = "approved-decisions.md"

export interface HashedBoard {
  /** One hash over every file's path and bytes. */
  hash: string
  /** Each file's SHA-256, keyed by its path, in path order. */
  files: Record<string, string>
}

const sha256 = (data: Uint8Array | string) =>
  createHash("sha256").update(data).digest("hex")

/** The board's hash: the same files give the same hash in any order. */
export function boardHash(
  files: Array<{ path: string; bytes: Uint8Array }>
): HashedBoard {
  const sorted = [...files].sort((a, b) =>
    a.path < b.path ? -1 : a.path > b.path ? 1 : 0
  )
  const each: Record<string, string> = {}
  for (const file of sorted) each[file.path] = sha256(file.bytes)
  const joined = Object.entries(each)
    .map(([path, hash]) => `${hash}  ${path}\n`)
    .join("")
  return { hash: sha256(joined), files: each }
}

export interface Choice {
  id: string
  key: string
  /** True when the user kept the recommendation. */
  recommended: boolean
}

/** The approval file's text: the board's hashes and the choices made. */
export function approvalRecord(input: {
  board: HashedBoard
  choices: Array<Choice>
  at: string
}): string {
  const record = {
    approved_at: input.at,
    board_hash: input.board.hash,
    files: input.board.files,
    choices: input.choices,
  }
  return `${JSON.stringify(record, null, 2)}\n`
}

export type ApprovalStatus = "none" | "approved" | "stale"

/** Whether the kept approval (its text, or null) covers the board as it is. */
export function approvalStatus(
  keptText: string | null,
  currentHash: string
): ApprovalStatus {
  if (keptText === null) return "none"
  let kept: unknown
  try {
    kept = JSON.parse(keptText)
  } catch {
    return "stale"
  }
  const hash = (kept as { board_hash?: unknown } | null)?.board_hash
  return hash === currentHash ? "approved" : "stale"
}

export interface OptionRow {
  key: string
  label: string
  what: string
  policy: string
  /** A policy breach is shown in the table and cannot be picked. */
  selectable: boolean
  /** The logo decision's candidate file, cache-relative; "" elsewhere. */
  file: string
}
export interface DecisionRow {
  id: string
  question: string
  recommendation: string
  why: string
  options: Array<OptionRow>
}

export const POLICY_BREACH = "정책 위반"

/** The decision table read from the candidates file's text. */
export function decisionRows(text: string): Array<DecisionRow> {
  const problems = checkDecisions(text)
  if (problems.length > 0)
    throw new Error(`decisions.json does not read: ${problems.join("; ")}`)
  const json = JSON.parse(text) as {
    decisions: Array<Record<string, unknown>>
  }
  return json.decisions.map((d) => ({
    id: String(d.id),
    question: String(d.question ?? ""),
    recommendation: String(d.recommendation),
    why: String(d.why ?? ""),
    options: (d.options as Array<Record<string, unknown>>).map((o) => ({
      key: String(o.key),
      label: String(o.label ?? ""),
      what: String(o.what ?? ""),
      policy: String(o.policy),
      selectable: o.policy !== POLICY_BREACH,
      file: typeof o.file === "string" ? o.file : "",
    })),
  }))
}

/**
 * The choice for every decision: the user's option where they changed it,
 * the recommendation elsewhere. `problems` names each change that cannot be
 * taken, and each decision whose recommendation breaks policy and was not
 * changed; with any problem, nothing is approved.
 */
export function resolveChoices(
  text: string,
  changes: Record<string, string>
): { choices: Array<Choice>; problems: Array<string> } {
  const rows = decisionRows(text)
  const problems: Array<string> = []
  for (const id of Object.keys(changes))
    if (!rows.some((row) => row.id === id))
      problems.push(
        `"${id}" is not a decision (${rows.map((r) => r.id).join(", ")})`
      )
  const choices = rows.map((row) => {
    const changed = changes[row.id]
    const key = changed ?? row.recommendation
    const option = row.options.find((o) => o.key === key)
    if (option === undefined)
      problems.push(
        `${row.id}: "${key}" is not one of its options (${row.options.map((o) => o.key).join(", ")})`
      )
    else if (!option.selectable)
      problems.push(
        changed === undefined
          ? `${row.id}: the recommendation ${key} is ${POLICY_BREACH}; ask the user to pick another option`
          : `${row.id}: option ${key} is ${POLICY_BREACH} and cannot be picked`
      )
    return { id: row.id, key, recommended: changed === undefined }
  })
  return { choices, problems }
}

/**
 * The user's changes given as `<id>=<key>,...`. A comma always separates
 * pairs, so a decision id holding one cannot be named; the key is after the
 * last `=`. An empty id or key, or a decision named twice, is refused.
 */
export function parseChanges(
  given: string | undefined
): Record<string, string> {
  const out: Record<string, string> = {}
  if (given === undefined) return out
  for (const part of given.split(",")) {
    const at = part.lastIndexOf("=")
    const id = at < 0 ? "" : part.slice(0, at).trim()
    const key = at < 0 ? "" : part.slice(at + 1).trim()
    if (id === "" || key === "")
      throw new Error(`--change takes <id>=<key>, got "${part}"`)
    if (Object.hasOwn(out, id)) throw new Error(`--change names "${id}" twice`)
    out[id] = key
  }
  return out
}

/** The approved decisions document handed over as `decisions_path`. */
export function decisionsDocument(
  text: string,
  choices: Array<Choice>
): string {
  const rows = decisionRows(text)
  const lines = [
    "# 승인된 결정",
    "",
    "사용자가 디자인 보드와 함께 승인한 결정이다. 다시 묻지 않고 따른다.",
    "고르지 않은 선택지는 적지 않는다.",
  ]
  for (const choice of choices) {
    const row = rows.find((r) => r.id === choice.id)
    const option = row?.options.find((o) => o.key === choice.key)
    if (row === undefined || option === undefined) continue
    lines.push(
      "",
      `## ${row.id}`,
      "",
      `- 질문: ${row.question}`,
      `- 정한 것: ${option.label} (${option.key})`,
      `- 그러면: ${option.what}`,
      `- 어떻게 정했나: ${choice.recommended ? "추천대로" : "사용자가 바꿈"}`
    )
    if (choice.recommended && row.why !== "")
      lines.push(`- 추천한 이유: ${row.why}`)
  }
  return `${lines.join("\n")}\n`
}

/** Each published file that is not the local file byte for byte. */
export function publishedMismatch(
  local: Record<string, string>,
  published: Record<string, string>
): Array<string> {
  const out: Array<string> = []
  for (const [path, hash] of Object.entries(local)) {
    const other = published[path]
    if (other === undefined) out.push(`${path}: not published`)
    else if (other !== hash) out.push(`${path}: the published file differs`)
  }
  for (const path of Object.keys(published))
    if (!(path in local)) out.push(`${path}: published but not on the board`)
  return out
}

/**
 * The entry's paths under services/ and public/ that `git status --porcelain`
 * lines show changed. The logo is left out when Stage 4a placed a file the
 * user gave before any board exists; when the logo is picked at approval
 * (`logoDeferred`), a logo file is as early as any other.
 */
export function touchedBeforeApproval(
  statusLines: Array<string>,
  slug: string,
  options: { logoDeferred?: boolean } = {}
): Array<string> {
  const names = (part: string) =>
    part === slug || part.startsWith(`${slug}.`) || part.startsWith(`${slug}-`)
  return statusLines
    .map((line) => line.slice(3).split(" -> ").at(-1)?.trim() ?? "")
    .filter((path) => /^(services|public)\//.test(path))
    .filter(
      (path) =>
        options.logoDeferred === true || !path.startsWith("public/logos/")
    )
    .filter((path) => path.split("/").slice(1).some(names))
}
