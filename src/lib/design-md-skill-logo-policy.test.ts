import { existsSync, readdirSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { defined } from "./defined"
import {
  CATALOG_RULES,
  DESIGN_MD_AUTHOR_AGENT,
  DESIGN_MD_SKILL,
  DESIGN_MD_STAGE_4_INPUTS,
  DESIGN_MD_TEMPLATE,
  readAsAgentReads,
  readRepoFile,
} from "./skill-asset-paths"
import { LOGO_TAKEDOWNS, TAKEDOWN_REF } from "./logo-takedowns"
import { logoFolderIssues } from "./draft-validator"
import { markdownSection } from "./markdown-section"
import { readFrontmatter as readEntryFrontmatter } from "./frontmatter"
import type { FrontmatterValue } from "./frontmatter"

const ROOT = process.cwd()

// Renderable logo image formats. Excludes metadata files such as the
// planned public/logos/SOURCES.json provenance manifest, which is never
// referenced as an <img src> and must not trip the orphan/inventory guards.
const LOGO_IMAGE_EXTENSIONS = /\.(?:png|svg|webp|avif)$/

// An entry's frontmatter keys, as the one frontmatter reader reads them
// (docs/adr/0011) — so a trailing comment (`logo: https://… # note`) is not
// part of the value. Catalog frontmatter reads (`frontmatter-yaml-invalid`
// blocks anything else), so the only shape question left is the value's type.
function keysOf(markdown: string): Map<string, FrontmatterValue> {
  const read = readEntryFrontmatter(markdown)
  return new Map(read.ok ? read.keys.map((k) => [k.key, k.value]) : [])
}

function logoOf(markdown: string): string | undefined {
  const logo = keysOf(markdown).get("logo")
  return typeof logo === "string" ? logo : undefined
}

// Whether the frontmatter has a `logo` key at all, whatever its value. A
// takedown entry must have none, and the site's build refuses an empty one.
function hasLogoKey(markdown: string): boolean {
  return keysOf(markdown).has("logo")
}

const block = (...lines: Array<string>) =>
  ["---", ...lines, "---", ""].join("\n")

describe("/design-md logo policy", () => {
  // What the skill and the author write about the logo, held to the code that
  // reads it: the path form the draft gate accepts, the frontmatter line the
  // author emits and the gate reads, the takedown list and the rule id by the
  // names they carry in code. Sentences that only have to be present are not
  // pinned: the draft gate blocks a missing logo either way.
  it("names the logo path, key and rule the draft gate actually uses", () => {
    const skill = readAsAgentReads(DESIGN_MD_SKILL)
    const author = readRepoFile(DESIGN_MD_AUTHOR_AGENT)

    // Every extension list the skill gives for the logo file — the auto-detect
    // pattern and the edit allow-list — is the set the draft gate's logo URL
    // pattern accepts, read from the validator source. Only comma lists count:
    // the copy step's `{slug}.{ext}` is a placeholder, not a list.
    const accepted =
      /LOGO_URL_FORM =\s*\/\^https:[^\n]*\(\?:([a-z|]+)\)\$\//.exec(
        readRepoFile("src/lib/draft-validator.ts")
      )?.[1]
    expect(accepted, "draft-validator must keep LOGO_URL_FORM").toBeDefined()
    const lists = [
      ...skill.matchAll(/public\/logos\/\{slug\}\.\{([a-z]+(?:,[a-z]+)+)\}/g),
    ].map((m) => m[1])
    expect(lists, "SKILL.md must name the logo path's extensions").not.toEqual(
      []
    )
    for (const named of lists)
      expect(named?.split(",").sort()).toEqual(accepted?.split("|").sort())
    // The frontmatter line the author writes and the gate reads.
    expect(skill).toContain("logo: {logo_url}")
    expect(author).toContain("logo: {logo_url}")
    // A takedown slug must never have its logo re-fetched by the pipeline; the
    // list is checked by its code name. A fully removed entry leaves no row,
    // and the CHANGELOG Removed line is its record.
    expect(skill).toContain("LOGO_TAKEDOWNS")
    expect(skill).toContain("CHANGELOG.md")
    // The rule id the skill names is one the draft gate emits.
    expect(skill).toContain("missing-logo")
    expect(readRepoFile("src/lib/draft-validator.ts")).toContain(
      '"missing-logo"'
    )
    // The CLI takes no "none" logo: a logo is required.
    expect(readRepoFile("scripts/validate-draft.ts")).not.toContain(
      "<url|none>"
    )
  })

  // 후보 찾기: the logo angle's candidates are picked with the board and
  // placed after approval, so nothing reaches public/ before it. The takedown
  // check still runs first, a picked candidate is still never redrawn, and an
  // empty candidate list still stops the run.
  it("picks a 후보 찾기 logo at board approval and places it only after", () => {
    const stage4a = markdownSection(
      readRepoFile(DESIGN_MD_STAGE_4_INPUTS),
      "### Stage 4a —"
    )
    const takedown = stage4a.indexOf("**Takedown check first.**")
    const defer = stage4a.indexOf("pnpm board-prep:logo defer")
    expect(takedown, "4a keeps the takedown check").toBeGreaterThan(-1)
    expect(defer, "4a defers a 후보 찾기 pick").toBeGreaterThan(takedown)

    const stage4c = markdownSection(
      readRepoFile(DESIGN_MD_STAGE_4_INPUTS),
      "### Stage 4c —"
    )
    // A built board names the pick in its LOGO line; a brought board shows
    // the candidates on its approval screen and takes the pick there.
    expect(stage4c).toContain("LOGO")
    const list = stage4c.indexOf("pnpm board-prep:logo list")
    const ask = stage4c.indexOf("디자인 보드를 확인해 주세요")
    expect(list, "a brought board shows the candidates").toBeGreaterThan(-1)
    expect(list).toBeLessThan(ask)
    expect(stage4c).toContain("pnpm board-prep:logo pick")

    const skill = readAsAgentReads(DESIGN_MD_SKILL)
    const candidates = skill.slice(skill.indexOf("**Logo candidates**"))
    expect(candidates).toContain("Never crop, recolor")
    expect(candidates).toContain("NO_CANDIDATE")
    expect(candidates).toContain(
      "Never place a downloaded logo under `public/logos/` without that pick"
    )
  })

  // docs/adr/0020: the catalog keeps raster logos as lossless WebP, so every
  // place that tells an author which `logo` forms exist names the draft gate's
  // set, and the skill says what becomes of a PNG it is handed.
  it("names svg, webp and avif as the logo formats everywhere the URL form is written", () => {
    const accepted = /LOGO_URL_FORM =\s*\/\^https:[^\n]*\(\?:([a-z|]+)\)\$\//
      .exec(readRepoFile("src/lib/draft-validator.ts"))?.[1]
      ?.split("|")
      .sort()
    expect(accepted).toEqual(["avif", "svg", "webp"])

    const forms: Array<[string, RegExp]> = [
      [DESIGN_MD_TEMPLATE, /logos\/\{\{slug\}\}\.\{\{([a-z|]+)\}\}/g],
      [CATALOG_RULES, /logos\/\*\.\{([a-z,]+)\}/g],
      ["CONTRIBUTING.md", /logos\/\{slug\}\.\{([a-z|]+)\}/g],
    ]
    for (const [path, form] of forms) {
      const lists = [...readRepoFile(path).matchAll(form)].map((m) => m[1])
      expect(lists, `${path} must name the logo URL's extensions`).not.toEqual(
        []
      )
      for (const named of lists)
        expect(named?.split(/[|,]/).sort(), path).toEqual(accepted)
    }
  })

  // The PNG blocks send the reader to the skill step that holds the conversion
  // commands, so that step must exist, and the rule ids the skill names there
  // must be ones the gates emit.
  it("points the PNG logo blocks at a skill step that exists, under the gates' rule ids", () => {
    const skill = readAsAgentReads(DESIGN_MD_SKILL)
    const issue = defined(
      logoFolderIssues(["demo.png"])[0],
      "an issue for demo.png"
    )
    expect(issue.rule).toBe("logo-png-file")
    const fix = issue.fix
    const step = new RegExp(
      `${DESIGN_MD_STAGE_4_INPUTS.replace(/\./g, "\\.")}, Stage (\\w+) step (\\d+)`
    ).exec(fix)
    expect(
      step,
      `the logo-png-file fix must name ${DESIGN_MD_STAGE_4_INPUTS}`
    ).not.toBeNull()
    const [, stage, n] = step!
    const body = readRepoFile(DESIGN_MD_STAGE_4_INPUTS)
      .split(new RegExp(`^### Stage ${stage} — `, "m"))
      .at(1)
    expect(
      body,
      `the reference must keep its Stage ${stage} heading`
    ).toBeDefined()
    expect(
      body?.split(/^#{2,3} /m)[0],
      `Stage ${stage} must keep a step ${n}`
    ).toMatch(new RegExp(`^${n}\\. `, "m"))

    // draft-validator.test.ts pins that a PNG logo URL is blocked as logo-png.
    for (const rule of ["logo-png", "logo-png-file"])
      expect(skill, rule).toContain(`\`${rule}\``)
  })

  // rubric-preview.md Item 1: the frontmatter logo must appear in both previews.
  // Known gaps — these use a different *official* asset, not a rights issue:
  // gmarket's frontmatter names gmarket.webp while its preview embeds
  // gmarket-logotype.webp, and socar's names socar.webp against a socar.svg embed
  // (same mark, different format). Both are notation mismatches between assets we
  // are already entitled to use, so neither blocks on brand rights the way a
  // self-made derivative would. Do not add entries without a linked follow-up.
  const KNOWN_LOGO_GAPS = new Set(["gmarket", "socar"])

  it("lists only takedown slugs that still exist as entries", () => {
    // The list must not outlive the entry either: a slug left behind after a
    // full removal would silently exempt a later entry of the same slug.
    for (const [slug, ref] of LOGO_TAKEDOWNS) {
      expect(
        TAKEDOWN_REF.test(ref),
        `LOGO_TAKEDOWNS ${slug} must name its request as #<issue> or GHSA-… (got ${ref})`
      ).toBe(true)
      expect(
        existsSync(join(ROOT, "services", `${slug}.md`)),
        `LOGO_TAKEDOWNS lists ${slug}, but services/${slug}.md is gone — remove it from the list`
      ).toBe(true)
    }
  })

  it("accepts the two takedown request references and nothing else", () => {
    for (const ok of ["#1", "#456", "GHSA-2c3h-4f5g-6j7m"]) {
      expect(TAKEDOWN_REF.test(ok), ok).toBe(true)
    }
    for (const bad of ["123", "#0", "#", "GHSA-abcd", "private", ""]) {
      expect(TAKEDOWN_REF.test(bad), bad).toBe(false)
    }
  })

  it("sees an empty `logo:` line as a present key", () => {
    expect(hasLogoKey(block("slug: demo", "logo:"))).toBe(true)
    expect(hasLogoKey(block("slug: demo"))).toBe(false)
  })

  it("reads a logo that carries a trailing comment", () => {
    expect(
      logoOf(
        block("slug: demo", "logo: https://getdesign.kr/logos/demo.png # note")
      )
    ).toBe("https://getdesign.kr/logos/demo.png")
    expect(logoOf(block("slug: demo"))).toBeUndefined()
  })

  it("keeps every service logo asset present and visible in both previews", () => {
    const servicePaths = readdirSync(join(ROOT, "services"))
      .filter((file) => file.endsWith(".md"))
      .map((file) => `services/${file}`)

    expect(servicePaths.length).toBeGreaterThan(0)

    for (const servicePath of servicePaths) {
      const frontmatter = readRepoFile(servicePath)
      const slug = servicePath.match(/services\/(.+)\.md$/)?.[1]
      const logo = logoOf(frontmatter)

      expect(slug, `${servicePath} slug`).toBeTruthy()

      // A takedown (docs/TAKEDOWN.md) is the one recorded way to ship
      // without a logo, and the list must not outlive the removal.
      if (LOGO_TAKEDOWNS.has(slug!)) {
        expect(
          logo,
          `${servicePath} is in LOGO_TAKEDOWNS but still declares a logo — remove the \`logo\` key and every line of its value; only a restore the maintainers decided takes the slug off the list instead (docs/TAKEDOWN.md, as validate:draft's takedown-logo-declared says)`
        ).toBeUndefined()
        expect(
          hasLogoKey(frontmatter),
          `${servicePath} is in LOGO_TAKEDOWNS but keeps a \`logo:\` line — remove the \`logo\` key and every line of its value`
        ).toBe(false)
        continue
      }

      // Every entry carries a logo: `validate:draft` blocks a draft without
      // one (`missing-logo`).
      expect(
        logo,
        `${servicePath} must declare a frontmatter logo`
      ).toBeTruthy()
      if (!logo) continue

      expect(logo, `${servicePath} logo must be absolute URL`).toMatch(
        /^https:\/\/getdesign\.kr\/logos\//
      )
      const logoSrcPath = logo.replace(/^https:\/\/getdesign\.kr/, "")
      expect(
        existsSync(join(ROOT, "public", logoSrcPath.replace(/^\//, ""))),
        `${servicePath} logo asset must exist at public${logoSrcPath}`
      ).toBe(true)

      // KNOWN_LOGO_GAPS exempts ONLY the preview-embedding check below.
      // The absolute-URL form and asset existence above apply to every slug.
      if (KNOWN_LOGO_GAPS.has(slug!)) continue

      const previewPath = `public/preview/${slug}/preview.html`
      expect(
        readRepoFile(previewPath),
        `${previewPath} must embed site-relative <img src> (not the absolute URL form)`
      ).toContain(`src="${logoSrcPath}"`)
    }
  })

  it("keeps no unreferenced files in public/logos", () => {
    const logoFiles = readdirSync(join(ROOT, "public/logos")).filter((file) =>
      LOGO_IMAGE_EXTENSIONS.test(file)
    )
    expect(logoFiles.length).toBeGreaterThan(0)

    const haystackPaths = [
      ...readdirSync(join(ROOT, "services"))
        .filter((file) => file.endsWith(".md"))
        .map((file) => `services/${file}`),
      ...readdirSync(join(ROOT, "public/preview"), { recursive: true })
        .map((entry) => `public/preview/${String(entry).replace(/\\/g, "/")}`)
        .filter((path) => path.endsWith(".html")),
      ...readdirSync(join(ROOT, "src"), { recursive: true })
        .map((entry) => `src/${String(entry).replace(/\\/g, "/")}`)
        .filter((path) => path.endsWith(".ts") || path.endsWith(".tsx")),
    ]

    const haystack = haystackPaths.map(readRepoFile).join("\n")

    // Match the reference form (/logos/<file>), not a bare filename — prose
    // that merely names an upstream asset is not a reference.
    const orphans = logoFiles.filter(
      (file) => !haystack.includes(`/logos/${file}`)
    )

    expect(
      orphans,
      "unreferenced logo files must be deleted; NOTICE's identification-and-reference justification does not apply to assets nothing renders"
    ).toEqual([])
  })
})
