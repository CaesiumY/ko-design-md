import { readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import { defined } from "./defined"
import { findKey, readFrontmatter } from "./frontmatter"
import { splitFrontmatter } from "./frontmatter-fence"
import { deltaE, hexToOklab, parseOklch } from "./oklch-convert"
import { ALPHA_TOLERANCE, DELTA_E_TOLERANCE } from "./oklch-tolerance"

// The entries in CASES publish a semantic role layer twice: a `## Colors` Markdown table
// (the reader's copy, with `[src:N]`) and quoted reference rows in frontmatter `colors:`
// (`bg-brand-solid: "{colors.carrot-600}"`), which standard DESIGN.md tooling reads.
// Nothing else compares them: the sidecar carries the rows but not the table, so
// `tokens:check` cannot see them drift, and the spec linter only checks that a
// reference resolves, not that it resolves to the step the table names.
//
// Pinned both ways: every table role that maps to one declared palette token, or to
// another such role, has its row(s) — save one under a spec colour-role name, which
// stays in the table — and no row exists without a table role behind it.

/** A table row: the role cell first, the cells after it as written. */
type TableRow = [string, ...Array<string>]

const SERVICES = join(
  fileURLToPath(new URL("../..", import.meta.url)),
  "services"
)

function load(slug: string): {
  literals: Set<string>
  refs: Map<string, string>
  tableRows: Array<TableRow>
  colorsSection: string
} {
  // Normalised: a Windows checkout can leave a `w/crlf` entry (CLAUDE.md 「Windows 로컬
  // 주의」), and `^---$` / `^## Colors$` miss `\r`-ended lines. The guard reads the
  // whole catalogue, so one such file anywhere would fail it.
  const raw = readFileSync(join(SERVICES, `${slug}.md`), "utf-8").replace(
    /\r\n/g,
    "\n"
  )
  const body = splitFrontmatter(raw)?.body ?? ""
  const read = readFrontmatter(raw)
  const colors = (
    read.ok ? (findKey(read.keys, "colors")?.value ?? {}) : {}
  ) as Record<string, string>
  const literals = new Set<string>()
  const refs = new Map<string, string>()
  for (const [key, value] of Object.entries(colors)) {
    const target = /^\{colors\.([^}]+)\}$/.exec(value)?.[1]
    if (target) refs.set(key, target)
    else literals.add(key)
  }
  // Only the `## Colors` section: other sections have two-column tables too
  // (radius aliases, type ramps) whose cells could look like palette steps.
  const [, afterHeading] = body.split(/^## Colors[ \t]*$/m)
  const colorsSection = defined(
    defined(afterHeading, `the ## Colors heading in ${slug}`).split(/^## /m)[0],
    "the Colors section"
  )
  const tableRows = colorsSection
    .split("\n")
    .filter((line) => /^\s*\|\s*`/.test(line))
    .map((line): TableRow => {
      const [first, ...rest] = line
        .trim()
        .split("|")
        .slice(1, -1)
        .map((cell) => cell.trim())
      return [defined(first, `the first cell of the row ${line}`), ...rest]
    })
  return { literals, refs, tableRows, colorsSection }
}

// spec-config `color_roles`.
const SPEC_COLOR_ROLES = new Set([
  "primary",
  "secondary",
  "tertiary",
  "neutral",
])

// A reference row's key less its theme marking — the `dark-` prefix, the one
// spelling the catalogue uses for a dark twin.
const bare = (key: string): string => key.replace(/^dark-/, "")

const spans = (cell: string): Array<string> =>
  [...cell.matchAll(/`([^`]+)`/g)].map((m) =>
    defined(m[1], "the text of a code span")
  )

// A cell that is exactly one `{colors.x}` reference. Anything else — color-mix,
// a literal, an opacity note — carries prose and lives in the table only.
const single = (cell: string): string | undefined =>
  /^`\{colors\.([^}]+)\}`$/.exec(cell)?.[1]

// Table roles whose light and dark cells are each one reference: the role's
// row and its `dark-` twin, keyed as the table writes them. Where the twin
// points — a `dark-` palette, an unprefixed key, or another role's `dark-`
// twin — is each entry's own upstream; `expectRowsToMatch` holds only that a
// role → role twin keeps its theme.
function singleReferenceRoles(tableRows: Array<TableRow>): Map<string, string> {
  const expected = new Map<string, string>()
  for (const [roleCell, light = "", dark = ""] of tableRows) {
    const [name] = spans(roleCell)
    // ridi's emotion-group table leads with a `{colors.x}` key, not a role.
    // Skip by that shape, not by what a role name looks like — a name filter
    // would also drop a role whose name it did not foresee.
    if (!name || name.startsWith("{colors.")) continue
    const l = single(light)
    const d = single(dark)
    if (l) expected.set(name, l)
    if (d) expected.set(`dark-${name}`, d)
  }
  return expected
}

// Table roles that change with the theme: a dark cell that is not the light
// one, whatever it holds — a reference, an opacity ramp, a colour-mix. Read
// from the table, not from `dark-` rows, because a dark side that is not one
// reference owes no row. A dark cell of prose that only says the role does
// not change still reads as themed here, which refuses rather than passes.
// The third column is read as the dark cell, as `singleReferenceRoles` reads
// it; a table whose third column is something else (likelion's upstream
// variable names) reads every role as themed — again the refusing side.
function themedRoles(tableRows: Array<TableRow>): Set<string> {
  const themed = new Set<string>()
  for (const [roleCell, light = "", dark = ""] of tableRows) {
    const [name] = spans(roleCell)
    if (name && dark !== "" && dark !== light) themed.add(name)
  }
  return themed
}

function expectRowsToMatch(
  slug: string,
  expected: Map<string, string>,
  refs: Map<string, string>,
  literals: Set<string>,
  tableRows: Array<TableRow>
): void {
  // A target is a palette key, or another role's row that ends at one — the
  // upstream's role → role hop is kept, not collapsed. Walked here so
  // an undeclared key or a loop fails by name. A hop goes through role rows
  // only: the `primary` alias is a reference row but no role.
  const endsAtPalette = (target: string): boolean => {
    const seen = new Set<string>()
    let at: string | undefined = target
    while (at !== undefined && !seen.has(at)) {
      if (literals.has(at)) return true
      if (at === "primary") return false
      seen.add(at)
      at = refs.get(at)
    }
    return false
  }
  for (const target of expected.values()) {
    expect(
      endsAtPalette(target),
      `${slug}: ${target} is neither a palette key nor a role row that ends at one`
    ).toBe(true)
  }
  // A role → role row keeps its theme: a light row points at no `dark-` role,
  // and a `dark-` twin points at the light role only when that role does not
  // change with the theme — no `dark-` row and no dark cell of its own in the
  // table. Otherwise the twin points at the role's `dark-` row, or, when the
  // role's dark side is in the table only, the pointing role's dark side
  // stays in the table too and owes no row.
  const themed = themedRoles(tableRows)
  const crossed = [...expected]
    .filter(([, to]) => refs.has(to) && !literals.has(to))
    .filter(([key, to]) =>
      key.startsWith("dark-")
        ? !to.startsWith("dark-") && (refs.has(`dark-${to}`) || themed.has(to))
        : to.startsWith("dark-")
    )
    .map(([key, to]) => `${key} points at ${to}`)
  expect(
    crossed,
    `${slug}: role → role twins must keep their theme: ${crossed.join(", ")}`
  ).toEqual([])
  // A table role under a spec colour-role name stays in the table only
  // (.claude/rules/catalog.md), so it is dropped from what the rows must match.
  // Left in, it would demand the very row refused below.
  const owed = [...expected].filter(([key]) => !SPEC_COLOR_ROLES.has(bare(key)))
  // A table with nothing left to compare would make the assertions vacuous.
  expect(owed.length, `${slug}: no table roles parsed`).toBeGreaterThan(0)
  // The brand alias (`primary: "{colors.blue500}"`) points at the brand
  // colour, not at a table role, so it is not compared. The other spec role
  // names have no such procedure, and a row under one is refused here.
  // `dark-primary` is refused too — the alias has no dark twin.
  const roleRows = [...refs].filter(([key]) => key !== "primary")
  const specNamed = roleRows
    .map(([key]) => key)
    .filter((key) => SPEC_COLOR_ROLES.has(bare(key)))
  expect(
    specNamed,
    `${slug}: reference rows under a spec colour-role name`
  ).toEqual([])
  expect(Object.fromEntries(roleRows), slug).toEqual(Object.fromEntries(owed))
}

// ΔE always. Alpha always too: an 8-digit hex below `ff` needs the OKLCH to
// carry that alpha, so a dropped `/ 0.30` fails.
function oklchMatchesHex(oklch: string, hex: string): boolean {
  const want = hexToOklab(hex)
  const wrote = parseOklch(oklch)
  if (!want || !wrote) return false
  const alphaGap = Math.abs((want.alpha ?? 1) - (wrote.alpha ?? 1))
  return (
    deltaE(wrote.lab, want.lab) <= DELTA_E_TOLERANCE &&
    alphaGap <= ALPHA_TOLERANCE
  )
}

describe("oklchMatchesHex", () => {
  it.each([
    ["the same colour", "oklch(1 0 0)", "#ffffff", true],
    ["the same alpha", "oklch(0 0 0 / 0.2)", "#00000033", true],
    ["another lightness", "oklch(0.9 0 0)", "#ffffff", false],
    ["a dropped alpha", "oklch(0 0 0)", "#00000033", false],
    ["an alpha the hex does not have", "oklch(0 0 0 / 0.2)", "#000000", false],
    ["an alpha that is no number", "oklch(0 0 0 / 0..2)", "#00000033", false],
    ["an unreadable OKLCH", "", "#ffffff", false],
    ["an unreadable hex", "oklch(1 0 0)", "", false],
  ])("%s", (_, oklch, hex, want) => {
    expect(oklchMatchesHex(oklch, hex)).toBe(want)
  })
})

// One comparison per entry that publishes its role table twice. Register an entry
// and write its comparison in the same edit: the guard at the end checks detected
// entries against these keys, so an entry cannot be listed without using the form,
// nor use the form without being listed.
const CASES: Record<string, { title: string; check: () => void }> = {
  baemin: {
    title:
      "base and mint theme roles, light to the palette and `dark-` twin to `dark-*`",
    check: () => {
      const { literals, refs, tableRows } = load("baemin")
      // www.baemin.com's stylesheet declares two theme role layers,
      // `--sem-base-color-*` and `--sem-mint-color-*`, and the page applies
      // both at once. They share role names (`systemMainPrimary` is
      // `purple4` in one and `mint5` in the other), so every role carries
      // its theme as a prefix — in the table's first column and in the key.
      const ROLE = /^(base|mint)-[a-z][A-Za-z0-9]*$/
      const names = tableRows.map(([cell]) => spans(cell)[0] ?? "")
      expect(
        names.filter((name) => !ROLE.test(name)),
        "baemin: table roles must be `base-*` or `mint-*`"
      ).toEqual([])
      const expected = singleReferenceRoles(tableRows)
      // Rows point at the deployed `--ref-color-*` palette only, never at a
      // bundle usage colour that shares its look (`red` beside `red5`): the
      // sidecar's two `Deployed palette` groups are that palette, less the
      // `primary` alias that sits among them as a reference.
      const sidecar = JSON.parse(
        readFileSync(join(SERVICES, "baemin.tokens.json"), "utf-8")
      ) as { colors: Array<{ name: string; group: string }> }
      const palette = new Set(
        sidecar.colors
          .filter(({ group }) => group.startsWith("Deployed palette"))
          .map(({ name }) => name)
          .filter((name) => literals.has(name))
      )
      expect(palette.size, "baemin: palette parsed").toBeGreaterThan(0)
      // The palette is redeclared in every dark block with dark values, so a
      // light role points at an unprefixed step and its `dark-` twin at the
      // `dark-` step — never across, and never at another role.
      const crossed = [...expected]
        .filter(
          ([key, to]) =>
            !palette.has(to) ||
            key.startsWith("dark-") !== to.startsWith("dark-")
        )
        .map(([key, to]) => `${key} → ${to}`)
      expect(
        crossed,
        "baemin: rows must point at the palette of their own theme"
      ).toEqual([])
      expectRowsToMatch("baemin", expected, refs, palette, tableRows)
      // A cell that is not one reference is the upstream literal as declared:
      // a hex beside its OKLCH (`audit:oklch` does not read tables, so the
      // pair is held here with its tolerances), or an `rgba(…)` / `hsla(…)` /
      // `transparent` value written verbatim.
      const HEX_CELL = /^`(#[0-9a-f]{3}|#[0-9a-f]{6})` ≈ `(oklch\([^)`]*\))`$/
      const VERBATIM_CELL = /^`(?:(?:rgba|hsla)\([\d.,%]+\)|transparent)`$/
      const literalCells = tableRows.flatMap(([roleCell, ...cells]) =>
        cells
          .slice(0, 2)
          .filter((cell) => single(cell) === undefined)
          .map((cell) => ({ role: spans(roleCell)[0], cell }))
      )
      expect(
        literalCells
          .filter(
            ({ cell }) => !HEX_CELL.test(cell) && !VERBATIM_CELL.test(cell)
          )
          .map(({ role, cell }) => `${role}: ${cell}`),
        "baemin: non-reference cells must be a hex ≈ OKLCH or a verbatim literal"
      ).toEqual([])
      const hexCells = literalCells.filter(({ cell }) => HEX_CELL.test(cell))
      expect(hexCells.length, "baemin: hex cells parsed").toBeGreaterThan(0)
      const off = hexCells.filter(({ cell }) => {
        const [, hex, oklch] = defined(
          HEX_CELL.exec(cell),
          `a hex cell ${cell}`
        )
        const want = hexToOklab(defined(hex, `the hex of ${cell}`))
        const wrote = parseOklch(defined(oklch, `the OKLCH of ${cell}`))
        return (
          !want || !wrote || deltaE(wrote.lab, want.lab) > DELTA_E_TOLERANCE
        )
      })
      expect(
        off.map(({ role, cell }) => `${role}: ${cell}`),
        "baemin: table OKLCH must match its upstream hex"
      ).toEqual([])
      // The fourth column names the palette step a literal hex equals
      // (`라이트 \`gray1\``, `다크 \`dark-gray12\``) — the value is the
      // step's, but upstream writes it as a literal, so it is no reference.
      // Each named step must carry that very hex on its frontmatter line, and
      // a hex that some step of the cell's theme carries must name it — the
      // prose says the column does, so a dropped note fails too.
      const raw = readFileSync(join(SERVICES, "baemin.md"), "utf-8").replace(
        /\r\n/g,
        "\n"
      )
      const lineHex = new Map(
        [
          ...raw.matchAll(
            /^ {2}([a-z0-9-]+): oklch\([^)]*\) +# (#[0-9a-f]+)/gm
          ),
        ].map((m) => [
          defined(m[1], "a palette key"),
          defined(m[2], "a palette hex").toLowerCase(),
        ])
      )
      const long = (hex: string): string =>
        hex.length === 4
          ? `#${[...hex.slice(1)].map((c) => c + c).join("")}`
          : hex.toLowerCase()
      const notes: Array<string> = []
      const wrongNote: Array<string> = []
      for (const [roleCell, light = "", dark = "", note = ""] of tableRows) {
        for (const [side, cell] of [
          ["라이트", light],
          ["다크", dark],
        ] as const) {
          const named = new RegExp(`${side} \`([a-z0-9-]+)\``).exec(note)?.[1]
          const hex = HEX_CELL.exec(cell)?.[1]
          const sameStep = [...lineHex].find(
            ([key, value]) =>
              hex !== undefined &&
              value === long(hex) &&
              key.startsWith("dark-") === (side === "다크")
          )?.[0]
          if (sameStep !== undefined && named === undefined)
            wrongNote.push(`${spans(roleCell)[0]}: ${side} ${sameStep} unnamed`)
          if (named === undefined) continue
          notes.push(named)
          // The step belongs to the cell's own theme: `dark-gray1` and
          // `gray12` share a hex, but a dark cell names the `dark-` one.
          if (
            hex === undefined ||
            lineHex.get(named) !== long(hex) ||
            named.startsWith("dark-") !== (side === "다크")
          )
            wrongNote.push(`${spans(roleCell)[0]}: ${side} ${named}`)
        }
      }
      expect(
        wrongNote,
        "baemin: a note's palette step must carry the cell's hex"
      ).toEqual([])
      expect(notes.length, "baemin: notes parsed").toBeGreaterThan(0)
      // The `## Colors` audit note states these counts in prose
      // (CODING_STANDARDS 「개수」), so a row added or dropped must update it.
      const roleWithRows = new Set([...expected.keys()].map(bare))
      expect(
        {
          baseRoles: names.filter((n) => n.startsWith("base-")).length,
          mintRoles: names.filter((n) => n.startsWith("mint-")).length,
          rolesWithRows: roleWithRows.size,
          referenceRows: [...refs.keys()].filter((key) => key !== "primary")
            .length,
          lightRowOnly: [...roleWithRows].filter(
            (role) => !expected.has(`dark-${role}`)
          ).length,
        },
        "baemin: counts the prose states"
      ).toEqual({
        baseRoles: 48,
        mintRoles: 53,
        rolesWithRows: 35,
        referenceRows: 69,
        lightRowOnly: 1,
      })
    },
  },
  banksalad: {
    title: "family slots by the slot table, roles light and `dark-` twin",
    check: () => {
      const { literals, refs, tableRows, colorsSection } = load("banksalad")
      // `background-highlight` / `background-dim` carry `× 불투명도 …` and fall
      // out — they are painted through a separate opacity variable, so a
      // reference row would hand standard tools an opaque colour. Theme-invariant
      // roles say "`dark-` 짝 없음" and owe no twin.
      const expected = singleReferenceRoles(tableRows)
      // The five family slots are one rule for every family, written once as
      // an unbackticked table (`| bg | 95 | 20 (gray 만 25) |`) that tableRows
      // does not see, so it is read here and expanded over the palette families.
      const slots = [
        ...colorsSection.matchAll(
          /^\| (bg|weak|normal|strong|heavy) \| (\d+) \| (\d+)(?: \(([a-z-]+) 만 (\d+)\))? \|$/gm
        ),
      ]
      expect(slots.length, "slot table parsed").toBe(5)
      const families = new Set(
        [...literals]
          .filter((key) => !/^(legacy|dark)-/.test(key))
          .map((key) => /^([a-z-]+)-\d+$/.exec(key)?.[1])
          .filter((family): family is string => family !== undefined)
      )
      expect(families.size, "palette families").toBe(16)
      for (const [, slot, light, dark, odd, oddDark] of slots) {
        for (const family of families) {
          expected.set(`${family}-${slot}`, `${family}-${light}`)
          const step = family === odd ? oddDark : dark
          expected.set(`dark-${family}-${slot}`, `${family}-${step}`)
        }
      }
      expectRowsToMatch("banksalad", expected, refs, literals, tableRows)
    },
  },
  bezier: {
    title:
      "stable roles to `stable-*`, beta roles to beta steps, alpha roles to `alpha-*`, light and `dark-` twin",
    check: () => {
      const { literals, refs, tableRows } = load("bezier")
      // Three role tiers, each pointing at its own primitives: a stable role
      // (`bg-*` · `txt-*` · `bgtxt-*` · `bdr-*` · `shdw-*`) at a `stable-*` key, a
      // beta role at a beta step, an alpha role at an `alpha-*` key — never across,
      // even where the values match. No tier redefines a primitive per theme, so a
      // `dark-` twin points at an unprefixed key — save an alpha role pointing at
      // another alpha role, whose twin points at that role's `dark-` twin. Roles
      // upstream writes as hex (beta and alpha `*-hovered`, beta
      // `chart-theme-default-*`) are literals (hex ≈ OKLCH) and fall out here.
      // A stable-tier role name, matched on the bare name (no backticks, no
      // `dark-` prefix) in both the table and the rows.
      const STABLE_ROLE = /^(bg|txt|bgtxt|bdr|shdw)-/
      const STABLE_KEY = /^stable-/
      // The alpha tier's roles and primitives both carry `alpha-`: its
      // role names overlap the stable tier's (`bg-grey-light`), so the whole
      // tier is prefixed, and `dark-` stays outside (`dark-alpha-bg-grey-light`).
      const ALPHA = /^alpha-/
      // Which tier a bare role name belongs to — the one place that decides it.
      const tierOf = (name: string): "stable" | "beta" | "alpha" =>
        ALPHA.test(name) ? "alpha" : STABLE_ROLE.test(name) ? "stable" : "beta"
      const rowsOf = (tier: "stable" | "beta" | "alpha"): Array<TableRow> =>
        tableRows.filter(([cell]) => {
          const name = spans(cell)[0] ?? ""
          return !name.startsWith("{colors.") && tierOf(name) === tier
        })
      const stableRows = rowsOf("stable")
      // Every tier's table must have parsed, or a dropped one would pass —
      // here for the stable tier, by the pinned counts below for the others.
      expect(stableRows.length, "bezier: stable table rows").toBeGreaterThan(0)
      // Every stable cell is exactly one `stable-*` reference: a beta key, a
      // value, or a reference with words after it all fail here.
      const loose = stableRows.flatMap(([roleCell, light = "", dark = ""]) =>
        [light, dark]
          .filter((cell) => !STABLE_KEY.test(single(cell) ?? ""))
          .map((cell) => `${spans(roleCell)[0]}: ${cell}`)
      )
      expect(
        loose,
        "bezier: stable cells must each be one `{colors.stable-*}`"
      ).toEqual([])
      const expected = singleReferenceRoles(tableRows)
      expect(
        [...expected.keys()].some((key) =>
          /^(text|icon|fill|border|surface)\b/.test(bare(key))
        ),
        "bezier: beta role rows"
      ).toBe(true)
      expect(
        [...expected]
          .filter(
            ([key, to]) => tierOf(bare(key)) !== "stable" && STABLE_KEY.test(to)
          )
          .map(([key]) => key),
        "bezier: beta and alpha roles must not reference `stable-*` keys"
      ).toEqual([])
      // Each tier points inside itself: an alpha role at an `alpha-` primitive
      // or another `alpha-` role, and no other role at an `alpha-` key — even
      // where the hex matches.
      expect(
        [...expected]
          .filter(
            ([key, to]) =>
              (tierOf(bare(key)) === "alpha") !== ALPHA.test(bare(to))
          )
          .map(([key, to]) => `${key} → ${to}`),
        "bezier: alpha roles reference `alpha-*` keys, and only they do"
      ).toEqual([])
      expectRowsToMatch("bezier", expected, refs, literals, tableRows)
      // The literal cells write the upstream hex beside its OKLCH
      // (`#9698ffff ≈ \`oklch(…)\``). `audit:oklch` does not read tables
      // (draft-validator.ts `scanBody` table note), so the pair is held here
      // with that gate's own tolerances. Every cell that is not one reference
      // must have this shape, so a malformed cell fails instead of dropping out
      // of the comparison: a 6- or 8-digit hex (the table has no shorthand), a
      // backticked OKLCH, and nothing after but the note a cell whose hex
      // equals an upstream primitive carries — naming either a palette key of
      // this entry or an upstream step it does not carry.
      const LITERAL_CELL =
        /^(#[0-9a-f]{6}(?:[0-9a-f]{2})?) ≈ `(oklch\([^)`]*\))`(?: — hex 가 (?:원시값 `([a-z0-9-]+)`|상류 원시값 `([a-z0-9-]+)`\(이 문서에 싣지 않은 단계\)) 그대로, 참조 아님)?$/i
      const literalCells = tableRows.flatMap(([roleCell, ...cells]) =>
        cells
          .filter((cell) => single(cell) === undefined)
          .map((cell) => ({ role: spans(roleCell)[0], cell }))
      )
      expect(
        literalCells
          .filter(({ cell }) => !LITERAL_CELL.test(cell))
          .map(({ role, cell }) => `${role}: ${cell}`),
        "bezier: non-reference cells must be `#hex ≈ \\`oklch(…)\\``"
      ).toEqual([])
      expect(
        literalCells.length,
        "bezier: literal cells parsed"
      ).toBeGreaterThan(0)
      const pairs = literalCells.map(({ cell }) => {
        const [, hex, oklch, carried, uncarried] = defined(
          LITERAL_CELL.exec(cell),
          `a literal cell ${cell}`
        )
        return {
          cell,
          hex: defined(hex, `the hex of ${cell}`),
          oklch: defined(oklch, `the OKLCH of ${cell}`),
          carried,
          uncarried,
        }
      })
      const off = pairs.filter(({ hex, oklch }) => !oklchMatchesHex(oklch, hex))
      expect(
        off.map(({ cell }) => cell),
        "bezier: table OKLCH must match its upstream hex"
      ).toEqual([])
      // The note's primitive: a palette key must carry the same hex on its
      // line; a step named as uncarried must really be absent from the palette.
      const raw = readFileSync(join(SERVICES, "bezier.md"), "utf-8")
      const lineHex = new Map(
        [
          ...raw.matchAll(
            /^ {2}([a-z0-9-]+): oklch\([^)]*\) +# (#[0-9a-f]+)/gm
          ),
        ].map((m) => [
          defined(m[1], "a palette key"),
          defined(m[2], "a palette hex").toLowerCase(),
        ])
      )
      const wrongNote = pairs.flatMap(({ cell, hex, carried, uncarried }) => {
        if (carried && lineHex.get(carried) !== hex.toLowerCase()) return [cell]
        if (uncarried && literals.has(uncarried)) return [cell]
        return []
      })
      expect(
        wrongNote,
        "bezier: a note's primitive must match the palette or be absent from it"
      ).toEqual([])
      expect(
        pairs.some(({ carried }) => carried) &&
          pairs.some(({ uncarried }) => uncarried),
        "bezier: both note forms parsed"
      ).toBe(true)
      // The `## Colors` audit note and the Semantic paragraph state these row
      // counts in prose (CODING_STANDARDS 「개수」), so a row added or dropped must
      // update the prose. The note's carried-versus-added split of beta targets
      // (84 + 46) is a dated record, not a table count, and stays unpinned.
      const alphaRows = rowsOf("alpha")
      const betaRows = rowsOf("beta")
      const literalOnly = (rows: Array<TableRow>): Array<TableRow> =>
        rows.filter(([, light = "", dark = ""]) =>
          [light, dark].every((cell) => single(cell) === undefined)
        )
      const literalRows = literalOnly(betaRows)
      const alphaLiteralRows = literalOnly(alphaRows)
      // A beta or alpha role row is either two single references or two
      // literal cells. A row with one of each would pass both checks above —
      // the reference half against its row, the literal half against its hex
      // — so it is refused here.
      const mixedRows = [...betaRows, ...alphaRows]
        .filter(([, light = "", dark = ""]) => {
          const refsInRow = [light, dark].filter(
            (cell) => single(cell) !== undefined
          ).length
          return refsInRow === 1
        })
        .map(([cell]) => spans(cell)[0])
      expect(
        mixedRows,
        "bezier: beta and alpha rows must be all-reference or all-literal"
      ).toEqual([])
      // Alpha reference rows, by what their light row points at: an `alpha-`
      // primitive, or another alpha role (the upstream's role → role hop).
      const alphaRefs = [...refs].filter(
        ([key]) => tierOf(bare(key)) === "alpha"
      )
      const alphaLightTargets = alphaRefs
        .filter(([key]) => !key.startsWith("dark-"))
        .map(([, to]) => to)
      const alphaRoleTargets = new Set(
        alphaRefs.map(([, to]) => bare(to)).filter((to) => refs.has(to))
      )
      const proseCounts = {
        stableRoles: stableRows.length,
        ...Object.fromEntries(
          ["bg", "txt", "bgtxt", "bdr", "shdw"].map((family) => [
            `stable-${family}`,
            stableRows.filter(([c]) => spans(c)[0]?.startsWith(`${family}-`))
              .length,
          ])
        ),
        betaRoles: betaRows.length,
        betaReferenceRoles: betaRows.length - literalRows.length,
        betaLiteralRoles: literalRows.length,
        hovered: literalRows.filter(([c]) => /-hovered`$/.test(c)).length,
        chart: literalRows.filter(([c]) =>
          /^`chart-theme-default-\d+`$/.test(c)
        ).length,
        rowsWithPrimitiveNote: literalRows.filter((row) =>
          row.slice(1).some((cell) => cell.includes(" — hex 가 "))
        ).length,
        // Distinct palette keys the beta reference rows point at.
        betaTargets: new Set(
          [...refs]
            .filter(
              ([key]) => key !== "primary" && tierOf(bare(key)) === "beta"
            )
            .map(([, to]) => to)
        ).size,
        alphaRoles: alphaRows.length,
        alphaReferenceRoles: alphaRows.length - alphaLiteralRows.length,
        alphaPrimitiveRoles: alphaLightTargets.filter((to) => literals.has(to))
          .length,
        alphaRoleToRole: alphaLightTargets.filter((to) => refs.has(to)).length,
        alphaRoleTargets: alphaRoleTargets.size,
        // The prose says every pointed role points at a primitive: none of
        // them is itself a role → role row.
        alphaRoleTargetsPointingAtRoles: [...alphaRoleTargets].filter((to) =>
          refs.has(refs.get(to) ?? "")
        ).length,
        alphaLiteralRoles: alphaLiteralRows.length,
        alphaHovered: alphaLiteralRows.filter(([c]) => /-hovered`$/.test(c))
          .length,
        alphaRowsWithPrimitiveNote: alphaLiteralRows.filter((row) =>
          row.slice(1).some((cell) => cell.includes(" — hex 가 "))
        ).length,
        // The `alpha-` palette carries only the primitives a role points at,
        // so the two counts are one claim held from both ends.
        alphaPalette: [...literals].filter((key) => ALPHA.test(key)).length,
        alphaPaletteTargets: new Set(
          alphaRefs.map(([, to]) => to).filter((to) => literals.has(to))
        ).size,
        // Alpha role names that, unprefixed, are another tier's table role —
        // the overlap the prose gives as the reason for the prefix.
        alphaNamesShared: alphaRows.filter(([cell]) => {
          const name = (spans(cell)[0] ?? "").replace(ALPHA, "")
          return [...stableRows, ...betaRows].some(
            ([other]) => spans(other)[0] === name
          )
        }).length,
      }
      expect(proseCounts, "bezier: row counts the prose states").toEqual({
        stableRoles: 103,
        "stable-bg": 22,
        "stable-txt": 5,
        "stable-bgtxt": 65,
        "stable-bdr": 5,
        "stable-shdw": 6,
        betaRoles: 346,
        betaReferenceRoles: 163,
        betaLiteralRoles: 183,
        hovered: 173,
        chart: 10,
        rowsWithPrimitiveNote: 19,
        betaTargets: 130,
        alphaRoles: 472,
        alphaReferenceRoles: 236,
        alphaPrimitiveRoles: 194,
        alphaRoleToRole: 42,
        alphaRoleTargets: 41,
        alphaRoleTargetsPointingAtRoles: 0,
        alphaLiteralRoles: 236,
        alphaHovered: 236,
        alphaRowsWithPrimitiveNote: 17,
        alphaPalette: 207,
        alphaPaletteTargets: 207,
        alphaNamesShared: 12,
      })
    },
  },
  "seed-design": {
    title: "every role, light and `dark-` twin",
    check: () => {
      const { literals, refs, tableRows } = load("seed-design")
      const expected = new Map<string, string>()
      for (const [role, light = "", dark = ""] of tableRows) {
        const [name] = spans(role)
        const [l] = spans(light)
        const [d] = spans(dark)
        // Other backticked rows in `## Colors` are not role mappings.
        if (name === undefined || !/^(bg|fg|stroke)-/.test(name) || !l || !d)
          continue
        expected.set(name, l)
        // `static-*` is theme-invariant, so it has no `dark-` twin to point at.
        expected.set(`dark-${name}`, d.startsWith("static-") ? d : `dark-${d}`)
      }
      expectRowsToMatch("seed-design", expected, refs, literals, tableRows)
    },
  },
  gmarket: {
    title: "light-only roles, each one palette step",
    check: () => {
      const { literals, refs, tableRows } = load("gmarket")
      // GDS publishes no dark palette, so the table has no dark column and no
      // role owes a `dark-` twin. Its third column is usage prose, which
      // `single` never reads as a reference.
      const expected = singleReferenceRoles(tableRows)
      expect(
        [...expected.keys()].filter((key) => key.startsWith("dark-")),
        "gmarket: dark twins in a light-only system"
      ).toEqual([])
      expectRowsToMatch("gmarket", expected, refs, literals, tableRows)
    },
  },
  greeting: {
    title: "roles light and `dark-` twin, brand alias off the text ladder",
    check: () => {
      const { literals, refs, tableRows } = load("greeting")
      const expected = new Map<string, string>()
      // Every light palette step the text ladder points at (`primary` →
      // `neutral600`, … `disabled` → `neutral300`).
      const TEXT_ROLES = new Set([
        "primary",
        "secondary",
        "tertiary",
        "disabled",
      ])
      const textColours = new Set<string>()
      for (const [roleCell, cellOfPalette] of tableRows) {
        const paletteCell = defined(
          cellOfPalette,
          `the palette cell of ${roleCell}`
        )
        const roles = spans(roleCell)
        // The table names one palette step per role, and the dark twin points
        // at that step's `dark-` key. A `x`(L) / `y`(D) cell — `baseBackground`,
        // which picks another step in dark — names each theme's step itself.
        const split = /^`([^`]+)`\(L\) \/ `([^`]+)`\(D\)$/.exec(paletteCell)
        const palette = split
          ? [defined(split[1], "the light palette step")]
          : spans(paletteCell)
        const darkPalette = split
          ? [`dark-${split[2]}`]
          : palette.map((p) => `dark-${p}`)
        // The `effect1` / … / `effect4` row pairs positionally with its palette.
        if (roles.length !== palette.length) continue
        if (!palette.every((p) => literals.has(p))) continue
        roles.forEach((role, i) => {
          const step = defined(palette[i], `the palette step of ${role}`)
          expected.set(role, step)
          expected.set(
            `dark-${role}`,
            defined(darkPalette[i], `the dark palette step of ${role}`)
          )
          if (TEXT_ROLES.has(role)) textColours.add(step)
        })
      }
      expect(textColours.size, "text ladder parsed").toBe(4)
      // greeting's text ladder is named like the spec's brand roles. `primary`
      // may still appear as the brand alias, but never pointing at any text
      // colour — the spec would read body text as the brand's key colour.
      const primary = refs.get("primary")
      if (primary) expect(textColours.has(primary), primary).toBe(false)
      expectRowsToMatch("greeting", expected, refs, literals, tableRows)
    },
  },
  codeit: {
    title: "bundle names, single-step roles only",
    check: () => {
      const { literals, refs, tableRows } = load("codeit")
      const bundleName = (docs: string): string =>
        docs.replace(/^txt-/, "text-").replace(/^bg-/, "background-")
      const STEP = /^[a-z]+-\d+$/
      const expected = new Map<string, string>()
      for (const [roleCell, basis = ""] of tableRows) {
        const [docs] = spans(roleCell)
        // `gray-00` serves both themes; `x(L) / y(D)` splits them. `gray-100 @ 60%`
        // (the opacity ramp) and `리터럴` fall out here.
        const m = /^([a-z]+-\d+)(?:\(L\) \/ ([a-z0-9-]+)\(D\))?$/.exec(basis)
        if (!m) continue
        const light = defined(m[1], "the light step")
        const dark = m[2] ?? light
        const name = bundleName(defined(docs, `the name in ${roleCell}`))
        expected.set(name, `light-${light}`)
        // A dark side that is not a single step — `bg-purple-primary` points at
        // `purple-opacity-15` in the dark bundle — has no palette key to alias.
        if (STEP.test(dark)) expected.set(`dark-${name}`, `dark-${dark}`)
      }
      expectRowsToMatch("codeit", expected, refs, literals, tableRows)
    },
  },
  krds: {
    title:
      "every published role, each side on its own mode's palette but for the named crossings",
    check: () => {
      const { literals, refs, tableRows } = load("krds")
      const expected = singleReferenceRoles(tableRows)
      expectRowsToMatch("krds", expected, refs, literals, tableRows)
      // The upstream file itself points these roles at a step of the other mode.
      const crossed = [...expected]
        .filter(
          ([key, to]) => key.startsWith("dark-") !== to.startsWith("dark-")
        )
        .map(([key, to]) => `${key} → ${to}`)
        .sort()
      expect(crossed, "krds: roles on the other mode's palette").toEqual([
        "alpha-base10 → dark-alpha-white10",
        "alpha-base25 → dark-alpha-white25",
        "dark-action-secondary → alpha-black0",
        "dark-action-white → gray-100",
        "dark-alpha-base0 → alpha-black0",
        "graphic-red → dark-point-20",
        "graphic-red-dark → dark-point-40",
        "graphic-red-darker → dark-point-70",
      ])
      const names = tableRows.map(([cell]) => spans(cell)[0] ?? "")
      expect(new Set(names).size, "krds: roles the prose counts").toBe(186)
      expect(names.length, "krds: a role is listed twice").toBe(186)
      const LITERAL_CELL =
        /^(#[0-9a-f]{6}(?:[0-9a-f]{2})?) ≈ `(oklch\([^)`]*\))`$/
      const literalRows = tableRows.filter(([, ...cells]) =>
        cells.some((cell) => single(cell) === undefined)
      )
      expect(
        literalRows.map(([cell]) => spans(cell)[0]),
        "krds: roles whose value the upstream writes out"
      ).toEqual([
        "link-visited",
        "alpha-shadow1",
        "alpha-shadow2",
        "alpha-shadow3",
      ])
      const off = literalRows
        .flatMap(([, light = "", dark = ""]) => [light, dark])
        .filter((cell) => {
          const [, hex = "", oklch = ""] = LITERAL_CELL.exec(cell) ?? []
          return !oklchMatchesHex(oklch, hex)
        })
      expect(off, "krds: table OKLCH must match its upstream hex").toEqual([])
    },
  },
  likelion: {
    title: "single-reference roles by the palette column, no dark twin",
    check: () => {
      const { literals, refs, tableRows } = load("likelion")
      // Opacity-ramp and gradient roles carry prose and fall out. The third
      // column is the upstream variable, not a dark cell — likelion publishes
      // no dark semantic theme — and is never one bare reference, so the
      // shared reader yields no `dark-` expectation from it. Pinned, so a
      // future edit to that column cannot demand a phantom twin.
      const expected = singleReferenceRoles(tableRows)
      expect(
        [...expected.keys()].filter((key) => key.startsWith("dark-")),
        "likelion: dark twins read from the upstream-variable column"
      ).toEqual([])
      expectRowsToMatch("likelion", expected, refs, literals, tableRows)
    },
  },
  ridi: {
    title: "single-reference roles, light and `dark-` twin",
    check: () => {
      const { literals, refs, tableRows } = load("ridi")
      const expected = singleReferenceRoles(tableRows)
      expectRowsToMatch("ridi", expected, refs, literals, tableRows)
    },
  },
  socar: {
    title: "light-only roles, one palette step each",
    check: () => {
      const { literals, refs, tableRows } = load("socar")
      // SOCAR Frame is light-only, so the table has no dark column: its third
      // column is where the role is used, which singleReferenceRoles would read
      // as a dark cell. Only the role and its palette cell are compared.
      const expected = new Map<string, string>()
      for (const [roleCell, paletteCell = ""] of tableRows) {
        const [name] = spans(roleCell)
        const target = single(paletteCell)
        if (name && target) expected.set(name, target)
      }
      expectRowsToMatch("socar", expected, refs, literals, tableRows)
      // The table's lead sentence states these counts in prose, and so does the
      // `## Colors` audit note for the table-only rows, so a row added or
      // dropped must update the prose.
      const proseCounts = {
        referenceRows: [...refs.keys()].filter((key) => key !== "primary")
          .length,
        tableRows: tableRows.length,
        tableOnlyRows: tableRows.filter(
          ([, paletteCell = ""]) => single(paletteCell) === undefined
        ).length,
      }
      expect(proseCounts, "socar: counts the prose states").toEqual({
        referenceRows: 40,
        tableRows: 43,
        tableOnlyRows: 3,
      })
      // The preview's role chains are checked by findRoleChainDrift (audit:oklch)
      // and counted by ROLE_CHAINS in oklch-drift-corpus.test.ts, not here.
    },
  },
  teamsparta: {
    title: "stack-tokens roles, light and `dark-` twin on one palette",
    check: () => {
      const { literals, refs, tableRows } = load("teamsparta")
      // `@teamsparta/stack-tokens` primitives do not change with the theme, so
      // a `dark-` twin points at an unprefixed step. Cells through an alpha ramp
      // (`neutralBlueAlpha[15]`) or a literal (`brand-faint`) are not single
      // references and fall out.
      const expected = singleReferenceRoles(tableRows)
      expectRowsToMatch("teamsparta", expected, refs, literals, tableRows)
    },
  },
  toss: {
    title: "published adaptive roles, single-reference cells only",
    check: () => {
      const { literals, refs, tableRows } = load("toss")
      // `@toss/tds-colors` defines its adaptive roles as hex or rgba literals;
      // only the light `greyBackground` is named against a palette step (the
      // TDS Mobile Colors page's `lightThemeGrey100`). Literal-value and
      // opacity cells fall out.
      const expected = singleReferenceRoles(tableRows)
      expectRowsToMatch("toss", expected, refs, literals, tableRows)
    },
  },
  "vapor-ui": {
    title: "every published alias, light and `dark-` twin",
    check: () => {
      const { literals, refs, tableRows } = load("vapor-ui")
      // Dark twins whose upstream target is white or black (`inverse`,
      // `contrast`, `staticWhite`, `staticBlack`, `canvas-dim`) alias the
      // unprefixed `color-white` / `color-black`: the dark block redefines
      // both to the light values, so no `dark-` key exists for them.
      const expected = singleReferenceRoles(tableRows)
      expectRowsToMatch("vapor-ui", expected, refs, literals, tableRows)
    },
  },
}

describe("role reference rows agree with the body role tables", () => {
  for (const [slug, { title, check }] of Object.entries(CASES)) {
    it(`${slug} — ${title}`, check)
  }

  it("passes a spec-named table role kept in the table, refuses its row", () => {
    // greeting keeps such roles in its table and so guards the first half;
    // no entry carries such a row, so the refusal needs a fixture.
    const literals = new Set(["gray-500", "gray-600", "blue-500"])
    const expected = new Map([
      ["secondary", "gray-500"],
      ["dark-secondary", "gray-600"],
      ["bg-brand", "blue-500"],
    ])
    const tableOnly = new Map([["bg-brand", "blue-500"]])
    expectRowsToMatch("fixture", expected, tableOnly, literals, [])
    const withRow = new Map([...tableOnly, ["secondary", "gray-500"]])
    expect(() =>
      expectRowsToMatch("fixture", expected, withRow, literals, [])
    ).toThrow(/spec colour-role name/)
  })

  it("passes a role pointing at another role, refuses an undeclared target, a loop or a hop through `primary`", () => {
    // .claude/rules/catalog.md: a role the upstream points at another role keeps
    // that hop — bezier alpha's `--alpha-color-primary-bg-normal:
    // var(--alpha-color-bg-blue-normal)`. The fixture holds the acceptance
    // whether or not an entry carries such a row.
    // A pointed role with no `dark-` row and no dark cell in the table (none
    // is passed here) does not change with the theme, so both twins point at
    // its one key (`bg-absolute-white`).
    const literals = new Set(["blue-300", "blue-400", "white"])
    const expected = new Map([
      ["bg-blue-normal", "blue-400"],
      ["dark-bg-blue-normal", "blue-300"],
      ["primary-bg-normal", "bg-blue-normal"],
      ["dark-primary-bg-normal", "dark-bg-blue-normal"],
      ["bg-absolute-white", "white"],
      ["bg-on-primary", "bg-absolute-white"],
      ["dark-bg-on-primary", "bg-absolute-white"],
    ])
    expectRowsToMatch("fixture", expected, new Map(expected), literals, [])
    const undeclared = new Map([...expected, ["primary-bg-normal", "bg-nope"]])
    expect(() =>
      expectRowsToMatch(
        "fixture",
        undeclared,
        new Map(undeclared),
        literals,
        []
      )
    ).toThrow(/bg-nope/)
    const loop = new Map([
      ...expected,
      ["bg-loop-a", "bg-loop-b"],
      ["bg-loop-b", "bg-loop-a"],
    ])
    expect(() =>
      expectRowsToMatch("fixture", loop, new Map(loop), literals, [])
    ).toThrow(/bg-loop-b/)
    // The `primary` alias is the catalogue's brand-colour label, not a
    // role the upstream could point at, so a hop through it is no role → role
    // row — even where it ends at the same palette key.
    const viaAlias = new Map([...expected, ["bg-x", "primary"]])
    expect(() =>
      expectRowsToMatch(
        "fixture",
        viaAlias,
        new Map([...viaAlias, ["primary", "blue-400"]]),
        literals,
        []
      )
    ).toThrow(/primary is neither/)
  })

  it("refuses a role → role twin that crosses theme", () => {
    // Upstream writes the hop once per theme block and lets the block pick the
    // pointed role's colour; the catalogue's keys carry the theme instead. So
    // a `dark-` twin pointing at a role with a `dark-` twin must point at that
    // twin — `bg-blue-normal` would hand the dark theme the light colour — and
    // a light row never points at a `dark-` role.
    const literals = new Set(["blue-300", "blue-400"])
    const roles: Array<[string, string]> = [
      ["bg-blue-normal", "blue-400"],
      ["dark-bg-blue-normal", "blue-300"],
    ]
    const crosses: Array<[string, string]> = [
      ["dark-primary-bg-normal", "bg-blue-normal"],
      ["primary-bg-normal", "dark-bg-blue-normal"],
    ]
    for (const [key, to] of crosses) {
      const crossed = new Map([...roles, [key, to]])
      expect(() =>
        expectRowsToMatch("fixture", crossed, new Map(crossed), literals, [])
      ).toThrow(new RegExp(`${key} points at ${to}`))
    }
  })

  it("refuses a `dark-` role → role row whose pointed role's dark cell is in the table only", () => {
    // The pointed role is themed — its table row has a dark cell unlike the
    // light one — but that cell goes through an opacity ramp, so it owes no
    // `dark-` reference row. A `dark-` row pointing at the light role would
    // paint the light colour in dark; the rule keeps the pointing role's dark
    // side in the table instead.
    const literals = new Set(["blue-300", "blue-400"])
    const themedRow: TableRow = [
      "`bg-blue-normal`",
      "`{colors.blue-400}`",
      "`{colors.blue-300}` × 불투명도 0.8",
    ]
    const tableRows: Array<TableRow> = [
      themedRow,
      [
        "`primary-bg-normal`",
        "`{colors.bg-blue-normal}`",
        "`{colors.bg-blue-normal}`",
      ],
    ]
    const expected = singleReferenceRoles(tableRows)
    expect(() =>
      expectRowsToMatch(
        "fixture",
        expected,
        new Map(expected),
        literals,
        tableRows
      )
    ).toThrow(/dark-primary-bg-normal points at bg-blue-normal/)
    // Kept in the table, the pointing role's dark side owes no row and passes.
    const tableOnly: Array<TableRow> = [
      themedRow,
      [
        "`primary-bg-normal`",
        "`{colors.bg-blue-normal}`",
        "`bg-blue-normal` 의 다크 칸을 따른다",
      ],
    ]
    const owed = singleReferenceRoles(tableOnly)
    expectRowsToMatch("fixture", owed, new Map(owed), literals, tableOnly)
  })

  it("has a case for every entry whose reference rows alias its role table", () => {
    // Detected by shape, not by listing: a reference row whose key — less a `dark-`
    // prefix, with codeit's `text-` / `background-` read as `txt-` / `bg-` — is a
    // backticked name in the first column of the entry's own `## Colors` tables.
    // Not caught: a row whose key names no table role, or a role table written
    // without backticks or with the role outside the first column
    // (.claude/rules/catalog.md states that shape).
    const docsName = (key: string): string =>
      bare(key)
        .replace(/^text-/, "txt-")
        .replace(/^background-/, "bg-")
    const using = readdirSync(SERVICES)
      .filter((f) => f.endsWith(".md"))
      .map((f) => f.slice(0, -".md".length))
      .filter((slug) => {
        const { refs, tableRows } = load(slug)
        const roles = new Set(tableRows.flatMap(([cell]) => spans(cell)))
        return [...refs.keys()].some(
          // The `primary` alias is not this form — the comparison leaves
          // it out too — even where a table row is named `primary`.
          (key) =>
            key !== "primary" &&
            (roles.has(bare(key)) || roles.has(docsName(key)))
        )
      })
      .sort()
    expect(using).toEqual(Object.keys(CASES).sort())
  })
})
