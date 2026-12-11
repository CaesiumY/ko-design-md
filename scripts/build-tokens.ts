import fs from "node:fs"
import path from "node:path"
import { buildDoc } from "../src/lib/site-frontmatter"
import { extractTokensFromMarkdown } from "../src/lib/token-extractor"
import type { ServiceDoc, ServiceTokens } from "../src/lib/content-types"

// Codegen: write machine-readable token sidecars (`services/{slug}.tokens.json`)
// from each design.md's frontmatter token maps (src/lib/token-extractor.ts).
// The runtime never runs it: it only reads the JSON, the server routes through
// src/lib/content-collection.ts and the detail page through that entry's own
// built file (src/lib/entry-modules-plugin.ts, docs/adr/0018).
//
//   pnpm tokens:build           # write only MISSING sidecars (won't clobber existing ones)
//   pnpm tokens:build toss      # (re)write a single entry by slug
//   pnpm tokens:build --all     # regenerate every sidecar (overwrites)
//   pnpm tokens:check           # CI gate: fail if any sidecar drifted from its md

const cwd = process.cwd()
const SERVICES_DIR = path.resolve(cwd, "services")

function collectDocs(): Array<ServiceDoc> {
  return fs
    .readdirSync(SERVICES_DIR)
    .filter((f) => f.endsWith(".md"))
    .map((fileName) => {
      const raw = fs.readFileSync(path.join(SERVICES_DIR, fileName), "utf-8")
      // Mirror Vite's import.meta.glob path style so deriveSlug() stays consistent.
      return buildDoc(`/services/${fileName}`, raw)
    })
}

// --check: regenerate in memory and diff against what is committed, writing
// nothing. A sidecar is derived from its md, so the two drifting apart means the
// site serves stale tokens — which is exactly what happened to wanted (51 colors
// missing after an md edit skipped regeneration) and teamsparta (a group label
// that no longer existed in the source). Both went unnoticed because nothing in
// CI compared them.
function check(docs: Array<ServiceDoc>): never {
  const stale: Array<string> = []
  const missing: Array<string> = []
  const failed: Array<string> = []

  for (const [doc, tokens] of extractEach(docs, failed)) {
    const slug = doc.frontmatter.slug
    const outPath = path.join(SERVICES_DIR, `${slug}.tokens.json`)
    const expected = JSON.stringify(tokens, null, 2) + "\n"
    if (!fs.existsSync(outPath)) {
      missing.push(slug)
      continue
    }
    if (fs.readFileSync(outPath, "utf-8") !== expected) stale.push(slug)
  }

  if (missing.length === 0 && stale.length === 0 && failed.length === 0) {
    console.log(`[tokens] ${docs.length} sidecar(s) in sync with services/*.md`)
    process.exit(0)
  }
  for (const slug of missing) {
    console.error(`  ✗ ${slug}.tokens.json is missing`)
  }
  for (const slug of stale) {
    console.error(
      `  ✗ ${slug}.tokens.json differs from what ${slug}.md produces`
    )
  }
  if (failed.length > 0) {
    console.error(
      `\n[tokens] ${failed.length} md(s) cannot be read — fix the row named above in each first.`
    )
  }
  if (missing.length + stale.length > 0) {
    console.error(
      `\n[tokens] ${missing.length + stale.length} sidecar(s) out of sync — ` +
        `run \`pnpm tokens:build ${[...missing, ...stale].join(" ")}\` and commit the result.`
    )
  }
  process.exit(1)
}

// A `colors:` reference row that ends nowhere makes the extractor throw. Each
// entry is tried on its own, so one bad row names its slug and the rest of the
// catalogue is still checked or written, instead of the run stopping halfway on
// an unattributed stack trace.
function extractEach(
  docs: Array<ServiceDoc>,
  failed: Array<string>
): Array<[ServiceDoc, ServiceTokens]> {
  return docs.flatMap((doc): Array<[ServiceDoc, ServiceTokens]> => {
    try {
      return [[doc, extractTokensFromMarkdown(doc.raw)]]
    } catch (e) {
      const slug = doc.frontmatter.slug
      failed.push(slug)
      console.error(
        `  ✗ ${slug}.md: ${e instanceof Error ? e.message : String(e)}`
      )
      return []
    }
  })
}

function main() {
  const args = process.argv.slice(2)
  const force = args.includes("--all") || args.includes("--force")
  const checkOnly = args.includes("--check")
  // ALL positional args, not just the first: `check()` below tells you to run
  // `pnpm tokens:build <slug> <slug> …` when several sidecars drift, and taking
  // only the first would regenerate one and leave the rest stale without a word
  // — the very silence this gate exists to break.
  const slugArgs = args.filter((a) => !a.startsWith("--"))

  let docs = collectDocs()
  if (slugArgs.length > 0) {
    const known = new Set(docs.map((d) => d.frontmatter.slug))
    const unknown = slugArgs.filter((s) => !known.has(s))
    if (unknown.length > 0) {
      console.error(
        `[tokens] No catalog entry with slug ${unknown.map((s) => `"${s}"`).join(", ")}`
      )
      process.exit(1)
    }
    docs = docs.filter((d) => slugArgs.includes(d.frontmatter.slug))
  }

  if (checkOnly) check(docs)

  console.log(`[tokens] Drafting sidecars → services/`)
  let written = 0
  let skipped = 0
  const failed: Array<string> = []
  // A bulk no-arg run only fills in MISSING sidecars — it never clobbers a
  // reviewed/committed one. Pass a slug or --all to deliberately regenerate.
  const wanted = docs.filter((doc) => {
    const outPath = path.join(
      SERVICES_DIR,
      `${doc.frontmatter.slug}.tokens.json`
    )
    if (!force && slugArgs.length === 0 && fs.existsSync(outPath)) {
      skipped++
      return false
    }
    return true
  })
  for (const [doc, tokens] of extractEach(wanted, failed)) {
    const slug = doc.frontmatter.slug
    const outPath = path.join(SERVICES_DIR, `${slug}.tokens.json`)
    fs.writeFileSync(outPath, JSON.stringify(tokens, null, 2) + "\n")
    written++
    const elevationCount = tokens.elevation?.length ?? 0
    console.log(
      `  ✓ ${`${slug}.tokens.json`.padEnd(26)} ` +
        `${tokens.colors.length}c ${tokens.typography.length}t ` +
        `${tokens.spacing.length}s ${tokens.radius.length}r` +
        (elevationCount > 0 ? ` ${elevationCount}e` : "")
    )
  }
  const tail =
    skipped > 0
      ? ` (${skipped} existing skipped — use --all to regenerate)`
      : ""
  console.log(
    `[tokens] Wrote ${written}${tail}. Review drafts before committing.`
  )
  if (failed.length > 0) {
    console.error(
      `[tokens] ${failed.length} not written — fix the row named above in ${failed.map((s) => `${s}.md`).join(", ")}.`
    )
    process.exit(1)
  }
}

main()
