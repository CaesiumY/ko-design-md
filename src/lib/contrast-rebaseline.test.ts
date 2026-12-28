import fs from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"
import { CONTRAST_BASELINE } from "./contrast-baseline"
import { paletteFingerprint, paletteOf } from "./contrast-pairs"
import {
  bandsHoldStatedShape,
  parseClassifiedRun,
  rebaseline,
  renderClassifiedRun,
  rewriteRecord,
} from "./contrast-rebaseline"
import type { RebaselineInput, RecordFiles } from "./contrast-rebaseline"
import type { Finding } from "./contrast-report"

// Every fixture here is a small stand-in for the real files, written out by
// hand so the expected text is not derived the way the code derives it.

const TOTALS_HEADER =
  "| slug | theme | kind | measured | elements | fail | borderline | indeterminate |"
const TOTALS_RULE = "| --- | --- | --- | --- | --- | --- | --- | --- |"
const PAIR_HEADER =
  "| slug | kind | both-published | observed-pair | one-token | no-token | total |"
const PAIR_RULE = "| --- | --- | --- | --- | --- | --- | --- |"

// Prose a person wrote. The command must hand every one of these lines back
// untouched.
const JUDGEMENT = [
  "같은 날 main 의 CI(run `999`)는 `gradient 5` 였다.",
  "재집계마다 그 구간은 비어 있었다.",
  "**어느 슬러그부터.** 고칠 수 있는 칸이 큰 쪽부터 본다.",
] as const

const DOC = [
  "# 프리뷰 대비 기준선",
  "",
  "## 슬러그별 총계",
  "",
  "게이트는 warn 행에도 줄을 출력한다.",
  "",
  TOTALS_HEADER,
  TOTALS_RULE,
  "| baemin | dark | text | 3 | 3 | 0 | 0 | 0 |",
  "| baemin | dark | non-text | 0 | 0 | 0 | 0 | 0 |",
  "| baemin | light | text | 3 | 3 | 0 | 0 | 0 |",
  "| baemin | light | non-text | 0 | 0 | 0 | 0 | 0 |",
  "| toss | dark | text | 4 | 4 | 0 | 0 | 0 |",
  "| toss | dark | non-text | 0 | 0 | 0 | 0 | 0 |",
  "| toss | light | text | 4 | 4 | 1 | 0 | 1 |",
  "| toss | light | non-text | 0 | 0 | 0 | 0 | 0 |",
  "",
  "합계는 적지 않는다.",
  "",
  "## 유보 사유",
  "",
  JUDGEMENT[0],
  "",
  "| 사유 | 건수 |",
  "| --- | --- |",
  "| filter | 1 |",
  "",
  "보류 행 수: 1",
  "",
  "- `gradient` — 그라디언트 위의 글자.",
  "",
  "## 발행색끼리의 경계선 (2026-09-27)",
  "",
  "분류한 `borderline` 0행을 frontmatter 와 대조했다.",
  JUDGEMENT[1],
  "",
  "```bash",
  "gh run download <run id> -n contrast-report -D <폴더>",
  "```",
  "",
  "**결과: `borderline` 0행 중 0행이 두 색 모두 발행 토큰인 쌍이다.**",
  "",
  PAIR_HEADER,
  PAIR_RULE,
  "",
  "## 미달의 발행색 분류 (2026-10-16)",
  "",
  "**결과: `fail` 1행 중 0행이 두 색 모두 발행 토큰인 쌍이다.**",
  "",
  PAIR_HEADER,
  PAIR_RULE,
  "| toss | text | 0 | 0 | 0 | 1 | 1 |",
  "",
  JUDGEMENT[2],
  "",
  "## 미달을 고칠 때",
  "",
].join("\n")

const BASELINE_BEFORE = [
  "// The recorded table.",
  "",
  'import { parseTotalsTable } from "./contrast-report"',
  "",
  "/** The recorded table, byte for byte as the document publishes it. */",
  "export const BASELINE_TABLE = `\\",
].join("\n")
const BASELINE_AFTER = [
  "`",
  "",
  "/** The recorded table as rows, parsed once. */",
  "export const CONTRAST_BASELINE = parseTotalsTable(BASELINE_TABLE)",
  "",
].join("\n")
const baselineSource = (table: Array<string>): string =>
  `${BASELINE_BEFORE}\n${table.join("\n")}${BASELINE_AFTER}`

const FILES: RecordFiles = {
  doc: DOC,
  baseline: baselineSource(DOC.split("\n").slice(6, 16)),
  classifiedRun: renderClassifiedRun(
    new Map([
      ["baemin", { run: "111", measurer: "a".repeat(16), held: {} }],
      ["toss", { run: "111", measurer: "a".repeat(16), held: { filter: 1 } }],
    ])
  ),
}

const MEASURER = "b".repeat(16)

// `ink` and `paper` are published; `#777777` is no token.
const ENTRY = [
  "---",
  "name: 예시",
  "colors:",
  "  ## 발행 팔레트",
  "  ink: oklch(0 0 0)   # #000000",
  "  paper: oklch(1 0 0)   # #ffffff",
  "---",
  "본문",
].join("\n")

const finding = (over: Partial<Finding>): Finding => ({
  slug: "toss",
  theme: "light",
  state: "default",
  kind: "text",
  path: "body > main .label",
  sample: "라벨",
  ratio: 7,
  threshold: 4.5,
  width: 375,
  verdict: "pass",
  blockers: [],
  opacityApprox: false,
  fg: "#000000",
  bg: "#ffffff",
  ...over,
})

// Run 222: toss gains a borderline row of two published colours, its fail row
// becomes a token on an unpublished colour, and one dark row is held for two
// reasons. baemin is measured once, in light non-text.
const FINDINGS: Array<Finding> = [
  finding({ path: "a", verdict: "fail", ratio: 4.48, fg: "#777777" }),
  finding({ path: "b", verdict: "borderline", ratio: 4.6 }),
  finding({ path: "c" }),
  finding({ path: "c", width: 1440 }),
  finding({
    path: "d",
    theme: "dark",
    verdict: "indeterminate",
    blockers: ["gradient", "overlay"],
  }),
  finding({ slug: "baemin", kind: "non-text", threshold: 3, path: "e" }),
]

const INPUT: RebaselineInput = {
  run: "222",
  findings: FINDINGS,
  previewSlugs: ["baemin", "toss"],
  entries: { baemin: ENTRY, toss: ENTRY },
  files: FILES,
  measurer: MEASURER,
}

const NEW_TOTALS = [
  TOTALS_HEADER,
  TOTALS_RULE,
  "| baemin | dark | text | 0 | 0 | 0 | 0 | 0 |",
  "| baemin | dark | non-text | 0 | 0 | 0 | 0 | 0 |",
  "| baemin | light | text | 0 | 0 | 0 | 0 | 0 |",
  "| baemin | light | non-text | 1 | 1 | 0 | 0 | 0 |",
  "| toss | dark | text | 1 | 1 | 0 | 0 | 1 |",
  "| toss | dark | non-text | 0 | 0 | 0 | 0 | 0 |",
  "| toss | light | text | 3 | 3 | 1 | 1 | 0 |",
  "| toss | light | non-text | 0 | 0 | 0 | 0 | 0 |",
]

// The digest itself is `paletteFingerprint`'s to define (its own tests pin
// what moves it); here it is only the value the corpus test will compute from
// toss's entry, so the record must carry this one.
const TOSS_FINGERPRINT = paletteFingerprint(paletteOf(ENTRY, {}))

const ok = (input: RebaselineInput) => {
  const got = rebaseline(input)
  if (!got.ok) throw new Error(`refused: ${got.reasons.join("; ")}`)
  return got
}

describe("rebaseline", () => {
  it("writes the run's totals table into the constant and the document's copy", () => {
    const got = ok(INPUT)
    expect(got.files.baseline).toBe(baselineSource(NEW_TOTALS))
    expect(got.files.doc).toContain(`${NEW_TOTALS.join("\n")}\n\n합계는`)
    expect(got.files.doc).not.toContain("| toss | light | text | 4 |")
  })

  it("writes both published-pair tables and the totals the corpus test reads from their prose", () => {
    const doc = ok(INPUT).files.doc
    expect(doc).toContain(
      [
        "**결과: `borderline` 1행 중 1행이 두 색 모두 발행 토큰인 쌍이다.**",
        "",
        PAIR_HEADER,
        PAIR_RULE,
        "| toss | text | 1 | 0 | 0 | 0 | 1 |",
        "",
        "## 미달의 발행색 분류",
      ].join("\n")
    )
    expect(doc).toContain(
      [
        "**결과: `fail` 1행 중 0행이 두 색 모두 발행 토큰인 쌍이다.**",
        "",
        PAIR_HEADER,
        PAIR_RULE,
        "| toss | text | 0 | 0 | 1 | 0 | 1 |",
        "",
        JUDGEMENT[2],
      ].join("\n")
    )
    expect(doc).toContain("분류한 `borderline` 1행을 frontmatter 와")
  })

  it("writes the hold-reason table with the held-row line", () => {
    expect(ok(INPUT).files.doc).toContain(
      [
        JUDGEMENT[0],
        "",
        "| 사유 | 건수 |",
        "| --- | --- |",
        "| gradient | 1 |",
        "| overlay | 1 |",
        "",
        "보류 행 수: 1",
        "",
        "- `gradient` — 그라디언트 위의 글자.",
      ].join("\n")
    )
  })

  it("records for each entry its run, the measuring code, its hold reasons and its palette", () => {
    expect(ok(INPUT).files.classifiedRun).toBe(
      `{
  "baemin": {
    "run": "222",
    "measurer": "${MEASURER}",
    "held": {}
  },
  "toss": {
    "run": "222",
    "measurer": "${MEASURER}",
    "held": {
      "gradient": 1,
      "overlay": 1
    },
    "palette": "${TOSS_FINGERPRINT}"
  }
}
`
    )
  })

  it("fingerprints the palette of every slug the pair tables classify, and no other", () => {
    // toss has a fail and a borderline row; baemin was measured but has
    // neither, so no table row of it depends on its palette.
    const entries = parseClassifiedRun(ok(INPUT).files.classifiedRun)
    expect(
      [...entries].filter(([, e]) => e.palette !== undefined).map(([s]) => s)
    ).toEqual(["toss"])
  })

  it("rewrites the record when only a classified slug's palette moved", () => {
    // A token no reading lands near: both tables come out as they were, so
    // the fingerprint is the only thing that says the classification was
    // read again.
    const once = ok(INPUT).files
    const moved = ENTRY.replace(
      "  paper: oklch(1 0 0)   # #ffffff",
      "  paper: oklch(1 0 0)   # #ffffff\n  line: oklch(0.3 0 0)   # #262626"
    )
    const got = ok({
      ...INPUT,
      entries: { ...INPUT.entries, toss: moved },
      files: once,
    })
    expect(got.files.doc).toBe(once.doc)
    expect(got.files.classifiedRun).not.toBe(once.classifiedRun)
  })

  it("leaves every other line of the document as it was, the prose among them", () => {
    const after = new Set(ok(INPUT).files.doc.split("\n"))
    const gone = DOC.split("\n").filter((l) => !after.has(l))
    expect(gone).toEqual([
      "| baemin | dark | text | 3 | 3 | 0 | 0 | 0 |",
      "| baemin | light | text | 3 | 3 | 0 | 0 | 0 |",
      "| baemin | light | non-text | 0 | 0 | 0 | 0 | 0 |",
      "| toss | dark | text | 4 | 4 | 0 | 0 | 0 |",
      "| toss | light | text | 4 | 4 | 1 | 0 | 1 |",
      "| filter | 1 |",
      "분류한 `borderline` 0행을 frontmatter 와 대조했다.",
      "**결과: `borderline` 0행 중 0행이 두 색 모두 발행 토큰인 쌍이다.**",
      "| toss | text | 0 | 0 | 0 | 1 | 1 |",
    ])
    for (const line of JUDGEMENT) expect(after).toContain(line)
  })

  it("keeps the constant's file byte for byte outside the table, closing backtick included", () => {
    const got = ok(INPUT).files.baseline
    expect(got.startsWith(`${BASELINE_BEFORE}\n`)).toBe(true)
    expect(got.endsWith(BASELINE_AFTER)).toBe(true)
  })

  describe("refuses, writing nothing and saying why,", () => {
    const refused = (input: RebaselineInput): Array<string> => {
      const got = rebaseline(input)
      expect(got).not.toHaveProperty("files")
      return got.ok ? [] : got.reasons
    }

    it("a run id that is not a number", () => {
      expect(refused({ ...INPUT, run: "<run id>" })).toEqual([
        'run id "<run id>" is not a CI run number',
      ])
    })

    it("an artifact with no findings", () => {
      expect(refused({ ...INPUT, findings: [] })).toEqual([
        "the artifact has no findings",
      ])
    })

    it("a measured slug this checkout has no entry or preview for", () => {
      expect(
        refused({
          ...INPUT,
          findings: [...FINDINGS, finding({ slug: "gone", path: "f" })],
        })
      ).toEqual([
        "the artifact measured gone, which has no preview in this checkout",
        "the artifact measured gone, which has no services/gone.md in this checkout",
      ])
    })

    it("a classified slug with no entry, once", () => {
      // The palette reading refuses it too, in the same words; one line says it.
      expect(refused({ ...INPUT, entries: { baemin: ENTRY } })).toEqual([
        "the artifact measured toss, which has no services/toss.md in this checkout",
      ])
    })

    it("a preview the artifact did not measure", () => {
      // An entry added after the run: writing the run's table would delete
      // its four rows.
      expect(
        refused({ ...INPUT, previewSlugs: ["baemin", "new-one", "toss"] })
      ).toEqual([
        "this checkout has a preview for new-one, which the artifact did not measure — the run predates it; use a run of this checkout",
      ])
    })

    it("an entry whose observed colours the classification cannot find", () => {
      const reasons = refused({
        ...INPUT,
        // lg-electronics lists observed groups this stand-in entry lacks.
        entries: { "lg-electronics": ENTRY },
        findings: FINDINGS.map((f) => ({ ...f, slug: "lg-electronics" })),
        previewSlugs: ["lg-electronics"],
      })
      expect(reasons).toHaveLength(1)
      expect(reasons[0]).toMatch(/^lg-electronics: /)
    })

    it("a classified row read as different colour pairs at different widths", () => {
      expect(
        refused({
          ...INPUT,
          findings: [
            ...FINDINGS,
            finding({
              path: "a",
              verdict: "fail",
              ratio: 4.48,
              fg: "#777777",
              width: 1440,
              bg: "#fefefe",
            }),
          ],
        })
      ).toEqual([
        "1 classified row(s) read different colour pairs at different widths, so there is no one pair to classify: toss|light|default|text|a|4.5|4.480|fail||||",
      ])
    })

    it("a record whose anchors are missing or doubled", () => {
      const reasons = refused({
        ...INPUT,
        files: {
          ...FILES,
          doc: DOC.replace("분류한 `borderline`", "분류한 경계선").replace(
            "## 유보 사유",
            "## 유보 사유\n\n## 유보 사유"
          ),
          baseline: FILES.baseline.replace("BASELINE_TABLE", "TABLE"),
        },
      })
      expect(reasons).toEqual([
        "src/lib/contrast-baseline.ts has no `export const BASELINE_TABLE = `\\` followed by a totals table",
        'found 0 matches of /분류한 `borderline` \\d+행을/g under "## 발행색끼리의 경계선 (2026-09-27)", expected one',
        'the document has 2 sections headed "## 유보 사유", expected one',
      ])
    })
  })

  it("returns the same files when run again on its own output", () => {
    const once = ok(INPUT).files
    expect(ok({ ...INPUT, files: once }).files).toEqual(once)
  })

  it("summarises the ratchet rows that moved, and the slugs they belong to", () => {
    expect(ok(INPUT).moved).toEqual([
      "ratchet rows moved: 5, in baemin, toss",
      "  baemin | dark | text — measured 3 → 0, elements 3 → 0",
      "    was: | baemin | dark | text | 3 | 3 | 0 | 0 | 0 |",
      "    now: | baemin | dark | text | 0 | 0 | 0 | 0 | 0 |",
      "  baemin | light | text — measured 3 → 0, elements 3 → 0",
      "    was: | baemin | light | text | 3 | 3 | 0 | 0 | 0 |",
      "    now: | baemin | light | text | 0 | 0 | 0 | 0 | 0 |",
      "  baemin | light | non-text — measured 0 → 1, elements 0 → 1",
      "    was: | baemin | light | non-text | 0 | 0 | 0 | 0 | 0 |",
      "    now: | baemin | light | non-text | 1 | 1 | 0 | 0 | 0 |",
      "  toss | dark | text — measured 4 → 1, elements 4 → 1, indeterminate 0 → 1",
      "    was: | toss | dark | text | 4 | 4 | 0 | 0 | 0 |",
      "    now: | toss | dark | text | 1 | 1 | 0 | 0 | 1 |",
      "  toss | light | text — measured 4 → 3, elements 4 → 3, borderline 0 → 1, indeterminate 1 → 0",
      "    was: | toss | light | text | 4 | 4 | 1 | 0 | 1 |",
      "    now: | toss | light | text | 3 | 3 | 1 | 1 | 0 |",
    ])
  })

  it("notes a token it cannot read, in the words the classification command prints", () => {
    // Left out of the palette, so a pair on it reads as no token: whoever
    // runs the command has to be told, or the table looks wrong for no reason.
    const odd = ENTRY.replace(
      "  paper: oklch(1 0 0)   # #ffffff",
      "  paper: oklch(1 0 0)   # #ffffff\n  haze: oklch(none 0 0)   # #000000"
    )
    expect(
      ok({ ...INPUT, entries: { ...INPUT.entries, toss: odd } }).notes
    ).toEqual([
      "Note: toss defines `haze` in a form this cannot read; it is not in the palette",
    ])
    expect(ok(INPUT).notes).toEqual([])
  })

  it("leaves only the PR body to a person while the tolerance bands hold their shape", () => {
    // `#7a7a7a` is 0.0036 from this grey, in the direct band; the light veil
    // is there so a composite can be in its band as well.
    const remaining = ok(INPUT).remaining
    expect(remaining).toHaveLength(2)
    expect(remaining[0]).toMatch(/tolerance paragraphs/)
    expect(remaining[1]).toMatch(/^the PR body: the run it names is `222`/)
  })

  it("prints the day the run was created and the readings each table's bands were read from", () => {
    // toss's fail row reads #777777 on #ffffff and its borderline row #000000
    // on #ffffff: two readings each, none just outside the tolerance. At the
    // wider tolerance the borderline pair is still the only published one.
    expect(ok({ ...INPUT, measuredOn: "2026-12-19" }).evidence).toEqual([
      "run 222 was created on 2026-12-19 (KST)",
      "borderline: readings 2, nearest token in (0.002, 0.005]: 0 · nearest composite there, no token matched: 0 · both-published at 0.005: 1",
      "fail: readings 2, nearest token in (0.002, 0.005]: 0 · nearest composite there, no token matched: 0 · both-published at 0.005: 0",
    ])
  })

  it("says the day is unknown rather than leaving it out", () => {
    expect(ok(INPUT).evidence[0]).toBe(
      "run 222 was created on an unknown day (gh could not say)"
    )
  })

  it("says the moved rows need the base read by hand when the base's record is missing", () => {
    const item = (input: RebaselineInput) =>
      ok(input).remaining.find((r) => r.startsWith("the PR body"))
    expect(item(INPUT)).toContain("could not be read")
    expect(
      item({ ...INPUT, baseBaseline: baselineSource(NEW_TOTALS) })
    ).toContain('"against the base" lines above')
  })

  it("lists the rows that differ from the base's record, apart from those that moved here", () => {
    const base = baselineSource(DOC.split("\n").slice(6, 16))
    expect(ok({ ...INPUT, baseBaseline: base }).movedFromBase).toEqual(
      ok(INPUT).moved
    )
    expect(ok(INPUT).movedFromBase).toEqual([])
    expect(
      ok({ ...INPUT, baseBaseline: baselineSource(NEW_TOTALS) }).movedFromBase
    ).toEqual(["ratchet rows moved: none"])
  })

  it("says nothing moved and nothing is left when the record already holds the run", () => {
    const once = ok(INPUT).files
    const again = ok({ ...INPUT, files: once })
    expect(again.moved).toEqual(["ratchet rows moved: none"])
    expect(again.remaining).toEqual([])
  })
})

describe("rebaseline with merge", () => {
  // The branch changed toss and measured it in run 222; the ref it then merged
  // has baemin measured anew in run 333, and a row of toss from before.
  const kept: RecordFiles = {
    doc: DOC.replace(
      "| baemin | light | text | 3 | 3 | 0 | 0 | 0 |",
      "| baemin | light | text | 9 | 9 | 2 | 0 | 4 |"
    ).replace(
      "| toss | text | 0 | 0 | 0 | 1 | 1 |",
      "| baemin | text | 2 | 0 | 0 | 0 | 2 |\n| toss | text | 0 | 0 | 0 | 1 | 1 |"
    ),
    baseline: FILES.baseline.replace(
      "| baemin | light | text | 3 | 3 | 0 | 0 | 0 |",
      "| baemin | light | text | 9 | 9 | 2 | 0 | 4 |"
    ),
    classifiedRun: renderClassifiedRun(
      new Map([
        [
          "baemin",
          {
            run: "333",
            measurer: MEASURER,
            held: { gradient: 3, filter: 1 },
            palette: "c".repeat(16),
          },
        ],
        ["toss", { run: "111", measurer: MEASURER, held: { filter: 1 } }],
      ])
    ),
  }
  const merged = (over: Partial<RebaselineInput> = {}): RebaselineInput => ({
    ...INPUT,
    files: kept,
    merge: { slugs: ["toss"], ref: "origin/main", kept },
    ...over,
  })

  it("takes the branch's entries from the run and the others from the ref's record", () => {
    const { files } = ok(merged())
    // baemin was in run 222 too, as it was before the ref measured it anew.
    expect(files.baseline).toBe(
      baselineSource([
        TOTALS_HEADER,
        TOTALS_RULE,
        "| baemin | dark | text | 3 | 3 | 0 | 0 | 0 |",
        "| baemin | dark | non-text | 0 | 0 | 0 | 0 | 0 |",
        "| baemin | light | text | 9 | 9 | 2 | 0 | 4 |",
        "| baemin | light | non-text | 0 | 0 | 0 | 0 | 0 |",
        ...NEW_TOTALS.slice(6),
      ])
    )
    const entries = parseClassifiedRun(files.classifiedRun)
    expect(entries.get("baemin")).toEqual(
      parseClassifiedRun(kept.classifiedRun).get("baemin")
    )
    expect(entries.get("toss")?.run).toBe("222")
  })

  it("adds up every number stated for the whole record from both sides", () => {
    const { doc } = ok(merged()).files
    expect(doc).toContain(
      "**결과: `fail` 3행 중 2행이 두 색 모두 발행 토큰인 쌍이다.**"
    )
    expect(doc).toContain(
      [PAIR_RULE, "| baemin | text | 2 | 0 | 0 | 0 | 2 |"].join("\n")
    )
    // gradient 3 of baemin and 1 of toss; toss's `filter` of run 111 is gone.
    expect(doc).toContain(
      [
        "| gradient | 4 |",
        "| filter | 1 |",
        "| overlay | 1 |",
        "",
        "보류 행 수: 5",
      ].join("\n")
    )
  })

  it("gives the record a whole run would, when that run measures what the two did", () => {
    // Main's side made by the command itself, from a run of baemin's own.
    const baeminRun = [
      finding({ slug: "baemin", path: "x", verdict: "fail", ratio: 4 }),
      finding({
        slug: "baemin",
        path: "y",
        verdict: "indeterminate",
        blockers: ["image"],
      }),
    ]
    const both = [...FINDINGS.filter((f) => f.slug === "toss"), ...baeminRun]
    const mainRecord = ok({
      ...INPUT,
      findings: [...baeminRun, finding({ path: "old" })],
    }).files
    const whole = ok({ ...INPUT, findings: both }).files
    expect(
      ok({
        ...INPUT,
        files: mainRecord,
        merge: { slugs: ["toss"], ref: "origin/main", kept: mainRecord },
      }).files
    ).toEqual(whole)
  })

  it("takes an entry the ref does not have, and drops one this checkout no longer has", () => {
    const { files } = ok(
      merged({
        previewSlugs: ["new-one", "toss"],
        entries: { "new-one": ENTRY, toss: ENTRY },
        findings: [...FINDINGS, finding({ slug: "new-one", path: "n" })],
        merge: { slugs: ["new-one", "toss"], ref: "origin/main", kept },
      })
    )
    expect([...parseClassifiedRun(files.classifiedRun).keys()]).toEqual([
      "new-one",
      "toss",
    ])
    expect(files.baseline).not.toContain("| baemin |")
  })

  it("leaves an entry the ref has not classified yet as the ref has it", () => {
    const unclassified = {
      ...kept,
      doc: kept.doc.replace("| baemin | text | 2 | 0 | 0 | 0 | 2 |\n", ""),
      classifiedRun: renderClassifiedRun(
        new Map([["toss", { run: "111", measurer: MEASURER, held: {} }]])
      ),
    }
    const { files } = ok(
      merged({
        merge: { slugs: ["toss"], ref: "origin/main", kept: unclassified },
      })
    )
    expect(files.baseline).toContain(
      "| baemin | light | text | 9 | 9 | 2 | 0 | 4 |"
    )
    // Its held rows are not counted: no reason is recorded for them.
    expect(files.doc).toContain("보류 행 수: 1\n")
  })

  it("says which entries came from the run", () => {
    expect(ok(merged()).evidence[1]).toBe(
      "taken from it: toss; every other entry is as origin/main records it"
    )
  })

  it("does not ask for the tolerance prose because a few entries' fail bands are empty", () => {
    expect(ok(merged()).remaining).toEqual([
      expect.stringMatching(/^the PR body/),
    ])
  })

  describe("refuses, writing nothing and saying why,", () => {
    const refused = (input: RebaselineInput): Array<string> => {
      const got = rebaseline(input)
      expect(got).not.toHaveProperty("files")
      return got.ok ? [] : got.reasons
    }
    const keeping = (over: Partial<RecordFiles>) =>
      merged({
        merge: {
          slugs: ["toss"],
          ref: "origin/main",
          kept: { ...kept, ...over },
        },
      })

    it("rows the ref measured with other measuring code", () => {
      expect(refused(merged({ measurer: "d".repeat(16) }))).toEqual([
        "origin/main measured baemin in run 333 with other measuring code than this run's, so their rows cannot stand side by side",
      ])
    })

    it("a changed entry the run did not measure", () => {
      expect(
        refused(
          merged({
            findings: FINDINGS.filter((f) => f.slug === "baemin"),
          })
        )
      ).toEqual(["the artifact has no findings"])
    })

    it("a ref whose record is in the older shape", () => {
      expect(
        refused(keeping({ classifiedRun: '{ "run": "111", "slugs": [] }\n' }))
      ).toEqual([
        expect.stringMatching(/^the record of origin\/main cannot be read: /),
      ])
    })

    it("a ref whose record has no rows for an entry", () => {
      expect(
        refused(merged({ previewSlugs: ["baemin", "gone", "toss"] }))
      ).toEqual(["the record of origin/main has no rows for gone"])
    })
  })
})

describe("the classified-run record", () => {
  const entry = { run: "1", measurer: MEASURER, held: { gradient: 2 } }
  const text = renderClassifiedRun(new Map([["toss", entry]]))

  it("reads back what it wrote", () => {
    expect(parseClassifiedRun(text)).toEqual(new Map([["toss", entry]]))
  })

  it.each([
    ["the shape with one run for the whole", '{"run":"1","slugs":["toss"]}'],
    ["the command's run placeholder", text.replace('"1"', '"<run id>"')],
    ["no measuring-code fingerprint", text.replace(MEASURER, "")],
    ["a reason the measurer never gives", text.replace("gradient", "gradiant")],
    ["a count that is not whole", text.replace("2", "2.5")],
    ["a hand edit that reads the same", text.replace("{\n", "{ \n")],
  ])("refuses %s", (_, broken) => {
    expect(() => parseClassifiedRun(broken)).toThrow(
      /audit:contrast:rebaseline/
    )
  })
})

describe("the places it writes, in the real record", () => {
  // The fixtures above copy the document's phrases by hand, so a wording
  // change in the real document would pass every test there and fail only at
  // the next rebaseline. Writing into the real files here finds each anchor
  // the command looks for, by the command's own lookups.
  const read = (file: string): string =>
    fs
      .readFileSync(path.join(process.cwd(), file), "utf-8")
      .replace(/\r\n/g, "\n")

  it("finds every anchor once in the document and the constant's file", () => {
    const got = rewriteRecord(
      {
        doc: read("docs/preview-contrast-baseline.md"),
        baseline: read("src/lib/contrast-baseline.ts"),
      },
      {
        totals: CONTRAST_BASELINE,
        pairs: { borderline: [], fail: [] },
        entries: new Map(),
      }
    )
    expect(got.reasons).toEqual([])
  })
})

describe("bandsHoldStatedShape", () => {
  const held = {
    borderline: { inBand: 0, compositeInBand: 0 },
    fail: { inBand: 2, compositeInBand: 1 },
  }

  it("holds when the borderline bands are empty and the fail bands are not", () => {
    expect(bandsHoldStatedShape(held.borderline, held.fail)).toBe(true)
    expect(bandsHoldStatedShape(held.borderline, null)).toBe(true)
  })

  it("still asks about a borderline reading in a band when the run speaks for a few entries", () => {
    expect(bandsHoldStatedShape({ inBand: 1, compositeInBand: 0 }, null)).toBe(
      false
    )
  })

  it.each([
    ["a borderline reading in the direct band", { inBand: 1 }, {}],
    ["a borderline reading in the composite band", { compositeInBand: 1 }, {}],
    ["no fail reading in the direct band", {}, { inBand: 0 }],
    ["no fail reading in the composite band", {}, { compositeInBand: 0 }],
  ])("does not hold with %s alone", (_, borderline, fail) => {
    expect(
      bandsHoldStatedShape(
        { ...held.borderline, ...borderline },
        { ...held.fail, ...fail }
      )
    ).toBe(false)
  })
})
