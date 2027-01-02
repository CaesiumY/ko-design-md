import { existsSync, readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import {
  definitionsForSlug,
  findPreviewDrift,
  findRoleChainDrift,
  roleChainCoverage,
  roleChainsForSlug,
} from "./oklch-drift"
import { lightScopeFile, resolvePreviewLayout } from "./preview-layout"
import { defined } from "./defined"
import type { RoleChains } from "./oklch-drift"

// `oklch-drift.test.ts` proves the algorithm on synthetic strings; this file pins
// that it still reaches the catalogue. Previews namespace their custom properties
// (`--tds-blue-500`) while md keys are bare (`blue-500`), so a regression in
// `readDefinitions` or the alias map can take the compared count toward 0 while
// every other test stays green.
//
// `scripts/audit-oklch.ts` fails when a preview FILE is missing. This file covers
// the other way to check nothing: the file is there and no declaration reaches
// the comparison. So the assertions are about COVERAGE, not correctness;
// correctness is the unit file's job, and zero drift is `pnpm audit:oklch`'s.

const ROOT = fileURLToPath(new URL("../..", import.meta.url))
const PREVIEW = join(ROOT, "public", "preview")
const SERVICES = join(ROOT, "services")

// Any value that cannot be a normalised `oklch(...)` string, so every name that
// reaches the comparison is reported as a finding. That turns `findPreviewDrift`
// into a counter without reimplementing its scope rules.
const SENTINEL = "SENTINEL_NEVER_EQUAL"

function consideredCount(html: string): number {
  const names = new Map<string, string>()
  for (const m of html.matchAll(/--([\w-]+):\s*(?=oklch\()/g)) {
    names.set(defined(m[1], "a custom property name"), SENTINEL)
  }
  return findPreviewDrift(html, names).length
}

function matchedCount(html: string, slug: string): number {
  const names = new Map<string, string>()
  for (const key of definitionsFor(slug).keys()) names.set(key, SENTINEL)
  return findPreviewDrift(html, names).length + chainedCount(html, slug)
}

function chainedCount(html: string, slug: string): number {
  return roleChainCoverage(html, chainsFor(slug)).chained
}

// Calls the same functions `scripts/audit-oklch.ts` calls rather than rebuilding
// the pipeline, which would let the script change underneath these assertions
// while they kept passing.
function definitionsFor(slug: string): Map<string, string> {
  return definitionsForSlug(
    readFileSync(join(SERVICES, `${slug}.md`), "utf8"),
    slug
  )
}

function chainsFor(slug: string): RoleChains {
  return roleChainsForSlug(
    readFileSync(join(SERVICES, `${slug}.md`), "utf8"),
    slug
  )
}

// Ask which file holds the light scope rather than joining "light.html": with a
// hardcoded name, a slug whose preview is a single `preview.html` would drop out
// of `slugs()` and take its assertions with it while the suite stayed green.
function lightScope(slug: string): { file: string; html: string } {
  const layout = resolvePreviewLayout((file) =>
    existsSync(join(PREVIEW, slug, file))
  )
  // Unreachable for slugs from `slugs()`, which filters on the same predicate.
  if (layout === null) throw new Error(`${slug}: no usable preview layout`)
  const file = lightScopeFile(layout)
  return { file, html: readFileSync(join(PREVIEW, slug, file), "utf8") }
}

function slugs(): Array<string> {
  if (!existsSync(PREVIEW)) return []
  return readdirSync(PREVIEW, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith("_"))
    .map((d) => d.name)
    .filter(
      (s) =>
        resolvePreviewLayout((file) => existsSync(join(PREVIEW, s, file))) !==
          null && existsSync(join(SERVICES, `${s}.md`))
    )
    .sort()
}

// Floors, not exact numbers — previews change for legitimate reasons and the
// counts move with them.
//
// Per-slug rather than one total: a new entry whose preview namespaces its custom
// properties and has no rule in `PREVIEW_TOKEN_ALIASES` contributes few matches
// or none, and a total would still clear a global floor on the other slugs'
// strength. Every slug must appear, so its number is looked at once per entry;
// the test below prints the measured count for a missing slug.
//
// A count going UP does not fail — raise the floor when convenient. Going down
// means something stopped matching, or the preview dropped declarations nothing
// read, which is a reason to lower the floor.
//
// A count also holds the role properties the role-chain check compares
// (`findRoleChainDrift`): a `--role: var(--step)` declaration whose role an md
// reference row names, in either theme scope. ROLE_CHAINS below pins each
// slug's chain count exactly.
const MATCH_FLOOR: Partial<Record<string, number>> = {
  "11st": 19,
  baemin: 37,
  banksalad: 384,
  // bezier's preview declares no `oklch` at all — it is hex — so only its role
  // chains are compared, read through the per-family `c-` rules. Its alpha
  // roles are `rgba(…)` literals and stay out.
  bezier: 11,
  chzzk: 17,
  class101: 14,
  codeit: 60,
  gmarket: 37,
  greeting: 13,
  // POP's two tokens are deliberately absent from the preview CSS: the entry
  // records that GS Retail licenses that mark and asks that its resources not be
  // redistributed, so 21 of 23 is the whole palette this preview may declare.
  "gs-retail": 21,
  "gs-shop": 52,
  kbstar: 61,
  korail: 44,
  krds: 40,
  kyobobook: 41,
  laftel: 16,
  "lg-electronics": 67,
  // Only its light role chains are compared; the dark half writes literals.
  likelion: 34,
  "line-design-system": 24,
  nol: 37,
  remember: 39,
  ridi: 203,
  // samsung-one-ui's preview declares the md tokens under their exact md names
  // (--primary, --dark-black, …), so no PREVIEW_TOKEN_ALIASES rule is needed.
  "samsung-one-ui": 7,
  "seed-design": 27,
  // The role chains are compared in the light scope and again in the dark one,
  // which restates them (SOCAR Frame is light-only).
  socar: 77,
  teamsparta: 32,
  toss: 27,
  "vapor-ui": 106,
  wanted: 53,
  yeogi: 28,
  zigbang: 43,
}

// Role properties the role-chain check reads, per slug, EXACT: `chained` are
// wired by one `var()` and compared, `literal` are written as values and left
// out, both counted once per scope at its last theme-root declaration; `scoped`
// are role declarations outside a theme-root block (`.inverse { … }`, `:root`
// inside `@media`), each counted, which the check neither compares nor lets hide
// the root value. A failing run prints the rows to paste.
// Slugs absent here compare none: greeting and seed-design carry
// reference rows, but their previews wire roles under names of their own
// (`--text`, `--success`) that no leading-substring rule reaches, and toss's
// two rows (`primary`, `greyBackground`) are not declared in its preview.
interface RoleChainCount {
  chained: number
  literal: number
  scoped: number
}
const ROLE_CHAINS: Partial<Record<string, RoleChainCount>> = {
  // Its one reference row is the `primary` alias.
  baemin: { chained: 2, literal: 0, scoped: 0 },
  banksalad: { chained: 203, literal: 0, scoped: 0 },
  // The 43 literals are its opacity roles, written `rgba(…)`.
  bezier: { chained: 15, literal: 43, scoped: 0 },
  codeit: { chained: 13, literal: 3, scoped: 0 },
  // GDS and likelion publish no dark palette; the previews' dark halves give
  // those roles literal dark values of their own.
  gmarket: { chained: 12, literal: 12, scoped: 0 },
  // Its one reference row is the `primary` alias.
  korail: { chained: 1, literal: 0, scoped: 0 },
  // The dark half carries the catalogue's own values, not KRDS's high-contrast
  // ones, so it writes the roles as literals. The light whites are literal too.
  krds: { chained: 7, literal: 14, scoped: 0 },
  likelion: { chained: 11, literal: 10, scoped: 0 },
  ridi: { chained: 61, literal: 1, scoped: 0 },
  socar: { chained: 46, literal: 0, scoped: 0 },
  // The 2 literals are `fill-default` and `fill-subtle` in the dark scope,
  // whose sccDark cells are opacity ramps.
  teamsparta: { chained: 26, literal: 2, scoped: 0 },
  "vapor-ui": { chained: 71, literal: 1, scoped: 0 },
}

describe("oklch-drift — catalogue coverage", () => {
  const all = slugs()

  it("finds previews to check", () => {
    expect(all.length).toBeGreaterThan(0)
  })

  it("accounts for every slug in the catalogue", () => {
    // An entry whose preview namespaces its custom properties needs a rule in
    // `PREVIEW_TOKEN_ALIASES`; this is where not having one becomes visible.
    const unaccounted = all.filter((s) => !(s in MATCH_FLOOR))
    // Report the measured count, not just the name: nothing else in the repo
    // prints it, and recording a 0 is refused below.
    const measured = unaccounted.map((slug) => {
      const { html } = lightScope(slug)
      return `${slug} (matches ${matchedCount(html, slug)} today)`
    })
    expect(
      unaccounted,
      `these slugs have no entry in MATCH_FLOOR: ${measured.join(", ")}. Record that count. A count of 0 means PREVIEW_TOKEN_ALIASES in oklch-drift.ts has no rule for this preview's naming — add the rule first, then re-read the number.`
    ).toEqual([])
  })

  it("still compares at least as many declarations per slug as when measured", () => {
    const regressed: Array<string> = []
    for (const slug of all) {
      const floor = MATCH_FLOOR[slug]
      if (floor === undefined) continue
      const { html } = lightScope(slug)
      const n = matchedCount(html, slug)
      if (n < floor) regressed.push(`${slug}: ${n} < ${floor}`)
    }
    expect(
      regressed,
      `the drift gate now compares fewer declarations than when measured — ${regressed.join(", ")}. If the preview dropped declarations nothing read, lower the floor to the new count. If not, check first whether something stopped matching: readDefinitions, PREVIEW_TOKEN_ALIASES, and the scope rules in findPreviewDrift.`
    ).toEqual([])
  })

  it("hands the value comparison the same declarations as the reference scanner", () => {
    // `before` is a minimal light-scope `oklch` scanner kept as the reference:
    // the shared stylesheet scanner must read the same declarations, in order,
    // on the real previews.
    const before = (html: string): Array<string> => {
      const blocks = [
        ...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi),
      ].map((m) => m[1])
      const css = (blocks.length > 0 ? blocks.join("\n") : html).replace(
        /\/\*[\s\S]*?(?:\*\/|$)/g,
        (m) => m.replace(/[^\n]/g, " ")
      )
      const TOKEN =
        /\[data-theme=["']?dark|\{|\}|--([\w-]+):\s*(oklch\([^)]*\))/g
      const names: Array<string> = []
      let depth = 0
      let pendingDark = false
      let darkDepth: number | null = null
      for (const m of css.matchAll(TOKEN)) {
        const tok = m[0]
        if (tok === "{") {
          depth++
          if (pendingDark) {
            darkDepth = depth
            pendingDark = false
          }
        } else if (tok === "}") {
          if (darkDepth === depth) darkDepth = null
          depth--
        } else if (tok.startsWith("[")) pendingDark = true
        else if (darkDepth === null) {
          names.push(defined(m[1], "a custom property name"))
        }
      }
      return names
    }
    const changed = all.flatMap((slug) => {
      const { html } = lightScope(slug)
      const every = new Map(
        [...html.matchAll(/--([\w-]+):/g)].map((m): [string, string] => [
          defined(m[1], "a custom property name"),
          SENTINEL,
        ])
      )
      const now = findPreviewDrift(html, every).map((f) => f.name)
      return now.join(" ") === before(html).join(" ") ? [] : [slug]
    })
    expect(changed).toEqual([])
  })

  it("reads a nonzero number of declarations out of every preview that has them", () => {
    // Distinct from the check above: a slug can legitimately match no md name,
    // but a preview full of oklch declarations that the scanner sees NONE of is
    // always a scanner bug (say, a `[data-theme="dark"]` string inside a comment
    // closing the light scope).
    for (const slug of all) {
      const { file, html } = lightScope(slug)
      const declared = [...html.matchAll(/--[\w-]+:\s*oklch\(/g)].length
      if (declared === 0) continue
      expect(
        consideredCount(html),
        `${slug}/${file} declares ${declared} oklch custom properties and the scanner considered none of them — the whole file is silently unchecked`
      ).toBeGreaterThan(0)
    }
  })

  it("checks something in every slug the gate can reach", () => {
    // A floor of 0 says "this slug is not checked at all", a claim worth making
    // explicit rather than letting it sit in a table of numbers.
    const unchecked = all.filter((s) => (MATCH_FLOOR[s] ?? 0) === 0)
    expect(
      unchecked,
      `these slugs are recorded as matching nothing: ${unchecked.join(", ")}. Add a rule to PREVIEW_TOKEN_ALIASES instead of recording a zero.`
    ).toEqual([])
  })

  it("finds every preview's roles wired where the md reference rows point", () => {
    // `pnpm audit:oklch` gates this; it is asserted here too so the mutation
    // below starts from a clean preview, and so `pnpm test` names the role.
    const drifted = all.flatMap((slug) =>
      findRoleChainDrift(lightScope(slug).html, chainsFor(slug)).map(
        (f) => `${slug} ${f.scope} --${f.name}: ${f.preview}, md ${f.expected}`
      )
    )
    expect(drifted).toEqual([])
  })

  it("compares exactly the role chains recorded per slug", () => {
    // Exact, unlike MATCH_FLOOR: a rise can be a role newly wired, and a rise in
    // `literal` is a role newly declared as a value where its md row points at
    // a palette step, which the chain comparison does not read.
    const measured: Partial<Record<string, RoleChainCount>> =
      Object.fromEntries(
        all
          .map(
            (slug) =>
              [
                slug,
                roleChainCoverage(lightScope(slug).html, chainsFor(slug)),
              ] as const
          )
          .filter(([, c]) => c.chained + c.literal + c.scoped > 0)
      )
    const slugsOf = new Set([
      ...Object.keys(measured),
      ...Object.keys(ROLE_CHAINS),
    ])
    const moved = [...slugsOf]
      .sort()
      .filter((slug) =>
        (["chained", "literal", "scoped"] as const).some(
          (field) => measured[slug]?.[field] !== ROLE_CHAINS[slug]?.[field]
        )
      )
    // Print the row to paste, as MATCH_FLOOR does: nothing else in the repo
    // reports these numbers.
    const rows = moved.map((slug) => {
      const c = measured[slug]
      const key = /^[a-z]+$/.test(slug) ? slug : `"${slug}"`
      return c === undefined
        ? `  delete the ${slug} row (its preview no longer declares a role a reference row names)`
        : `  ${key}: { chained: ${c.chained}, literal: ${c.literal}, scoped: ${c.scoped} },`
    })
    expect(
      moved,
      `ROLE_CHAINS (oklch-drift-corpus.test.ts) records other role-chain counts than the previews give. Before pasting, find out what moved: chained DOWN means a role stopped being wired by var() or stopped being declared at a theme root; literal UP means a role a reference row names is now declared as a value; scoped UP means a role is redeclared outside :root / [data-theme] (it is not compared there). A new entry whose preview declares reference-row roles adds its row. Rows to paste:\n${rows.join("\n")}`
    ).toEqual([])
  })

  it("fails a role wired to another palette step in every slug that has a chain", () => {
    // Run on the real previews through the real check: repoint one role's
    // `var()` at another step the same slug's rows name. Each slug whose role
    // chains are compared must report exactly that role, so no slug's chain
    // comparison can be silently inert.
    const reached: Array<string> = []
    for (const slug of all) {
      const { html } = lightScope(slug)
      const chains = chainsFor(slug)
      if (chainedCount(html, slug) === 0) continue
      // Steps the rows name, then the palette the md defines: baemin's one
      // row (`primary`) names a single step.
      const steps = new Set([
        ...[...chains.light.values()].map(([step]) => step),
        ...definitionsFor(slug).keys(),
      ])
      // The first light role the preview really wires by `var()`.
      const wired = [...chains.light].find(([role, [step]]) =>
        new RegExp(`--${role}:\\s*var\\(--${step}\\)`).test(html)
      )
      expect(wired, `${slug}: no light role wired by var()`).toBeDefined()
      if (wired === undefined) continue
      const [role, [step]] = wired
      const other = [...steps].find((s) => s !== step)
      expect(other, `${slug}: a second palette step`).toBeDefined()
      const declared = new RegExp(`(--${role}:\\s*)var\\(--${step}\\)`)
      const repoint = `$1var(--${other})`
      // A correct wiring restated where it holds only for part of the page,
      // which must not hide the wrong base value.
      const localFix = `<style>.chip { --${role}: var(--${step}); }
        @media (min-width: 1000px) { :root { --${role}: var(--${step}); } }</style>`
      const mutations = {
        // Every declaration of it, in both scopes.
        all: html.replace(new RegExp(declared.source, "g"), repoint),
        // Only the earlier one, the light theme root.
        earlier: html.replace(declared, repoint),
        // The earlier one, with a scoped and a conditional fix after it.
        "earlier + local fix": html.replace(declared, repoint) + localFix,
      }
      for (const [kind, mutated] of Object.entries(mutations)) {
        const found = findRoleChainDrift(mutated, chains)
        expect(
          found.length,
          `${slug} (${kind}): --${role} repointed`
        ).toBeGreaterThan(0)
        expect(
          found.every((f) => f.name === role),
          `${slug} (${kind}): only --${role} reported`
        ).toBe(true)
      }
      reached.push(slug)
    }
    expect(
      reached,
      "the slugs whose role-chain mutation was caught differ from the ROLE_CHAINS rows with chained > 0 — fix ROLE_CHAINS first (the test above prints the rows); if that passes, a slug's chains are counted but a repointed role goes unreported, which is a fault in findRoleChainDrift"
    ).toEqual(
      Object.entries(ROLE_CHAINS)
        .filter(([, c]) => (c?.chained ?? 0) > 0)
        .map(([slug]) => slug)
    )
  })
})
