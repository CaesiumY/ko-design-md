// Board prep, research rounds: where each step of the research leaves its
// files, and which step's work is still missing. A step is done when the file
// its script writes last is there (the checked design, a round's bundle plan,
// a round's adoption table), so a run broken off and called again in another
// session skips what is done; the workflows themselves cannot read files.

import { existsSync, readdirSync } from "node:fs"
import { join } from "node:path"
import type { AbsenceGroup, Bundle } from "./bundles"
import type { Angle } from "./research-design"

/** The research folder, relative to the entry cache. */
export const RESEARCH_DIR = "board-prep/research"
/** The checked design, written when the draft passes the path check. */
export const DESIGN_FILE = "design.json"
/** A round's angle list from the second round on, in the round's folder. */
export const ANGLES_FILE = "angles.json"
/** A round's bundle plan: the refute workflow's args. */
export const BUNDLES_FILE = "bundles.json"
/** A round's adoption table. */
export const ADOPTED_FILE = "adopted.json"

/** What `bundles.json` holds: the refute workflow's args for the round. */
export interface BundlePlan {
  round: number
  lenses: Array<string>
  bundles: Array<Bundle>
  absence: Array<AbsenceGroup>
}

const ROUND = /^round-(\d+)$/

/** Round n's folder name under the research folder. */
export const roundFolder = (round: number) => `round-${round}`
/** Round n's folder, given the research folder. */
export const roundDir = (researchDir: string, round: number) =>
  join(researchDir, roundFolder(round))

/** The round numbers that have a folder under the research folder, in order. */
export function roundsIn(researchDir: string): Array<number> {
  if (!existsSync(researchDir)) return []
  return readdirSync(researchDir)
    .flatMap((name) => {
      const n = ROUND.exec(name)?.[1]
      return n === undefined ? [] : [Number(n)]
    })
    .sort((a, b) => a - b)
}

/**
 * The claim files an extraction round should have left and has not: one per
 * angle, and a second read for an angle read twice. Relative to the round.
 */
export function missingClaims(
  angles: Array<Pick<Angle, "id" | "double_read">>,
  present: Array<string>
): Array<string> {
  return angles.flatMap((a) =>
    [
      `claims/${a.id}.json`,
      ...(a.double_read ? [`claims/${a.id}.read2.json`] : []),
    ].filter((file) => !present.includes(file))
  )
}

/**
 * The verify files a refute round should have left and has not: each
 * bundle's clusters and lens verdicts, and each absence re-check.
 */
export function missingVerify(
  plan: Pick<BundlePlan, "lenses" | "bundles" | "absence">,
  present: Array<string>
): Array<string> {
  return [
    ...plan.bundles.flatMap((b) => [
      `verify/${b.key}-clusters.json`,
      ...plan.lenses.map((lens) => `verify/${b.key}-${lens}.json`),
    ]),
    ...plan.absence.map((g) => `verify/${g.file}`),
  ].filter((file) => !present.includes(file))
}
