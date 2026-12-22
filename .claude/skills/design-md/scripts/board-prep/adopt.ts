// Board prep, merging and adoption: one round's clusters and the refute
// lenses' verdicts turned into the adoption table by the rule in
// board-prep/README.md (「채택 규칙」). The table is made again from the
// round's files on every call, never added to, so running it twice counts the
// same. The value ledger is written from the rows this table adopts.

import { existsSync, readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"
import { REFUTE_LENSES, readClaimFiles } from "./bundles"
import type { ClaimFile } from "./bundles"

/** The rule in one line, as the table carries it. */
export const ADOPTION_RULE =
  "확인(정정 포함) 2표 이상이고 반증 0표면 채택(정정이 있으면 정정 채택). 반증 1표라도 있으면 반증. 그 밖은 미확인. 정정이 1표라도 있으면 결과와 상관없이 문장, 값, 종류를 칸마다 마지막 정정의 것으로 쓰고 고치기 전 것을 original 에 남긴다."

const FIELDS = ["statement", "value", "kind"] as const
type Field = (typeof FIELDS)[number]

const NAMES = ["확인", "정정", "반증", "미확인", "미검토"] as const
type VoteName = (typeof NAMES)[number]

export type Status = "채택" | "정정 채택" | "반증" | "미확인"

export interface Cluster {
  cluster_id: string
  representative_id: string
  member_ids: Array<string>
  statement?: string
  value?: string
  kind?: string
  layer?: string
  source_url?: string
  evidence?: string
  absence?: boolean
  conflict?: string
}

export interface Verdict {
  cluster_id: string
  verdict: string
  corrected_statement?: string
  corrected_value?: string
  corrected_kind?: string
  how_checked?: string
  evidence?: string
}

export interface RoundInput {
  /** The lens keys, in the order their corrections apply. */
  lenses: ReadonlyArray<string>
  claims: Array<ClaimFile>
  clusters: Array<{ bundle: string; clusters: Array<Cluster> }>
  verdicts: Array<{ bundle: string; lens: string; verdicts: Array<Verdict> }>
  absence: Array<{ file: string; verdicts: Array<Record<string, unknown>> }>
  /** Files that could not be read, carried into the table's problems. */
  unread?: Array<string>
  /**
   * Cluster and verdict files without their list, and entries without the
   * fields the rule reads, by bundle. They are left out of `clusters` and
   * `verdicts`; the bundle is run again.
   */
  malformed?: Array<{ bundle: string; problem: string }>
}

export interface AdoptedRow {
  cluster_id: string
  bundle: string
  status: Status
  statement: string
  value: string
  kind: string
  layer: string
  source_url: string
  evidence: string
  quote: string
  absence: boolean
  original?: Record<Field, string>
  conflict: string
  representative_id: string
  member_ids: Array<string>
  votes: Record<
    string,
    { verdict: string; how_checked: string; evidence: string }
  >
  tally: {
    confirm: number
    corrected: number
    refute: number
    unchecked: number
  }
}

type Counts = Partial<Record<Status, number>>

export interface AdoptionTable {
  rule: string
  totals: {
    clusters: number
    claims_covered: number
    claims_total: number
    by_status: Counts
  }
  by_bundle: Record<string, Counts>
  coverage: Record<string, { clusters: number; members: number }>
  problems: Array<string>
  orphan_claims: Array<string>
  absence_recheck: Array<Record<string, unknown>>
  adopted: Array<AdoptedRow>
  refuted: Array<AdoptedRow>
  unverified: Array<AdoptedRow>
}

// A verdict is one of the five names, alone or with a note after a `.`, `:`,
// `;`, `,`, `(`, `-` or `—`, spaced or not. A name with more words after it
// (확인 불가, 확인되지 않음) is no vote of that name: here it counts as 미확인,
// and readRound sends the bundle back.
const voteName = (verdict: string): VoteName | undefined => {
  const text = verdict.trim()
  return NAMES.find(
    (name) =>
      text.startsWith(name) &&
      /^(?:$|\s*[.:;,(\-—])/.test(text.slice(name.length))
  )
}

const nameOf = (verdict: string): VoteName => voteName(verdict) ?? "미확인"

const text = (v: unknown) => (typeof v === "string" ? v : "")

/** Applies the adoption rule to every cluster of the round. */
export function adoptRound(input: RoundInput): AdoptionTable {
  const claimById = new Map(
    input.claims.flatMap((f) => f.claims.map((c) => [c.id, c] as const))
  )
  const problems = [...(input.unread ?? [])]
  const seen = new Set<string>()
  const covered = new Set<string>()
  const rows: Array<AdoptedRow> = []
  const coverage: AdoptionTable["coverage"] = {}

  for (const { bundle, clusters } of input.clusters) {
    const lensVerdicts = input.lenses.map(
      (lens) =>
        input.verdicts.find((f) => f.bundle === bundle && f.lens === lens)
          ?.verdicts ?? []
    )
    coverage[bundle] = {
      clusters: clusters.length,
      members: clusters.reduce((n, c) => n + c.member_ids.length, 0),
    }
    for (const cluster of clusters) {
      const id = cluster.cluster_id
      if (seen.has(id)) problems.push(`${id} is listed more than once`)
      seen.add(id)
      for (const member of cluster.member_ids)
        if (claimById.has(member)) covered.add(member)
        else
          problems.push(`${id} names ${member}, which is no claim of the round`)

      const rep = (claimById.get(cluster.representative_id) ?? {}) as Record<
        string,
        unknown
      >
      const own = (field: keyof Cluster) =>
        text(cluster[field]) || text(rep[field])
      const votes = lensVerdicts.map((list) =>
        list.find((v) => v.cluster_id === id)
      )
      const names = votes.map((v) => (v ? nameOf(v.verdict) : "미검토"))
      const count = (name: VoteName) => names.filter((n) => n === name).length
      const corrected = count("정정")
      const confirm = count("확인") + corrected
      const refute = count("반증")
      const status: Status =
        refute > 0
          ? "반증"
          : confirm < 2
            ? "미확인"
            : corrected > 0
              ? "정정 채택"
              : "채택"

      const uncorrected = {
        statement: own("statement"),
        value: own("value"),
        kind: own("kind"),
      }
      const rewritten = { ...uncorrected }
      votes.forEach((v, i) => {
        if (names[i] !== "정정" || v === undefined) return
        for (const field of FIELDS) {
          const fix = text(v[`corrected_${field}`])
          if (fix) rewritten[field] = fix
        }
      })

      rows.push({
        cluster_id: id,
        bundle,
        status,
        ...rewritten,
        layer: own("layer"),
        source_url: own("source_url"),
        evidence: own("evidence"),
        quote: text(rep.quote),
        absence: (cluster.absence ?? rep.absence) === true,
        ...(corrected > 0 ? { original: uncorrected } : {}),
        conflict: text(cluster.conflict),
        representative_id: cluster.representative_id,
        member_ids: cluster.member_ids,
        votes: Object.fromEntries(
          input.lenses.map((lens, i) => {
            const v = votes[i]
            return [
              lens,
              {
                verdict: v ? v.verdict : "미검토",
                how_checked: text(v?.how_checked),
                evidence: text(v?.evidence),
              },
            ]
          })
        ),
        tally: { confirm, corrected, refute, unchecked: count("미검토") },
      })
    }
  }

  const tallyOf = (list: Array<AdoptedRow>) => {
    const counts: Counts = {}
    for (const row of list) counts[row.status] = (counts[row.status] ?? 0) + 1
    return counts
  }
  const byBundle: AdoptionTable["by_bundle"] = {}
  for (const { bundle } of input.clusters)
    byBundle[bundle] = tallyOf(rows.filter((r) => r.bundle === bundle))
  const withStatus = (...statuses: Array<Status>) =>
    rows.filter((r) => statuses.includes(r.status))

  return {
    rule: ADOPTION_RULE,
    totals: {
      clusters: rows.length,
      claims_covered: covered.size,
      claims_total: claimById.size,
      by_status: tallyOf(rows),
    },
    by_bundle: byBundle,
    coverage,
    problems,
    orphan_claims: [...claimById.keys()].filter((id) => !covered.has(id)),
    absence_recheck: input.absence.flatMap(({ file, verdicts }) =>
      verdicts.map((v) => ({ file, ...v }))
    ),
    adopted: withStatus("채택", "정정 채택"),
    refuted: withStatus("반증"),
    unverified: withStatus("미확인"),
  }
}

const CLUSTERS = /^(.+)-clusters\.json$/

/**
 * Reads a round folder: `claims/` and `verify/`. A bundle is whatever has a
 * cluster file; a lens file is `{bundle}-{lens}.json`; an absence file is any
 * other with `absence` in its name.
 */
export function readRound(
  roundDir: string,
  lenses: ReadonlyArray<string> = REFUTE_LENSES
): RoundInput {
  const unread: Array<string> = []
  const claimsDir = join(roundDir, "claims")
  const claims = existsSync(claimsDir)
    ? readClaimFiles(claimsDir)
    : { files: [], problems: [] }
  unread.push(...claims.problems)
  const verifyDir = join(roundDir, "verify")
  const names = existsSync(verifyDir)
    ? readdirSync(verifyDir)
        .filter((n) => n.endsWith(".json"))
        .sort()
    : []
  const malformed: Array<{ bundle: string; problem: string }> = []
  // A bundle's cluster or verdict file without its list sends the bundle back;
  // an absence file without one is carried into the table's problems.
  const read = <T>(
    name: string,
    field: string,
    bundle?: string
  ): T | undefined => {
    try {
      const parsed = JSON.parse(
        readFileSync(join(verifyDir, name), "utf8")
      ) as Record<string, unknown>
      if (Array.isArray(parsed[field])) return parsed[field] as T
    } catch {
      // Reported below, as for a file without the list.
    }
    const problem = `verify/${name} has no ${field} list`
    if (bundle === undefined) unread.push(problem)
    else malformed.push({ bundle, problem })
    return undefined
  }
  const bundles = names.flatMap((n) => {
    const bundle = CLUSTERS.exec(n)?.[1]
    return bundle === undefined ? [] : [{ bundle, name: n }]
  })
  // The entries of a list that have the fields the rule reads; each other
  // one is named by its place in the file.
  const wellFormed = <T>(
    bundle: string,
    name: string,
    list: Array<unknown>,
    fields: (entry: Record<string, unknown>) => boolean,
    needs: string
  ): Array<T> =>
    list.flatMap((entry, i) => {
      const record = entry as Record<string, unknown> | null
      if (typeof record === "object" && record !== null && fields(record))
        return [entry as T]
      malformed.push({
        bundle,
        problem: `verify/${name}: entry ${i + 1} needs ${needs}`,
      })
      return []
    })
  const clusters = bundles.flatMap(({ bundle, name }) => {
    const list = read<Array<unknown>>(name, "clusters", bundle)
    if (!list) return []
    return [
      {
        bundle,
        clusters: wellFormed<Cluster>(
          bundle,
          name,
          list,
          (c) =>
            typeof c.cluster_id === "string" &&
            typeof c.representative_id === "string" &&
            Array.isArray(c.member_ids) &&
            c.member_ids.every((m) => typeof m === "string"),
          "a cluster_id, a representative_id and a member_ids list of strings"
        ),
      },
    ]
  })
  const verdicts = bundles.flatMap(({ bundle }) =>
    lenses.flatMap((lens) => {
      const name = `${bundle}-${lens}.json`
      if (!names.includes(name)) return []
      const list = read<Array<unknown>>(name, "verdicts", bundle)
      if (!list) return []
      return [
        {
          bundle,
          lens,
          verdicts: wellFormed<Verdict>(
            bundle,
            name,
            list,
            (v) =>
              typeof v.cluster_id === "string" &&
              typeof v.verdict === "string" &&
              voteName(v.verdict) !== undefined,
            "a cluster_id and a verdict of 확인, 정정, 반증, 미확인 or 미검토"
          ),
        },
      ]
    })
  )
  const taken = new Set([
    ...bundles.map((b) => b.name),
    ...bundles.flatMap((b) => lenses.map((l) => `${b.bundle}-${l}.json`)),
  ])
  const absence = names
    .filter((n) => !taken.has(n) && n.includes("absence"))
    .flatMap((name) => {
      const list = read<Array<Record<string, unknown>>>(name, "verdicts")
      return list ? [{ file: name, verdicts: list }] : []
    })
  return {
    lenses,
    claims: claims.files,
    clusters,
    verdicts,
    absence,
    unread,
    malformed,
  }
}
