import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { DESIGN_MD_BOARD_PREP_KB_CLAIMS } from "../../../../../src/lib/skill-asset-paths"
import {
  BUNDLE_CLAIM_LIMIT,
  collectAbsence,
  planBundles,
  readClaimFiles,
} from "./bundles"

// The reference claims: 22 claims in 8 angle files from one onboarding. The
// angle list is what a research design would have said of those angles.
const claimsDir = join(process.cwd(), DESIGN_MD_BOARD_PREP_KB_CLAIMS)
const angles = [
  { id: "ci-body", layer: "group-ci", files: ["crawl/ci.md"] },
  { id: "colour-read-pc", layer: "group-ci", files: ["crawl/ci.md"] },
  { id: "bank-ci", layer: "group-ci", files: ["store/listing.md"] },
  { id: "fonts", layer: "bank-web", files: ["raw/css"] },
  { id: "web-css-type", layer: "bank-web", files: ["raw/css/main.css"] },
  { id: "render-intro-obank", layer: "bank-web", files: ["collect/a.json"] },
  { id: "render-product-branch", layer: "bank-web", files: ["collect/b.json"] },
  {
    id: "render-mobile-web",
    layer: "bank-mobile-web",
    files: ["collect/c.json"],
  },
]

const ids = (b: { sources: Array<{ ids: Array<string> }> }) =>
  b.sources.flatMap((s) => s.ids)

describe("board-prep claim bundles", () => {
  it("reads every claim file of a round with its angle", () => {
    const { files, problems } = readClaimFiles(claimsDir)
    expect(problems).toEqual([])
    expect(files.map((f) => f.angle).sort()).toEqual(
      angles.map((a) => a.id).sort()
    )
    expect(files.flatMap((f) => f.claims)).toHaveLength(22)
  })

  it("gathers the reference angles into one bundle per layer", () => {
    const { files } = readClaimFiles(claimsDir)
    const bundles = planBundles(angles, files)
    expect(
      bundles.map((b) => [b.key, b.layer, b.sources.map((s) => s.angle)])
    ).toEqual([
      ["group-ci", "group-ci", ["ci-body", "colour-read-pc", "bank-ci"]],
      [
        "bank-web",
        "bank-web",
        [
          "fonts",
          "web-css-type",
          "render-intro-obank",
          "render-product-branch",
        ],
      ],
      ["bank-mobile-web", "bank-mobile-web", ["render-mobile-web"]],
    ])
    expect(bundles.map((b) => b.claims)).toEqual([6, 15, 1])
    expect(bundles.every((b) => b.claims <= BUNDLE_CLAIM_LIMIT)).toBe(true)
  })

  it.each([1, 4, 7, 10])(
    "keeps every bundle within a limit of %i and every claim in one bundle",
    (limit) => {
      const { files } = readClaimFiles(claimsDir)
      const bundles = planBundles(angles, files, limit)
      for (const b of bundles) {
        expect(b.claims).toBeLessThanOrEqual(limit)
        expect(ids(b)).toHaveLength(b.claims)
      }
      const all = bundles.flatMap(ids)
      expect(all).toHaveLength(22)
      expect(new Set(all).size).toBe(22)
      expect(new Set(bundles.map((b) => b.key)).size).toBe(bundles.length)
      // A bundle never mixes layers.
      for (const b of bundles)
        for (const s of b.sources)
          expect(angles.find((a) => a.id === s.angle)?.layer).toBe(b.layer)
    }
  )

  it("splits a layer at angle edges before cutting an angle", () => {
    const { files } = readClaimFiles(claimsDir)
    const web = planBundles(angles, files, 7).filter(
      (b) => b.layer === "bank-web"
    )
    expect(web.map((b) => b.sources.map((s) => s.angle))).toEqual([
      ["fonts"],
      ["web-css-type"],
      ["render-intro-obank", "render-product-branch"],
    ])
    expect(web.map((b) => b.key)).toEqual([
      "bank-web-1",
      "bank-web-2",
      "bank-web-3",
    ])
  })

  it("cuts an angle larger than the limit into pieces", () => {
    const { files } = readClaimFiles(claimsDir)
    const css = planBundles(angles, files, 4).filter((b) =>
      b.sources.some((s) => s.angle === "web-css-type")
    )
    expect(
      css.map(
        (b) => b.sources.find((s) => s.angle === "web-css-type")?.ids.length
      )
    ).toEqual([4, 3])
    // An angle that is cut starts a bundle of its own.
    expect(css[0]?.sources.map((s) => s.angle)).toEqual(["web-css-type"])
  })

  it("puts both reads of a twice-read angle in the same bundle", () => {
    const one = {
      angle: "fonts",
      file: "claims/fonts.json",
      claims: [{ id: "fonts-1", statement: "a", absence: false }],
    }
    const two = {
      angle: "fonts",
      file: "claims/fonts.read2.json",
      claims: [{ id: "fonts-r2-1", statement: "b", absence: false }],
    }
    const bundles = planBundles([{ id: "fonts", layer: "web" }], [one, two])
    expect(bundles).toHaveLength(1)
    expect(bundles[0]?.sources.map((s) => s.file)).toEqual([
      "claims/fonts.json",
      "claims/fonts.read2.json",
    ])
  })

  it("cuts both reads of a twice-read angle at the same claim positions", () => {
    const read = (file: string, prefix: string) => ({
      angle: "fonts",
      file,
      claims: Array.from({ length: 60 }, (_, i) => ({
        id: `${prefix}-${i + 1}`,
        statement: "s",
        absence: false,
      })),
    })
    const bundles = planBundles(
      [{ id: "fonts", layer: "web" }],
      [read("claims/fonts.json", "a"), read("claims/fonts.read2.json", "b")]
    )
    expect(
      bundles.map((b) =>
        b.sources.map((s) => [s.file, s.ids[0], s.ids.at(-1), s.ids.length])
      )
    ).toEqual([
      [
        ["claims/fonts.json", "a-1", "a-50", 50],
        ["claims/fonts.read2.json", "b-1", "b-50", 50],
      ],
      [
        ["claims/fonts.json", "a-51", "a-60", 10],
        ["claims/fonts.read2.json", "b-51", "b-60", 10],
      ],
    ])
  })

  it("gives every bundle its own key, and none the design re-check's", () => {
    const layers = ["Web", "web", "Design", "web 2", "web"]
    const angleList = layers.map((layer, i) => ({ id: `a${i}`, layer }))
    const fileList = angleList.map((a) => ({
      angle: a.id,
      file: `claims/${a.id}.json`,
      claims: [{ id: `${a.id}-1`, statement: "s", absence: false }],
    }))
    const bundles = planBundles(angleList, fileList)
    expect(bundles.map((b) => [b.key, b.layer])).toEqual([
      ["web", "Web"],
      ["web-2", "web"],
      ["design-2", "Design"],
      ["web-2-2", "web 2"],
    ])
    const split = planBundles(
      [...angleList, { id: "x", layer: "web" }],
      [
        ...fileList,
        {
          angle: "x",
          file: "claims/x.json",
          claims: [{ id: "x-1", statement: "s", absence: false }],
        },
      ],
      1
    )
    const keys = split.map((b) => b.key)
    expect(new Set(keys).size).toBe(keys.length)
    expect(keys).not.toContain("design")
  })

  it("refuses a claim file for an angle the design does not have", () => {
    const { files } = readClaimFiles(claimsDir)
    expect(() => planBundles(angles.slice(1), files)).toThrow(
      "claims/ci-body.json is for no angle of the design"
    )
  })

  it("names a bundle after a layer that has no Latin letters by its place", () => {
    const bundles = planBundles(
      [
        { id: "a", layer: "그룹 CI" },
        { id: "b", layer: "앱" },
      ],
      [
        {
          angle: "a",
          file: "claims/a.json",
          claims: [{ id: "a-1", statement: "s", absence: false }],
        },
        {
          angle: "b",
          file: "claims/b.json",
          claims: [{ id: "b-1", statement: "s", absence: false }],
        },
      ]
    )
    expect(bundles.map((b) => b.key)).toEqual(["ci", "layer-2"])
  })
})

describe("board-prep absence claims", () => {
  it("gathers the reference absence claims by bundle", () => {
    const { files } = readClaimFiles(claimsDir)
    const bundles = planBundles(angles, files)
    const groups = collectAbsence(angles, bundles, files, [])
    expect(groups.map((g) => [g.bundle, g.file, g.claims.length])).toEqual([
      ["group-ci", "group-ci-absence.json", 1],
      ["bank-web", "bank-web-absence.json", 1],
    ])
    expect(groups[0]?.claims[0]).toMatch(/^colour-read-pc-18: /)
    expect(groups[1]?.claims[0]).toMatch(/^fonts-39: /)
    expect(groups[1]?.related).toEqual([
      "claims/fonts.json",
      "claims/web-css-type.json",
      "claims/render-intro-obank.json",
      "claims/render-product-branch.json",
    ])
    // Both claims name a public address to open again.
    expect(groups.every((g) => g.browser)).toBe(true)
  })

  it("runs no re-check for a bundle without absence claims", () => {
    const { files } = readClaimFiles(claimsDir)
    const bundles = planBundles(angles, files)
    const groups = collectAbsence(angles, bundles, files, [])
    expect(groups.map((g) => g.bundle)).not.toContain("bank-mobile-web")
  })

  it("adds a design's absence check to the bundle reading the same files", () => {
    const { files } = readClaimFiles(claimsDir)
    const bundles = planBundles(angles, files)
    const groups = collectAbsence(angles, bundles, files, [
      {
        statement: "모바일 화면에 다크 테마가 없다",
        files: ["collect/c.json"],
      },
      { statement: "CSS 에 웹폰트 선언이 없다", files: ["raw/css/main.css"] },
    ])
    const mobile = groups.find((g) => g.bundle === "bank-mobile-web")
    expect(mobile?.claims).toEqual([
      "조사 설계: 모바일 화면에 다크 테마가 없다 (다시 열 자리: collect/c.json)",
    ])
    expect(mobile?.browser).toBe(false)
    expect(groups.find((g) => g.bundle === "bank-web")?.claims).toHaveLength(2)
  })

  it("gives a design check no bundle reads its own re-check", () => {
    const { files } = readClaimFiles(claimsDir)
    const bundles = planBundles(angles, files)
    const groups = collectAbsence(angles, bundles, files, [
      { statement: "앱 화면에 다크 테마가 없다", files: ["store/app.md"] },
    ])
    expect(groups.at(-1)).toEqual({
      bundle: "",
      file: "design-absence.json",
      related: [],
      claims: [
        "조사 설계: 앱 화면에 다크 테마가 없다 (다시 열 자리: store/app.md)",
      ],
      browser: false,
    })
  })
})
