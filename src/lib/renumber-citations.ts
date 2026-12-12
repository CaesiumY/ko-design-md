// Renumbers a design.md's `## References` after removing some entries, shifting
// every body `[src:N]` to match. Manual renumbering across many files reliably
// produces mis-citations, so the label-only migration builds on this.
//
// Removed refs that are still cited are REPORTED (`unresolvedRemovedCitations`),
// not dropped: the caller must clear those citations first so no claim points at
// a deleted reference. Reuses parseReferences() so this and the validator read
// the References block the same way.
//
// Assumes `## References` is the LAST section (stitch-format.md). Lines after it
// are NOT preserved.

import { parseReferences } from "./source-citations"

export type RenumberResult = {
  body: string
  mapping: ReadonlyArray<{ from: number; to: number }>
  unresolvedRemovedCitations: ReadonlyArray<number>
}

export function renumberReferences(
  body: string,
  removeRefs: ReadonlyArray<number>,
  opts: { unlink?: boolean } = {}
): RenumberResult {
  const removeSet = new Set(removeRefs)
  const refs = parseReferences(body)
  const keep = refs.filter((r) => !removeSet.has(r.num))
  const mapping = keep.map((r, i) => ({ from: r.num, to: i + 1 }))
  const fromTo = new Map(mapping.map((m) => [m.from, m.to]))
  const unresolved = new Set<number>()
  // shift() only sees KEPT refs, so the `?? n` is a defensive no-op.
  const shift = (n: number): number => fromTo.get(n) ?? n

  // Default mode: shift kept citations, report removed-but-still-cited ones.
  const shiftCites = (text: string): string =>
    text.replace(/\[src:(\d+)\]/g, (match, digits) => {
      const n = Number(digits)
      if (removeSet.has(n)) {
        unresolved.add(n)
        return match // leave it; caller must clear it first
      }
      return `[src:${shift(n)}]`
    })

  // unlink mode: a group left empty takes its leading whitespace with it.
  const citeNum = (c: string): number => Number(c.replace(/\D/g, ""))
  const unlinkCites = (text: string): string =>
    text.replace(/(\s*)((?:\[src:\d+\])+)/g, (_m, ws: string, grp: string) => {
      const kept = (grp.match(/\[src:\d+\]/g) ?? []).filter(
        (c) => !removeSet.has(citeNum(c))
      )
      if (kept.length === 0) return ""
      return ws + kept.map((c) => `[src:${shift(citeNum(c))}]`).join("")
    })

  const transform = opts.unlink ? unlinkCites : shiftCites

  const lines = body.split(/\r?\n/)
  const refStart = lines.findIndex((l) => /^##\s+References\s*$/.test(l.trim()))

  const result = (newBody: string): RenumberResult => ({
    body: newBody,
    mapping,
    unresolvedRemovedCitations: [...unresolved].sort((a, b) => a - b),
  })

  if (refStart === -1) return result(transform(body))

  const head = lines.slice(0, refStart).map(transform)
  const newRefLines = keep.map((r, i) => `${i + 1}. ${r.text}`)
  return result([...head, "## References", "", ...newRefLines, ""].join("\n"))
}
