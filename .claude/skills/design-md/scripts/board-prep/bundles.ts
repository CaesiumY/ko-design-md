// Board prep, claim bundles: the extraction round's claim files gathered into
// bundles, one layer each, for the cluster-and-refute workflow. One cluster
// agent and three refuters run per bundle, so a bundle's size is what a
// refuter has to re-open; past the limit a bundle is split. The workflow takes
// the bundles and the absence groups as its args, since a workflow script
// cannot read files itself.

import { readFileSync, readdirSync } from "node:fs"
import { join, posix } from "node:path"
import type { AbsenceCheck, Angle } from "./research-design"

/**
 * The most claims one bundle holds. A refuter re-opens the source of each
 * cluster's representative; the refute prompt lets it leave clusters past 90
 * unchecked, and reference claims fold into clusters at about 0.77 a claim
 * (22 claims, 17 clusters), so 100 claims come to about 77 clusters.
 */
export const BUNDLE_CLAIM_LIMIT = 100

/**
 * The refute lenses the workflow runs per bundle, passed as its `lenses` arg:
 * the value against its source, the kind and layer, and the statement's reach.
 */
export const REFUTE_LENSES = ["value", "layer", "reach"] as const

/** The fields of a claim this script reads. */
export interface Claim {
  id: string
  statement: string
  absence: boolean
  evidence?: string
  source_url?: string
}

/** One claim file: `claims/{angle}.json`, or `{angle}.read2.json`. */
export interface ClaimFile {
  angle: string
  /** Relative to the round folder, forward-slash. */
  file: string
  claims: Array<Claim>
}

/** The part of one claim file a bundle covers. */
export interface BundleSource {
  angle: string
  file: string
  ids: Array<string>
}

export interface Bundle {
  /** File-safe; the workflow writes `verify/{key}-clusters.json`. */
  key: string
  title: string
  layer: string
  sources: Array<BundleSource>
  claims: number
}

/** One absence re-check: one agent, written to `verify/{file}`. */
export interface AbsenceGroup {
  /** The bundle key, or empty for design checks no bundle reads. */
  bundle: string
  file: string
  related: Array<string>
  claims: Array<string>
  /** Some claim names a public address the agent can open again. */
  browser: boolean
}

const READ2 = /\.read2\.json$/

/** Reads the claim files in a round's `claims` folder. */
export function readClaimFiles(claimsDir: string): {
  files: Array<ClaimFile>
  problems: Array<string>
} {
  const files: Array<ClaimFile> = []
  const problems: Array<string> = []
  for (const name of readdirSync(claimsDir)
    .filter((n) => n.endsWith(".json"))
    .sort()) {
    const file = `claims/${name}`
    let claims: unknown
    try {
      claims = (
        JSON.parse(readFileSync(join(claimsDir, name), "utf8")) as {
          claims?: unknown
        }
      ).claims
    } catch {
      problems.push(`${file} is not JSON`)
      continue
    }
    if (
      !Array.isArray(claims) ||
      !claims.every(
        (c: Partial<Claim> | null) =>
          typeof c?.id === "string" && typeof c.statement === "string"
      )
    ) {
      problems.push(`${file}: claims must be a list with an id and statement`)
      continue
    }
    files.push({
      angle: name.replace(READ2, "").replace(/\.json$/, ""),
      file,
      claims: (claims as Array<Claim>).map((c) => ({
        ...c,
        absence: c.absence === true,
      })),
    })
  }
  return { files, problems }
}

const slug = (layer: string) =>
  layer
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")

// The design re-check no bundle reads writes `design-absence.json`, so no
// bundle is keyed `design`.
const RESERVED_KEYS = ["design"]

/**
 * Gathers the claim files into bundles: angles of one layer together, in the
 * design's order, a new bundle when the next angle would pass `limit`. An
 * angle larger than the limit starts a bundle and is cut into pieces. Both
 * reads of an angle stay together, since clustering is where they meet: a cut
 * angle's pieces take the same claim positions from each read. Keys are
 * unique, a later bundle whose key is taken getting `-2`, `-3`.
 */
export function planBundles(
  angles: Array<Pick<Angle, "id" | "layer">>,
  files: Array<ClaimFile>,
  limit = BUNDLE_CLAIM_LIMIT
): Array<Bundle> {
  const known = new Set(angles.map((a) => a.id))
  const stray = files.find((f) => !known.has(f.angle))
  if (stray) throw new Error(`${stray.file} is for no angle of the design`)
  const layers = [...new Set(angles.map((a) => a.layer))]
  const planned = layers.flatMap((layer, i) => {
    const groups: Array<Array<BundleSource>> = []
    let current: Array<BundleSource> = []
    let size = 0
    const close = () => {
      if (current.length > 0) groups.push(current)
      current = []
      size = 0
    }
    const add = (angle: string, file: string, ids: Array<string>) => {
      if (ids.length === 0) return
      current.push({ angle, file, ids })
      size += ids.length
    }
    for (const angle of angles.filter((a) => a.layer === layer)) {
      const own = files.filter((f) => f.angle === angle.id)
      const count = own.reduce((n, f) => n + f.claims.length, 0)
      if (count === 0) continue
      if (size + count > limit) close()
      if (count <= limit) {
        for (const f of own)
          add(
            angle.id,
            f.file,
            f.claims.map((c) => c.id)
          )
        continue
      }
      // Each piece takes the same positions from every read, as many as fit;
      // under a limit smaller than the reads, one claim of each.
      const step = Math.max(1, Math.floor(limit / own.length))
      const longest = Math.max(...own.map((f) => f.claims.length))
      for (let at = 0; at < longest; at += step) {
        close()
        for (const f of own)
          add(
            angle.id,
            f.file,
            f.claims.slice(at, at + step).map((c) => c.id)
          )
      }
    }
    close()
    const base = slug(layer) || `layer-${i + 1}`
    return groups.map((sources, n) => ({
      key: groups.length > 1 ? `${base}-${n + 1}` : base,
      title: groups.length > 1 ? `${layer} (${n + 1}/${groups.length})` : layer,
      layer,
      sources,
      claims: sources.reduce((k, s) => k + s.ids.length, 0),
    }))
  })
  const used = new Set(RESERVED_KEYS)
  return planned.map((bundle) => {
    let key = bundle.key
    for (let n = 2; used.has(key); n++) key = `${bundle.key}-${n}`
    used.add(key)
    return { ...bundle, key }
  })
}

// Two paths overlap when they are the same or one is a folder of the other.
const overlaps = (a: string, b: string) =>
  a === b || a.startsWith(`${b}/`) || b.startsWith(`${a}/`)

const designLine = (c: AbsenceCheck) =>
  `조사 설계: ${c.statement} (다시 열 자리: ${c.files.join(", ")})`

/**
 * The absence re-checks: per bundle, its claims marked absent and the design's
 * absence checks on files its angles read. A design check no bundle reads gets
 * a re-check of its own. A bundle with nothing to re-check gets none.
 */
export function collectAbsence(
  angles: Array<Pick<Angle, "id" | "files">>,
  bundles: Array<Bundle>,
  files: Array<ClaimFile>,
  checks: Array<AbsenceCheck>
): Array<AbsenceGroup> {
  const reads = (b: Bundle) =>
    angles
      .filter((a) => b.sources.some((s) => s.angle === a.id))
      .flatMap((a) => a.files.map((p) => posix.normalize(p)))
  const home = checks.map((c) =>
    bundles.findIndex((b) =>
      reads(b).some((p) => c.files.some((f) => overlaps(posix.normalize(f), p)))
    )
  )
  const groups = bundles.flatMap((b, i) => {
    const absent = b.sources.flatMap((s) =>
      (files.find((f) => f.file === s.file)?.claims ?? []).filter(
        (c) => c.absence && s.ids.includes(c.id)
      )
    )
    const own = checks.filter((_, k) => home[k] === i)
    if (absent.length + own.length === 0) return []
    return [
      {
        bundle: b.key,
        file: `${b.key}-absence.json`,
        related: [...new Set(b.sources.map((s) => s.file))],
        claims: [
          ...absent.map(
            (c) => `${c.id}: ${c.statement} (근거: ${c.evidence ?? ""})`
          ),
          ...own.map(designLine),
        ],
        browser: absent.some((c) => /^https?:\/\//.test(c.source_url ?? "")),
      },
    ]
  })
  const loose = checks.filter((_, k) => home[k] === -1)
  if (loose.length > 0)
    groups.push({
      bundle: "",
      file: "design-absence.json",
      related: [],
      claims: loose.map(designLine),
      browser: false,
    })
  return groups
}
