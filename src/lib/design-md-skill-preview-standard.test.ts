import { existsSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import { captured, defined } from "./defined"
import { splitMergedPreview } from "./preview-halves"
import { STANDARD_RULES, TOGGLE_STATES } from "./preview-standard"
import { FRAME_CSS_HREF } from "./preview-marks"
import { validatePreviewPair } from "./preview-validator"
import { PREVIEW_ZONES } from "./preview-zones"
import {
  DESIGN_MD_RUBRIC_PREVIEW,
  DESIGN_MD_SKILL,
  PREVIEW_HTML_AUTHOR_AGENT,
  PREVIEW_HTML_REVIEWER_AGENT,
  readAsAgentReads,
  readRepoFile,
} from "./skill-asset-paths"
import type { PreviewZone } from "./preview-zones"

// The /design-md preview prompts and the preview standard (ADR 0015) they
// teach. The zone list is written in `preview-zones.ts`; the author prompt and
// the preview rubric each carry it as a table the author and the reviewer read
// without opening code, and this file holds those tables to the module. The
// preview rules point at the module instead (`preview-standard-docs.test.ts`).
// Wording around the tables is not pinned, except the list of what the md
// cannot say either, which both prompts hand to a contract test.

/** The header a zone table opens with; the rows under it are read. */
const ZONE_TABLE_HEADER = "| Zone | Title | Required |"

/** The hero carries no zone title; its row says so with this cell. */
const NO_TITLE = "—"

/** The zone rows of every zone table in the text, in order. */
function zoneTables(text: string): Array<Array<PreviewZone>> {
  const lines = text.split(/\r?\n/)
  const tables: Array<Array<PreviewZone>> = []
  lines.forEach((line, at) => {
    if (!line.startsWith(ZONE_TABLE_HEADER)) return
    const rows: Array<PreviewZone> = []
    // The line after the header is the table's rule (`| --- | … |`).
    for (const row of lines.slice(at + 2)) {
      if (!row.startsWith("|")) break
      // A missing id or title cell reads as empty, which no zone has, so it
      // shows as drift. Required has only two answers, so anything else stops.
      const [idCell = "", titleCell = "", requiredCell = ""] = row
        .split("|")
        .slice(1, -1)
        .map((cell) => cell.trim())
      if (requiredCell !== "yes" && requiredCell !== "no")
        throw new Error(
          `zone table row "${row}" says "${requiredCell}" under Required, where yes or no is written`
        )
      const id = /^`([a-z-]+)`$/.exec(idCell)?.[1] ?? idCell
      rows.push({
        id,
        title: titleCell === NO_TITLE ? null : titleCell,
        required: requiredCell === "yes",
      })
    }
    tables.push(rows)
  })
  return tables
}

/**
 * Where a document's zone table differs from the zone list, one line per
 * difference; empty when it has exactly one table and that table is the list.
 */
function zoneTableDrift(
  text: string,
  zones: ReadonlyArray<PreviewZone>
): Array<string> {
  const tables = zoneTables(text)
  if (tables.length !== 1)
    return [`${tables.length} zone tables, where one is expected`]
  const rows = defined(tables[0], "the one zone table")
  const drift: Array<string> = []
  const length = Math.max(rows.length, zones.length)
  for (let i = 0; i < length; i++) {
    const row = rows.at(i)
    const zone = zones.at(i)
    const shown = (z?: PreviewZone) =>
      z
        ? `${z.id} / ${z.title ?? NO_TITLE} / ${z.required ? "yes" : "no"}`
        : "nothing"
    if (shown(row) !== shown(zone))
      drift.push(
        `row ${i + 1}: ${shown(row)}, where the list has ${shown(zone)}`
      )
  }
  return drift
}

const ROOT = fileURLToPath(new URL("../..", import.meta.url))

const DOCS = [PREVIEW_HTML_AUTHOR_AGENT, DESIGN_MD_RUBRIC_PREVIEW]

describe("/design-md preview prompts — the zone list", () => {
  it.each(DOCS)("%s carries the zone list of preview-zones.ts", (path) => {
    const drift = zoneTableDrift(readRepoFile(path), PREVIEW_ZONES)
    expect(
      drift,
      `${path} has a zone table (a table under "${ZONE_TABLE_HEADER}") that is not the list in src/lib/preview-zones.ts. Write its rows from that file: the id in backticks, the title letter for letter ("${NO_TITLE}" for the hero), and yes or no for required, in the file's order.`
    ).toEqual([])
  })

  // The list in the module changing alone is what the table exists to catch:
  // each kind of change to it, made to a copy, has to show in the drift.
  it.each(DOCS)(
    "%s would no longer match a zone list changed in the module",
    (path) => {
      const text = readRepoFile(path)
      const [first, second, third, ...rest] = PREVIEW_ZONES
      const hero = defined(first, "the first zone in preview-zones.ts")
      const screens = defined(second, "the second zone in preview-zones.ts")
      const buttons = defined(third, "the third zone in preview-zones.ts")
      const changed: Array<[string, ReadonlyArray<PreviewZone>]> = [
        [
          "a zone renamed",
          [hero, { ...screens, title: "화면 재현" }, buttons, ...rest],
        ],
        ["two zones swapped", [hero, buttons, screens, ...rest]],
        ["a zone dropped", [hero, screens, ...rest]],
        [
          "a zone added",
          [...PREVIEW_ZONES, { id: "extra", title: "더", required: false }],
        ],
        [
          "a zone made optional",
          [hero, { ...screens, required: false }, buttons, ...rest],
        ],
      ]
      for (const [change, zones] of changed)
        expect(zoneTableDrift(text, zones), change).not.toEqual([])
    }
  )
})

/** The author prompt's skeleton: its fenced html block that is a whole file. */
function skeleton(): string {
  const author = readRepoFile(PREVIEW_HTML_AUTHOR_AGENT)
  const blocks = [...author.matchAll(/```html\r?\n([\s\S]*?)```/g)]
    .map((m) => captured(m, 1))
    .filter((block) => block.startsWith("<!doctype html>"))
  expect(
    blocks,
    "the author prompt has one whole-file html block"
  ).toHaveLength(1)
  return defined(blocks[0], "the author prompt's whole-file html block")
}

/** A design.md with nothing in it that the skeleton is asked to show. */
const BARE_DESIGN_MD = [
  "---",
  "name: 데모",
  "slug: demo",
  "lang: ko",
  "colors:",
  "  primary: oklch(0.62 0.18 250)",
  "---",
  "",
  "## Components",
].join("\n")

describe("/design-md preview prompts — the skeleton the author starts from", () => {
  it("passes the whole preview validator, the standard included", () => {
    const html = skeleton()
    const halves = splitMergedPreview(html, Buffer.byteLength(html))
    const { issues } = validatePreviewPair({
      slug: "staging",
      lightRaw: halves.light,
      darkRaw: halves.dark,
      lightBytes: halves.lightBytes,
      darkBytes: halves.darkBytes,
      served: halves.served,
      variantAnchors: halves.variantAnchors,
      designMdRaw: BARE_DESIGN_MD,
    })
    const rules: ReadonlyArray<string> = STANDARD_RULES
    expect(
      issues.filter((i) => rules.includes(i.rule)),
      "the skeleton breaks the preview standard it teaches"
    ).toEqual([])
    expect(issues.filter((i) => i.severity === "block")).toEqual([])
  })
})

/**
 * The frame stylesheet's header comment: where the frame says which variables
 * it takes from an entry, which are optional, and which one it hands back.
 */
function frameHeader(): string {
  const css = readRepoFile("public/preview/_runtime/frame.css")
  return css.slice(0, css.indexOf("*/"))
}

/** The variables the frame header lists, each mapped to whether it is optional. */
function frameVariables(): Map<string, boolean> {
  const header = frameHeader()
  const listed = new Map<string, boolean>()
  for (const m of header.matchAll(/^ \*\s+(--pv-[a-z-]+)\s+(.*)$/gm))
    listed.set(captured(m, 1), /\(optional\b/.test(captured(m, 2)))
  return listed
}

describe("/design-md preview prompts — the frame the author is taught", () => {
  it("links the frame stylesheet the standard looks for", () => {
    expect(skeleton()).toContain(
      `<link rel="stylesheet" href="${FRAME_CSS_HREF}">`
    )
  })

  it("names only the variables the frame stylesheet takes", () => {
    const listed = frameVariables()
    expect(
      listed.size,
      "no variables read from the frame header"
    ).toBeGreaterThan(5)
    // The variables the frame hands back (--pv-gutter, --pv-cell-pad) are
    // named in the header too.
    const named = new Set(
      [
        ...readRepoFile(PREVIEW_HTML_AUTHOR_AGENT).matchAll(/--pv-[a-z-]+/g),
      ].map((m) => m[0])
    )
    const header = frameHeader()
    expect([...named].filter((name) => !header.includes(name))).toEqual([])
  })

  it("sets every variable the frame needs in the skeleton", () => {
    const required = [...frameVariables()]
      .filter(([, optional]) => !optional)
      .map(([name]) => name)
    const set = [...skeleton().matchAll(/(--pv-[a-z-]+):/g)].map((m) => m[1])
    expect([...set].sort()).toEqual([...required].sort())
  })

  it("names the selection attributes the shared script switches", () => {
    const author = readRepoFile(PREVIEW_HTML_AUTHOR_AGENT)
    for (const state of TOGGLE_STATES) expect(author).toContain(`"${state}"`)
    const script = readRepoFile("public/preview/_runtime/iframe.js")
    for (const attribute of ["data-pv-toggle", "data-pv-option"]) {
      expect(author).toContain(attribute)
      expect(script).toContain(attribute)
    }
  })
})

describe("/design-md preview prompts — what the author is handed", () => {
  const skill = readAsAgentReads(DESIGN_MD_SKILL)
  const dispatch = skill.slice(
    skill.indexOf("### 9a. Dispatch"),
    skill.indexOf("### 9a2.")
  )
  const author = readRepoFile(PREVIEW_HTML_AUTHOR_AGENT)
  const received = author.slice(
    author.indexOf("## What you receive"),
    author.indexOf("## What you produce")
  )

  it.each([
    ["standard_example_path", "docs/preview-standard-example.html"],
    ["runtime_frame_path", "public/preview/_runtime/frame.css"],
  ])("hands over %s, a file the author is told to read", (field, path) => {
    expect(existsSync(`${ROOT}/${path}`)).toBe(true)
    expect(dispatch).toMatch(
      new RegExp(`^${field}: \\{abs path\\}/${path}$`, "m")
    )
    expect(received).toContain(`\`${field}\``)
  })

  // Another brand's preview is that brand's demonstrations: the neutral
  // example is what the frame is copied from. The entry's own slug may be
  // read (its published font loads), the shared runtime is no brand's.
  it("points the author at no other brand's preview", () => {
    const named = [
      ...`${dispatch}\n${author}`.matchAll(/public\/preview\/([^/\s`]+)\//g),
    ].map((m) => captured(m, 1))
    expect(
      named.filter((dir) => !["_runtime", "{slug}"].includes(dir))
    ).toEqual([])
  })
})

describe("/design-md preview prompts — where the reviewer judges the zones", () => {
  // The zone judgement is written once, in the rubric; the reviewer's Item 4
  // only points at it, and the pointer has to land on a paragraph there.
  it("points the reviewer's Item 4 at a rubric Item 4 paragraph that exists", () => {
    const reviewer = readRepoFile(PREVIEW_HTML_REVIEWER_AGENT)
    const at = reviewer.indexOf("**Item 4 (")
    const item4 = reviewer.slice(at, reviewer.indexOf("**Item 5 (", at))
    const label = /rubric Item 4's \*\*([^*]+)\*\* paragraph/.exec(item4)?.[1]
    expect(
      label,
      "the reviewer's Item 4 must point at a rubric paragraph"
    ).toBeDefined()

    const rubric = readRepoFile(DESIGN_MD_RUBRIC_PREVIEW)
    const start = rubric.indexOf("## Item 4")
    const rubricItem4 = rubric.slice(start, rubric.indexOf("\n## ", start + 1))
    expect(rubricItem4).toContain(`**${label}.**`)
    expect(
      zoneTables(rubricItem4),
      "the zone table sits in that item"
    ).toHaveLength(1)
  })
})

/**
 * The kinds of explanation the md cannot carry either. The author never gets the rubric path, so
 * its prompt keeps its own copy of the rubric's list, and the two must carry it word for word
 * (case and line breaks aside).
 */
function cannotSayList(text: string, what: string): string {
  const m = /cannot say either[.:]\**\s+([\s\S]*?accessibility caveat)\./.exec(
    text
  )
  const where = `${what}, from "cannot say either" to "accessibility caveat."`
  return defined(m?.[1], where).replace(/\s+/g, " ").toLowerCase()
}

describe("/design-md preview prompts — what the md cannot say either", () => {
  it("the author prompt carries the rubric's list word for word", () => {
    expect(
      cannotSayList(
        readRepoFile(PREVIEW_HTML_AUTHOR_AGENT),
        "the author prompt's list"
      )
    ).toBe(
      cannotSayList(readRepoFile(DESIGN_MD_RUBRIC_PREVIEW), "the rubric's list")
    )
  })
})
