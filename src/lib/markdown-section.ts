/** Each line with where it starts and whether it is prose, outside code fences. */
export function markdownLines(
  text: string
): Array<{ at: number; line: string; prose: boolean }> {
  let fence: string | undefined
  let at = 0
  return text.split("\n").map((line) => {
    const start = at
    at += line.length + 1
    const mark = /^\s*(`{3,}(?!.*`)|~{3,})\s*(.*)$/.exec(line.trimEnd())
    if (fence === undefined) {
      fence = mark?.[1]
      return { at: start, line, prose: fence === undefined }
    }
    // A fence closes on its own character, at least as long, with nothing after.
    if (mark?.[1]?.startsWith(fence) && mark[2] === "") fence = undefined
    return { at: start, line, prose: false }
  })
}

interface Heading {
  at: number
  level: number
  line: string
}

/** The document's headings from the one `heading` names; empty without it. */
function headingsFrom(text: string, heading: string): Array<Heading> {
  if (!/^#{1,6} \S/.test(heading))
    throw new Error(`"${heading}" is not a heading`)
  const headings = markdownLines(text).flatMap(({ at, line, prose }) => {
    const level = /^(#{1,6}) /.exec(line)?.[1]?.length
    return prose && level !== undefined ? [{ at, level, line }] : []
  })
  const cutsWord = (line: string): boolean =>
    /^[\p{L}\p{N}]{2}/u.test(heading.slice(-1) + line.slice(heading.length))
  const from = headings.findIndex(
    ({ line }) => line.startsWith(heading) && !cutsWord(line)
  )
  return from === -1 ? [] : headings.slice(from)
}

function cut(
  text: string,
  heading: string,
  ends: (next: Heading, own: Heading) => boolean
): string {
  const [own, ...later] = headingsFrom(text, heading)
  if (own === undefined) throw new Error(`${heading} must exist`)
  const next = later.find((h) => ends(h, own))
  return text.slice(own.at, next === undefined ? undefined : next.at - 1)
}

/**
 * The text of a markdown document from `heading` to the next heading of the
 * same or a higher level, or to the end. `heading` starts a heading line as
 * written, up to the end of a word: `## Stage 8 —` finds the full heading, and
 * `### 9a` does not find `### 9a2.`. Lines inside a code fence are not
 * headings. A heading the document does not have throws.
 */
export function markdownSection(text: string, heading: string): string {
  return cut(text, heading, (next, own) => next.level <= own.level)
}

/** The same section up to its first subsection. */
export function markdownIntro(text: string, heading: string): string {
  return cut(text, heading, () => true)
}

/** Whether `markdownSection` would find `heading`. */
export function hasHeading(text: string, heading: string): boolean {
  return headingsFrom(text, heading).length > 0
}
