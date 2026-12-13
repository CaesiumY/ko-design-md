import { describe, expect, it } from "vitest"
import {
  entriesMatchingNothing,
  isMigrated,
  judgeTscRun,
  parseMigrationList,
} from "./unchecked-index"

const ENTRIES = ["src/og/", "src/lib/contrast-*"]

describe("parseMigrationList", () => {
  it("reads one entry per line, skipping blank lines and # comments", () => {
    const text = [
      "# header",
      "",
      "e2e/support/",
      "src/lib/contrast-*",
      "src/lib/defined.ts",
      "src/og/",
      "",
    ].join("\n")
    expect(parseMigrationList(text)).toEqual([
      "e2e/support/",
      "src/lib/contrast-*",
      "src/lib/defined.ts",
      "src/og/",
    ])
  })

  it("reads CRLF line endings the same", () => {
    expect(parseMigrationList("src/og/\r\nsrc/routes/\r\n")).toEqual([
      "src/og/",
      "src/routes/",
    ])
  })

  it.each([
    ["src/og", /end with `\/`/],
    ["src/*/a.ts", /only at the end/],
    ["./src/og/", /repository-relative/],
    ["/src/og/", /repository-relative/],
    ["src\\og\\", /forward slashes/],
    [" src/og/", /spaces/],
    ["*", /whole repository/],
  ])("refuses the entry %j", (entry, message) => {
    expect(() => parseMigrationList(entry)).toThrow(message)
  })

  it("refuses an unsorted list, naming the line out of order", () => {
    expect(() => parseMigrationList("src/routes/\nsrc/og/\n")).toThrow(
      /`src\/og\/` .*sorted/
    )
  })

  it("refuses an entry listed twice", () => {
    expect(() => parseMigrationList("src/og/\nsrc/og/\n")).toThrow(/twice/)
  })
})

describe("entriesMatchingNothing", () => {
  it("names the entries no file falls under, so a typo cannot check nothing", () => {
    const files = ["src/og/render.ts", "src/lib/contrast.ts"]
    expect(
      entriesMatchingNothing(
        ["src/lib/contrast*", "src/lib/contrsat-*", "src/og/", "src/routs/"],
        files
      )
    ).toEqual(["src/lib/contrsat-*", "src/routs/"])
  })
})

describe("isMigrated", () => {
  const entries = [
    ".claude/skills/",
    "e2e/support/catalog.ts",
    "src/lib/contrast*",
    "src/lib/preview-*",
    "src/og/",
  ]
  it.each([
    ["src/og/render.ts", true],
    ["src/og/fonts/load.ts", true],
    [".claude/skills/design-md/scripts/oklch-table/table.ts", true],
    ["e2e/support/catalog.ts", true],
    ["src/lib/contrast.ts", true],
    ["src/lib/contrast-pairs.test.ts", true],
    ["src/lib/preview-zones.ts", true],
    ["src\\og\\render.ts", true],
  ])("covers %s", (path, want) => {
    expect(isMigrated(path, entries)).toBe(want)
  })
  it.each([
    ["src/og-x.ts", false],
    ["src/ogre/a.ts", false],
    ["src/lib/preview.ts", false],
    ["src/lib/preview-dir/a.ts", false],
    ["e2e/support/catalog.test.ts", false],
    ["e2e/support/catalog.ts.bak", false],
    ["scripts/src/og/a.ts", false],
  ])("leaves out %s", (path, want) => {
    expect(isMigrated(path, entries)).toBe(want)
  })
})

describe("judgeTscRun", () => {
  it("keeps errors in listed paths and drops errors elsewhere", () => {
    const output = [
      "src/og/card.ts(3,5): error TS2532: Object is possibly 'undefined'.",
      "src/lib/frontmatter.ts(9,1): error TS2532: Object is possibly 'undefined'.",
      "src/lib/contrast-pairs.ts(12,7): error TS2345: Argument of type 'string | undefined'.",
    ].join("\n")
    const verdict = judgeTscRun({ status: 2, output }, ENTRIES)
    expect(verdict.failures).toEqual([
      "src/og/card.ts(3,5): error TS2532: Object is possibly 'undefined'.",
      "src/lib/contrast-pairs.ts(12,7): error TS2345: Argument of type 'string | undefined'.",
    ])
    expect(verdict.ignored).toBe(1)
  })

  it("keeps or drops an error's indented continuation lines with the error", () => {
    const output = [
      "scripts/a.ts(1,1): error TS2345: Argument of type 'string | undefined'.",
      "  Type 'undefined' is not assignable to type 'string'.",
      "src/og/b.ts(2,2): error TS2345: Argument of type 'number | undefined'.",
      "  Type 'undefined' is not assignable to type 'number'.",
    ].join("\n")
    const verdict = judgeTscRun({ status: 2, output }, ENTRIES)
    expect(verdict.failures).toEqual([
      "src/og/b.ts(2,2): error TS2345: Argument of type 'number | undefined'.\n" +
        "  Type 'undefined' is not assignable to type 'number'.",
    ])
    expect(verdict.ignored).toBe(1)
  })

  it("passes a run with no errors", () => {
    expect(judgeTscRun({ status: 0, output: "" }, ENTRIES)).toEqual({
      failures: [],
      ignored: 0,
    })
  })

  it("fails an error that names no file, such as a broken tsconfig", () => {
    const output =
      "error TS5023: Unknown compiler option 'noUncheckedIndexAccess'."
    expect(judgeTscRun({ status: 1, output }, ENTRIES).failures).toEqual([
      output,
    ])
  })

  it("fails a nonzero exit that printed no diagnostics", () => {
    const verdict = judgeTscRun({ status: 1, output: "" }, ENTRIES)
    expect(verdict.failures).toHaveLength(1)
    expect(verdict.failures[0]).toMatch(/exit 1/)
  })

  it("fails a run that has no exit status, because tsc never finished", () => {
    const output =
      "src/lib/frontmatter.ts(9,1): error TS2532: Object is possibly 'undefined'."
    const verdict = judgeTscRun({ status: null, output }, ENTRIES)
    expect(verdict.failures).toHaveLength(1)
    expect(verdict.failures[0]).toMatch(/no exit status/)
  })
})
