// What the contrast numbers were measured with, so that rows two CI runs
// measured are only put in one record when the same code measured them
// (`pnpm audit:contrast:rebaseline <run id> --merge <ref>`).
//
// Pure: the caller reads the files out of a git tree (scripts/contrast-merge.ts).
// What the repository does not write down cannot be told here, a runner image
// updated under the same OS name above all; CI's `contrast` job measures every
// preview again and catches that.

import { createHash } from "node:crypto"
import { parse } from "yaml"
import { withoutBaselineTable } from "./contrast-rebaseline"

/**
 * The files whose code decides a row: what the gate imports, what classifies
 * its rows, and the frame every preview loads. `contrast-measurer.test.ts`
 * holds the list to the imports. `src/lib/contrast-baseline.ts` is not on it
 * because every rebaseline rewrites its table; `measuringState` reads the rest
 * of that file. Nor is the code that picks which previews are measured
 * (`scripts/audit-contrast-slugs.ts`): it decides no number in a row.
 */
export const MEASURING_FILES: ReadonlyArray<string> = [
  "public/preview/_runtime",
  "scripts/audit-contrast-cell-overflow.ts",
  "scripts/audit-contrast-collector.ts",
  "scripts/audit-contrast-component-values.ts",
  "scripts/audit-contrast-fonts.ts",
  "scripts/audit-contrast-overflow.ts",
  "scripts/audit-contrast-sweep.ts",
  "scripts/audit-contrast.ts",
  "src/lib/cell-overflow.ts",
  "src/lib/clip-rules.ts",
  "src/lib/component-values.ts",
  "src/lib/content-types.ts",
  "src/lib/contrast-gradient.ts",
  "src/lib/contrast-pairs.ts",
  "src/lib/contrast-pseudo.ts",
  "src/lib/contrast-report.ts",
  "src/lib/contrast.ts",
  "src/lib/defined.ts",
  "src/lib/font-usage.ts",
  "src/lib/frontmatter-fence.ts",
  "src/lib/frontmatter-map-table.ts",
  "src/lib/frontmatter.ts",
  "src/lib/oklch-convert.ts",
  "src/lib/oklch-drift.ts",
  "src/lib/oklch-sync.ts",
  "src/lib/page-overflow.ts",
  "src/lib/restricted-ports.ts",
  "src/lib/unused-font-declarations.ts",
]

/** One git tree's measuring files, as read out of it. */
export interface MeasuringTree {
  /** The git blob id of every file at or under `MEASURING_FILES`, by path. */
  blobs: ReadonlyMap<string, string>
  /** `.github/workflows/ci.yml` */
  workflow: string
  /** `pnpm-lock.yaml` */
  lockfile: string
  /** `src/lib/contrast-baseline.ts` */
  baseline: string
}

/** By the name a message gives it: a file's blob id, or a version. */
export type MeasuringState = Readonly<Record<string, string>>

const VERSIONS = ["fonts-noto-cjk", "runner OS", "playwright"]

export function measuringState(tree: MeasuringTree): MeasuringState {
  const job = (
    parse(tree.workflow) as {
      jobs?: {
        contrast?: { "runs-on"?: string; env?: Record<string, string> }
      }
    } | null
  )?.jobs?.contrast
  const found = (value: string | undefined, what: string): string => {
    if (typeof value === "string" && value !== "") return value
    throw new Error(`cannot read ${what}`)
  }
  return {
    ...Object.fromEntries(tree.blobs),
    // Parsed, so a YAML comment does not count. A step or an env added around the
    // two versions below can move the fonts without either of them moving.
    "the contrast job in .github/workflows/ci.yml": digest(
      JSON.stringify(job ?? null)
    ),
    "src/lib/contrast-baseline.ts (outside the table)": digest(
      withoutBaselineTable(tree.baseline)
    ),
    "fonts-noto-cjk": found(
      job?.env?.["NOTO_CJK_VERSION"],
      "NOTO_CJK_VERSION of the contrast job in .github/workflows/ci.yml"
    ),
    "runner OS": found(
      job?.["runs-on"],
      "runs-on of the contrast job in .github/workflows/ci.yml"
    ),
    playwright: found(
      /^ {2}playwright@([^:(]+):$/m.exec(tree.lockfile)?.[1],
      "the playwright version in pnpm-lock.yaml"
    ),
  }
}

/** What differs from `before` to `after`, by name, sorted; empty when nothing. */
export function changedParts(
  before: MeasuringState,
  after: MeasuringState
): Array<string> {
  const names = [...new Set([...Object.keys(before), ...Object.keys(after)])]
  return names
    .sort()
    .filter((name) => before[name] !== after[name])
    .map((name) => {
      if (VERSIONS.includes(name))
        return `${name} ${before[name]} → ${after[name]}`
      if (before[name] === undefined) return `${name} (new)`
      return after[name] === undefined ? `${name} (gone)` : name
    })
}

/**
 * The state in one short value, for the record to keep beside each entry's
 * run: two entries with the same one were measured with the same code.
 */
export const measuringFingerprint = (state: MeasuringState): string =>
  digest(
    Object.entries(state)
      .map(([name, value]) => `${name} ${value}`)
      .sort()
      .join("\n")
  )

const digest = (text: string): string =>
  createHash("sha256").update(text).digest("hex").slice(0, 16)
