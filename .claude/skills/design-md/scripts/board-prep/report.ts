// Board prep, research report: the checks a script can make on the report the
// report agent writes from the adopted facts. The format check finds what a
// draft left unfinished; the value check finds a colour the adoption tables do
// not carry, so a value the agent changed or made up while writing is caught.

import { SIZE, colourForms } from "./ledger"
import type { Evidence } from "./ledger"

/** The report folder, relative to the entry cache. */
export const REPORT_DIR = "board-prep/report"
/** The report agent's draft, in the report folder. */
export const REPORT_DRAFT_FILE = "draft.md"
/** The reading agent's check of the draft's values against the facts. */
export const REPORT_VALUE_CHECK_FILE = "value-check.json"
/** The check's blocks and warnings. */
export const REPORT_CHECK_FILE = "report-check.json"
/** The kept report, written last; while it is there the step is skipped. */
export const REPORT_FILE = "research-report.md"
/**
 * The tasks the follow-up rounds left at their limit, relative to the entry
 * cache: `{ angles: [{ id, focus, ... }] }`, the angle shape a round runs.
 */
export const LEFTOVER_FILE = "board-prep/research/leftover.json"

// Words a writer leaves where text is still to come. Matched per line.
const PLACEHOLDERS = [
  /\bTODO\b/,
  /\bTBD\b/,
  /\bFIXME\b/,
  /\bXXX\b/,
  /lorem ipsum/i,
  /작성 예정/,
  /추후 작성/,
  /내용 입력/,
  /\{\{[^}]*\}\}/,
  /<[^<>]*(?:여기에|입력)[^<>]*>/,
]

// Middle dots the catalog does not use as a list mark; commas list instead.
const FORBIDDEN = ["\u00B7", "\u318D", "\u2219", "\u30FB"]

/** The heading of the section that lists what the follow-up rounds left. */
export const LEFTOVER_HEADING = "남은 것"

// The text under the 남은 것 heading, up to the next heading of its level or
// above; undefined when there is no such heading.
function leftoverSection(lines: Array<string>): string | undefined {
  const at = lines.findIndex((l) =>
    new RegExp(`^#{1,6}\\s+${LEFTOVER_HEADING}\\s*$`).test(l)
  )
  if (at < 0) return undefined
  const level = /^#+/.exec(lines[at] ?? "")?.[0].length ?? 2
  const rest = lines.slice(at + 1)
  const end = rest.findIndex((l) => {
    const m = /^(#+)\s/.exec(l)
    return m !== null && (m[1]?.length ?? 0) <= level
  })
  return (end < 0 ? rest : rest.slice(0, end)).join("\n")
}

/**
 * Problems in a report's form, one line each: placeholders, forbidden
 * characters, and a 남은 것 section that misses a task the rounds left.
 * `leftover` is the ids of those tasks.
 */
export function checkReportFormat(
  text: string,
  leftover: Array<string>
): Array<string> {
  const problems: Array<string> = []
  const lines = text.split("\n")
  lines.forEach((line, i) => {
    for (const pattern of PLACEHOLDERS) {
      const found = pattern.exec(line)?.[0]
      if (found !== undefined)
        problems.push(`line ${i + 1}: placeholder ${found}`)
    }
    for (const ch of FORBIDDEN)
      if (line.includes(ch)) {
        const code = ch.codePointAt(0)?.toString(16).toUpperCase() ?? ""
        problems.push(
          `line ${i + 1}: forbidden character ${ch} (U+${code.padStart(4, "0")}); list with commas`
        )
      }
  })
  if (leftover.length === 0) return problems
  const section = leftoverSection(lines)
  if (section === undefined) {
    problems.push(
      `no ${LEFTOVER_HEADING} section, but the follow-up rounds left ${leftover.length} tasks`
    )
    return problems
  }
  for (const id of leftover)
    if (!section.includes(id))
      problems.push(`the ${LEFTOVER_HEADING} section does not name ${id}`)
  return problems
}

/**
 * Colours and sizes in the report that no adopted fact carries. A colour
 * blocks, as in the value ledger; a size warns, since a report also writes
 * sizes it worked out (a ratio, a sum) from the facts.
 */
export function checkReportValues(
  text: string,
  evidence: Array<Evidence>
): { blocks: Array<string>; warns: Array<string> } {
  const facts = evidence.map((e) => e.text).join("\n")
  const known = new Set(colourForms(facts).colours.map((c) => c.spelling))
  const knownSizes = new Set(facts.match(SIZE) ?? [])
  const unique = (found: Array<string>) => [...new Set(found)]
  const missing = colourForms(text).colours.filter(
    (c) => !known.has(c.spelling)
  )
  return {
    blocks: unique(
      missing.map((c) => (c.written.startsWith("#") ? c.spelling : c.written))
    ).map((colour) => `${colour} is in no adopted fact`),
    warns: unique(text.match(SIZE) ?? [])
      .filter((size) => !knownSizes.has(size))
      .map((size) => `${size} is in no adopted fact`),
  }
}

/**
 * The reading agent's findings as block lines: each finding is a value the
 * report pairs with something the adopted facts do not say. A file that does
 * not hold a list of findings blocks too, so a broken check is not a pass.
 */
export function valueCheckBlocks(text: string): Array<string> {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return ["value check: not JSON"]
  }
  const findings = (parsed as { findings?: unknown } | null)?.findings
  if (!Array.isArray(findings)) return ["value check: findings is not a list"]
  return findings.map((f: { value?: unknown; problem?: unknown } | null) => {
    const value = typeof f?.value === "string" ? f.value : "?"
    const problem = typeof f?.problem === "string" ? f.problem : "?"
    return `value check: ${value}: ${problem}`
  })
}

/** The ids of the leftover tasks in a leftover file's text. */
export function leftoverIds(text: string): Array<string> {
  const angles = (JSON.parse(text) as { angles?: Array<{ id?: unknown }> })
    .angles
  return (angles ?? []).flatMap((a) => (typeof a.id === "string" ? [a.id] : []))
}
