import { STANDARD_RULES } from "./preview-standard"
import type { ValidationIssue } from "./draft-validator"

// The previews that do not follow the preview standard (ADR 0015) yet.
//
// A slug on this list is told what the standard finds as warnings; any other
// slug is blocked by the same findings. So a new entry is held to the standard
// from its first commit, and the entries written before it move over one
// ticket at a time (spec #724) without the catalogue turning red in between.
//
// **The list only shrinks.** A slug leaves it in the PR that moves its preview
// over, and `preview-standard-corpus.test.ts` fails a slug that is listed and
// already follows the standard, so a line cannot outlive its reason. Nothing
// is added: a preview that does not follow the standard and is not listed is
// fixed, not listed. `preview-standard-backlog.test.ts` fails a slug that was
// not on the list on its first day. A slug that left the list and is put back
// is not failed by it: the test keeps no record of who left, and refusing
// that line is the reviewer's.
export const PREVIEW_STANDARD_BACKLOG: ReadonlyArray<string> = [
  "11st",
  "baemin",
  "banksalad",
  "bezier",
  "chzzk",
  "class101",
  "codeit",
  "gmarket",
  "greeting",
  "gs-retail",
  "gs-shop",
  "kbstar",
  "krds",
  "kyobobook",
  "laftel",
  "lg-electronics",
  "likelion",
  "line-design-system",
  "nol",
  "remember",
  "ridi",
  "samsung-one-ui",
  "seed-design",
  "socar",
  "teamsparta",
  "toss",
  "vapor-ui",
  "wanted",
  "yeogi",
  "zigbang",
]

/** How much the standard's findings weigh for one slug's preview. */
export function standardSeverity(slug: string): ValidationIssue["severity"] {
  return PREVIEW_STANDARD_BACKLOG.includes(slug) ? "warn" : "block"
}

/**
 * The standard's findings that block, out of everything the validator found
 * for a preview held to `standard: "block"`. A finding that only ever warns
 * (a repeated inline style) is not one: it does not keep a slug on the list.
 */
export function standardBlocks(
  issues: ReadonlyArray<ValidationIssue>
): Array<string> {
  const rules: ReadonlyArray<string> = STANDARD_RULES
  return issues
    .filter((i) => i.severity === "block" && rules.includes(i.rule))
    .map((i) => i.rule)
}

/**
 * What is wrong between one slug and the list, or null. `blocks` is
 * `standardBlocks` of the slug's preview.
 *
 * Listed and still short of the standard, or unlisted and following it, is
 * how things should be. The other two are the list being wrong.
 */
export function backlogProblem(
  slug: string,
  listed: boolean,
  blocks: ReadonlyArray<string>
): string | null {
  if (listed && blocks.length === 0)
    return `"${slug}" follows the preview standard and is still on the backlog. Take its line out of PREVIEW_STANDARD_BACKLOG (src/lib/preview-standard-backlog.ts): from then on the standard blocks this preview instead of warning.`
  if (!listed && blocks.length > 0)
    return `"${slug}" is not on the backlog and does not follow the preview standard (${[...new Set(blocks)].join(", ")}). Fix the preview: \`pnpm validate:previews --slug ${slug} --verbose\` says what and how. Do not add the slug to PREVIEW_STANDARD_BACKLOG; the list only shrinks.`
  return null
}
