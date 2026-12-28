// Audits source-citation integrity in a catalog design.md.
//
// The contract (see .claude/skills/design-md/references/{stitch-format,rubric-design}.md):
//   - `## References` is the entry's one list of sources
//     (docs/adr/0004-public-sources-listed-once.md).
//   - `[src:N]`, in the body or the frontmatter, cites the Nth entry of
//     `## References`.
//   - Every entry must be an externally-accessible public URL — label-only /
//     ephemeral placeholder entries are NOT allowed (`non-public-reference`),
//     and no URL may be an ephemeral handoff link or a cache/relative/file
//     path (`forbidden-url`).
//
// This module is a pure function so both the Node CI script
// (scripts/validate-sources.ts) and vitest can reuse it without depending on
// Vite's import.meta.glob.
import { AUDIT_NOTE } from "./audit-note"
import { defined } from "./defined"

export type CitationSeverity = "block" | "warn"

export type CitationIssue = {
  severity: CitationSeverity
  rule: string
  message: string
}

// Links that must never appear in `## References`. Ephemeral handoff bundles
// and local cache paths 404 for readers; relative/file URLs stop being
// meaningful once the design.md is copied outside the site. A handoff link is
// an `https://` URL, so `non-public-reference` alone would let it through.
const FORBIDDEN_PATTERNS: ReadonlyArray<{
  test: (url: string) => boolean
  label: string
}> = [
  {
    // Host names are case-insensitive, so the pattern is too.
    test: (u) => /api\.anthropic\.com\/v1\/design\/h\//i.test(u),
    label: "ephemeral Claude Design handoff link",
  },
  {
    test: (u) => u.includes(".claude/cache/"),
    label: "local .claude/cache path",
  },
  { test: (u) => u.startsWith("/"), label: "site-relative path" },
  { test: (u) => u.startsWith("file://"), label: "local file URL" },
]

// Inline citation `[src:N]` with an integer N. Screenshot refs like
// `[src:screenshot:home.png]` carry no integer and are intentionally excluded.
const CITATION_RE = /\[src:(\d+)\]/g

function extractCitations(body: string): Set<number> {
  const found = new Set<number>()
  for (const m of body.matchAll(CITATION_RE)) {
    found.add(Number(m[1]))
  }
  return found
}

function isReferencesHeading(line: string): boolean {
  return /^##\s+References\s*$/.test(line.trim())
}

// The citations inside the body's audit notes, and those that back a claim
// outside them. A `[src:N]` in a References entry's description only points at
// another source, so it is in neither set. A note runs to the end of its
// blockquote; a line right below it with no `>` reads as outside the note.
function splitByAuditNote(body: string): {
  inNotes: Set<number>
  outside: Set<number>
} {
  const notes: Array<string> = []
  const rest: Array<string> = []
  let inNote = false
  let inReferences = false
  for (const line of body.split(/\r?\n/)) {
    if (/^#{2,}\s+/.test(line.trim())) inReferences = isReferencesHeading(line)
    inNote = AUDIT_NOTE.test(line) || (inNote && line.startsWith(">"))
    if (inNote) notes.push(line)
    else if (!inReferences) rest.push(line)
  }
  return {
    inNotes: extractCitations(notes.join("\n")),
    outside: extractCitations(rest.join("\n")),
  }
}

type Reference = { num: number; text: string }

// Parse the `## References` block: numbered `N. ...` lines until the next `##`.
export function parseReferences(body: string): Array<Reference> {
  const lines = body.split(/\r?\n/)
  const start = lines.findIndex(isReferencesHeading)
  if (start === -1) return []
  const refs: Array<Reference> = []
  for (let i = start + 1; i < lines.length; i++) {
    const trimmed = defined(lines[i], `body line ${i}`).trim()
    if (/^#{2,}\s+/.test(trimmed)) break // stop at the next section (## or deeper)
    const m = trimmed.match(/^(\d+)\.\s+(.*)$/)
    if (m) {
      refs.push({
        num: Number(defined(m[1], "a reference number")),
        text: defined(m[2], "a reference's text").trim(),
      })
    }
  }
  return refs
}

// Link-bearing syntax of any kind: `[text](dest)`, `<scheme:dest>`, or a raw
// HTML attribute that carries a destination (`<a href=…>`, `<img src=…>`).
// The autolink half requires a scheme so a stray tag such as `</content>` is
// not mistaken for a link.
const MARKDOWN_LINK =
  /\]\(|<[a-z][a-z0-9+.-]*:[^>\s]*>|\b(?:href|src|srcset)\s*=/i
// Punctuation a path can hide behind: `(/logos/x.png)`, `"file:///x"`. The
// leading class keeps `/` and `.` because the forbidden forms start with them.
const WRAPPER_PUNCTUATION = /^[^\w./]+|[^\w/]+$/g
const HTML_TAG = /^<\/?[a-z][\w-]*\/?>$/i

// The lines of `## References` that the parser above never turns into a
// reference, and that still matter:
//   - `unnumbered`: a URL, link, or forbidden path with no `N.` prefix. The
//     parser skips it, so a source whose number was dropped would vanish from
//     every check below and still be published. With References as the only
//     list, nothing else catches it.
//   - `subheadings`: an H3 or deeper. The parser (and the draft validator's
//     References scope) end the section there, but Markdown keeps what follows
//     inside the H2 — so anything under it is published and never audited.
//     Rejecting the heading keeps that one boundary instead of moving it.
function referencesLeftovers(body: string): {
  unnumbered: Array<string>
  subheadings: Array<string>
} {
  const out = {
    unnumbered: [] as Array<string>,
    subheadings: [] as Array<string>,
  }
  const lines = body.split(/\r?\n/)
  const start = lines.findIndex(isReferencesHeading)
  if (start === -1) return out
  let inSub = false
  for (let i = start + 1; i < lines.length; i++) {
    const trimmed = defined(lines[i], `body line ${i}`).trim()
    if (/^#{1,2}\s+/.test(trimmed)) break
    if (/^#{3,}\s+/.test(trimmed)) {
      out.subheadings.push(trimmed)
      inSub = true
      continue
    }
    // Numbered lines under a subheading are hidden from the parser too.
    if (inSub || !/^\d+\.\s+/.test(trimmed)) {
      if (isUnnumberedSourceLine(trimmed)) out.unnumbered.push(trimmed)
    }
  }
  return out
}

// Not only http(s): a `file://`, cache or site-relative path that lost its
// number would otherwise skip `forbidden-url` as well. Every token is tested
// rather than "the first after a list marker": any prefix at all (`-`, `+`, …)
// hides a first token. URL schemes are case-insensitive, so `HTTPS://` counts.
function isUnnumberedSourceLine(trimmed: string): boolean {
  return (
    /https?:\/\//i.test(trimmed) ||
    // Markdown link / autolink syntax is a link whatever it points at; a
    // numberless one cannot be cited, so it never belongs here either.
    MARKDOWN_LINK.test(trimmed) ||
    trimmed
      .split(/\s+/)
      // A bare HTML tag is not a path, even though stripping `<`/`>` from
      // `</content>` would leave something that starts with `/`.
      .filter((token) => !HTML_TAG.test(token))
      .map((token) => token.replace(WRAPPER_PUNCTUATION, ""))
      .some((token) => FORBIDDEN_PATTERNS.some((p) => p.test(token)))
  )
}

function isPublicUrlRef(text: string): boolean {
  return /^https?:\/\//.test(text)
}

// The URL is the first whitespace-delimited token of a reference line
// (`https://x — 설명` → `https://x`).
function refUrl(text: string): string {
  return defined(text.split(/\s+/)[0], "a reference's first token")
}

/** `frontmatter` is the raw block, read only for the citations written in it. */
export function auditSourceCitations(
  slug: string,
  body: string,
  frontmatter: string
): Array<CitationIssue> {
  const issues: Array<CitationIssue> = []
  const refs = parseReferences(body)
  const R = refs.length

  // An entry must name at least one public source. With References as the only
  // list, an entry with none would otherwise pass every numbering and range check.
  if (!refs.some((r) => isPublicUrlRef(r.text))) {
    issues.push({
      severity: "block",
      rule: "empty-references",
      message: `[${slug}] ## References lists no public URL — every entry must name the public sources its claims cite.`,
    })
  }

  // References numbered contiguously 1..R.
  if (!refs.every((r, idx) => r.num === idx + 1)) {
    issues.push({
      severity: "block",
      rule: "references-numbering",
      message: `[${slug}] ## References must be numbered 1..${R} with no gaps or duplicates; got [${refs
        .map((r) => r.num)
        .join(", ")}].`,
    })
  }

  const leftovers = referencesLeftovers(body)
  for (const line of leftovers.unnumbered) {
    const preview = line.length > 60 ? `${line.slice(0, 60)}…` : line
    issues.push({
      severity: "block",
      rule: "unnumbered-reference",
      message: `[${slug}] ## References has a source line the reference list does not include ("${preview}") — no \`N.\` number, or it sits under a subheading. It is invisible to [src:N] and to every other check. Number it in the main list or remove it.`,
    })
  }
  for (const heading of leftovers.subheadings) {
    issues.push({
      severity: "block",
      rule: "references-subheading",
      message: `[${slug}] ## References contains the subheading "${heading}" — the list ends there for every check, but the lines below it are still published. Keep References one flat numbered list.`,
    })
  }

  // Every citation in range 1..R.
  const bodyCites = extractCitations(body)
  const frontmatterCites = extractCitations(frontmatter)
  const cited = new Set([...bodyCites, ...frontmatterCites])
  for (const n of [...cited].sort((a, b) => a - b)) {
    if (n < 1 || n > R) {
      const where = [
        ...(bodyCites.has(n) ? ["the body"] : []),
        ...(frontmatterCites.has(n) ? ["the frontmatter"] : []),
      ].join(" and ")
      issues.push({
        severity: "block",
        rule: "citation-range",
        message: `[${slug}] [src:${n}] in ${where} is out of range: ## References has ${R} entries (valid range 1..${R}). Correct the number, or add its source to ## References.`,
      })
    }
  }

  // Every reference must be an externally-accessible public URL — no label-only
  // ephemeral entries (Claude Design handoff bundles, .claude/cache paths, etc.)
  // that catalog readers cannot open.
  for (const r of refs) {
    if (!isPublicUrlRef(r.text)) {
      const preview = r.text.length > 40 ? `${r.text.slice(0, 40)}…` : r.text
      issues.push({
        severity: "block",
        rule: "non-public-reference",
        message: `[${slug}] ## References #${r.num} ("${preview}") is not a public URL; every source must be an externally-accessible link.`,
      })
    }
  }

  // No ephemeral/cache/relative/file links. Checked on every reference's first
  // token, public-looking or not, so an `https://` handoff link is caught too.
  for (const r of refs) {
    const url = refUrl(r.text)
    const hit = FORBIDDEN_PATTERNS.find((p) => p.test(url))
    if (hit) {
      issues.push({
        severity: "block",
        rule: "forbidden-url",
        message: `[${slug}] ## References #${r.num} is a ${hit.label}: "${url}". Remove it — only externally-accessible public URLs are allowed in ## References.`,
      })
    }
  }

  // Warn: a reference index cited nowhere, or cited only where the next
  // re-audit overwrites it.
  const { inNotes, outside } = splitByAuditNote(body)
  for (let n = 1; n <= R; n++) {
    if (frontmatterCites.has(n) || outside.has(n)) continue
    if (inNotes.has(n)) {
      issues.push({
        severity: "warn",
        rule: "audit-note-only-source",
        message: `[${slug}] [src:${n}] is cited only inside an audit note, which the next re-audit overwrites. State the fact it backs in one sentence of the section body or in a token row's trailing comment, and cite it there.`,
      })
    } else if (!bodyCites.has(n)) {
      issues.push({
        severity: "warn",
        rule: "unused-source",
        message: `[${slug}] reference #${n} is never cited as [src:${n}] in the body or the frontmatter.`,
      })
    }
  }

  // Warn: a URL listed more than once in References.
  const seen = new Set<string>()
  for (const r of refs) {
    if (!isPublicUrlRef(r.text)) continue
    const url = refUrl(r.text)
    if (seen.has(url)) {
      issues.push({
        severity: "warn",
        rule: "duplicate-source-url",
        message: `[${slug}] ## References lists "${url}" more than once.`,
      })
    }
    seen.add(url)
  }

  return issues
}
