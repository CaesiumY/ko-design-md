import { readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { defined } from "./defined"

// The checklist in `docs/preview-contrast-baseline.md` says a new self-check
// panel adds its branch there; a panel left off it is a silent gap for reviewers.
//
// Panels come from the oracle's `PSEUDO_ANCHORS` and `COVER_ANCHORS` (the first
// `div.<panel>` of each `pathEnds`) and from the fixture headers' bullets that open with
// `` `.name` `` (or `` `.name::before` ``, several joined by "and"). The two are
// held equal, so a panel described in another shape is caught by its anchor. A
// name is read to its end (`.past2` is not `.past`). The canvas fixtures are one
// panel per document and are held by file name.
const ROOT = process.cwd()
const read = (file: string): string => readFileSync(join(ROOT, file), "utf8")

const oracle = read("scripts/audit-contrast-oracle.ts")
const anchorsFrom = ["const PSEUDO_ANCHORS", "const COVER_ANCHORS"].map(
  (name) => oracle.indexOf(name)
)
const anchored = new Set(
  anchorsFrom
    .flatMap((at) => [
      ...oracle
        .slice(at, oracle.indexOf("\n]\n", at))
        .matchAll(/pathEnds: "div\.([^\s.>:#[\]"]+)/g),
    ])
    .map((m) => defined(m[1], "the panel name"))
)

const header = ["pseudo-background.html", "unhit-cover.html"]
  .map((file) => read(`scripts/fixtures/${file}`))
  .map((fixture) => fixture.slice(0, fixture.indexOf("-->")))
  .join("\n")
const NAME = /`\.([\w-]+)(?:::[\w-]+)?`/g
const described = new Set(
  [
    ...header.matchAll(
      /^\s*- (`\.[\w-]+(?:::[\w-]+)?`(?:(?:,| and|, and) `\.[\w-]+(?:::[\w-]+)?`)*)/gm
    ),
  ].flatMap((m) =>
    [...defined(m[1], "the panel list").matchAll(NAME)].map((n) =>
      defined(n[1], "the panel name")
    )
  )
)

const doc = read("docs/preview-contrast-baseline.md")
const from = doc.indexOf("## 보류를 푸는 변경의 점검 목록")
const to = doc.indexOf("## Known gaps", from)
const section = doc.slice(from, to)
const firstBranch = section.indexOf("\n- **")
const names = (text: string): Set<string> =>
  new Set([...text.matchAll(NAME)].map((n) => defined(n[1], "the panel name")))
// The panels the section names before its first branch are the basic ones it
// says it leaves out; a panel counts as listed only under a branch, a bullet
// opening `- **…**`.
const basic = names(section.slice(0, firstBranch))
const listed = names(section.slice(firstBranch))

const canvases = readdirSync(join(ROOT, "scripts/fixtures")).filter((f) =>
  /^pseudo-canvas-.*\.html$/.test(f)
)

const missing = (want: Set<string>, have: Set<string>): Array<string> =>
  [...want].filter((name) => !have.has(name)).sort()

describe("the hold-release checklist", () => {
  it("is found, with the panels it is held to", () => {
    expect(from).toBeGreaterThan(-1)
    expect(to).toBeGreaterThan(from)
    expect(anchorsFrom).not.toContain(-1)
    expect(anchored.size).toBeGreaterThan(0)
  })

  it("has every anchored panel described in the fixture's header, and no other", () => {
    expect(missing(anchored, described)).toEqual([])
    expect(missing(described, anchored)).toEqual([])
  })

  it("names every anchored panel under a branch, or among the basic ones it leaves out", () => {
    expect(firstBranch).toBeGreaterThan(-1)
    expect(missing(anchored, new Set([...listed, ...basic]))).toEqual([])
  })

  it("leaves out only the basic panels that judge the composing itself", () => {
    // A closed list, so moving a panel out of the branches shows in this test.
    expect([...basic].sort()).toEqual(["cover", "opaque", "under", "veil"])
  })

  it("names no panel both under a branch and among the basic ones", () => {
    expect([...basic].filter((name) => listed.has(name)).sort()).toEqual([])
  })

  it("names every canvas fixture under a branch", () => {
    expect(canvases.length).toBeGreaterThan(0)
    const branches = section.slice(firstBranch)
    expect(canvases.filter((f) => !branches.includes(f))).toEqual([])
  })

  it("names no panel that has no anchor", () => {
    expect(missing(new Set([...listed, ...basic]), anchored)).toEqual([])
  })
})
