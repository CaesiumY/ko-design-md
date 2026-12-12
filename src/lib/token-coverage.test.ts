import fs from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"
import { auditOklch } from "./oklch-audit"
import { readDefinitions, readReferenceRows } from "./oklch-drift"
import { findFontSrcs } from "./preview-validator"

// Coverage ratchets for the token gates.
//
// WHY THIS FILE EXISTS. Every gate that reads design tokens does so with a
// regex, and every one of them fails the same way: it matches nothing and
// reports success. `audit:oklch` prints "0 token(s) mismatched" whether it
// compared 918 definitions or zero. The drift gate is the same. So is the spec
// linter, which swallows an unresolvable token reference without a finding.
// Four gates, four green exits, nothing checked.
//
// That is not hypothetical. Moving tokens into YAML frontmatter — the migration
// this file was written to protect — breaks both regexes at once if the emitter
// quotes values or the reader keeps its column-0 anchor. Measured on a synthetic
// migrated line: quoting dropped the audit's line count from 1 to 0 and
// `readDefinitions` from 1 to 0; indenting alone still dropped `readDefinitions`.
// Both gates then passed. Both now read rows through `readFrontmatter`
// (docs/adr/0011), where quoting and indentation no longer change what is
// read — but a reader can still stop matching, and this table is what notices.
//
// `oklch-drift-corpus.test.ts` already carries this idea for one gate (its
// MATCH_FLOOR exists because "a regex that silently stops matching" must fail
// loudly). These assertions extend it to the rest.
//
// WHEN A NUMBER MOVES, DO NOT EDIT IT TO MATCH. Find out what stopped being
// seen first. A number that legitimately changes — a new catalog entry, a token
// added — moves UP; a number that drops is the failure this file exists to
// catch.
//
// PER ENTRY, NOT A CATALOG TOTAL (issue #324). Two exact totals used to live
// here, and every catalog PR had to rewrite the same two lines for its own
// base — so of two PRs open at once, whichever merged second failed, and its
// author then re-counted the whole catalog to get green. That re-count is
// where a drop elsewhere hides: the number that lands is "what makes the test
// pass", not "what this entry contributed". A row per entry means a PR touches
// only its own row, and the diff of that row IS the claim.
//
// EXACT IN BOTH DIRECTIONS, unlike `MATCH_FLOOR` next door. A floor is right
// there because more coverage is strictly better; here a number that RISES can
// mean the reader widened. Measured with the real reader, not a regex of this
// file's own: dropping the frontmatter scope in `allDefinitions` moves the
// catalog from 1472 to 1474 — teamsparta 28 → 29 (`input-focus-ring`) and
// wanted 111 → 112 (`fg`), the two body-fence rows the scope exists to
// exclude. A floor passes that. This table does not.

const SERVICES_DIR = path.resolve(process.cwd(), "services")

function catalogFiles(): Array<string> {
  return fs
    .readdirSync(SERVICES_DIR)
    .filter((f) => f.endsWith(".md"))
    .sort()
}

function readAll(): Array<{ slug: string; raw: string }> {
  return catalogFiles().map((f) => ({
    slug: f.replace(/\.md$/, ""),
    raw: fs.readFileSync(path.join(SERVICES_DIR, f), "utf-8"),
  }))
}

interface Coverage {
  /** `name: oklch(…)  # #hex` pairs `audit:oklch` sees (`auditOklch`). */
  annotated: number
  /** The subset it can actually judge: one hex on the line. */
  judged: number
  /** Names `readDefinitions` resolves for the drift gate, self-conflicts dropped. */
  drift: number
  /** Reference rows (`role: "{colors.step}"`) `readReferenceRows` resolves for
   *  the drift gate's role-chain check (#660). Absent means 0. */
  references?: number
  /** How many webfont addresses the entry records under font address keys (a
   *  `fonts:` stack name plus `-src`), as the preview validator reads them.
   *  Absent means 0. A count rather than a
   *  flag, so a reader that saw the first address and dropped the second shows
   *  here. */
  webfonts?: number
}

// One row per entry. Update only the row for the entry your change touches;
// the failure messages below print the measured numbers, and nothing else in
// the repo does.
//
// baemin annotates only the palette taken from www.baemin.com's deployed
// `--ref-color-*` (#663): each step in its light and its `dark-*` block. Its
// 27 handoff-bundle usage colours carry no hex, so drift 199 = annotated
// 172 + 27; `primary` and the `base-*` / `mint-*` role rows (#665) are
// reference rows and count in neither. bezier annotates only the steps taken
// from the beta, stable (`stable-*`) and alpha (`alpha-*`) tiers of
// `@channel.io/bezier-tokens` (#569, #628, #664); the 43 bundle steps stay
// unannotated, so drift 482 = annotated 439 + 43; role rows count in neither.
// toss annotates only the steps whose name maps to
// Toss's published `@toss/tds-colors` (15 light + 15 `dark-*`); its bundle-only
// steps stay unannotated. teamsparta likewise annotates only the 52
// `@teamsparta/stack-tokens` steps its role layer, component tokens and specs
// point at (#659); its 2 bundle-only blues stay unannotated, so drift 54 =
// annotated 52 + 2. `drift: 0` is a different claim and is refused below.
const TOKEN_COVERAGE: Partial<Record<string, Coverage>> = {
  "11st": { annotated: 31, judged: 31, drift: 33, webfonts: 1 },
  baemin: {
    annotated: 172,
    judged: 172,
    drift: 199,
    references: 70,
    webfonts: 6,
  },
  banksalad: {
    annotated: 187,
    judged: 187,
    drift: 187,
    references: 203,
    webfonts: 2,
  },
  bezier: {
    annotated: 439,
    judged: 439,
    drift: 482,
    references: 1004,
    webfonts: 1,
  },
  chzzk: { annotated: 50, judged: 50, drift: 50, webfonts: 1 },
  class101: { annotated: 98, judged: 98, drift: 98 },
  codeit: {
    annotated: 180,
    judged: 173,
    drift: 180,
    references: 16,
    webfonts: 1,
  },
  gmarket: {
    annotated: 75,
    judged: 75,
    drift: 75,
    references: 17,
    webfonts: 3,
  },
  greeting: {
    annotated: 112,
    judged: 112,
    drift: 130,
    references: 51,
    webfonts: 1,
  },
  "gs-retail": { annotated: 23, judged: 23, drift: 23 },
  "gs-shop": {
    annotated: 52,
    judged: 52,
    drift: 52,
    references: 1,
    webfonts: 1,
  },
  kbstar: { annotated: 61, judged: 61, drift: 61 },
  krds: { annotated: 44, judged: 44, drift: 55, references: 1, webfonts: 1 },
  kyobobook: {
    annotated: 26,
    judged: 26,
    drift: 56,
    references: 1,
    webfonts: 1,
  },
  laftel: { annotated: 32, judged: 32, drift: 32 },
  "lg-electronics": { annotated: 67, judged: 67, drift: 67, webfonts: 1 },
  likelion: {
    annotated: 39,
    judged: 39,
    drift: 39,
    references: 51,
    webfonts: 1,
  },
  "line-design-system": {
    annotated: 24,
    judged: 24,
    drift: 24,
    references: 1,
    webfonts: 1,
  },
  nol: { annotated: 37, judged: 37, drift: 39, references: 1, webfonts: 1 },
  remember: { annotated: 76, judged: 76, drift: 76, webfonts: 1 },
  ridi: {
    annotated: 141,
    judged: 141,
    drift: 142,
    references: 240,
    webfonts: 2,
  },
  "samsung-one-ui": { annotated: 7, judged: 7, drift: 7, webfonts: 1 },
  "seed-design": {
    annotated: 229,
    judged: 229,
    drift: 241,
    references: 146,
    webfonts: 1,
  },
  // 39 role literals became reference rows (no `oklch` of their own) and the
  // 20 palette steps they point at were added (#630): 56 − 39 + 20, 59 − 39 + 20.
  socar: { annotated: 37, judged: 37, drift: 40, references: 41, webfonts: 1 },
  teamsparta: { annotated: 52, judged: 52, drift: 54, references: 79 },
  toss: { annotated: 30, judged: 30, drift: 52, references: 2, webfonts: 1 },
  "vapor-ui": {
    annotated: 226,
    judged: 226,
    drift: 226,
    references: 153,
    webfonts: 2,
  },
  wanted: {
    annotated: 29,
    judged: 28,
    drift: 121,
    references: 1,
    webfonts: 1,
  },
  yeogi: { annotated: 51, judged: 51, drift: 73, references: 1, webfonts: 1 },
  zigbang: { annotated: 37, judged: 37, drift: 43, webfonts: 1 },
}
// Column sums when the table was written (2026-09-12): annotated 1136, judged
// 1127, drift 1472. Deliberately not asserted — a total is the shared line
// this table exists to remove.

describe("token gate coverage", () => {
  const docs = readAll()

  // Measured once, through the real readers. Never re-derive these with a
  // regex of this file's own: a hand-written proxy over-counted the scope-drop
  // figure above by one, because it kept a name `readDefinitions` drops as a
  // self-conflict.
  const measured = new Map<string, Coverage>(
    docs.map(({ slug, raw }) => {
      const c = auditOklch(raw, { fix: false })
      const row: Coverage = {
        annotated: c.annotated,
        judged: c.judged,
        drift: readDefinitions(raw).size,
      }
      const references = readReferenceRows(raw).size
      if (references > 0) row.references = references
      const webfonts = findFontSrcs(raw).length
      if (webfonts > 0) row.webfonts = webfonts
      return [slug, row]
    })
  )

  function moved(
    field: "annotated" | "judged" | "drift" | "references" | "webfonts"
  ): Array<string> {
    const out: Array<string> = []
    for (const [slug, m] of measured) {
      const row = TOKEN_COVERAGE[slug]
      if (row === undefined) continue // the accounting test reports it
      if ((m[field] ?? 0) !== (row[field] ?? 0))
        out.push(`${slug} ${field} ${row[field] ?? 0} → ${m[field] ?? 0}`)
    }
    return out
  }

  it("reads the whole catalog", () => {
    // A glob that silently matched nothing would make every assertion below
    // vacuous — the exact failure mode this file guards against, one level up.
    expect(docs.length).toBeGreaterThan(10)
  })

  it("accounts for every entry in the catalog", () => {
    // Both directions. A new entry has to be recorded on purpose; a row that
    // outlives its entry means the table has stopped describing the catalog.
    const unrecorded = [...measured].filter(
      ([slug]) => !(slug in TOKEN_COVERAGE)
    )
    // Print the row itself, not just the name: nothing else in the repo
    // reports these numbers, so a message that only says "record them" leaves
    // no way to obtain them.
    const rows = unrecorded
      .map(
        ([slug, m]) =>
          `  "${slug}": { annotated: ${m.annotated}, judged: ${m.judged}, drift: ${m.drift}${m.references ? `, references: ${m.references}` : ""}${m.webfonts ? `, webfonts: ${m.webfonts}` : ""} },`
      )
      .join("\n")
    expect(
      unrecorded.map(([slug]) => slug),
      `these entries have no row in TOKEN_COVERAGE — paste, then read (a drift of 0 is refused; an annotated of 0 can be right):\n${rows}`
    ).toEqual([])

    const stale = Object.keys(TOKEN_COVERAGE).filter((s) => !measured.has(s))
    expect(
      stale,
      `TOKEN_COVERAGE records entries services/ no longer has: ${stale.join(", ")}. Delete the row in the same change that removes the entry, so the table cannot keep vouching for a file nobody reads.`
    ).toEqual([])
  })

  it("keeps audit:oklch comparing the annotated definitions it can see", () => {
    // `auditOklch` is `pnpm audit:oklch` per entry. `annotated` is every
    // `name: oklch(…)  # #hex` pair; `judged` is the subset it can actually
    // compare (the rest name more than one hex on the line and are skipped).
    const diffs = [...moved("annotated"), ...moved("judged")]
    expect(
      diffs,
      `recorded → measured: ${diffs.join(", ")}. DOWN means OKLCH_ANNOTATED_DEFINITION or OKLCH_DEFINITION stopped seeing lines it used to judge — read oklch-sync.ts before touching this table. UP is legitimate only if THIS change added those definitions; a rise on an entry you did not edit is the pattern widening. Edit only the row for the entry you touched.`
    ).toEqual([])
  })

  it("keeps the drift gate resolving the definitions it compares", () => {
    // `readDefinitions` is what `findPreviewDrift` compares a preview against.
    // It drops names that disagree with themselves, so a row that drops is also
    // how a reintroduced duplicate-value collision shows up.
    const diffs = moved("drift")
    expect(
      diffs,
      `recorded → measured: ${diffs.join(", ")}. DOWN with no token deleted usually means a name now disagrees with itself and readDefinitions dropped it — \`pnpm validate:catalog\` names each one. UP with no token added means the reader is matching outside the frontmatter token maps (measured once at +2: teamsparta 29, wanted 112).`
    ).toEqual([])
  })

  it("keeps the drift gate reading the reference rows it compares", () => {
    // `readReferenceRows` is what `roleChainsForSlug` builds the role-chain
    // comparison from. It reads `{colors.x}` values only; a row it stops
    // reading is a role whose preview wiring nothing checks any more.
    const diffs = moved("references")
    expect(
      diffs,
      `recorded → measured: ${diffs.join(", ")}. DOWN with no reference row deleted means readReferenceRows stopped reading rows — a quoting or YAML change in the frontmatter, or the reader itself. UP is legitimate only if THIS change added reference rows to that entry.`
    ).toEqual([])
  })

  it("keeps every entry contributing definitions to the drift gate", () => {
    // Equivalent to measuring live, because the assertion above pins measured
    // to recorded — and stated here it is refused while the author is typing
    // the row. That equivalence holds only while `drift` stays exact; loosen it
    // to a floor and this has to go back to reading the files.
    const zero = Object.entries(TOKEN_COVERAGE)
      .filter(([, c]) => c?.drift === 0)
      .map(([slug]) => slug)
    expect(
      zero,
      `these entries are recorded as contributing nothing to the drift gate: ${zero.join(", ")}. A 0 here means findPreviewDrift has no md-side name to compare for the whole entry — fix the frontmatter token map instead of recording the zero. (\`annotated: 0\` is a different claim and is allowed.)`
    ).toEqual([])
  })

  it("keeps every webfont source reachable to the preview validator", () => {
    // `findFontSrcs` is how the validator learns which webfont addresses the
    // preview has to load. When it stops matching a key, a preview that never
    // loads the face falls back silently and nothing fails — the gap that
    // shipped on `wanted`, and the one a reader of the first key alone left on
    // every later key.
    //
    // This calls the real function rather than re-testing its regex against the
    // raw file. An earlier version of this assertion did the latter, and would
    // have stayed green through exactly the breakage it was written to catch:
    // moving the webfont line into frontmatter makes the function return null
    // for every entry while a raw-text regex still finds the same matches.
    //
    // Compared through `moved`, not as a literal list. The list was the last
    // line every webfont-bearing entry had to edit — the same shared line the
    // totals were.
    const diffs = moved("webfonts")
    expect(
      diffs,
      `recorded → measured: ${diffs.join(", ")}. DOWN with no font address key deleted means the validator stopped reading a key, and a preview that never loads that face falls back silently. UP is legitimate only if THIS change added the address to that entry: record the new count in its row.`
    ).toEqual([])
  })
})
