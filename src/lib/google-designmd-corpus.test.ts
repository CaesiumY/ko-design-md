import fs from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"
import { lint } from "@google/design.md/linter"
import { KNOWN_SPEC_LIMITATIONS } from "./spec-limitations"

// Corpus gate: every committed catalog entry, linted AS COMMITTED by the
// OFFICIAL spec linter. The file is what `/services/{slug}/DESIGN.md` serves,
// with no adapter reshaping it, so a regression here is a regression in what
// standard tooling reads, whether it fetches the route or the raw file.

const SERVICES_DIR = path.resolve(process.cwd(), "services")

// Empty, and that is the point: every entry publishes a type scale. A ladder
// drawn as vector outline (a PDF page with no embedded font) reads as blank to
// text extraction; render the page before concluding a publisher has none.
//
// There is no exemption for a missing type scale. `validate:draft` — and
// `validate:catalog`, which runs it over services/ — blocks one outright, so a
// row here can never go green and the map stays dormant. A publisher that
// genuinely ships no type scale is a reason to change that check, not a row.
const NO_TYPE_SCALE: Record<string, string> = {}

/**
 * Components each entry publishes in the spec's `components:` map. Every other
 * token count here is only asserted non-zero; this one is exact, because a
 * component map that failed to resolve reads as 0 and a new one appearing on an
 * entry nobody meant to touch should be a deliberate edit too.
 *
 * The body spec fences stay as `text`. Every entry that carries the map owes a
 * row here.
 */
const COMPONENT_COUNTS: Record<string, number> = {
  banksalad: 16,
  chzzk: 12,
  kbstar: 35,
  korail: 87,
  laftel: 11,
  ridi: 11,
  // The `@teamsparta/stack-tokens` component tokens, one row per state, beside
  // the bundle components.
  teamsparta: 43,
}

const docs = fs
  .readdirSync(SERVICES_DIR)
  .filter((f) => f.endsWith(".md"))
  .sort()
  .map((fileName) => ({
    slug: fileName.replace(/\.md$/, ""),
    raw: fs.readFileSync(path.join(SERVICES_DIR, fileName), "utf-8"),
  }))

const reports = new Map(docs.map((d) => [d.slug, lint(d.raw)]))
function reportOf(slug: string): ReturnType<typeof lint> {
  const report = reports.get(slug)
  if (!report) throw new Error(`missing entry: ${slug}`)
  return report
}
function rulesOf(slug: string): Array<string> {
  return reportOf(slug).findings.map((f) => String(f.rule ?? "model"))
}

describe("catalog md, linted as the standard DESIGN.md", () => {
  it("has entries to check", () => {
    expect(docs.length).toBeGreaterThan(0)
  })

  // Asserted on token COUNTS, not on `summary.errors` — and do not "simplify" it
  // to the latter. The linter returns its parse and duplicate-section failures as
  // `recoverable`, so a document it resolved NOTHING from still reports
  // `errors: 0`. `wanted` was the standing proof until its `## Components`
  // fences were nested: the linter merges frontmatter and every body yaml fence
  // into ONE namespace, so seven key names shared across twelve fences read as
  // duplicate schema sections and zeroed the document at `errors: 0`.
  it.each(docs.map((d) => d.slug))(
    "%s resolves its tokens straight from the file",
    (slug) => {
      const ds = reportOf(slug).designSystem
      expect(ds.colors.size, `${slug} colors`).toBeGreaterThan(0)
      if (slug in NO_TYPE_SCALE) {
        // Pinned in BOTH directions: if this entry starts publishing a ladder,
        // the reason above is stale and the exception should be deleted.
        expect(ds.typography.size, `${slug} — ${NO_TYPE_SCALE[slug]}`).toBe(0)
      } else {
        expect(ds.typography.size, `${slug} typography`).toBeGreaterThan(0)
      }
      expect(ds.components.size, `${slug} components`).toBe(
        COMPONENT_COUNTS[slug] ?? 0
      )
    }
  )

  it.each(docs.map((d) => d.slug))(
    "%s raises only the spec limitations we have recorded",
    (slug) => {
      expect(reportOf(slug).summary.errors, `${slug} errors`).toBe(
        KNOWN_SPEC_LIMITATIONS[slug] ?? 0
      )
    }
  )

  it("reads no body fence as schema", () => {
    // The linter reads every body yaml fence as top-level schema keys, which
    // shows up as exactly these two rules. `body-yaml-fence` blocks the shape
    // upstream; this pins what the linter itself sees.
    for (const { slug } of docs) {
      const rules = rulesOf(slug)
      expect(rules, slug).not.toContain("unknown-key")
      expect(rules, slug).not.toContain("token-like-ignored")
    }
  })

  it("keeps every entry's heading order acceptable to the spec", () => {
    // Collected across the catalog before asserting: a linter release that gives a
    // heading its own place can put several entries out of order at once, and
    // stopping at the first would name only that one.
    const outOfOrder = docs.flatMap(({ slug }) =>
      reportOf(slug)
        .findings.filter((f) => f.rule === "section-order")
        .map((f) => `${slug}: ${f.message}`)
    )
    expect(outOfOrder).toEqual([])
  })

  it("still gets `section-order` from the linter for swapped sections", () => {
    // The check above looks for the rule by name, so a linter that renamed it
    // would leave that check green with nothing in it.
    const swapped = "---\nname: Swapped\n---\n\n## Components\n\n## Colors\n"
    expect(lint(swapped).findings.map((f) => f.rule)).toContain("section-order")
  })

  it("records which entries still lack a token literally named `primary`", () => {
    // Not a defect: the catalog names tokens as the brand publishes them
    // (`blue-500`, `grey-900`). The spec warns because an agent then has to
    // infer the key colour. Pinning the set makes any change deliberate —
    // adding `primary` to an entry is a semantic claim about that brand and
    // should be made on evidence, not by a passing edit.
    const missing = docs
      .filter(({ slug }) => rulesOf(slug).includes("missing-primary"))
      .map((d) => d.slug)
    expect(missing).toEqual([
      "banksalad",
      "bezier",
      "chzzk",
      "gmarket",
      "gs-retail",
      "kbstar",
      "laftel",
      "lg-electronics",
      "seed-design",
      "zigbang",
    ])
  })
})
