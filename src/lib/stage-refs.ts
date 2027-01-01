import { hasHeading, markdownSection } from "./markdown-section"

/**
 * The pipeline stages a prompt names, in the order written, as their headings
 * number them: `Stage 10` as `10`, `Stage 9a3` and a bare `9a3` as `9a3`.
 *
 * A bare number takes only the letters a to d, the ones the skill's sub-stages
 * use, so units (`90s`, `2x`) are not read as stages. Of a list, only what
 * stands on its own is read: `Stages 6 and 9` gives nothing, and a hyphen
 * range gives its first end alone (`Stages 9a-9c` is `9a`).
 */
export function stageRefs(text: string): Array<string> {
  return [
    ...text.matchAll(
      /\bStage (\d+(?:[a-z]\d*)?)\b|(?<![\w#.-])(\d+[a-d]\d*)\b/g
    ),
  ].flatMap((m) => m[1] ?? m[2] ?? [])
}

/**
 * The section of the stage `ref` (as `stageRefs` gives it) names: under
 * `## Stage 8 —` for a stage, `### Stage 4b —` or `### 9a3.` for a sub-stage.
 * A stage the prompt has no heading for throws.
 */
export function stageSection(text: string, ref: string): string {
  const headings = /^\d+$/.test(ref)
    ? [`## Stage ${ref} —`]
    : [`### Stage ${ref} —`, `### ${ref}.`]
  const heading = headings.find((h) => hasHeading(text, h))
  if (heading === undefined) throw new Error(`no heading for stage ${ref}`)
  return markdownSection(text, heading)
}

export interface StepRef {
  /** The reference as written, `Stage 8 steps 1 to 3`. */
  text: string
  /** Where it starts, for a caller that reads the words around it. */
  at: number
  /** The stage written right before it; `step 3 of Stage 4a` leaves it out. */
  stage?: string
  /** Every step it covers: `1 to 3` is 1, 2 and 3. */
  steps: Array<number>
}

const RANGE = String.raw`\d+(?: to |-)\d+`
const STEP_OR_RANGE = String.raw`(?:${RANGE}|\d+)`
// The number this follows may count something: a word stands after it, or a word, a
// unit or a symbol right against it.
const COUNTS = `(?:${[
  // Anything right against it (`30-second`, `30+`, `30%`), except a closing
  // bracket or quote and the other marks a list can end with.
  String.raw`[^\s\p{Pe}\p{Pf}.,:;!?…"'*|<—` + "`]",
  // The front of `1.5`, `0:30` and `1,000`.
  String.raw`[.:]\d|,\d{3}`,
  // A word after a space or one line break, in emphasis or not, unless it is
  // `and`, `or` with a number, a code fence or the next item of a numbered list.
  String.raw`(?=\s)[^\S\n]*\n?[^\S\n]*` +
    "(?!```)[*_`]*(?!or[*_`]*\\s+[*_`]*" +
    String.raw`\d|and\b|\d+\. )[\p{L}\p{N}]`,
].join("|")})`

// After a list that is whole, a number behind a comma is a step only if no count
// can be read there. Another one makes the list an open one again.
const AFTER_WHOLE = `(?:, ${STEP_OR_RANGE}(?!${COUNTS})(?:, ${STEP_OR_RANGE})*)?`

/**
 * The numbered steps a prompt names: `step 3`, `steps 1 to 3`, `steps 1 and 4`.
 *
 * A list joined by commas is open until its `and`, so every number in it is a
 * step: `steps 1, 2, 4 run` is 1, 2 and 4. A range alone and a list with its
 * `and` are whole, so a number behind a comma after one is a step only where the
 * list goes on or ends right after it: `steps 1 to 3, 30 seconds later` is 1, 2
 * and 3, and so is `steps 1 to 3, 5 run`. A count is still read in an open list,
 * on either side of `and`, before `or` and another number, before a punctuation
 * mark and before a symbol after a space. `or` ends a list, so `steps 1, 2 or 3`
 * is 1 and 2.
 */
export function stepRefs(text: string): Array<StepRef> {
  const list =
    `(?:${RANGE}${AFTER_WHOLE}|\\d+(?:, ${STEP_OR_RANGE})*)` +
    `(?:,? and ${STEP_OR_RANGE}${AFTER_WHOLE})*`
  const refs = new RegExp(
    String.raw`\b(?:Stage (\d+(?:[a-z]\d*)?) )?(?:[Ss]tep (\d+)|[Ss]teps (${list}))\b`,
    "gu"
  )
  return [...text.matchAll(refs)].map((m) => ({
    text: m[0],
    at: m.index,
    ...(m[1] === undefined ? {} : { stage: m[1] }),
    steps: (m[2] ?? m[3] ?? "").split(/, and | and |, /).flatMap((part) => {
      const [from = NaN, to = from] = part.split(/ to |-/).map(Number)
      if (!(from <= to)) throw new Error(`${m[0]} runs backwards`)
      return Array.from({ length: to - from + 1 }, (_, i) => from + i)
    }),
  }))
}

/**
 * The top-level numbered steps of a section, by number. A step runs to the next
 * one. The last runs to the first blank line with unindented text after it, or
 * to the end of the text given, so a paragraph below the list is not part of it.
 * A section whose lists repeat a number throws, since a reference to it could
 * mean either.
 */
export function numberedSteps(text: string): Map<number, string> {
  const steps = new Map<number, string>()
  for (const [step] of text.matchAll(
    /^\d+\. (?:[\s\S]*?(?=^\d+\. )|[\s\S]*?(?:\n\s*\n(?=\S)|(?![\s\S])))/gm
  )) {
    const n = parseInt(step, 10)
    if (steps.has(n)) throw new Error(`the section numbers step ${n} twice`)
    steps.set(n, step)
  }
  return steps
}
