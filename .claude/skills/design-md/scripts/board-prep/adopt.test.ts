import { join } from "node:path"
import { describe, expect, it } from "vitest"
import {
  DESIGN_MD_BOARD_PREP_KB_ADOPTED,
  DESIGN_MD_BOARD_PREP_KB_CLAIMS,
  readRepoFile,
} from "../../../../../src/lib/skill-asset-paths"
import { adoptRound, readRound } from "./adopt"
import type { RoundInput } from "./adopt"

// Merging and adoption: the clusters and the three lenses' verdicts of one
// round, read from their files and turned into the adoption table by the rule
// in board-prep/README.md. The KB reference input has the round folder's
// layout (claims/ and verify/ side by side), and its adoption table is what
// the rule made from it.

const kbRound = join(process.cwd(), DESIGN_MD_BOARD_PREP_KB_CLAIMS, "..")
const kbTable = () => JSON.parse(readRepoFile(DESIGN_MD_BOARD_PREP_KB_ADOPTED))

describe("adoption, on the KB reference input", () => {
  it("makes the KB adoption table", () => {
    expect(adoptRound(readRound(kbRound))).toEqual(kbTable())
  })

  it("counts the same when run again", () => {
    const first = adoptRound(readRound(kbRound))
    const second = adoptRound(readRound(kbRound))
    expect(second).toEqual(first)
    expect(second.totals.by_status).toEqual({
      채택: 7,
      "정정 채택": 7,
      반증: 2,
      미확인: 1,
    })
  })
})

// A round small enough to read: one bundle, two lenses, cases the KB input
// does not have.
const verdict = (
  cluster_id: string,
  text: string,
  corrected: Partial<Record<"statement" | "value" | "kind", string>> = {}
) => ({
  cluster_id,
  representative_id: "",
  verdict: text,
  corrected_statement: corrected.statement ?? "",
  corrected_value: corrected.value ?? "",
  corrected_kind: corrected.kind ?? "",
  how_checked: "열어 보았다",
  evidence: "raw/a.css 1줄",
})

const claim = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  statement: `${id} 의 문장`,
  value: `${id} 의 값`,
  kind: "관측",
  layer: "web",
  source_url: "https://example.com/",
  evidence: "raw/a.css",
  quote: "",
  absence: false,
  ...over,
})

const cluster = (id: string, members: Array<string>, over = {}) => ({
  cluster_id: id,
  representative_id: members[0] ?? "",
  member_ids: members,
  statement: `${id} 묶음 문장`,
  value: `${id} 묶음 값`,
  kind: "관측",
  layer: "web",
  source_url: "https://example.com/",
  evidence: "raw/a.css",
  absence: false,
  conflict: "",
  ...over,
})

const small = (): RoundInput => ({
  lenses: ["value", "layer"],
  claims: [
    {
      angle: "css",
      file: "claims/css.json",
      claims: ["a", "b", "c", "d", "e"].map((id) => claim(id)),
    },
  ],
  clusters: [
    {
      bundle: "web",
      clusters: [
        cluster("web-c1", ["a"]),
        cluster("web-c2", ["b"]),
        cluster("web-c3", ["c"]),
        cluster("web-c4", ["d"], { statement: "", value: "", kind: "" }),
      ],
    },
  ],
  verdicts: [
    {
      bundle: "web",
      lens: "value",
      verdicts: [
        verdict("web-c1", "확인"),
        verdict("web-c2", "확인"),
        verdict("web-c3", "그런 것 같다", { value: "고친 값" }),
        verdict("web-c4", "정정", { value: "d 의 고친 값" }),
      ],
    },
    {
      bundle: "web",
      lens: "layer",
      verdicts: [
        verdict("web-c2", "확인. 층도 맞다"),
        verdict("web-c3", "확인", { statement: "확인인데 고친 문장" }),
        verdict("web-c4", "확인"),
      ],
    },
  ],
  absence: [],
})

const rowOf = (table: ReturnType<typeof adoptRound>, id: string) =>
  [...table.adopted, ...table.refuted, ...table.unverified].find(
    (row) => row.cluster_id === id
  )

describe("adoption, on cases the KB input lacks", () => {
  it("counts a cluster a lens file leaves out as unchecked", () => {
    const row = rowOf(adoptRound(small()), "web-c1")
    expect(row?.tally).toEqual({
      confirm: 1,
      corrected: 0,
      refute: 0,
      unchecked: 1,
    })
    expect(row?.status).toBe("미확인")
    expect(row?.votes.layer?.verdict).toBe("미검토")
  })

  it("reads a verdict under none of the five names as unverified", () => {
    const row = rowOf(adoptRound(small()), "web-c3")
    expect(row?.tally).toEqual({
      confirm: 1,
      corrected: 0,
      refute: 0,
      unchecked: 0,
    })
    expect(row?.status).toBe("미확인")
  })

  it.each(["확인되지 않음", "확인 불가", "정정할 것 없음", "반증 없음"])(
    "counts no vote for a verdict that only starts with a name: %s",
    (word) => {
      const input = small()
      input.verdicts = input.verdicts.map((file) =>
        file.lens !== "value"
          ? file
          : {
              ...file,
              verdicts: file.verdicts.map((v) =>
                v.cluster_id === "web-c2" ? { ...v, verdict: word } : v
              ),
            }
      )
      const row = rowOf(adoptRound(input), "web-c2")
      expect(row?.tally).toEqual({
        confirm: 1,
        corrected: 0,
        refute: 0,
        unchecked: 0,
      })
      expect(row?.status).toBe("미확인")
    }
  )

  it.each([
    "확인 (근거: 원문)",
    "확인 : 원문 그대로",
    "확인 - 원문 그대로",
    "확인 — 원문 그대로",
  ])("counts a name with a spaced note as that name: %s", (word) => {
    const input = small()
    input.verdicts = input.verdicts.map((file) =>
      file.lens !== "value"
        ? file
        : {
            ...file,
            verdicts: file.verdicts.map((v) =>
              v.cluster_id === "web-c2" ? { ...v, verdict: word } : v
            ),
          }
    )
    const row = rowOf(adoptRound(input), "web-c2")
    expect(row?.tally).toEqual(rowOf(adoptRound(small()), "web-c2")?.tally)
  })

  it("uses no rewrite written under a verdict other than 정정", () => {
    const row = rowOf(adoptRound(small()), "web-c3")
    expect(row?.statement).toBe("web-c3 묶음 문장")
    expect(row?.value).toBe("web-c3 묶음 값")
    expect(row?.original).toBeUndefined()
  })

  it("falls back to the representative claim where the cluster is empty", () => {
    const row = rowOf(adoptRound(small()), "web-c4")
    expect(row?.status).toBe("정정 채택")
    expect(row?.statement).toBe("d 의 문장")
    expect(row?.value).toBe("d 의 고친 값")
    expect(row?.original).toEqual({
      statement: "d 의 문장",
      value: "d 의 값",
      kind: "관측",
    })
  })

  it("files each row under its status and counts the table from its rows", () => {
    const table = adoptRound(small())
    expect(table.adopted.map((r) => r.cluster_id)).toEqual(["web-c2", "web-c4"])
    expect(table.refuted).toEqual([])
    expect(table.unverified.map((r) => r.cluster_id)).toEqual([
      "web-c1",
      "web-c3",
    ])
    expect(table.totals).toEqual({
      clusters: 4,
      claims_covered: 4,
      claims_total: 5,
      by_status: { 미확인: 2, 채택: 1, "정정 채택": 1 },
    })
    expect(table.by_bundle).toEqual({
      web: { 미확인: 2, 채택: 1, "정정 채택": 1 },
    })
    expect(table.coverage).toEqual({ web: { clusters: 4, members: 4 } })
    expect(table.orphan_claims).toEqual(["e"])
  })

  it("names a member that is no claim and a cluster listed twice", () => {
    const input = small()
    const web = input.clusters[0]
    web?.clusters.push(cluster("web-c1", ["zz"]))
    expect(adoptRound(input).problems).toEqual([
      "web-c1 is listed more than once",
      "web-c1 names zz, which is no claim of the round",
    ])
  })
})
