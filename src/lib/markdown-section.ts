/**
 * The text of a markdown document from `heading` to the next heading of the
 * same or a higher level, or to the end. `heading` is matched as written, so a
 * prefix such as `## Stage 8 —` finds the full heading line.
 *
 * It reads lines, not markdown: a `# ` line inside a fenced code block (a shell
 * comment) ends the section, and `heading` matches its first occurrence
 * anywhere, including as the start of a longer heading (`### 9a` finds
 * `### 9a2.` when that comes first). Cut such a section by its neighbours.
 */
export function markdownSection(text: string, heading: string): string {
  const start = text.indexOf(heading)
  if (start === -1) throw new Error(`${heading} must exist`)
  const level = /^#+/.exec(heading)?.[0] ?? "##"
  const next = new RegExp(`\\n#{1,${level.length}} `, "g")
  next.lastIndex = start + heading.length
  const end = next.exec(text)?.index ?? text.length
  return text.slice(start, end)
}
