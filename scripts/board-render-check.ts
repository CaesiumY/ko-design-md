// What `pnpm check:board-render` expects of the fixture board it draws, and how
// one run is judged. Kept apart from the command, which needs a browser.

import type { RenderReport } from "../.claude/skills/design-md/scripts/board-prep/render-report"

/** How many findings of each kind a render reports. */
type Findings = Record<keyof RenderReport, number>

const NONE: Findings = {
  taller: 0,
  wider: 0,
  clipped: 0,
  overlaps: 0,
  brokenImg: 0,
  holes: 0,
  err: 0,
}

/** The findings planted in each artboard of the fixture. */
export const BOARD_FINDINGS: Record<string, Findings> = {
  Main: NONE,
  Overlap: { ...NONE, overlaps: 1 },
  Clipped: { ...NONE, clipped: 1 },
}

/** `board-prep:render` exits with this when an artboard has a finding. */
const HAS_FINDINGS = 4

const count = (value: RenderReport[keyof RenderReport]): number =>
  typeof value === "number" ? value : value.length

/**
 * What differs from the expected render, one line each; none when it matches.
 * `reports` holds each artboard's report, null when the render left none.
 */
export function boardRenderProblems(
  status: number | null,
  reports: Record<string, RenderReport | null>
): Array<string> {
  const problems: Array<string> = []
  if (status !== HAS_FINDINGS)
    problems.push(`exit ${status ?? "none"}, expected ${HAS_FINDINGS}`)
  for (const [name, expected] of Object.entries(BOARD_FINDINGS)) {
    const report = reports[name] ?? null
    if (report === null) {
      problems.push(`${name}: no render-report.json`)
      continue
    }
    for (const key of Object.keys(expected) as Array<keyof Findings>) {
      const got = count(report[key])
      if (got !== expected[key])
        problems.push(`${name}: ${key}=${got}, expected ${expected[key]}`)
    }
  }
  return problems
}
