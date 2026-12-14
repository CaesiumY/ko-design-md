import { readFileSync, readdirSync } from "node:fs"
import { dirname, extname, join, relative, sep } from "node:path"
import { describe, expect, it } from "vitest"
import {
  deltaE,
  hexToOklab,
  parseOklch,
} from "../../../../src/lib/oklch-convert"
import { defined } from "../../../../src/lib/defined"
import { DELTA_E_TOLERANCE } from "../../../../src/lib/oklch-tolerance"
import {
  DESIGN_MD_BOARD_PREP_DIR,
  DESIGN_MD_BOARD_PREP_FIXTURES,
  DESIGN_MD_BOARD_PREP_KB_ADOPTED,
  DESIGN_MD_BOARD_PREP_KB_BOARD_KEYS,
  DESIGN_MD_BOARD_PREP_KB_CANVAS,
  DESIGN_MD_BOARD_PREP_KB_CHANGED_KEYS,
  DESIGN_MD_BOARD_PREP_KB_CLAIMS,
  DESIGN_MD_BOARD_PREP_KB_LEDGER,
  DESIGN_MD_BOARD_PREP_KB_LEDGER_CHECK,
  DESIGN_MD_BOARD_PREP_KB_OKLCH_TABLE,
  DESIGN_MD_BOARD_PREP_KB_REVIEW,
  DESIGN_MD_BOARD_PREP_KB_VERIFY,
  DESIGN_MD_BOARD_PREP_README,
  DESIGN_MD_BOARD_PREP_SAMPLE_BOARD,
  DESIGN_MD_BOARD_PREP_TEMPLATES,
} from "../../../../src/lib/skill-asset-paths"

// Guards the board-prep reference inputs. These files are cut down from two
// real onboardings and land in a public repository, so they must stay text
// only, small, free of machine-local paths, and keep ids that line up from
// claim to ledger after the cut. What a later script does with the files is
// that script's test.

// Paths come from `skill-asset-paths.ts` (`.claude/rules/skill-wiring.md`) and
// resolve from the repository root the way `readRepoFile` does. A file this
// test opens by name is a literal there. The only names built here come from
// listing one of the folders that module names: `walk`, and the claim,
// cluster, and verdict files below.
const fromRoot = (path: string) => join(process.cwd(), path)
const HERE = fromRoot(DESIGN_MD_BOARD_PREP_DIR)
const FIXTURES = fromRoot(DESIGN_MD_BOARD_PREP_FIXTURES)
const TEMPLATES = fromRoot(DESIGN_MD_BOARD_PREP_TEMPLATES)
const CLAIMS_DIR = fromRoot(DESIGN_MD_BOARD_PREP_KB_CLAIMS)
const VERIFY_DIR = fromRoot(DESIGN_MD_BOARD_PREP_KB_VERIFY)
const README = fromRoot(DESIGN_MD_BOARD_PREP_README)

const walk = (dir: string): Array<string> =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)]
  )
const rel = (path: string) => relative(HERE, path).split(sep).join("/")
const read = (path: string) => readFileSync(path, "utf8")
const repoJson = (path: string) => JSON.parse(read(fromRoot(path)))
// The files a folder holds, by listing. Sorted, because the order a directory
// lists in is the file system's.
const listed = (dir: string) =>
  readdirSync(dir)
    .sort()
    .map((name) => ({ name, path: join(dir, name) }))

// Everything the folder ships except this file, which has to spell the
// forbidden patterns out.
const shipped = () =>
  walk(HERE).filter((path) => rel(path) !== "fixtures.test.ts")

const LENSES = ["value", "layer", "reach"] as const
type Lens = (typeof LENSES)[number]

// A bundle is whatever the verify folder has a cluster file for; its verdict
// files are found the same way, by the lens their name ends in.
const clusterFiles = listed(VERIFY_DIR).flatMap(({ name, path }) => {
  const bundle = /^(.+)-clusters\.json$/.exec(name)?.[1]
  return bundle === undefined ? [] : [{ bundle, path }]
})
const lensFiles = listed(VERIFY_DIR).flatMap(({ name, path }) => {
  const match = /^(.+)-(value|layer|reach)\.json$/.exec(name)
  return match
    ? [
        {
          bundle: defined(match[1], "the bundle in a verdict file name"),
          lens: defined(
            LENSES.find((lens) => lens === match[2]),
            "the lens in a verdict file name"
          ),
          path,
        },
      ]
    : []
})
const BUNDLES = clusterFiles.map(({ bundle }) => bundle)

// The three fields a correction can rewrite.
const FIELDS = ["statement", "value", "kind"] as const
type Rewritable = Partial<Record<(typeof FIELDS)[number], unknown>>

interface Claim extends Rewritable {
  id: string
  quote: string
  absence: boolean
  layer: string
}
interface Cluster extends Rewritable {
  cluster_id: string
  representative_id: string
  member_ids: Array<string>
}
interface AdoptedRow {
  cluster_id: string
  status: string
  quote: string
  statement: string
  value: unknown
  kind: unknown
  tally: Record<string, number>
  original?: unknown
}
interface Verdict {
  cluster_id: string
  verdict: string
  corrected_statement?: unknown
  corrected_value?: unknown
  corrected_kind?: unknown
}

const claims = (): Array<Claim> =>
  listed(CLAIMS_DIR).flatMap(
    ({ path }) => JSON.parse(read(path)).claims as Array<Claim>
  )
const clusters = (bundle: string): Array<Cluster> =>
  clusterFiles
    .filter((file) => file.bundle === bundle)
    .flatMap(({ path }) => JSON.parse(read(path)).clusters as Array<Cluster>)
const lensFile = (
  bundle: string,
  lens: Lens
): { lens: string; verdicts: Array<Verdict> } | undefined => {
  const file = lensFiles.find((f) => f.bundle === bundle && f.lens === lens)
  return file && JSON.parse(read(file.path))
}
const adoptedRows = (): Array<AdoptedRow> => {
  const table = repoJson(DESIGN_MD_BOARD_PREP_KB_ADOPTED)
  return [...table.adopted, ...table.refuted, ...table.unverified]
}

describe("board-prep reference inputs: what may ship", () => {
  // Every check in this block passes on an empty folder.
  it("ships something to check", () => {
    expect(walk(FIXTURES).length).toBeGreaterThan(0)
    expect(walk(TEMPLATES).length).toBeGreaterThan(0)
    // `it.each` over no bundles would register no test at all.
    expect(BUNDLES.length).toBeGreaterThan(0)
  })

  it("holds text files only", () => {
    const allowed = new Set([".json", ".md", ".html"])
    const others = shipped().filter((path) => !allowed.has(extname(path)))
    expect(others.map(rel), "no images, fonts, CSS, or scripts").toEqual([])

    const binary = shipped().filter((path) => readFileSync(path).includes(0x00))
    expect(binary.map(rel)).toEqual([])
  })

  it("stays small", () => {
    const sizes = shipped().map((path) => ({
      file: rel(path),
      bytes: readFileSync(path).byteLength,
    }))
    const KIB = 1024
    // The adoption table repeats each lens's reasoning per row, so it is the
    // largest file by design.
    expect(sizes.filter(({ bytes }) => bytes > 64 * KIB)).toEqual([])
    // The total bounds the reference inputs only. Templates and the README are
    // prose and grow as later scripts use them.
    const total = sizes
      .filter(({ file }) => file.startsWith("fixtures/"))
      .reduce((sum, { bytes }) => sum + bytes, 0)
    expect(total).toBeLessThan(256 * KIB)
  })

  // Patterns are generic on purpose. Naming the folder or account these files
  // were cut from would publish the very thing the check keeps out.
  it.each([
    ["a drive-letter path", /(?<![A-Za-z])[A-Za-z]:[\\/](?!\/)/],
    ["a home directory", /[\\/](?:Users|home)[\\/]/],
    ["a backslash path separator", /\\(?![nt"\\/u])|\\\\/],
    ["an uploaded-asset id", /_blob\/[0-9a-f]{8}/],
    ["a workflow run id", /\bwf_[a-z0-9-]{6,}/],
    // The media type is optional in a data URI: `data:,…` is one too.
    ["an inlined data URI", /data:(?:[a-z]+\/[a-z0-9.+-]+)?[;,]/i],
    ["a font declaration", /@font-face\s*\{/],
  ])("carries no %s", (_what, pattern) => {
    const hits = shipped().filter((path) => pattern.test(read(path)))
    expect(hits.map(rel)).toEqual([])
  })

  it("blanks every quoted passage", () => {
    const quoted = [
      ...claims().filter((claim) => claim.quote !== ""),
      ...adoptedRows().filter((row) => row.quote !== ""),
    ]
    expect(quoted).toEqual([])
  })
})

describe("board-prep reference inputs: ids line up after the cut", () => {
  it("puts every claim in exactly one cluster", () => {
    const claimIds = claims().map((claim) => claim.id)
    expect(new Set(claimIds).size, "claim ids are unique").toBe(claimIds.length)

    const memberIds = BUNDLES.flatMap((bundle) =>
      clusters(bundle).flatMap((cluster) => cluster.member_ids)
    )
    expect([...memberIds].sort()).toEqual([...claimIds].sort())

    for (const bundle of BUNDLES)
      for (const cluster of clusters(bundle))
        expect(cluster.member_ids).toContain(cluster.representative_id)
  })

  it.each(BUNDLES)("gives each %s cluster one verdict per lens", (bundle) => {
    const ids = clusters(bundle).map((cluster) => cluster.cluster_id)
    expect(ids.length).toBeGreaterThan(0)
    for (const lens of LENSES) {
      const file = lensFile(bundle, lens)
      expect(file, `${bundle} has a ${lens} file`).toBeDefined()
      expect(file?.lens).toBe(lens)
      expect(file?.verdicts.map((v) => v.cluster_id)).toEqual(ids)
    }
  })

  // The README's adoption rule, run over the three verdicts of each cluster.
  // The adoption script is written against this table, so the rule as written
  // and the rows it is said to have produced must agree, on every status.
  it("derives each row's status, tally, and corrected text from its verdicts", () => {
    const nameOf = (verdict: string) =>
      ["확인", "정정", "반증", "미검토"].find((name) =>
        verdict.trim().startsWith(name)
      ) ?? "미확인"
    const rows = new Map(adoptedRows().map((row) => [row.cluster_id, row]))
    const claimById = new Map(claims().map((claim) => [claim.id, claim]))
    // The case the rule is easiest to get wrong: refuted, yet rewritten.
    expect(
      adoptedRows().filter(
        (row) => row.status === "반증" && row.original !== undefined
      ).length
    ).toBeGreaterThan(0)
    for (const bundle of BUNDLES)
      for (const cluster of clusters(bundle)) {
        const { cluster_id } = cluster
        const votes = LENSES.map((lens) =>
          lensFile(bundle, lens)?.verdicts.find(
            (v) => v.cluster_id === cluster_id
          )
        )
        const names = votes.map((v) => (v ? nameOf(v.verdict) : "미검토"))
        const count = (name: string) => names.filter((n) => n === name).length
        const corrected = count("정정")
        const confirm = count("확인") + corrected
        const status =
          count("반증") > 0
            ? "반증"
            : confirm < 2
              ? "미확인"
              : corrected > 0
                ? "정정 채택"
                : "채택"
        const row = rows.get(cluster_id)
        expect(row?.status, cluster_id).toBe(status)
        expect(row?.tally, cluster_id).toEqual({
          confirm,
          corrected,
          refute: count("반증"),
          unchecked: count("미검토"),
        })
        // Each field takes the last correction that filled it, in lens order,
        // and otherwise stays the cluster's, or its representative claim's.
        // Only a 정정 verdict corrects; a rewrite written under another verdict
        // is not used.
        const uncorrected = Object.fromEntries(
          FIELDS.map((field) => [
            field,
            cluster[field] || claimById.get(cluster.representative_id)?.[field],
          ])
        )
        for (const field of FIELDS) {
          const last = votes
            .filter((v, i) => names[i] === "정정" && v?.[`corrected_${field}`])
            .at(-1)?.[`corrected_${field}`]
          expect(row?.[field], `${cluster_id} ${field}`).toBe(
            last || uncorrected[field]
          )
        }
        // A correction rewrites the row whatever its status, refuted included,
        // and keeps what it replaced.
        expect(row?.original, cluster_id).toEqual(
          corrected > 0 ? uncorrected : undefined
        )
      }
  })

  it("gives every cluster one row in the adoption table", () => {
    const ids = BUNDLES.flatMap((bundle) =>
      clusters(bundle).map((cluster) => cluster.cluster_id)
    )
    expect(
      adoptedRows()
        .map((row) => row.cluster_id)
        .sort()
    ).toEqual([...ids].sort())
    expect(repoJson(DESIGN_MD_BOARD_PREP_KB_ADOPTED).totals.clusters).toBe(
      ids.length
    )
  })

  // The slice was chosen so later tests have each case to hand. Losing one in
  // a re-cut would leave a rule untested without any test failing.
  it("keeps every adoption status, a claim of absence, and several layers", () => {
    expect(new Set(adoptedRows().map((row) => row.status))).toEqual(
      new Set(["채택", "정정 채택", "반증", "미확인"])
    )
    expect(claims().some((claim) => claim.absence)).toBe(true)
    expect(
      new Set(claims().map((claim) => claim.layer)).size
    ).toBeGreaterThanOrEqual(3)
    expect(
      BUNDLES.some((bundle) =>
        clusters(bundle).some((cluster) => cluster.member_ids.length > 1)
      )
    ).toBe(true)
  })

  it("rests every ledger entry on adopted rows", () => {
    const adopted = new Set(
      adoptedRows()
        .filter((row) => row.status === "채택" || row.status === "정정 채택")
        .map((row) => row.cluster_id)
    )
    const ledger = repoJson(DESIGN_MD_BOARD_PREP_KB_LEDGER)
    const keys = ledger.entries.map((entry: { key: string }) => entry.key)
    expect(new Set(keys).size).toBe(keys.length)
    for (const entry of ledger.entries as Array<{
      key: string
      ids: Array<string>
    }>) {
      expect(entry.ids.length, entry.key).toBeGreaterThan(0)
      expect(
        entry.ids.filter((id) => !adopted.has(id)),
        entry.key
      ).toEqual([])
    }
    const check = repoJson(DESIGN_MD_BOARD_PREP_KB_LEDGER_CHECK)
    expect(check.blocks).toEqual([])
    expect(check.warns).toEqual([])
  })

  it("lists each artboard once on the canvas, in range and apart", () => {
    const canvas = repoJson(DESIGN_MD_BOARD_PREP_KB_CANVAS)
    const frames = Object.entries<{
      x: number
      y: number
      w: number
      h: number
    }>(canvas.boards)
    expect([...canvas.order].sort()).toEqual(frames.map(([f]) => f).sort())
    for (const [file, { w, h }] of frames)
      for (const side of [w, h]) {
        expect(side, file).toBeGreaterThanOrEqual(40)
        expect(side, file).toBeLessThanOrEqual(8000)
      }
    const overlapping = frames.flatMap(([a, ra], i) =>
      frames
        .slice(i + 1)
        .filter(
          ([, rb]) =>
            ra.x < rb.x + rb.w &&
            rb.x < ra.x + ra.w &&
            ra.y < rb.y + rb.h &&
            rb.y < ra.y + ra.h
        )
        .map(([b]) => `${a} x ${b}`)
    )
    expect(overlapping).toEqual([])
  })

  it("names only canvas artboards in the review files", () => {
    const boards = new Set(
      Object.keys(repoJson(DESIGN_MD_BOARD_PREP_KB_CANVAS).boards).map((file) =>
        file.replace(/\.dc\.html$/, "")
      )
    )
    const review = repoJson(DESIGN_MD_BOARD_PREP_KB_REVIEW)
    const reviewed = Object.keys(review.by_board)
    expect(reviewed.length).toBeGreaterThan(0)
    expect(reviewed.filter((board) => !boards.has(board))).toEqual([])
    expect(
      Object.keys(repoJson(DESIGN_MD_BOARD_PREP_KB_BOARD_KEYS)).filter(
        (board) => !boards.has(board)
      )
    ).toEqual([])

    const findings = [
      ...Object.values(review.by_board).flat(),
      ...review.other_owners,
    ] as Array<{ severity: "block" | "warn" | "note" }>
    const count = (severity: string) =>
      findings.filter((finding) => finding.severity === severity).length
    expect(review.totals).toEqual({
      findings: findings.length,
      block: count("block"),
      warn: count("warn"),
      note: count("note"),
    })
  })

  it("keys the review files to ledger entries", () => {
    const keys = new Set(
      repoJson(DESIGN_MD_BOARD_PREP_KB_LEDGER).entries.map(
        (entry: { key: string }) => entry.key
      )
    )
    const perBoard = Object.values(
      repoJson(DESIGN_MD_BOARD_PREP_KB_BOARD_KEYS)
    ).flat() as Array<string>
    const changed = (
      repoJson(DESIGN_MD_BOARD_PREP_KB_CHANGED_KEYS).changed as Array<{
        key: string
      }>
    ).map(({ key }) => key)
    expect(perBoard.length).toBeGreaterThan(0)
    expect(changed.length).toBeGreaterThan(0)
    expect([...perBoard, ...changed].filter((key) => !keys.has(key))).toEqual(
      []
    )
  })

  // The table says it was computed with the repository's converter. This asks
  // the validator's own question of each row (does the OKLCH decode to the
  // value beside it?) instead of copying the generator's formatting.
  it("decodes every colour-table row back to the value beside it", () => {
    const keys = new Set(
      repoJson(DESIGN_MD_BOARD_PREP_KB_LEDGER).entries.map(
        (entry: { key: string }) => entry.key
      )
    )
    const rows = read(fromRoot(DESIGN_MD_BOARD_PREP_KB_OKLCH_TABLE))
      .split("\n")
      .map((line) => line.split("|").map((cell) => cell.trim()))
      .filter((cells) => cells[1]?.startsWith("#"))
    expect(rows.length).toBeGreaterThan(0)
    for (const cells of rows) {
      const hex = defined(cells[1], "the hex cell of a table row")
      const oklch = defined(cells[2], "the oklch cell of a table row")
      const rowKeys = defined(cells[3], "the keys cell of a table row")
      const source = hexToOklab(hex)
      const stated = parseOklch(oklch)
      expect(source, hex).not.toBeNull()
      expect(stated, oklch).not.toBeNull()
      expect(deltaE(source!.lab, stated!.lab), hex).toBeLessThan(
        DELTA_E_TOLERANCE
      )
      expect(
        rowKeys.split(", ").filter((key) => !keys.has(key)),
        hex
      ).toEqual([])
    }
  })

  it("sizes the hand-drawn sample artboard as its preview declares", () => {
    const html = read(fromRoot(DESIGN_MD_BOARD_PREP_SAMPLE_BOARD))
    const preview = JSON.parse(
      html.match(/data-props='([^']+)'/)?.[1] ?? "{}"
    ).$preview
    const root = html.match(
      /<x-dc>[\s\S]*?<div style="width: (\d+)px; height: (\d+)px;/
    )
    expect(root?.slice(1).map(Number)).toEqual([preview.width, preview.height])
    expect(html, "drawn by hand, no picture files").not.toMatch(/<img\b/)
  })
})

describe("board-prep templates and index", () => {
  const templates = () => walk(TEMPLATES)

  it("says on its own line which later ticket uses each template", () => {
    const silent = templates().filter(
      (path) => !/^쓰는 티켓: #\d+(?:, #\d+)*$/m.test(read(path))
    )
    expect(silent.map(rel)).toEqual([])
  })

  // The templates are what later tickets lift into saved scripts, which must
  // serve any brand. The reference inputs keep their brand; templates do not.
  it("names neither brand the templates were lifted from", () => {
    const BRANDS =
      /KB|국민은행|kbstar|kbfg|\bNOL\b|놀유니버스|야놀자|yanolja|nol\.|obank|omweb/
    const named = templates().filter((path) => BRANDS.test(read(path)))
    expect(named.map(rel)).toEqual([])
  })

  it("lists every template and every input folder in the README", () => {
    const readme = read(README)
    const folders = new Set(
      walk(FIXTURES).map((path) => `${dirname(rel(path))}/`)
    )
    const expected = [...templates().map(rel), ...folders]
    expect(expected.filter((name) => !readme.includes(name))).toEqual([])
  })

  // The README states how many of each thing the cut kept and names the
  // clusters that carry each case. Counted here from the files, so a re-cut
  // that changes a number fails until the README says the new one.
  it("states the counts and ids the README gives as the files have them", () => {
    const readme = read(README)
    const all = BUNDLES.flatMap((bundle) => clusters(bundle))
    const rows = adoptedRows()
    const withStatus = (status: string) =>
      rows.filter((row) => row.status === status).map((row) => row.cluster_id)
    const ids = (list: Array<string>) =>
      list.map((id) => `\`${id}\``).join(", ")
    const absent = new Set(
      claims()
        .filter((claim) => claim.absence)
        .map((claim) => claim.id)
    )
    const review = repoJson(DESIGN_MD_BOARD_PREP_KB_REVIEW)

    const phrases = [
      `주장 ${claims().length}건`,
      `각도 파일 ${listed(CLAIMS_DIR).length}개`,
      `묶음 ${all.length}개`,
      `채택 ${withStatus("채택").length}, 정정 채택 ${withStatus("정정 채택").length}`,
      `반증 ${withStatus("반증").length}(${ids(withStatus("반증"))})`,
      `미확인 ${withStatus("미확인").length}(${ids(withStatus("미확인"))})`,
      `"없음" 주장이 든 묶음: ${ids(
        all
          .filter((cluster) => cluster.member_ids.some((id) => absent.has(id)))
          .map((cluster) => cluster.cluster_id)
      )}.`,
      `주장이 여럿인 묶음: ${ids(
        all
          .filter((cluster) => cluster.member_ids.length > 1)
          .map((cluster) => cluster.cluster_id)
      )}.`,
      `나오는 층: ${ids([...new Set(claims().map((claim) => claim.layer))].sort())}.`,
      `값 정본 ${repoJson(DESIGN_MD_BOARD_PREP_KB_LEDGER).entries.length}줄`,
      `아트보드 ${Object.keys(repoJson(DESIGN_MD_BOARD_PREP_KB_CANVAS).boards).length}장`,
      `검수 지적 ${review.totals.findings}건`,
    ]
    expect(phrases.filter((phrase) => !readme.includes(phrase))).toEqual([])
  })
})
