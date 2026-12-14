// Where an entry's frontmatter block ends and its body begins — the fences
// only, never the block's contents. Kept apart from the reader
// (`frontmatter.ts`) because the site needs the body in the browser bundle,
// where the YAML library must not go (docs/adr/0011). No imports, on purpose.
/**
 * The frontmatter block and the body that follows it, or null when the document
 * has no frontmatter.
 *
 * The one definition every reader shares, so an odd file — a leading BOM, say —
 * splits the same way everywhere instead of switching one check off.
 *
 * The boundary is the FIRST standalone `---`, which is also where YAML itself
 * ends the document — a column-0 `---` closes even an open block scalar, so a
 * long prose value cannot smuggle one past this.
 */
export function splitFrontmatter(
  raw: string
): { frontmatter: string; body: string } | null {
  const source = raw.charCodeAt(0) === 0xfeff ? raw.slice(1) : raw
  const m = source.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/)
  if (!m) return null
  const [, frontmatter, body] = m
  // Both groups always take part in a match; this only narrows the type.
  if (frontmatter === undefined || body === undefined) {
    throw new Error("the fence pattern matched without its two groups")
  }
  return { frontmatter, body }
}
