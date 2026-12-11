import { readFileSync, readdirSync } from "node:fs"
import { describe, expect, it } from "vitest"
import {
  getAllServices,
  getServiceBySlug,
  truncateForMeta,
} from "./content-collection"
import { deriveTagline } from "./content-parser"
import { CONSUMED_KEYS, readFrontmatter } from "./frontmatter"
import { splitFrontmatter } from "./frontmatter-fence"

describe("content-collection", () => {
  it("loads at least one service from /services/*.md", () => {
    const all = getAllServices()
    expect(all.length).toBeGreaterThan(0)
  })

  it("returns ServiceDoc by slug, undefined when missing", () => {
    expect(getServiceBySlug("krds")?.frontmatter.name).toBe("KRDS")
    expect(getServiceBySlug("does-not-exist")).toBeUndefined()
  })

  it("uses Korean company names as primary display names while preserving system names", () => {
    expect(getServiceBySlug("seed-design")?.frontmatter).toMatchObject({
      name: "당근",
      design_system_name: "SEED Design",
    })
    expect(getServiceBySlug("vapor-ui")?.frontmatter).toMatchObject({
      name: "구름",
      design_system_name: "Vapor UI",
    })
  })

  it("populates body without frontmatter fences and computes a positive token count", () => {
    const doc = getServiceBySlug("krds")
    expect(doc).toBeDefined()
    expect(doc!.body.startsWith("---")).toBe(false)
    expect(doc!.estimatedTokens).toBeGreaterThan(100)
  })

  it("derives a non-empty tagline", () => {
    const doc = getServiceBySlug("krds")
    expect(doc!.tagline.length).toBeGreaterThan(10)
  })

  it("normalizes last_updated to YYYY-MM-DD string (YAML may parse it as Date)", () => {
    const doc = getServiceBySlug("krds")
    expect(typeof doc!.frontmatter.last_updated).toBe("string")
    expect(doc!.frontmatter.last_updated).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it("gives every entry a created_at — an empty sort key would sink the entry to the bottom of the list", () => {
    const missing = getAllServices()
      .filter((doc) => doc.frontmatter.created_at === "")
      .map((doc) => doc.frontmatter.slug)
    expect(missing).toEqual([])
  })

  it("orders the catalog by created_at descending, so re-syncing an old entry never reshuffles the list", () => {
    const dates = getAllServices().map((doc) => doc.frontmatter.created_at)
    const outOfOrder = dates.filter((date, i) => i > 0 && dates[i - 1] < date)
    expect(outOfOrder).toEqual([])
  })

  // The coercion rebuilds the token object key by key, so a sidecar category it
  // does not name is dropped in silence — the sidecar would carry shadows and
  // the page would never see them. Pin the whole surface, not just elevation.
  it("carries every sidecar token category through to the runtime doc", () => {
    const tokens = getServiceBySlug("vapor-ui")?.tokens
    expect(tokens).toBeDefined()
    expect(tokens?.colors.length).toBeGreaterThan(0)
    expect(tokens?.typography.length).toBeGreaterThan(0)
    expect(tokens?.spacing.length).toBeGreaterThan(0)
    expect(tokens?.radius.length).toBeGreaterThan(0)
    expect(tokens?.elevation?.length).toBeGreaterThan(0)
  })

  // bezier maps elevation levels to usage labels rather than shadow values, so
  // its sidecar omits the key. The runtime must preserve that absence instead of
  // substituting [] — the card view keys its "render this block" test off it.
  it("preserves an absent elevation key rather than inventing an empty array", () => {
    expect(getServiceBySlug("bezier")?.tokens?.elevation).toBeUndefined()
  })

  // The site takes its frontmatter from the build (`virtual:site-frontmatter`).
  // What it shows must be what YAML reads in the file — the value every other
  // consumer of the published DESIGN.md gets — key for key, and the body must
  // be the file after its frontmatter (docs/adr/0011, #589).
  it("shows every entry's frontmatter as YAML reads it", () => {
    const dir = new URL("../../services/", import.meta.url)
    const files = readdirSync(dir).filter((file) => file.endsWith(".md"))
    const site = new Map(getAllServices().map((doc) => [doc.filePath, doc]))
    expect([...site.keys()].sort()).toEqual(
      files.map((file) => `/services/${file}`).sort()
    )
    const consumed = new Set<string>(CONSUMED_KEYS)
    for (const file of files) {
      const raw = readFileSync(new URL(file, dir), "utf8")
      const read = readFrontmatter(raw)
      if (!read.ok) throw new Error(`${file}: ${read.errors[0].message}`)
      const doc = site.get(`/services/${file}`)
      const written = Object.fromEntries(
        read.keys
          .filter((k) => consumed.has(k.key))
          .map((k) => [k.key, k.value])
      )
      expect(doc?.frontmatter, file).toMatchObject(written)
      expect(doc?.raw, file).toBe(raw)
      expect(doc?.body, file).toBe(splitFrontmatter(raw)?.body)
    }
  })

  // `hasPreview` moved to `entry-catalog`, which the pages load in the
  // browser (#330), so both catalog modules are read.
  it.each(["./content-collection.ts", "./entry-catalog.ts"])(
    "%s does not import preview HTML through public-directory URLs",
    (file) => {
      const source = readFileSync(new URL(file, import.meta.url), "utf8")
      expect(source).not.toContain("/public/preview")
    }
  )
})

describe("deriveTagline", () => {
  it("strips bold markers and `[src:N]` citation markup so the tagline isn't bibliographic noise", () => {
    const body =
      "\n\n## Brand\n\n본문이다 [src:1][src:6]. 다음 문장도 **굵게** [src:2] 들어간다.\n"
    expect(deriveTagline(body)).toBe("본문이다. 다음 문장도 굵게 들어간다.")
  })

  it("keeps prose unaffected when no citation markers are present", () => {
    expect(deriveTagline("\n## H\n\n그냥 평범한 본문 한 줄.\n")).toBe(
      "그냥 평범한 본문 한 줄."
    )
  })

  it("strips inline-code backticks so the OG/meta tagline isn't literal markdown", () => {
    // The tagline is consumed where markdown does NOT render — the OG image
    // (satori) and the meta description — so `code` must shed its backticks the
    // same way `**bold**` and `[src:N]` do. Without this, e.g. codeit's OG card
    // renders the literal text `design.codeit.com` with visible backticks.
    const body =
      "\n## Brand\n\n코드잇은 프로그래밍 교육 서비스이며, `design.codeit.com`은 그 공개 디자인 시스템 사이트다.\n"
    expect(deriveTagline(body)).toBe(
      "코드잇은 프로그래밍 교육 서비스이며, design.codeit.com은 그 공개 디자인 시스템 사이트다."
    )
  })
})

describe("truncateForMeta", () => {
  it("returns input unchanged when length is within max", () => {
    const short = "짧은 문장입니다."
    expect(truncateForMeta(short, 155)).toBe(short)
  })

  it("breaks on a sentence terminator that lies in the upper 40 percent of the slice", () => {
    const text =
      "First sentence ends with a period right here. Then a much longer sentence follows."
    const result = truncateForMeta(text, 60)
    expect(result).toBe("First sentence ends with a period right here.…")
  })

  it("breaks on whitespace when no terminator falls in the upper 40 percent", () => {
    const text = "단어 ".repeat(40).trim()
    const result = truncateForMeta(text, 30)
    expect(result.endsWith("…")).toBe(true)
    expect(result.includes(" …")).toBe(false)
  })

  it("falls back to a hard cut when no break point exists in the upper 40 percent", () => {
    const text = "ㄱ".repeat(200)
    const result = truncateForMeta(text, 30)
    expect(result).toBe("ㄱ".repeat(30) + "…")
  })

  it("breaks on a Korean sentence terminator (.) at the end of a clause", () => {
    const text =
      "한국어 종결 마침표가 자연스럽게 끊깁니다. 그 다음 문장은 잘려나갑니다."
    const result = truncateForMeta(text, 30)
    expect(result).toBe("한국어 종결 마침표가 자연스럽게 끊깁니다.…")
  })
})
