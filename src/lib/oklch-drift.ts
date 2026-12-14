import { html, parse } from "parse5"
import { findKey, readFrontmatter } from "./frontmatter"
import { splitFrontmatter } from "./frontmatter-fence"
import { LEADING_OKLCH, oklchEntries } from "./oklch-sync"
import { defined } from "./defined"
import type { DefaultTreeAdapterTypes } from "parse5"
// Detect preview CSS that disagrees with the design.md it was built from.
// `audit:oklch` runs this after its definition audit. That audit and
// `validate:catalog` judge colour only on the services/*.md token lines, and
// `validate:previews` blocks only on structure, so without this a wrong colour
// written into a preview leaves them all green.

export interface DriftFinding {
  name: string
  preview: string
  expected: string
}

/** `oklch( 0.670  0 0 )` and `oklch(0.67 0 0)` are the same colour. */
const normalise = (value: string): string =>
  value
    .replace(/[\d.]+/g, (n) => String(Number(n)))
    .replace(/\s+/g, " ")
    .replace(/\(\s/g, "(")
    .replace(/\s\)/g, ")")
    .trim()

/**
 * Blank out CSS block comments so the scanner cannot read prose as CSS.
 *
 * The scanner decides scope from the raw text, so a comment that merely names
 * the dark selector would arm `pendingDark`, make the next `:root {` read as a
 * dark block and drop its light declarations.
 *
 * Replaced with spaces rather than removed, because in CSS a comment separates
 * tokens: deleting an empty comment between the `0` and `6` of `--gray-06`
 * would splice a name the stylesheet does not contain.
 *
 * An unterminated comment runs to the end, as a CSS parser reads it. This fails
 * closed instead of inventing declarations out of a truncated file.
 */
function stripComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?(?:\*\/|$)/g, (m) => m.replace(/[^\n]/g, " "))
}

/**
 * `name: oklch(…)` definitions in a design.md, normalised for comparison.
 *
 * A name stated twice with DIFFERENT values is dropped, not resolved: a design.md
 * may restate an alias under Light and Dark headings, and with no theme context a
 * pick could hold the dark value while the gate compares a LIGHT preview,
 * accusing a correct one.
 *
 * Scoping by markdown heading is not the fix: a heading that mentions dark also
 * covers codeit's uniquely named `dark-gray-*` scale, and a `# …` line inside a
 * yaml fence is not a heading. `duplicate-token-value` in `draft-validator.ts`
 * warns on every dropped name.
 */
export function readDefinitions(markdown: string): Map<string, string> {
  const defs = allDefinitions(markdown)
  const out = new Map<string, string>()
  for (const [name, value] of defs) {
    if (!out.has(name)) out.set(name, value)
  }
  for (const name of conflictsIn(defs).keys()) out.delete(name)
  return out
}

/**
 * Every `name: oklch(…)` definition, in document order, duplicates included.
 *
 * A document with a frontmatter is read through `readFrontmatter` (docs/adr/0011),
 * so values count as YAML reads them and the body is not read. A frontmatter YAML
 * cannot read yields nothing: `frontmatter-yaml-invalid` names that cause, and a
 * guess at a broken block would only add findings built on a misreading.
 *
 * Text with no frontmatter is line-scanned as a body: the validator hands this a
 * document's body to warn on pre-migration token fences.
 */
function allDefinitions(markdown: string): Array<[string, string]> {
  if (splitFrontmatter(markdown) === null) return bodyDefinitions(markdown)
  const read = readFrontmatter(markdown)
  if (!read.ok) return []
  return oklchEntries(read.keys).flatMap((entry) => {
    const literal = entry.value.match(LEADING_OKLCH)
    return literal ? [[entry.key, normalise(literal[0])]] : []
  })
}

/** `name: oklch(…)` lines in text that has no frontmatter. */
function bodyDefinitions(text: string): Array<[string, string]> {
  return [
    ...text.matchAll(/^[ \t]*([a-z][\w-]*):[ \t]+(oklch\([^)]*\))/gm),
  ].map((m): [string, string] => [
    defined(m[1], "a custom property name"),
    normalise(defined(m[2], "an oklch value")),
  ])
}

/**
 * The names `readDefinitions` refuses to return, mapped to the DISTINCT values
 * they disagree on, not to their declarations: `A`, `B`, `A` yields two entries,
 * so callers must not describe that number as a declaration count.
 *
 * Exported so `validate:catalog` warns about exactly what the gate skips, from
 * one scan instead of two regexes kept in step by hand. Restating a name with
 * the SAME value (after `normalise`) is not a conflict.
 */
export function conflictingDefinitions(
  markdown: string
): Map<string, Array<string>> {
  return conflictsIn(allDefinitions(markdown))
}

/** Shared so one document scan serves both the drop and the report. */
function conflictsIn(
  defs: ReadonlyArray<[string, string]>
): Map<string, Array<string>> {
  const seen = new Map<string, Array<string>>()
  for (const [name, value] of defs) {
    const values = seen.get(name)
    if (values === undefined) seen.set(name, [value])
    else if (!values.includes(value)) values.push(value)
  }
  return new Map([...seen].filter(([, values]) => values.length > 1))
}

/**
 * How each slug's preview renames its md tokens, as leading-substring rewrites
 * applied to the MD name to produce the preview's name.
 *
 * Previews namespace their custom properties (`--tds-blue-500`) while md keys
 * are bare (`blue-500`), so a slug whose preview namespaces them needs an entry
 * here, or its values go unchecked. Suffix matching is no substitute: it pairs
 * `--c101-on-primary` with `primary`.
 *
 * Rules are tried in order and the first whose `from` matches wins; an empty
 * `from` matches anything, so it goes last as the catch-all. Add a second rule
 * where a slug renames one family differently (md `ldsg-color-linegreen` is
 * `--ldsg-linegreen`, `gray0` is `--g-gray-0`).
 *
 * This lives here, not in md frontmatter: `KNOWN_FRONTMATTER_KEYS` is published
 * (llms.txt, the site), and how preview CSS names variables is not a property of
 * the design system. `oklch-drift-corpus.test.ts` catches an entry missing here.
 */
// `Partial` so indexing a slug that has no entry types as `undefined` — most
// of the catalogue needs no rewrite and the lookup below must say so.
const PREVIEW_TOKEN_ALIASES: Partial<
  Record<string, ReadonlyArray<readonly [string, string]>>
> = {
  baemin: [["", "bm-"]],
  banksalad: [["", "bs-"]],
  // bezier's preview is hex, so no value comparison reaches it; these rules
  // serve the role-chain check. Its role properties keep their bare md names
  // (`--fill-grey`) and only the palette families are prefixed (`--c-grey-50`),
  // so there is one rule per family and no catch-all.
  bezier: [
    "blue",
    "cobalt",
    "green",
    "grey",
    "navy",
    "olive",
    "orange",
    "pink",
    "purple",
    "red",
    "teal",
    "yellow",
  ].map((family) => [`${family}-`, `c-${family}-`] as const),
  chzzk: [["", "chz-"]],
  class101: [["", "c101-"]],
  // codeit's preview names roles as its docs do (`--ci-txt-*`, `--ci-bg-*`)
  // where the md rows use the bundle's `text-*` and `background-*`, and
  // declares one palette (`--ci-purple-80`) whose light values are the md's
  // `light-` steps and which its dark block redefines. The `dark-` steps get no
  // rule here: roleChainsForSlug names them for the dark scope itself.
  codeit: [
    ["codeit-", "ci-"],
    ["text-", "ci-txt-"],
    ["background-", "ci-bg-"],
    ["light-", "ci-"],
    ["", "ci-"],
  ],
  gmarket: [["", "gds-"]],
  greeting: [
    ["gray", "g-gray-"],
    ["", "g-"],
  ],
  "gs-retail": [["", "gsr-"]],
  "gs-shop": [["", "gs-"]],
  // The four published colours are named `kb-*` in the md (`kb-yellow-positive`),
  // so the preview's namespace doubles on them (`--kb-kb-yellow-positive`). The
  // catch-all alone skips a name that already starts with its target.
  kbstar: [
    ["kb-", "kb-kb-"],
    ["", "kb-"],
  ],
  krds: [["", "krds-"]],
  kyobobook: [["", "kds-"]],
  laftel: [["", "lft-"]],
  "lg-electronics": [["", "lg-"]],
  likelion: [["", "ll-"]],
  "line-design-system": [
    ["ldsg-color-", "ldsg-"],
    ["", "ldsg-"],
  ],
  // The published palette already carries the `nol-` prefix (`nol-blue`), and
  // the catch-all deliberately skips a name that starts with its target — so
  // the preview's `--nol-nol-blue` needs its own rule ahead of it.
  nol: [
    ["nol-", "nol-nol-"],
    ["", "nol-"],
  ],
  remember: [["", "rui-"]],
  ridi: [["", "ridi-"]],
  "seed-design": [["", "seed-"]],
  socar: [["", "sf-"]],
  teamsparta: [["", "sp-"]],
  toss: [["", "tds-"]],
  "vapor-ui": [
    ["color-background-", "vp-bg-"],
    ["color-foreground-", "vp-fg-"],
    ["color-border-", "vp-border-"],
    ["", "vp-"],
  ],
  wanted: [["", "w-"]],
  yeogi: [
    ["yeogi-", "yg-"],
    ["", "yg-"],
  ],
  zigbang: [["", "zg-"]],
}

/**
 * Add each definition under the name that `slug`'s preview uses for it.
 *
 * Aliases are ADDED, never substituted, and never overwrite a name the md
 * already defines: `class101`'s preview declares both `--primary` and
 * `--c101-primary`, and keeping the exact name authoritative lets the alias only
 * fill a gap, so neither report goes meaningless if the two diverge.
 *
 * Always returns a NEW map, even for a slug with no entry, so a caller that
 * mutates the result cannot corrupt the `readDefinitions` output.
 */
export function alignToPreviewNames(
  definitions: Map<string, string>,
  slug: string
): Map<string, string> {
  const out = new Map(definitions)
  const claimedBy = new Map<string, string>()
  const ambiguous = new Set<string>()
  for (const [name, value] of definitions) {
    const alias = aliasFor(name, slug)
    if (alias === undefined || definitions.has(alias)) continue
    const prior = claimedBy.get(alias)
    if (prior === undefined) {
      claimedBy.set(alias, value)
      out.set(alias, value)
    } else if (prior !== value) {
      // Two md names folding onto one alias with different values: either pick
      // would rest on declaration order alone, so the alias is dropped, as
      // `readDefinitions` drops a conflicting name. The same value is fine.
      ambiguous.add(alias)
    }
  }
  for (const alias of ambiguous) out.delete(alias)
  return out
}

/**
 * The name `slug`'s preview gives md name `name` by its first matching rule in
 * `PREVIEW_TOKEN_ALIASES`, or `undefined` when no rule renames it.
 */
function aliasFor(name: string, slug: string): string | undefined {
  for (const [from, to] of PREVIEW_TOKEN_ALIASES[slug] ?? []) {
    if (from !== "" && !name.startsWith(from)) continue
    // A catch-all must not double a namespace the name already carries
    // (`c101-primary` -> `c101-c101-primary`). Only for `from === ""`: a
    // replacement rule such as `ldsg-color-` -> `ldsg-` rewrites those on purpose.
    if (from === "" && name.startsWith(to)) return undefined
    return to + name.slice(from.length)
  }
  return undefined
}

/**
 * Reference rows in a design.md's frontmatter `colors:` map — a key whose value
 * is exactly `{colors.<key>}` — as key → the key it points at.
 *
 * These rows carry the role layer (docs/adr/0012), which `readDefinitions` does
 * not read because they hold no `oklch(…)`. A frontmatter YAML cannot read yields
 * nothing.
 */
export function readReferenceRows(markdown: string): Map<string, string> {
  const out = new Map<string, string>()
  const read = readFrontmatter(markdown)
  if (!read.ok) return out
  const colors = findKey(read.keys, "colors")?.value
  if (colors === null || typeof colors !== "object" || Array.isArray(colors))
    return out
  for (const [key, value] of Object.entries(colors)) {
    if (typeof value !== "string") continue
    const target = /^\{colors\.([^}]+)\}$/.exec(value)?.[1]
    if (target !== undefined) out.set(key, target)
  }
  return out
}

/**
 * Per theme scope, preview role property → the palette properties its `var()`
 * may point at (the first is the one a finding names).
 */
export interface RoleChains {
  light: Map<string, ReadonlyArray<string>>
  dark: Map<string, ReadonlyArray<string>>
  /** Dark roles that come from a `dark-` row (not theme-invariant ones). */
  paired: Set<string>
  /**
   * Dark role → the candidate read off its `dark-` palette key without the
   * prefix. It names the dark value only where the dark theme root redeclares
   * that step, so it is accepted only there.
   */
  rebound: Map<string, string>
}

/**
 * Which palette property each role property of `slug`'s preview must point at,
 * per theme scope, read from the md reference rows and renamed by the same
 * `PREVIEW_TOKEN_ALIASES` rules the value comparison uses.
 *
 * A `dark-` row (the one spelling the catalogue uses for a dark twin) is
 * the role's dark-scope target. A row with no `dark-` twin is the same role in
 * both themes (a theme-invariant role, or a light-only system), so its dark
 * redeclaration, when the preview writes one as a `var()`, must point at the
 * same step. A preview that invents dark values for a light-only system writes
 * them as literals, which `findRoleChainDrift` does not compare.
 *
 * A dark row may point at a `dark-` palette key (`{colors.dark-gray-050}`,
 * vapor-ui and codeit). Their previews declare one palette and redefine its
 * steps in the dark block, so in the dark scope the unprefixed step's name
 * (`--vp-gray-050`) is accepted as well as the prefixed one, provided the dark
 * theme root redeclares it. This is not an alias rule on purpose: a `dark-`
 * rule would fold `gray-050` and `dark-gray-050` onto one name, which
 * alignToPreviewNames drops as ambiguous, and the light palette comparisons
 * would go with it.
 */
export function roleChainsForSlug(markdown: string, slug: string): RoleChains {
  const rows = readReferenceRows(markdown)
  const name = (key: string): string => aliasFor(key, slug) ?? key
  const light = new Map<string, ReadonlyArray<string>>()
  const dark = new Map<string, ReadonlyArray<string>>()
  const paired = new Set<string>()
  const rebound = new Map<string, string>()
  for (const [key, target] of rows) {
    if (key.startsWith("dark-")) {
      const role = name(key.slice("dark-".length))
      paired.add(role)
      if (target.startsWith("dark-")) {
        const step = name(target.slice("dark-".length))
        rebound.set(role, step)
        dark.set(role, [step, name(target)])
      } else {
        dark.set(role, [name(target)])
      }
      continue
    }
    light.set(name(key), [name(target)])
    if (!rows.has(`dark-${key}`)) dark.set(name(key), [name(target)])
  }
  return { light, dark, paired, rebound }
}

/**
 * The definitions the drift gate compares a preview against: parsed from the
 * md, then aliased to the names that slug's preview uses.
 *
 * The steps are exported separately for their unit tests; callers use this one
 * so that a test cannot rebuild a pipeline that drifts from the one
 * `scripts/audit-oklch.ts` ships.
 */
export function definitionsForSlug(
  markdown: string,
  slug: string
): Map<string, string> {
  return alignToPreviewNames(readDefinitions(markdown), slug)
}

/**
 * Compare a LIGHT preview's custom properties against the md definitions.
 *
 * Deliberately narrow: matching names by suffix pairs `--c101-on-primary` with
 * `primary`, and reading dark-scope declarations pairs a dark value with its
 * light-frozen token, both producing hundreds of bogus hits. EXACT names outside
 * any `[data-theme="dark"]` block give zero false positives across the catalogue.
 *
 * Throws UnreadableStylesheetError when the preview's stylesheets cannot be
 * read as the browser reads them (a start tag parse5 drops inside `<select>`).
 */
export function findPreviewDrift(
  previewHtml: string,
  definitions: Map<string, string>
): Array<DriftFinding> {
  const findings: Array<DriftFinding> = []
  for (const { name, value, dark } of declarations(previewHtml)) {
    if (dark) continue
    const literal = /^oklch\([^)]*\)/.exec(value)?.[0]
    if (literal === undefined) continue
    const expected = definitions.get(name)
    if (expected === undefined) continue
    const preview = normalise(literal)
    if (preview !== expected) findings.push({ name, preview, expected })
  }
  return findings
}

export interface RoleChainFinding extends DriftFinding {
  scope: "light" | "dark"
  /**
   * Set when one role is declared under two theme-root forms in one scope, or
   * at the light root after the dark root: which declaration wins then depends
   * on selector weight and order, and the check refuses to pick one. `preview`
   * names the declarations.
   */
  ambiguous?: true
}

/**
 * Compare where a preview's role properties point against the md reference
 * rows (`roleChainsForSlug`), in both theme scopes.
 *
 * Only a declaration that is exactly one `var(--x)` is compared. A literal is
 * not a chain (bezier's `rgba(…)` opacity roles, or dark values a preview
 * invents for a light-only system), so it is left out, not reported.
 * `roleChainCoverage` counts both kinds and `oklch-drift-corpus.test.ts` pins
 * them per slug, so a `var()` turning into a literal moves a pinned number.
 *
 * Only declarations in a top-level THEME_ROOTS block outside any at-rule, in a
 * `<style>` that `styleBlocks` reads as unconditionally applied, are the
 * theme's value. A role declared under any other selector (`.inverse`,
 * `[data-theme="sepia"]`, `:root` inside `@media`) is neither compared nor
 * allowed to hide the root value; `roleChainCoverage` counts it as `scoped`.
 *
 * Within one scope and one root form the last declaration is compared, since
 * document order decides (codeit restates its light tokens under
 * `[data-theme="dark"]` and overrides them in a second such block). A role
 * under two root forms in one scope (`:root` and `html`), or at the light root
 * after the dark root (where the later `:root` also wins in the dark theme),
 * is reported as ambiguous instead of guessed at.
 *
 * A role with a `dark-` row that the dark root never redeclares inherits its
 * light `var()` in the dark theme; that declaration is held to the dark row as
 * well. A dark target named without its `dark-` prefix counts only where the
 * dark root redeclares that step (RoleChains.rebound).
 *
 * Throws UnreadableStylesheetError when the preview's stylesheets cannot be
 * read as the browser reads them (a start tag parse5 drops inside `<select>`).
 */
export function findRoleChainDrift(
  previewHtml: string,
  chains: RoleChains
): Array<RoleChainFinding> {
  const { compared, ambiguous } = roleDeclarations(previewHtml, chains)
  const findings: Array<RoleChainFinding> = ambiguous.map((a) => ({
    name: a.name,
    scope: a.dark ? "dark" : "light",
    preview: a.declarations
      .map((d) => `${d.root ?? ""} { --${d.name}: ${d.value} }`)
      .join(" and "),
    expected: "one theme-root declaration",
    ambiguous: true,
  }))
  for (const { name, dark, target, expected } of compared) {
    if (target === undefined || expected.includes(target)) continue
    findings.push({
      name,
      scope: dark ? "dark" : "light",
      preview: `var(--${target})`,
      expected: `var(--${expected[0]})`,
    })
  }
  return findings
}

/**
 * How many role properties the role-chain check compares (`chained`, wired by
 * one `var()`), how many theme-root ones it leaves out as literals (`literal`),
 * counting each scope's last theme-root declaration once, and how many role
 * declarations sit outside a theme-root block (`scoped`), each counted.
 *
 * Throws UnreadableStylesheetError when the preview's stylesheets cannot be
 * read as the browser reads them (a start tag parse5 drops inside `<select>`).
 */
export function roleChainCoverage(
  previewHtml: string,
  chains: RoleChains
): { chained: number; literal: number; scoped: number } {
  const { compared, scoped } = roleDeclarations(previewHtml, chains)
  const chained = compared.filter((d) => d.target !== undefined).length
  return { chained, literal: compared.length - chained, scoped }
}

/**
 * Each scope's last theme-root declaration of a role property `chains` names,
 * with the property its `var()` points at (`undefined` for a literal) and the
 * steps it may point at; the roles whose theme-root declarations are
 * ambiguous; and the number of role declarations outside theme-root blocks.
 *
 * A role with a `dark-` row that the dark theme root never redeclares inherits
 * its light declaration in the dark theme, so that declaration is compared
 * against the dark row too (`inherited`).
 */
function roleDeclarations(
  previewHtml: string,
  chains: RoleChains
): {
  compared: Array<
    Declaration & {
      target: string | undefined
      expected: ReadonlyArray<string>
      inherited: boolean
    }
  >
  ambiguous: Array<{
    name: string
    dark: boolean
    declarations: ReadonlyArray<Declaration>
  }>
  scoped: number
} {
  // Every theme-root declaration of each property, per scope, in order.
  const atRoot = new Map<string, Array<Declaration>>()
  const isRole = (d: Declaration): boolean =>
    (d.dark ? chains.dark : chains.light).has(d.name)
  // Roles declared at the light root after a dark-root declaration of theirs.
  const lightAfterDark = new Set<string>()
  let scoped = 0
  for (const d of declarations(previewHtml)) {
    if (d.root === undefined) {
      if (isRole(d)) scoped++
      continue
    }
    if (!d.dark && atRoot.has(`dark ${d.name}`)) lightAfterDark.add(d.name)
    const key = `${d.dark ? "dark" : "light"} ${d.name}`
    const list = atRoot.get(key) ?? []
    list.push(d)
    // Delete first so the map's order is where each property is last declared.
    atRoot.delete(key)
    atRoot.set(key, list)
  }
  const lastAt = (key: string): Declaration | undefined =>
    atRoot.get(key)?.at(-1)
  const darkRedeclares = (step: string): boolean => atRoot.has(`dark ${step}`)
  const entry = (
    d: Declaration,
    scope: "light" | "dark",
    inherited: boolean
  ) => {
    const candidates = (scope === "dark" ? chains.dark : chains.light).get(
      d.name
    )
    if (candidates === undefined) return []
    const rebound = scope === "dark" ? chains.rebound.get(d.name) : undefined
    const expected = candidates.filter(
      (step) => step !== rebound || darkRedeclares(step)
    )
    return [
      {
        ...d,
        dark: scope === "dark",
        target: /^var\(\s*--([\w-]+)\s*\)$/.exec(d.value)?.[1],
        expected,
        inherited,
      },
    ]
  }
  const ambiguous: Array<{
    name: string
    dark: boolean
    declarations: ReadonlyArray<Declaration>
  }> = []
  const compared = []
  for (const list of atRoot.values()) {
    const last = defined(
      list[list.length - 1],
      "a declaration list's last entry"
    )
    if (!isRole(last)) continue
    const forms = new Set(list.map((d) => d.root))
    const late = !last.dark && lightAfterDark.has(last.name)
    if (forms.size > 1 || late) {
      const dark = atRoot.get(`dark ${last.name}`) ?? []
      ambiguous.push({
        name: last.name,
        dark: last.dark,
        declarations: forms.size > 1 ? list : [...dark, last],
      })
      continue
    }
    compared.push(...entry(last, last.dark ? "dark" : "light", false))
  }
  for (const role of chains.paired) {
    const base = lastAt(`light ${role}`)
    if (base === undefined || atRoot.has(`dark ${role}`)) continue
    compared.push(...entry(base, "dark", true))
  }
  return { compared, ambiguous, scoped }
}

/** One custom-property declaration in a preview's stylesheets. */
interface Declaration {
  name: string
  /** Trimmed. */
  value: string
  /** Inside a `[data-theme="dark"]` block. */
  dark: boolean
  /** The theme-root selector its block is (THEME_ROOTS), or undefined. */
  root: string | undefined
}

/**
 * The selectors a theme's value is declared under, exactly, as
 * normaliseSelector writes them. Anything else is scoped.
 */
const THEME_ROOTS = {
  light: new Set([
    ":root",
    "html",
    // gmarket's preview declares its light tokens under this selector list.
    ':root,[data-theme="light"]',
  ]),
  dark: new Set([
    '[data-theme="dark"]',
    ':root[data-theme="dark"]',
    'html[data-theme="dark"]',
  ]),
}

/**
 * A block's selector with whitespace collapsed and removed only where it
 * cannot be a combinator: inside `[…]` and around `,`. Space before `[` or
 * after `]` is the descendant combinator and is kept. An attribute value is
 * written in double quotes.
 */
function normaliseSelector(text: string): string {
  return text
    .replace(/\s+/g, " ")
    .replace(/\[([^\]]*)\]/g, (_, inner: string) => {
      const attr = /^([\w-]+)=["']?([^"']*)["']?$/.exec(inner.replace(/ /g, ""))
      return attr ? `[${attr[1]}="${attr[2]}"]` : `[${inner.replace(/ /g, "")}]`
    })
    .replace(/ ?, ?/g, ",")
    .trim()
}

/**
 * A preview whose stylesheets this module cannot read as the browser does.
 * Callers that read many previews report it per preview and keep going; any
 * other error is a bug and propagates.
 */
export class UnreadableStylesheetError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "UnreadableStylesheetError"
  }
}

/**
 * The start tags the older "in select" parser rules keep or act on inside a
 * `<select>`; parse5 drops every other. `<html>` merges its attributes into
 * the document's, as in the browser, and holds no stylesheet.
 */
const SELECT_KEEPS: ReadonlySet<string> = new Set([
  "html",
  "option",
  "optgroup",
  "hr",
  "select",
  "input",
  "keygen",
  "textarea",
  "script",
  "template",
])

/**
 * The bodies of a preview's applied `<style>` elements, in document order, as
 * a browser's HTML parser finds them. An HTML comment, a raw-text element
 * (`<script>`, `<textarea>`, `<title>`, `<noscript>`, …) and a quoted
 * attribute value are text, so a `<style>` written inside one is not a
 * stylesheet, while a custom element such as `<title-card>` is ordinary
 * markup. A `<style>` whose `type` names anything but CSS is skipped.
 *
 * An HTML `<style>` is raw text itself, so a `<!--` in its body is CSS, not a
 * comment. Inside `<svg>` (foreign content) a `<style>` holds markup: a `<!--`
 * there opens a real comment, whose CSS does not apply, entities are decoded
 * and a CDATA section is text. Only the element's own text children are its
 * stylesheet, as the browser reads it.
 *
 * parse5 follows the HTML parser before Chromium's customizable `<select>`:
 * inside `<select>` it drops every start tag but a few, so a `<style>` there,
 * which the Chromium that measures contrast applies, is lost, and a raw-text
 * element such as `<noscript>` loses its tag and lets its content read as
 * markup. Rather than pass a value the screen paints, this throws when a
 * `<select>`'s source holds any other start tag, even as text in a comment, a
 * script or an attribute value. Catalogue previews put only `<option>` there.
 *
 * A `<style>` that applies only conditionally (a `media` attribute, or inside
 * `<template>`) is wrapped in an at-rule here, so its declarations are never
 * a theme root, as an `@media` block's are not.
 */
export function styleBlocks(previewHtml: string): Array<string> {
  return styleSheets(previewHtml).map((sheet) => sheet.css)
}

/**
 * The sheets `styleBlocks` returns, each marked `leftOut` when its `<style>` is,
 * or is inside, one of the nodes `leftOutOf` picks among a parent's children.
 */
export function styleSheets(
  previewHtml: string,
  leftOutOf: (
    siblings: ReadonlyArray<DefaultTreeAdapterTypes.ChildNode>
  ) => ReadonlySet<DefaultTreeAdapterTypes.ChildNode> = () => new Set()
): Array<{ css: string; leftOut: boolean }> {
  // parse5 rather than jsdom: its scripting flag is on, as in the browser and
  // the Chromium that measures contrast, so `<noscript>` content is raw text
  // (jsdom parses with scripting off unless scripts may run), and it builds no
  // CSSOM, which makes jsdom twice as slow here. Only scripts and validators
  // import this module, so a devDependency is enough.
  const document = parse(previewHtml, { sourceCodeLocationInfo: true })
  const blocks: Array<{ css: string; leftOut: boolean }> = []
  const walk = (
    parent: DefaultTreeAdapterTypes.ParentNode,
    conditional: boolean,
    inLeftOut: boolean
  ): void => {
    const picked = leftOutOf(parent.childNodes)
    for (const node of parent.childNodes) {
      if (!("tagName" in node)) continue
      const leftOut = inLeftOut || picked.has(node)
      // The parser drops most start tags inside <select>, so the tree cannot
      // show them; the element's own source can.
      if (node.tagName === "select" && node.namespaceURI === html.NS.HTML) {
        // With no source location the check cannot look, so it stops too.
        const at = node.sourceCodeLocation
        const inner = at
          ? previewHtml.slice(
              at.startTag?.endOffset ?? at.startOffset,
              at.endTag?.startOffset ?? at.endOffset
            )
          : "<style>"
        const dropped = [...inner.matchAll(/<([a-z][^\s/>]*)/gi)]
          .map((m) => defined(m[1], "a tag name").toLowerCase())
          .find((tag) => !SELECT_KEEPS.has(tag))
        if (dropped !== undefined)
          throw new UnreadableStylesheetError(
            `<select> holds <${dropped}>, which parse5 drops while the Chromium that measures contrast keeps it, so this check cannot read the page as the browser does. ` +
              `Move the <${dropped}> out of the <select> (a <style> goes into <head>). ` +
              "Text spelling a tag inside the <select> (a comment, a script string, an attribute value) stops the check too; reword it."
          )
      }
      // A <template>'s markup is its content fragment, not its children. Inside
      // <svg> or <math> the tag is a foreign element with no fragment, so it is
      // walked like any other element (preview-halves.ts makes the same cut).
      if (node.tagName === "template" && node.namespaceURI === html.NS.HTML) {
        walk((node as DefaultTreeAdapterTypes.Template).content, true, leftOut)
        continue
      }
      if (node.tagName !== "style") {
        walk(node, conditional, leftOut)
        continue
      }
      // A browser applies an HTML or SVG <style>; one parsed inside <math> is a
      // MathML element, not a stylesheet. Its children are still walked: an
      // <mi> or <mtext> inside it returns to HTML, and a <style> there applies.
      if (
        node.namespaceURI !== html.NS.HTML &&
        node.namespaceURI !== html.NS.SVG
      ) {
        walk(node, conditional, leftOut)
        continue
      }
      // A <style> applies when its type is absent, empty or `text/css`, as the
      // HTML spec has it. Any media other than absent, empty or `all` is
      // treated as conditional: the query is not evaluated, so even `screen`
      // is.
      const attr = (name: string): string | undefined =>
        node.attrs
          .find((a) => a.name === name && a.namespace === undefined)
          ?.value.trim()
          .toLowerCase()
      const type = attr("type")
      const isCss = type === undefined || type === "" || type === "text/css"
      const media = attr("media")
      const applies =
        !conditional && (media === undefined || media === "" || media === "all")
      const text = node.childNodes
        .map((child) =>
          child.nodeName === "#text"
            ? (child as DefaultTreeAdapterTypes.TextNode).value
            : ""
        )
        .join("")
      // CSS drops CDO and CDC (`<!--`, `-->`) as tokens; blanked to spaces.
      const body = text.replace(/<!--|-->/g, (t) => " ".repeat(t.length))
      if (isCss)
        blocks.push({
          css: applies ? body : `@conditional-style {\n${body}\n}`,
          leftOut,
        })
      // An SVG <style> holds markup, so an element inside it may hold another
      // stylesheet (an HTML <style> is raw text and has no element children).
      walk(node, conditional, leftOut)
    }
  }
  walk(document, false, false)
  return blocks
}

/** Every custom-property declaration in a preview's stylesheets, in order. */
function declarations(previewHtml: string): Array<Declaration> {
  // Brace depth only means CSS nesting inside a stylesheet; counted across the
  // whole document, a <script> object literal or a style="{…}" attribute would
  // skew it and quietly break the dark-scope test.
  //
  // With no <style> tag at all the input is read as raw CSS. A document whose
  // only <style> tags are dead reads as empty.
  const css = stripComments(
    /<style\b/i.test(previewHtml)
      ? styleBlocks(previewHtml).join("\n")
      : previewHtml
  )

  // Walk braces and declarations in document order. Deciding scope per LINE is
  // not enough: a block that opens and closes on one line would have already
  // reset by the time its own declarations were inspected. `;` is a token only
  // so that the text before each `{` — its selector — can be read back.
  const TOKEN = /\[data-theme=["']?dark|\{|\}|;|--([\w-]+)\s*:([^;{}]*)/g

  const out: Array<Declaration> = []
  let pendingDark = false
  // Depth at which the enclosing dark block opened, or null when not in one.
  let darkDepth: number | null = null
  // The selector (or at-rule prelude) of each open block, outermost first.
  const open: Array<string> = []
  // Where the text since the last `{`, `}` or `;` starts.
  let segment = 0

  for (const m of css.matchAll(TOKEN)) {
    const tok = m[0]
    const end = m.index + tok.length
    if (tok === "{") {
      open.push(normaliseSelector(css.slice(segment, m.index)))
      if (pendingDark) {
        darkDepth = open.length
        pendingDark = false
      }
      segment = end
      continue
    }
    if (tok === "}") {
      if (darkDepth === open.length) darkDepth = null
      open.pop()
      segment = end
      continue
    }
    if (tok === ";") {
      segment = end
      continue
    }
    if (tok.startsWith("[")) {
      // A dark selector — the block it scopes opens at the next brace.
      pendingDark = true
      continue
    }
    const [outer] = open
    out.push({
      name: defined(m[1], "a custom property name"),
      value: defined(m[2], "a custom property value").trim(),
      dark: darkDepth !== null,
      root:
        open.length === 1 &&
        outer !== undefined &&
        THEME_ROOTS[darkDepth !== null ? "dark" : "light"].has(outer)
          ? outer
          : undefined,
    })
  }
  return out
}
