// Mutation checks for the contrast self-check: break the measuring code on
// purpose, run `pnpm audit:contrast --self-check`, and see that the anchors
// that guard the broken branch fail. The list lives in
// `scripts/audit-contrast-mutations.ts` and the command in
// `scripts/check-contrast-mutations.ts`; this module is the part that needs no
// browser, so `pnpm test` can pin it.

import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { isAbsolute, join, relative, resolve, sep } from "node:path"
import { defined } from "./defined"

/** One deliberate break of the measuring code and the anchors it must fail. */
export type ContrastMutation = {
  /** A short name, unique in the list, for `--only` and the table. */
  id: string
  /** What the break does, in the words the table prints. */
  label: string
  /** The file to break, relative to the repository root, with `/`. */
  file: string
  /** Text the file holds exactly once, and what it becomes. */
  from: string
  to: string
  /** Self-check anchor ids (the `id` of an anchor in the oracle) that must fail. */
  expect: ReadonlyArray<string>
}

/** What one self-check run printed and how it ended. */
export type SelfCheckRun = {
  /** Exit code; null when the run was killed or timed out. */
  status: number | null
  output: string
}

export type MutationRow = {
  mutation: ContrastMutation
  /**
   * - `caught`: every expected anchor failed.
   * - `missed`: at least one expected anchor did not fail.
   * - `error`: the self-check printed no judgement, or did not end with the
   *   self-check's own exit codes, so no anchor can be read either way.
   */
  outcome: "caught" | "missed" | "error"
  missing: Array<string>
  /** FAIL lines that name none of the expected anchors. */
  otherFails: number
  detail?: string
}

const BACKUP_FILE = "current.json"

/** How often `needle` occurs in `hay`, without overlaps. */
function occurrences(hay: string, needle: string): number {
  let count = 0
  for (let at = hay.indexOf(needle); at !== -1;) {
    count++
    at = hay.indexOf(needle, at + needle.length)
  }
  return count
}

/**
 * The file's text with the mutation applied. Throws unless the before text
 * occurs exactly once: zero means the code moved on and the entry is stale, two
 * means the entry would break a place nobody chose.
 */
export function applyMutation(source: string, m: ContrastMutation): string {
  if (m.from === "") throw new Error(`${m.id}: before text is empty`)
  if (m.from === m.to) throw new Error(`${m.id}: changes nothing`)
  const count = occurrences(source, m.from)
  if (count === 0)
    throw new Error(`${m.id}: before text not found in ${m.file}`)
  if (count > 1) {
    throw new Error(`${m.id}: before text occurs ${count} times in ${m.file}`)
  }
  // A function, so `$&` and the like in the after text stay literal.
  return source.replace(m.from, () => m.to)
}

// `note` in scripts/audit-contrast-oracle.ts prints `ok  ` or `FAIL`, a space,
// the variant in brackets, then the line.
const JUDGEMENT = /^(ok {2}|FAIL) \[[^\]]*\] (.*)$/

function judgements(output: string): Array<{ failed: boolean; text: string }> {
  const out: Array<{ failed: boolean; text: string }> = []
  for (const line of output.split(/\r?\n/)) {
    const m = JUDGEMENT.exec(line)
    if (m !== null)
      out.push({
        failed: m[1] === "FAIL",
        text: defined(m[2], "the judgement text"),
      })
  }
  return out
}

// An anchor line is the id, a colon, then what was read. Matching on the colon
// keeps an id from claiming a longer id that starts with it.
const names = (text: string, id: string): boolean => text.startsWith(`${id}: `)

/** Reads one mutated self-check run against what the mutation expects. */
export function judge(m: ContrastMutation, run: SelfCheckRun): MutationRow {
  const lines = judgements(run.output)
  if (lines.length === 0 || (run.status !== 0 && run.status !== 1)) {
    return {
      mutation: m,
      outcome: "error",
      missing: [...m.expect],
      otherFails: 0,
      detail:
        `self-check exit ${run.status ?? "none"}, ` +
        `${lines.length} judgement lines`,
    }
  }
  const failed = lines.filter((l) => l.failed)
  const missing = m.expect.filter(
    (id) => !failed.some((l) => names(l.text, id))
  )
  const otherFails = failed.filter(
    (l) => !m.expect.some((id) => names(l.text, id))
  ).length
  // An anchor with no line at all was never judged: the run ended before it,
  // which says nothing about whether the break was caught.
  const unjudged = missing.filter((id) => !lines.some((l) => names(l.text, id)))
  if (unjudged.length > 0) {
    return {
      mutation: m,
      outcome: "error",
      missing,
      otherFails,
      detail: `no line for ${unjudged.join(", ")}`,
    }
  }
  return {
    mutation: m,
    outcome: missing.length === 0 ? "caught" : "missed",
    missing,
    otherFails,
  }
}

/** Whether an unmutated run says the measurement works: every line ok. */
function baselineHolds(run: SelfCheckRun): boolean {
  const lines = judgements(run.output)
  return run.status === 0 && lines.length > 0 && lines.every((l) => !l.failed)
}

const cell = (text: string): string => text.replaceAll("|", "\\|")

/** The markdown table the command prints, one row per mutation. */
export function renderTable(rows: ReadonlyArray<MutationRow>): string {
  const out = [
    "| 돌연변이 | 실패해야 하는 앵커 | 결과 | 그 밖에 실패한 줄 |",
    "| --- | --- | --- | --- |",
  ]
  for (const row of rows) {
    const m = row.mutation
    const result =
      row.outcome === "caught"
        ? "실패함"
        : row.outcome === "missed"
          ? `통과함: ${row.missing.join(", ")}`
          : `오류: ${row.detail ?? ""}`
    out.push(
      `| ${cell(`${m.id}: ${m.label}`)} | ${cell(m.expect.join(", "))} | ` +
        `${cell(result)} | ${row.otherFails} |`
    )
  }
  return out.join("\n")
}

/** The absolute path of a repository-relative file, refusing one outside it. */
function repoPath(root: string, file: string): string {
  const path = resolve(root, file)
  const rel = relative(resolve(root), path)
  if (
    rel === "" ||
    rel === ".." ||
    rel.startsWith(`..${sep}`) ||
    isAbsolute(rel)
  ) {
    throw new Error(`${file} is outside the repository`)
  }
  return path
}

type Backup = { file: string; content: string }

function readBackup(path: string): Backup {
  // Checked field by field below, whatever the file held.
  let b: Partial<Backup> | null = null
  try {
    b = JSON.parse(readFileSync(path, "utf8")) as Partial<Backup> | null
  } catch {
    // Left null: cut-off JSON is refused below like any other shape.
  }
  if (typeof b?.file !== "string" || typeof b.content !== "string") {
    // A run writes the backup whole and renames it into place, so a killed
    // run never leaves one half-written; this file came from somewhere else.
    throw new Error(
      `${path} is not a backup this command wrote; check the file it ` +
        "names by hand, then delete it"
    )
  }
  return { file: b.file, content: b.content }
}

function writeBackup(backupDir: string, backup: Backup): void {
  mkdirSync(backupDir, { recursive: true })
  const tmp = join(backupDir, `${BACKUP_FILE}.tmp`)
  writeFileSync(tmp, JSON.stringify(backup), "utf8")
  renameSync(tmp, join(backupDir, BACKUP_FILE))
}

/**
 * Puts back the file a run left mutated, when it was stopped before it could
 * (a killed process, a closed terminal). Returns that file, or null when no
 * backup was left.
 */
export function restoreLeftover(
  root: string,
  backupDir: string
): string | null {
  const path = join(backupDir, BACKUP_FILE)
  if (!existsSync(path)) return null
  const backup = readBackup(path)
  restore(root, backupDir, backup)
  return backup.file
}

function restore(root: string, backupDir: string, backup: Backup): void {
  const path = repoPath(root, backup.file)
  writeFileSync(path, backup.content, "utf8")
  // Read back before the backup goes: it is the only other copy.
  if (readFileSync(path, "utf8") !== backup.content) {
    throw new Error(`${backup.file} did not read back as restored`)
  }
  rmSync(join(backupDir, BACKUP_FILE))
}

export type RunDeps = {
  root: string
  /** Where the original of the file being mutated is kept while it is. */
  backupDir: string
  runSelfCheck: () => Promise<SelfCheckRun>
  /**
   * Asked after every self-check run; true ends the run with what it has, and
   * the run it just finished is dropped, since a signal may have cut it short.
   */
  shouldStop?: () => boolean
  onRow?: (row: MutationRow) => void
}

export type RunResult =
  | { kind: "invalid"; errors: Array<string> }
  | { kind: "baseline-failed"; run: SelfCheckRun }
  | { kind: "ran"; rows: Array<MutationRow>; interrupted: boolean }

/**
 * Checks every mutation applies, runs the self-check once unmutated, then once
 * per mutation with that one break in place. The original goes to disk before
 * the file is touched and comes back after each run, a thrown one included;
 * `restoreLeftover` covers a process that never reached that.
 */
export async function runMutations(
  mutations: ReadonlyArray<ContrastMutation>,
  deps: RunDeps
): Promise<RunResult> {
  if (existsSync(join(deps.backupDir, BACKUP_FILE))) {
    throw new Error(
      `a backup is still in ${deps.backupDir}; restore it before running`
    )
  }
  const errors: Array<string> = []
  const ids = new Set<string>()
  for (const m of mutations) {
    if (ids.has(m.id)) errors.push(`${m.id}: id used twice`)
    ids.add(m.id)
    if (m.expect.length === 0) errors.push(`${m.id}: expects no anchor`)
    try {
      const path = repoPath(deps.root, m.file)
      if (!existsSync(path))
        throw new Error(`${m.id}: ${m.file} does not exist`)
      applyMutation(readFileSync(path, "utf8"), m)
    } catch (e) {
      errors.push((e as Error).message)
    }
  }
  if (errors.length > 0) return { kind: "invalid", errors }

  // Without this, a self-check that already fails would make every mutation
  // look caught.
  const rows: Array<MutationRow> = []
  const stopped = (): boolean => deps.shouldStop?.() === true
  const baseline = await deps.runSelfCheck()
  if (stopped()) return { kind: "ran", rows, interrupted: true }
  if (!baselineHolds(baseline))
    return { kind: "baseline-failed", run: baseline }

  for (const m of mutations) {
    const path = repoPath(deps.root, m.file)
    const backup: Backup = { file: m.file, content: readFileSync(path, "utf8") }
    writeBackup(deps.backupDir, backup)
    let run: SelfCheckRun
    try {
      writeFileSync(path, applyMutation(backup.content, m), "utf8")
      run = await deps.runSelfCheck()
    } finally {
      restore(deps.root, deps.backupDir, backup)
    }
    if (stopped()) return { kind: "ran", rows, interrupted: true }
    const row = judge(m, run)
    rows.push(row)
    deps.onRow?.(row)
  }
  return { kind: "ran", rows, interrupted: false }
}
