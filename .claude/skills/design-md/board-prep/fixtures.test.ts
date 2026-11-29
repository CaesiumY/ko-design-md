import { readFileSync, readdirSync } from "node:fs"
import { dirname, extname, join, relative, sep } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"

// Guards the board-prep reference inputs (#785). These files are cut down from
// two real onboardings and land in a public repository, so the checks are the
// ticket's acceptance criteria turned into assertions: text only, small, no
// machine-local paths, and ids that still line up from claim to ledger after
// the cut. What each later ticket does with the files is that ticket's test.

const HERE = dirname(fileURLToPath(import.meta.url))
const FIXTURES = join(HERE, "fixtures")
const TEMPLATES = join(HERE, "templates")
const KB = join(FIXTURES, "kbstar")

const walk = (dir: string): Array<string> =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)]
  )
const rel = (path: string) => relative(HERE, path).split(sep).join("/")
const read = (path: string) => readFileSync(path, "utf8")
const json = (...segments: Array<string>) =>
  JSON.parse(read(join(KB, ...segments)))

// Everything the folder ships except this file, which has to spell the
// forbidden patterns out.
const shipped = () =>
  walk(HERE).filter((path) => rel(path) !== "fixtures.test.ts")

const BUNDLES = ["published", "type", "web-render"] as const
const LENSES = ["value", "layer", "reach"] as const

interface Claim {
  id: string
  quote: string
  absence: boolean
  layer: string
}
interface Cluster {
  cluster_id: string
  representative_id: string
  member_ids: Array<string>
}
interface AdoptedRow {
  cluster_id: string
  status: string
  quote: string
}

const claims = (): Array<Claim> =>
  readdirSync(join(KB, "claims")).flatMap(
    (name) => json("claims", name).claims as Array<Claim>
  )
const clusters = (bundle: string): Array<Cluster> =>
  json("verify", `${bundle}-clusters.json`).clusters
const adoptedRows = (): Array<AdoptedRow> => {
  const table = json("verify", "adopted.json")
  return [...table.adopted, ...table.refuted, ...table.unverified]
}

describe("board-prep reference inputs: what may ship", () => {
  // Every check in this block passes on an empty folder.
  it("ships something to check", () => {
    expect(walk(FIXTURES).length).toBeGreaterThan(0)
    expect(walk(TEMPLATES).length).toBeGreaterThan(0)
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
    const total = sizes.reduce((sum, { bytes }) => sum + bytes, 0)
    expect(total).toBeLessThan(256 * KIB)
  })

  // Patterns are generic on purpose. Naming the folder or account these files
  // were cut from would publish the very thing the check keeps out.
  it.each([
    ["a drive-letter path", /(?<![A-Za-z])[A-Za-z]:[\\/](?!\/)/],
    ["a home directory", /[\\/](?:Users|home)[\\/]/],
    ["a backslash path separator", /\\(?![nt"\\/u])|\\\\/],
    ["an uploaded-asset id", /_blob\/[0-9a-f]{8}/],
    ["a workflow run id", /\bwf_[0-9a-f]{6}/],
    ["an inlined binary", /data:[a-z]+\/[a-z0-9.+-]+;base64/i],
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
    for (const lens of LENSES) {
      const file = json("verify", `${bundle}-${lens}.json`)
      expect(file.lens).toBe(lens)
      expect(
        file.verdicts.map((v: { cluster_id: string }) => v.cluster_id)
      ).toEqual(ids)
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
    expect(json("verify", "adopted.json").totals.clusters).toBe(ids.length)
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
    const ledger = json("ledger", "tokens.json")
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
    expect(json("ledger", "tokens-check.json").blocks).toEqual([])
  })

  it("lists each artboard once on the canvas, in range and apart", () => {
    const canvas = json("board", "canvas.json")
    const frames = Object.entries(canvas.boards) as Array<
      [string, { x: number; y: number; w: number; h: number }]
    >
    expect([...canvas.order].sort()).toEqual(frames.map(([f]) => f).sort())
    for (const [file, { w, h }] of frames) {
      expect(w, file).toBeGreaterThanOrEqual(40)
      expect(h, file).toBeLessThanOrEqual(8000)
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
      Object.keys(json("board", "canvas.json").boards).map((file) =>
        file.replace(/\.dc\.html$/, "")
      )
    )
    const review = json("review", "board-review-1.json")
    const reviewed = Object.keys(review.by_board)
    expect(reviewed.filter((board) => !boards.has(board))).toEqual([])
    expect(
      Object.keys(json("review", "board-keys.json")).filter(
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
      json("ledger", "tokens.json").entries.map(
        (entry: { key: string }) => entry.key
      )
    )
    const perBoard = Object.values(
      json("review", "board-keys.json")
    ).flat() as Array<string>
    const changed = (
      json("review", "changed-keys-r1.json").changed as Array<{ key: string }>
    ).map(({ key }) => key)
    expect(perBoard.length).toBeGreaterThan(0)
    expect(changed.length).toBeGreaterThan(0)
    expect([...perBoard, ...changed].filter((key) => !keys.has(key))).toEqual(
      []
    )
  })

  it("sizes the hand-drawn sample artboard as its preview declares", () => {
    const html = read(join(FIXTURES, "sample-board", "Sample.dc.html"))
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
    const readme = read(join(HERE, "README.md"))
    const folders = new Set(
      walk(FIXTURES).map((path) => `${dirname(rel(path))}/`)
    )
    const expected = [...templates().map(rel), ...folders]
    expect(expected.filter((name) => !readme.includes(name))).toEqual([])
  })
})
