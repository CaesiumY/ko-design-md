/** Each line with where it starts and whether it is prose, outside code fences. */
function markdownLines(
  text: string
): Array<{ at: number; line: string; prose: boolean }> {
  let fence: string | undefined
  let at = 0
  return text.split("\n").map((line) => {
    const start = at
    at += line.length + 1
    const mark = /^\s*(`{3,}(?!.*`)|~{3,})\s*(.*)$/.exec(line)
    if (fence === undefined) {
      fence = mark?.[1]
      return { at: start, line, prose: fence === undefined }
    }
    // A fence closes on its own character, at least as long, with nothing after.
    if (mark?.[1]?.startsWith(fence) && mark[2] === "") fence = undefined
    return { at: start, line, prose: false }
  })
}

/**
 * The text of a markdown document from `heading` to the next heading of the
 * same or a higher level, or to the end. `heading` starts a heading line as
 * written, up to the end of a word: `## Stage 8 —` finds the full heading, and
 * `### 9a` does not find `### 9a2.`. Lines inside a code fence are not
 * headings. A heading the document does not have throws.
 */
export function markdownSection(text: string, heading: string): string {
  const level = /^(#{1,6}) \S/.exec(heading)?.[1]?.length
  if (level === undefined) throw new Error(`"${heading}" is not a heading`)
  const headings = markdownLines(text).filter(
    ({ line, prose }) => prose && /^#{1,6} /.test(line)
  )
  const cutsWord = (line: string): boolean =>
    /^[\p{L}\p{N}]{2}/u.test(heading.slice(-1) + line.slice(heading.length))
  const from = headings.findIndex(
    ({ line }) => line.startsWith(heading) && !cutsWord(line)
  )
  const start = headings[from]
  if (start === undefined) throw new Error(`${heading} must exist`)
  const next = headings
    .slice(from + 1)
    .find(({ line }) => line.search(/[^#]/) <= level)
  return text.slice(start.at, next === undefined ? undefined : next.at - 1)
}
