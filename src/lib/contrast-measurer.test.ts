import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import {
  MEASURING_FILES,
  changedParts,
  measuringState,
} from "./contrast-measurer"
import { importClosure } from "./import-closure"

const WORKFLOW = [
  "jobs:",
  "  build:",
  "    runs-on: ubuntu-latest",
  "  contrast:",
  "    runs-on: ubuntu-24.04",
  "    env:",
  '      NOTO_CJK_VERSION: "1:2023"',
  "    steps:",
  "      - run: install",
  "",
].join("\n")
const JOB = "the contrast job in .github/workflows/ci.yml"
const LOCKFILE =
  "packages:\n\n  playwright-core@1.65.1:\n    resolution: {}\n\n  playwright@1.65.1:\n    resolution: {}\n"
const BASELINE = (row: string, widths = "375, 1440"): string =>
  [
    `export const BASELINE_WIDTHS = [${widths}]`,
    "export const BASELINE_TABLE = `\\",
    "| slug | theme | kind | measured | elements | fail | borderline | indeterminate |",
    "| --- | --- | --- | --- | --- | --- | --- | --- |",
    `${row}\``,
    "",
  ].join("\n")

const TREE = {
  blobs: new Map([
    ["scripts/audit-contrast-collector.ts", "aaa"],
    ["public/preview/_runtime/frame.css", "bbb"],
  ]),
  workflow: WORKFLOW,
  lockfile: LOCKFILE,
  baseline: BASELINE("| a |"),
}
const changed = (over: Partial<typeof TREE>): Array<string> =>
  changedParts(measuringState(TREE), measuringState({ ...TREE, ...over }))

describe("the state of the measuring code", () => {
  it("is the same for the same files", () => {
    expect(changed({})).toEqual([])
  })

  it.each<[string, Partial<typeof TREE>, Array<string>]>([
    [
      "a measuring file edited, one added and one gone",
      {
        blobs: new Map([
          ["scripts/audit-contrast-collector.ts", "ccc"],
          ["public/preview/_runtime/new.css", "ddd"],
        ]),
      },
      [
        "public/preview/_runtime/frame.css (gone)",
        "public/preview/_runtime/new.css (new)",
        "scripts/audit-contrast-collector.ts",
      ],
    ],
    [
      "the font",
      { workflow: WORKFLOW.replace("1:2023", "1:2024") },
      ["fonts-noto-cjk 1:2023 → 1:2024", JOB],
    ],
    [
      "the runner's OS, of the contrast job alone",
      {
        workflow: WORKFLOW.replace("24.04", "26.04").replace("latest", "22.04"),
      },
      ["runner OS ubuntu-24.04 → ubuntu-26.04", JOB],
    ],
    [
      "a step of the contrast job, which may set up the fonts another way",
      { workflow: WORKFLOW.replace("run: install", "run: install --deps") },
      [JOB],
    ],
    [
      "Playwright, which brings Chromium",
      { lockfile: LOCKFILE.replaceAll("1.65.1", "1.66.0") },
      ["playwright 1.65.1 → 1.66.0"],
    ],
    [
      "the widths, in the file that also holds the table",
      { baseline: BASELINE("| a |", "375") },
      ["src/lib/contrast-baseline.ts (outside the table)"],
    ],
  ])("names %s", (_, over, names) => {
    expect(changed(over)).toEqual(names)
  })

  it("leaves out the recorded table and the rest of the workflow, which measure nothing", () => {
    expect(
      changed({ baseline: BASELINE("| b |"), workflow: `# 말\n${WORKFLOW}` })
    ).toEqual([])
  })

  it("refuses a tree where a version is not written the way it is read", () => {
    expect(() =>
      measuringState({ ...TREE, workflow: "jobs:\n  contrast: {}\n" })
    ).toThrow(/NOTO_CJK_VERSION/)
    expect(() => measuringState({ ...TREE, lockfile: "" })).toThrow(
      /playwright/
    )
  })

  it("reads the versions this repository writes", () => {
    const state = measuringState({
      blobs: new Map(),
      workflow: readFileSync(".github/workflows/ci.yml", "utf8"),
      lockfile: readFileSync("pnpm-lock.yaml", "utf8"),
      baseline: readFileSync("src/lib/contrast-baseline.ts", "utf8"),
    })
    expect(state["runner OS"]).toMatch(/^ubuntu-\d/)
    expect(state["fonts-noto-cjk"]).toMatch(/^\d/)
    expect(state["playwright"]).toMatch(/^\d/)
  })
})

describe("the files that measure", () => {
  it("are every file the gate and the classification of its rows import", () => {
    const apart = [
      // Read apart from its table (above).
      "src/lib/contrast-baseline.ts",
      // Which previews are measured, not what any of them measures.
      "scripts/audit-contrast-slugs.ts",
      "src/lib/preview-layout.ts",
      // The self-check's fixtures.
      "scripts/audit-contrast-oracle.ts",
    ]
    const read = importClosure([
      "scripts/audit-contrast.ts",
      "src/lib/contrast-pairs.ts",
    ]).filter((f) => !apart.includes(f))
    expect([...MEASURING_FILES].sort()).toEqual(
      ["public/preview/_runtime", ...read].sort()
    )
  })
})
