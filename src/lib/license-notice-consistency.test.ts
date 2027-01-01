import { readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import {
  externalFontListProblems,
  externalFontUrls,
} from "./preview-external-fonts"
import {
  standInArtProblems,
  standInLabelProblems,
} from "./preview-stand-in-art"
import { defined } from "./defined"

const ROOT = process.cwd()

// Renderable logo image formats. Excludes metadata files such as the
// planned public/logos/SOURCES.json provenance manifest, which is never an
// <img src> and does not belong in a brand-asset inventory.
const LOGO_IMAGE_EXTENSIONS = /\.(?:png|svg|webp|avif)$/

function readRepoFile(path: string): string {
  return readFileSync(join(ROOT, path), "utf8")
}

describe("license and notice consistency", () => {
  it("states what CC BY covers before what it excludes", () => {
    const content = readRepoFile("LICENSE-CONTENT")
    expect(content).toContain("Scope (CC BY 4.0)")
    expect(content).toContain("Prose written for this catalog")
    expect(content).toContain("Preview layout, CSS, and component structure")
    expect(content).toContain(
      "OG card layout, typography, and breadcrumbs in public/og/**"
    )
  })

  it("excludes third-party assets reproduced inside previews and OG images", () => {
    const content = readRepoFile("LICENSE-CONTENT")
    expect(content).toContain("public/preview/** and public/og/**")
    expect(content).toContain("Third-party fonts and photographs")
    expect(content).toContain("National emblems")
  })

  it("describes krds.svg as a national emblem without asserting one license", () => {
    const notice = readRepoFile("NOTICE")
    expect(notice).toContain("government symbol")
    expect(notice).toContain("정부기에 관한 공고")
    expect(notice).toContain("KOGL Type 1")
    expect(notice).toContain("NOT verified")
  })

  it("lists which brand each logo file belongs to", () => {
    const notice = readRepoFile("NOTICE")
    expect(notice).toContain("Asset inventory")
    expect(notice).toContain("greeting.svg")
    expect(notice).toContain("toss.webp")
  })

  it("keeps the footer free of provisional and US-law wording", () => {
    const footer = readRepoFile("src/components/site/footer.tsx").replace(
      /\s+/g,
      " "
    )
    expect(footer).not.toContain("잠정")
    expect(footer).not.toContain("fair use")
  })

  it("states non-affiliation in the footer", () => {
    const footer = readRepoFile("src/components/site/footer.tsx").replace(
      /\s+/g,
      " "
    )
    expect(footer).toContain("제휴·후원 관계가 없습니다")
  })

  it("points the footer at the licences of shapes copied into previews", () => {
    const footer = readRepoFile("src/components/site/footer.tsx").replace(
      /\s+/g,
      " "
    )
    expect(footer).toMatch(/공개 아이콘과 그림은 [^.]*NOTICE[^.]*라이선스/)
  })

  it("never re-declares whole preview or og directories as CC BY", () => {
    const surfaces = ["LICENSE-CONTENT", "README.md", "CONTRIBUTING.md"]
    for (const surface of surfaces) {
      const text = readRepoFile(surface)
      expect(
        text,
        `${surface} must not grant public/preview/** wholesale — only the repo-authored parts are CC BY`
      ).not.toMatch(/`?public\/preview\/\*\*`?[^\n]*CC BY/)
      expect(
        text,
        `${surface} must not grant public/og/** wholesale — only the repo-authored parts are CC BY`
      ).not.toMatch(/`?public\/og\/\*\*`?[^\n]*CC BY/)
    }
  })

  // public/logos is not the only place brand artwork can live: preview mockups
  // may embed a brand's own imagery beside them. No preview does today, but the
  // scope sentence and the two Korean-language surfaces below still name both
  // places, so the next embedded asset is a declared one rather than a silent
  // one.
  it("scopes brand assets to previews as well as logos", () => {
    const notice = readRepoFile("NOTICE")
    expect(notice).toContain("public/preview/*/assets/")
    expect(notice).toContain("Preview asset inventory")

    for (const surface of ["README.md", "CONTRIBUTING.md"]) {
      const text = readRepoFile(surface)
      const line = text
        .split("\n")
        .find((l) => l.includes("브랜드 자산") && l.includes("public/logos"))
      expect(line, `${surface} must scope brand assets somewhere`).toBeDefined()
      expect(
        line,
        `${surface} scopes brand assets to public/logos only — preview-embedded brand imagery is left undeclared`
      ).toContain("public/preview/*/assets/*")
    }
  })

  it("keeps the NOTICE preview-asset inventory in sync with public/preview", () => {
    const notice = readRepoFile("NOTICE")
    const start = notice.indexOf("Preview asset inventory")
    expect(
      start,
      "NOTICE must contain a preview-asset inventory"
    ).toBeGreaterThan(-1)
    // Bounded at the logo inventory so the two lists never read each other's rows.
    const section = notice.slice(start, notice.indexOf("Asset inventory —"))

    const listed = [...section.matchAll(/^ {4}(\S+)\s/gm)]
      .map((m) => defined(m[1], "a listed preview asset"))
      .sort()

    const previewRoot = join(ROOT, "public/preview")
    const embedded: Array<string> = []
    for (const entry of readdirSync(previewRoot, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue
      let assets: Array<string>
      try {
        assets = readdirSync(join(previewRoot, entry.name, "assets"))
      } catch {
        continue
      }
      for (const file of assets) {
        if (/\.(?:png|svg|webp|avif|jpe?g)$/.test(file)) {
          embedded.push(`public/preview/${entry.name}/assets/${file}`)
        }
      }
    }
    embedded.sort()

    expect(
      embedded.filter((f) => !listed.includes(f)),
      "every brand image embedded in a preview must be listed in NOTICE"
    ).toEqual([])
    expect(
      listed.filter((f) => !embedded.includes(f)),
      "NOTICE must not list preview assets that no longer exist"
    ).toEqual([])
  })

  it("keeps the NOTICE asset inventory in sync with public/logos", () => {
    const notice = readRepoFile("NOTICE")
    const files = readdirSync(join(ROOT, "public/logos"))
      .filter((file) => LOGO_IMAGE_EXTENSIONS.test(file))
      .sort()
    expect(files.length).toBeGreaterThan(0)

    // Parse only the rows inside the "Asset inventory" section, not the
    // whole document — krds.svg is also named earlier in the national-emblem
    // prose block, so searching notice.includes(file) can't detect a deleted
    // inventory row: it stays "found" via the prose mention, and the reverse
    // stale-check only walks rows that still exist, so a silently-vanished row
    // is flagged by neither direction.
    const inventorySection = notice.slice(notice.indexOf("Asset inventory"))
    expect(
      inventorySection.length,
      "NOTICE must contain an 'Asset inventory' section"
    ).toBeGreaterThan(0)

    const listed = [...inventorySection.matchAll(/^ {2}(\S+)\s/gm)]
      .map((match) => defined(match[1], "a listed logo file"))
      .filter((name) => LOGO_IMAGE_EXTENSIONS.test(name))
      .sort()

    const missing = files.filter((file) => !listed.includes(file))
    expect(
      missing,
      "every file in public/logos must be listed in NOTICE's asset inventory"
    ).toEqual([])

    const stale = listed.filter((name) => !files.includes(name))
    expect(
      stale,
      "NOTICE's asset inventory must not list files that no longer exist"
    ).toEqual([])
  })

  it("keeps the NOTICE external font list in sync with public/preview", () => {
    const previewRoot = join(ROOT, "public/preview")
    const loaded = new Map<string, Array<string>>()
    for (const entry of readdirSync(previewRoot, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue
      const directory = join(previewRoot, entry.name)
      const files = readdirSync(directory, {
        recursive: true,
        encoding: "utf8",
      })
      const addresses = files.flatMap((file) => {
        const kind = /\.(html|css)$/.exec(file)?.[1]
        if (kind !== "html" && kind !== "css") return []
        try {
          return externalFontUrls(
            readFileSync(join(directory, file), "utf8"),
            kind
          )
        } catch (cause) {
          // The reader sees text alone; name the file it could not read.
          throw new Error(
            `public/preview/${entry.name}/${file}: ${String(cause)}`,
            { cause }
          )
        }
      })
      loaded.set(entry.name, [...new Set(addresses)].sort())
    }
    // The shared sheet loads the base face for every preview.
    expect(
      loaded.get("_runtime")?.length,
      "no font address was read under public/preview/_runtime/, whose tokens.css loads the base face, so the walk or externalFontUrls is broken and the list cannot be trusted. If the shared sheet stopped loading an outside font on purpose, delete this expectation with its NOTICE row."
    ).toBeGreaterThan(0)

    expect(externalFontListProblems(readRepoFile("NOTICE"), loaded)).toEqual([])
  })

  it("keeps the NOTICE stand-in art list in sync with public/preview", () => {
    const previewRoot = join(ROOT, "public/preview")
    const previews = new Map(
      readdirSync(previewRoot, { withFileTypes: true })
        .filter((entry) => entry.isDirectory() && entry.name !== "_runtime")
        .map((entry) => [
          entry.name,
          readFileSync(join(previewRoot, entry.name, "preview.html"), "utf8"),
        ])
    )

    expect(standInArtProblems(readRepoFile("NOTICE"), previews)).toEqual([])
    expect(standInLabelProblems(previews)).toEqual([])
  })
})

// A preview that loads a font from someone else's server names that server in
// NOTICE. The cases below fix which spellings count as loading one.
describe("external fonts a preview loads", () => {
  it("reads stylesheet links, preloads and prefetches in any attribute order", () => {
    const html = `<head>
      <link href="https://a.example/one.css" rel="stylesheet">
      <LINK REL="Alternate StyleSheet" href="//b.example/two.css">
      <link crossorigin href="https://c.example/f.woff2" as="Font" rel="preload">
      <link rel="preload" as="style" href="https://c.example/late.css">
      <link rel="stylesheet" href="https://d.example/css?family=A&amp;display=swap">
      <link rel="preconnect" href="https://fonts.example">
      <link rel="preload" as="fetch" href="https://e.example/f.woff2">
      <link href="https://f.example/next.woff2" rel="prefetch" type="text/plain">
      <link rel="modulepreload" href="https://g.example/module.woff2">
      <link rel="stylesheet" href="/preview/_runtime/tokens.css">
      <!-- <link rel="stylesheet" href="https://commented.example/x.css"> -->
    </head><body><a href="https://anchor.example">a</a></body>`

    expect(externalFontUrls(html, "html")).toEqual([
      "https://a.example/one.css",
      "//b.example/two.css",
      "https://c.example/f.woff2",
      "https://c.example/late.css",
      "https://d.example/css?family=A&display=swap",
      "https://e.example/f.woff2",
      "https://f.example/next.woff2",
      "https://g.example/module.woff2",
    ])
  })

  it("reads every spelling of @import, including an address that holds ';'", () => {
    const css = `
      @import url("https://a.example/css2?family=A:wght@400;700&display=swap");
      @import url('https://b.example/b.css') screen;
      @IMPORT url( //c.example/c.css );
      @import"https://d.example/d.css";
      @import url("/preview/x/local.css");
      /* @import url("https://commented.example/x.css"); */
      .a::before { content: "/*"; }
      @import url("https://e.example/after-a-string.css");
    `

    expect(externalFontUrls(css, "css")).toEqual([
      "https://a.example/css2?family=A:wght@400;700&display=swap",
      "https://b.example/b.css",
      "//c.example/c.css",
      "https://d.example/d.css",
      "https://e.example/after-a-string.css",
    ])
  })

  it("reads every url() of a font declaration, and no other url()", () => {
    const css = `
      @font-face {
        font-family: "A";
        src: local("A"),
             url(https://a.example/a.woff2) format("woff2"),
             url(
               "https://a.example/a.woff"
             ) format("woff");
      }
      @media (min-width: 1px) {
        @font-face { font-family: "}"; src: url('https://b.example/b.woff2'); }
      }
      /* @font-face { src: url("https://commented.example/x.woff2"); } */
      .hero { background-image: url("https://images.example/hero.png"); }
      @font-face { font-family: "C"; src: url("/fonts/local.woff2"); }
    `

    expect(externalFontUrls(css, "css")).toEqual([
      "https://a.example/a.woff2",
      "https://a.example/a.woff",
      "https://b.example/b.woff2",
    ])
  })

  it("reads the style sheets of a preview, wherever the page keeps them", () => {
    const html = `<head>
      <style>@import url("https://a.example/a.css?x=1&amp;y=2");</style>
    </head><body>
      <template><style>@font-face { src: url("https://b.example/b.woff2") }</style>
        <link rel="stylesheet" href="https://c.example/c.css"></template>
      <svg><style><!-- @import url("https://commented.example/x.css"); --></style></svg>
      <!-- <style>@import url("https://commented.example/y.css");</style> -->
      <p>@import url("https://prose.example/z.css");</p>
      <link rel="preload" as="font" href="https://b.example/b.woff2">
    </body>`

    // A <style> holds raw text, so "&amp;" there is part of the address; a font
    // named twice counts once.
    expect(externalFontUrls(html, "html")).toEqual([
      "https://a.example/a.css?x=1&amp;y=2",
      "https://b.example/b.woff2",
      "https://c.example/c.css",
    ])
  })

  it("reads past an escaped quote inside a font declaration", () => {
    const css = String.raw`
      @font-face { font-family: "a\"b"; src: url(https://a.example/a.woff2) }
      .b\"c { color: red }
      @import "https://b.example/b.css";
    `

    expect(externalFontUrls(css, "css")).toEqual([
      "https://a.example/a.woff2",
      "https://b.example/b.css",
    ])
  })

  it("reads an address that holds an escaped character", () => {
    const css = String.raw`
      @font-face { src: url("https://a.example/a\"b.woff2"), url(https://b.example/b\)c.woff2); }
    `

    expect(externalFontUrls(css, "css")).toEqual([
      String.raw`https://a.example/a\"b.woff2`,
      String.raw`https://b.example/b\)c.woff2`,
    ])
  })

  // A browser closes an open string or url( at the end of a sheet and loads it.
  // `styleBlocks` puts a line after a conditional sheet, which hides that end,
  // so an open one is read wherever it stops.
  it.each([
    [`<style>@import "https://a.example/a.css</style>`, "html"],
    [`<style media="print">@import "https://a.example/a.css</style>`, "html"],
    [
      `<template><style>@import url('https://a.example/a.css</style></template>`,
      "html",
    ],
    [`<style>@font-face{src:url(https://a.example/a.css</style>`, "html"],
    [
      `<style media="print">@font-face{src:url("https://a.example/a.css"</style>`,
      "html",
    ],
    [`@import url(https://a.example/a.css`, "css"],
    ['@import "https://a.example/a.css\\', "css"],
  ] as const)("reads an address left open at the end: %s", (source, kind) => {
    expect(externalFontUrls(source, kind)).toEqual(["https://a.example/a.css"])
  })

  it("counts a string cut off by a line break too, although a browser drops it", () => {
    const css = `
      @import "https://a.example/a.css
      .a::before { content: "x"; }
    `

    expect(externalFontUrls(css, "css")).toEqual(["https://a.example/a.css"])
  })

  it("loads nothing that a CSS string only spells", () => {
    const css = `
      .a::before { content: "@import 'https://a.example/a.css';"; }
      .b::before { content: "@font-face { src: url(https://b.example/b.woff2) }"; }
      @font-face { font-family: "url(https://c.example/c.woff2)"; src: local("C"); }
    `

    expect(externalFontUrls(css, "css")).toEqual([])
  })

  // A known gap, not a claim that nothing is fetched: as measured in Chromium,
  // the @import of such an element is requested.
  it("does not count the @import of a style element that is not applied, although it is requested", () => {
    const html = `
      <style type="text/plain">@import "https://a.example/a.css";</style>
      <math><style>@import "https://b.example/b.css";</style></math>
      <style type="text/css; charset=utf-8">@import "https://c.example/c.css";</style>
    `

    expect(externalFontUrls(html, "html")).toEqual([])
  })

  it("counts an address a browser sends away however it is spelled", () => {
    const html = String.raw`
      <link rel="stylesheet" href="\\a.example/x.css">
      <link rel="stylesheet" href="https:\\b.example/x.css">
      <link rel="stylesheet" href="/\c.example/x.css">
      <style>@import url("https\3a //d.example/x.css");</style>
      <link rel="stylesheet" href="http:e.example/x.css">
      <link rel="preload" href="https:own-file.css">
      <style>@font-face { src: url(data:font/woff2;base64,AAAA) }</style>
    `

    expect(externalFontUrls(html, "html")).toEqual([
      String.raw`https\3a //d.example/x.css`,
      String.raw`\\a.example/x.css`,
      String.raw`https:\\b.example/x.css`,
      String.raw`/\c.example/x.css`,
      "http:e.example/x.css",
    ])
  })

  // As measured in Chromium: a stylesheet link inside <svg> or <math> is not
  // applied but is still requested; one typed as something else is not.
  it("counts the links a browser requests", () => {
    const html = `
      <svg><link rel="stylesheet" href="https://a.example/a.css"/></svg>
      <math><link rel="preload" as="font" href="https://b.example/b.woff2"/></math>
      <link rel="stylesheet" type="text/plain" href="https://c.example/c.css">
      <link rel="stylesheet" type="Text/CSS" href="https://d.example/d.css">
      <link rel="stylesheet" type="text/css; charset=utf-8" href="https://e.example/e.css">
      <link rel="preload" as="font" type="font/woff2" href="https://f.example/f.woff2">
    `

    expect(externalFontUrls(html, "html")).toEqual([
      "https://a.example/a.css",
      "https://b.example/b.woff2",
      "https://d.example/d.css",
      "https://e.example/e.css",
      "https://f.example/f.woff2",
    ])
  })

  it("stops at a <select> that hides markup from the parser", () => {
    const html = `<select><link rel="stylesheet" href="https://a.example/a.css"></select>`

    expect(() => externalFontUrls(html, "html")).toThrow(
      /<select> holds <link>/
    )
  })

  // Chromium requests every one of these, so reading past one would let a load
  // through with no NOTICE row.
  it.each([
    String.raw`@\69mport url("https://a.example/a.css");`,
    String.raw`@\69 mport "https://a.example/a.css";`,
    String.raw`@im\70ort "https://a.example/a.css";`,
    String.raw`@import \75rl("https://a.example/a.css");`,
    String.raw`@import u\72l(https://a.example/a.css);`,
    String.raw`@font\-face { src: url(https://a.example/a.woff2) }`,
    String.raw`@font-face { src: \75rl(https://a.example/a.woff2) }`,
    String.raw`@font-face { src: u\72l(https://a.example/a.woff2) }`,
  ])("stops at an escape that can hide a load: %s", (css) => {
    const asked = /Write it without the escape/

    expect(() => externalFontUrls(css, "css")).toThrow(asked)
    expect(() => externalFontUrls(`<style>${css}</style>`, "html")).toThrow(
      asked
    )
  })

  it("reads past an escape that cannot hide a load", () => {
    const css = String.raw`
      .w-1\/2, .\32 xl, .at\@b::before { content: "\201C @\69mport"; }
      @import url("https://a.example/a.css");
    `

    expect(externalFontUrls(css, "css")).toEqual(["https://a.example/a.css"])
  })

  it.each([
    `<base href="https://a.example/"><link rel="stylesheet" href="fonts.css">`,
    `<svg><base href="https://a.example/"/></svg>`,
  ])("stops at a <base> that moves where addresses point: %s", (html) => {
    expect(() => externalFontUrls(html, "html")).toThrow(/Remove the <base>/)
  })

  // The page is parsed as a browser with scripts on reads it, where the inside
  // of an HTML <noscript> is text. With scripts off it is markup, which may end
  // somewhere else, so the text cannot tell what loads.
  it.each([
    `<head><noscript><link rel="stylesheet" href="https://a.example/a.css"></noscript></head>`,
    `<body><noscript><style>@import url("https://a.example/a.css");</style></noscript>`,
    `<template><noscript><LINK REL="preload" HREF="https://a.example/a.woff2"></noscript></template>`,
    `<noscript><base href="https://a.example/"></noscript>`,
    // The first "</noscript>" is inside a quoted value, or a <textarea>, only
    // for the browser with scripts off, which then reaches the <link>.
    `<body><noscript><p title="</noscript><!--"></p><link rel="stylesheet" href="https://a.example/a.css"></noscript><!---->`,
    `<body><noscript><textarea></noscript><!--</textarea><link rel="stylesheet" href="https://a.example/a.css">-->`,
    `<noscript></noscript>`,
    `<select><noscript></noscript></select>`,
    `<svg><noscript/></svg>`,
  ])("stops at a <noscript>, whatever it holds: %s", (html) => {
    // Inside a <select> the check shared with the contrast gate speaks first.
    expect(() => externalFontUrls(html, "html")).toThrow(
      /(Remove|Move) the <noscript>/
    )
  })

  // A style sheet may load further, so one that stays on this site has to be a
  // file the walk over the previews reads. Chromium applies a data: sheet and
  // requests what it imports.
  it.each([
    [`<link rel="stylesheet" href="/fonts/brand.css">`, "html"],
    [`<link rel="stylesheet" href="../../fonts/brand.css">`, "html"],
    [`<link rel="stylesheet" href="extra.css">`, "html"],
    [`<link rel="stylesheet" href="/preview/root.css">`, "html"],
    [`<link rel="stylesheet" href="/preview/x/../../fonts/brand.css">`, "html"],
    [`<link rel="stylesheet" href="/preview/x/%2e%2e%2fbrand.css">`, "html"],
    [`<link rel="stylesheet" href="/preview/x/sheet.php">`, "html"],
    [`<style>@import "/fonts/brand.css";</style>`, "html"],
    [`@import url(../fonts/brand.css);`, "css"],
    [
      `<link rel="stylesheet" href="data:text/css,@import url(https://a.example/a.css);">`,
      "html",
    ],
    [`@import "data:text/css,p{}";`, "css"],
    [`<style>@import "/fonts/brand.css</style>`, "html"],
    [`<link rel="stylesheet" href="/preview/x/a b.css">`, "html"],
  ] as const)(
    "stops at a sheet on this site that the walk does not read: %s",
    (source, kind) => {
      expect(() => externalFontUrls(source, kind)).toThrow(
        /under public\/preview\//
      )
    }
  )

  it("reads past what stays on this site and loads nothing further unread", () => {
    const html = `
      <link rel="stylesheet" href="/preview/_runtime/tokens.css">
      <link rel="stylesheet" href="/preview/x/deeper/extra.css?v=2">
      <link rel="preload" as="style" href="/fonts/brand.css">
      <link rel="preload" as="font" href="data:font/woff2;base64,AAAA">
      <link rel="stylesheet" href="">
      <style>
        @import "/preview/x/more.css";
        @font-face { font-family: a; src: url(/fonts/a.woff2), url(b.woff2) }
        @font-face { font-family: c; src: url(data:font/woff2;base64,AAAA) }
      </style>
    `

    expect(externalFontUrls(html, "html")).toEqual([])
  })

  // parse5 names `xlink:href` "href" too, in the XLink namespace. Chromium
  // goes by the plain attribute and requests it.
  it.each([
    `<svg><link rel="stylesheet" xlink:href="/local.css" href="https://a.example/a.css"/></svg>`,
    `<math><link rel="preload" as="style" xlink:href="/local.css" href="https://a.example/a.css"/></math>`,
    `<svg><link rel="stylesheet" xlink:type="simple" href="https://a.example/a.css"/></svg>`,
  ])("reads past an XLink attribute of the same name: %s", (html) => {
    expect(externalFontUrls(html, "html")).toEqual(["https://a.example/a.css"])
  })

  // A <frameset> may throw the body away, with a <link> the browser has already
  // requested, or a <noscript> that loads once scripts are off.
  it.each([
    `<!doctype html><p></p><link rel="stylesheet" href="https://a.example/a.css"><frameset></frameset>`,
    `<!doctype html><p></p><noscript><br><link rel="stylesheet" href="https://a.example/a.css"></noscript><frameset></frameset>`,
  ])("stops at a <frameset>, which drops what came before: %s", (html) => {
    expect(() => externalFontUrls(html, "html")).toThrow(
      /Remove the <frameset>/
    )
  })

  it("reads a page that only spells <noscript> as text", () => {
    const html = `
      <!-- <noscript> -->
      <p title="<noscript>">&lt;noscript></p>
      <script>const tag = "<noscript>"</script>
      <link rel="stylesheet" href="https://a.example/a.css">
    `

    expect(externalFontUrls(html, "html")).toEqual(["https://a.example/a.css"])
  })

  it("reads a page whose <base> names no address", () => {
    const html = `<base target="_blank"><link rel="stylesheet" href="https://a.example/a.css">`

    expect(externalFontUrls(html, "html")).toEqual(["https://a.example/a.css"])
  })
})

describe("the NOTICE list of external preview fonts", () => {
  const notice = (rows: string) =>
    [
      "External preview fonts — loaded by address",
      "",
      "Each row is a preview directory and one address it loads.",
      "",
      rows,
      "",
      "Preview asset inventory — brand imagery embedded in mockups",
      "  after  https://outside.example/not-a-font-row.css",
    ].join("\n")
  const loaded = new Map([
    ["_runtime", ["https://a.example/base.css"]],
    ["one", ["https://b.example/one.woff2"]],
    ["two", []],
  ])
  const complete = [
    "  _runtime  https://a.example/base.css",
    "  one       https://b.example/one.woff2",
  ]

  it("accepts a list that names exactly what each preview loads", () => {
    expect(
      externalFontListProblems(notice(complete.join("\n")), loaded)
    ).toEqual([])
  })

  it("reports a deleted row with the line to put back", () => {
    const problems = externalFontListProblems(
      notice(defined(complete[0], "the first complete row")),
      loaded
    )

    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain("public/preview/one/")
    expect(problems[0]).toContain("Add this line")
    expect(problems[0]).toContain("\n  one  https://b.example/one.woff2")
    // A link that fetches ahead counts whatever it fetches, so the message has a
    // second way out: a rights notice about typefaces is no place for an image.
    expect(problems[0]).toContain("take that link out of the preview")
  })

  it("reports a row written twice, which the comparison would fold into one", () => {
    const rows = [...complete, "  one   https://b.example/one.woff2"]
    const problems = externalFontListProblems(notice(rows.join("\n")), loaded)

    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain("Delete one of them")
    expect(problems[0]).toContain("\n  one  https://b.example/one.woff2")
  })

  it("reports an address a preview newly loads", () => {
    const grown = new Map([...loaded, ["two", ["https://c.example/new.css"]]])
    const problems = externalFontListProblems(
      notice(complete.join("\n")),
      grown
    )

    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain("\n  two  https://c.example/new.css")
  })

  it("reports a row whose preview no longer loads the address", () => {
    const rows = [
      ...complete,
      "  one       https://b.example/dropped.woff2",
      "  removed   https://d.example/gone.css",
    ]
    const problems = externalFontListProblems(notice(rows.join("\n")), loaded)

    expect(problems).toHaveLength(2)
    expect(problems.join("\n")).toContain("Delete this line")
    expect(problems.join("\n")).toContain(
      "\n  one  https://b.example/dropped.woff2"
    )
    expect(problems.join("\n")).toContain(
      "\n  removed  https://d.example/gone.css"
    )
  })

  it("does not let one preview's row cover another preview", () => {
    const rows = [complete[0], "  two       https://b.example/one.woff2"]
    const problems = externalFontListProblems(notice(rows.join("\n")), loaded)

    expect(problems).toHaveLength(2)
    expect(problems.join("\n")).toContain("public/preview/one/")
    expect(problems.join("\n")).toContain("public/preview/two/")
  })

  it("reports an address written outside the row shape", () => {
    const rows = [
      ...complete,
      "      one https://e.example/indented.css",
      "  one  https://e.example/a.css  (note)",
    ]
    const problems = externalFontListProblems(notice(rows.join("\n")), loaded)

    expect(problems).toHaveLength(2)
    expect(problems[0]).toContain("e.example/indented.css")
    expect(problems[1]).toContain("(note)")
  })

  it("reports an indented line that names no readable address", () => {
    const rows = [...complete, "  one  b.example/no-scheme.woff2"]
    const problems = externalFontListProblems(notice(rows.join("\n")), loaded)

    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain("b.example/no-scheme.woff2")
  })

  it('says that "//" makes a line of prose read as a row', () => {
    const rows = [...complete, "See https://x.example for terms."]
    const problems = externalFontListProblems(notice(rows.join("\n")), loaded)

    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain('holds "//"')
  })

  it("ends the list at the next heading, not at a mention of it", () => {
    const rows = [
      "See Preview asset inventory below.",
      ...complete,
      "  one       https://b.example/dropped.woff2",
    ]
    const problems = externalFontListProblems(notice(rows.join("\n")), loaded)

    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain("Delete this line")
  })

  it("asks for %20 where an address is written with a space", () => {
    const spaced = new Map([
      ...loaded,
      ["two", ["https://c.example/css?family=Noto Sans KR"]],
    ])
    const problems = externalFontListProblems(
      notice(complete.join("\n")),
      spaced
    )

    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain("public/preview/two/")
    expect(problems[0]).toContain("%20")
    expect(problems[0]).not.toContain("Add this line")
  })

  it.each([
    String.raw`\\c.example/x.css`,
    String.raw`https\3a //c.example/x.css`,
    "http:c.example/x.css",
    "htt\tps://c.example/x.css",
  ])("asks for a plain address in place of %j", (address) => {
    const odd = new Map([...loaded, ["two", [address]]])
    const problems = externalFontListProblems(notice(complete.join("\n")), odd)

    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain("public/preview/two/")
    expect(problems[0]).toContain("https://host/path")
    expect(problems[0]).toContain(address)
    expect(problems[0]).not.toContain("Add this line")
  })

  it("reads rows from a CRLF checkout", () => {
    const text = notice(complete.join("\n")).replace(/\n/g, "\r\n")

    expect(externalFontListProblems(text, loaded)).toEqual([])
  })

  it("says so when NOTICE has no such list", () => {
    const problems = externalFontListProblems("NOTICE — Brand assets\n", loaded)

    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain("External preview fonts")
  })
})

describe("the place of the stand-in label", () => {
  const fixed =
    "<b>ko/design.md</b> — 제휴·후원 관계가 없습니다. 정보는 레이아웃 시연용 더미 데이터입니다."
  const page = (strip: string, body = "") =>
    `<!doctype html><html><head></head><body><div class="catalog-disclaimer" role="note">${strip}</div><main>${body}</main></body></html>`
  const problemsOf = (html: string) =>
    standInLabelProblems(new Map([["one", html]]))

  it.each([
    "아이콘은 대체 그림입니다.",
    "그림은 대체 그림입니다.",
    "아이콘과 그림은 대체 그림입니다.",
    "일부 아이콘과 그림은 대체 그림입니다.",
  ])("accepts %j as the strip's last sentence", (label) => {
    expect(problemsOf(page(`${fixed} ${label}`))).toEqual([])
    expect(problemsOf(page(`${fixed}\n  ${label}\n`))).toEqual([])
  })

  it("asks nothing of a preview with no label", () => {
    expect(problemsOf(page(fixed, "<p>대체 그림자</p>"))).toEqual([])
  })

  const label = "아이콘은 대체 그림입니다."
  it("does not count the document's title", () => {
    const html = page(`${fixed} ${label}`).replace(
      "<head>",
      "<head><title>대체 그림</title>"
    )

    expect(problemsOf(html)).toEqual([])
  })

  it("reads the outer of two nested strips", () => {
    const inner = '<span class="catalog-disclaimer">안내</span>'

    expect(problemsOf(page(`${inner} ${fixed} ${label}`))).toEqual([])
  })

  it.each([
    ["in a cell", page(fixed, "<p>아이콘은 대체 그림</p>")],
    ["in the strip and a cell", page(`${fixed} ${label}`, `<p>${label}</p>`)],
    [
      "in the strip and a dark variant",
      page(
        `${fixed} ${label}`,
        `<template data-theme-variant="dark"><p>${label}</p></template>`
      ),
    ],
    [
      "in a second strip",
      page(fixed, `<div class="catalog-disclaimer">${fixed} ${label}</div>`),
    ],
    [
      "in a strip inside a strip that goes on",
      page(`<span class="catalog-disclaimer">${fixed} ${label}</span> 끝.`),
    ],
    ["twice in the strip", page(`${fixed} ${label} ${label}`)],
    ["before the fixed text", page(`${label} ${fixed}`)],
    ["before another sentence", page(`${fixed} ${label} 끝.`)],
    ["without a space before it", page(`${fixed}${label}`)],
    ["in the cell's short form", page(`${fixed} 아이콘은 대체 그림`)],
    [
      "for a kind the rule does not name",
      page(`${fixed} 사진은 대체 그림입니다.`),
    ],
    [
      "in the strip and an SVG's title",
      page(`${fixed} ${label}`, "<svg><title>대체 그림</title></svg>"),
    ],
    [
      "in an element that only resembles the strip",
      `<body><div class="page-catalog-disclaimer">${fixed} ${label}</div></body>`,
    ],
  ])("reports a label %s", (_, html) => {
    const problems = problemsOf(html)

    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain("public/preview/one/")
  })
})

describe("the NOTICE list of stand-in art", () => {
  const notice = (...rows: Array<string>) =>
    [
      "Preview asset inventory — brand imagery embedded in mockups",
      "  before  https://outside.example/not-an-art-row",
      "",
      "Stand-in art — openly licensed shapes copied into previews",
      "",
      "Write one unindented line per preview and set.",
      "",
      ...rows,
      "",
    ].join("\n")
  const mit = `Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.`
  const comment = (text = mit) =>
    `<!-- Set A (https://a.example/set)\nMIT License\nCopyright (c) 2020 A\n${text}\n-->`
  const label = "<p>아이콘과 그림은 대체 그림</p>"
  const page = (head: string, body: string) =>
    `<!doctype html><html><head>${head}</head><body>${body}</body></html>`
  const setRow = "one: Set A https://a.example/set, MIT, Copyright (c) 2020 A"
  const problemsOf = (rows: Array<string>, html: string) =>
    standInArtProblems(notice(...rows), new Map([["one", html]]))

  it("accepts a set that is listed, labelled and carries its licence", () => {
    expect(problemsOf([setRow], page(comment(), label))).toEqual([])
  })

  it("accepts a preview with no stand-in art and no row", () => {
    expect(problemsOf([], page("", "<p>[이미지]</p>"))).toEqual([])
  })

  it.each([
    "아이콘은 대체 그림",
    "일부 그림은 대체 그림",
    "아이콘은  <b>대체\n그림</b>",
    "아이콘은 대체<br>그림",
    "<span>아이콘은 대체</span><span>그림</span>",
    "아이콘은 대<b>체</b>&nbsp;그림",
    "아이콘은 대체 그림</p><p>자주 묻는 질문",
    "아이콘은 대체 그림 자리",
  ])("reports a preview labelled %j with no row", (text) => {
    const problems = problemsOf([], page("", `<p>${text}</p>`))

    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain("public/preview/one/")
    expect(problems[0]).toContain("one: drawn for this preview")
  })

  it.each([
    "© 2020 A",
    "Copyright 네이버",
    "Copyright 2020 A",
    "Portions Copyright (C) A",
    "(c) 2020 A",
    "Copyright (c) @a",
  ])("takes %j for a copyright line", (line) => {
    const row = `one: Set A https://a.example/set, MIT, ${line}`
    const html = page(comment(`${line}\n${mit}`), label)

    expect(problemsOf([row], html)).toEqual([])
  })

  it("reads a label that only one theme shows", () => {
    const html = page(
      "",
      `<template data-theme-variant="dark">${label}</template>`
    )

    expect(problemsOf([], html)).toHaveLength(1)
  })

  it.each([
    "테두리로 대체 그림자 없음",
    "<span>테두리로 대체</span><span>그림자 없음</span>",
  ])("does not take a shadow for the label: %s", (text) => {
    expect(problemsOf([], page("", `<p>${text}</p>`))).toEqual([])
  })

  it("does not take a comment or a style for the label", () => {
    const html = page("<style>/* 대체 그림 */</style>", "<!-- 대체 그림 -->")

    expect(problemsOf([], html)).toEqual([])
  })

  it("takes a preview whose art is all drawn by hand as one row", () => {
    const row = "one: drawn for this preview"

    expect(problemsOf([row], page("", label))).toEqual([])
    const unlabelled = problemsOf([row], page("", ""))
    expect(unlabelled).toHaveLength(1)
    expect(unlabelled[0]).toContain("Delete this line")
    const mixed = problemsOf([setRow, row], page(comment(), label))
    expect(mixed).toHaveLength(1)
    expect(mixed[0]).toContain("only when")
  })

  it("lets a set stand without the label, for a brand's own icons", () => {
    expect(problemsOf([setRow], page(comment(), ""))).toEqual([])
  })

  it.each([setRow.replace("one", "gone"), "gone: drawn for this preview"])(
    "reports a row for a preview that does not exist: %s",
    (row) => {
      const problems = problemsOf([row], page("", ""))

      expect(problems).toHaveLength(1)
      expect(problems[0]).toContain("public/preview/gone/")
    }
  )

  it("reports a listed set whose licence comment is missing", () => {
    const problems = problemsOf([setRow], page("", label))

    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain("https://a.example/set")
    expect(problems[0]).toContain("<head>")
  })

  it("does not take a licence comment outside the head", () => {
    const problems = problemsOf([setRow], page("", label + comment()))

    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain("<head>")
  })

  it("finds a set's licence past a short comment for it", () => {
    const short = "<!-- Set A https://a.example/set, MIT -->"

    expect(problemsOf([setRow], page(short + comment(), label))).toEqual([])
  })

  it("reads the address of a comment past the punctuation after it", () => {
    const html = page(comment().replace("set)", "set):"), label)

    expect(problemsOf([setRow], html)).toEqual([])
  })

  it("does not let one set's comment cover another set", () => {
    const other = "one: Set B https://b.example/set, MIT, Copyright (c) 2021 B"
    const problems = problemsOf([setRow, other], page(comment(), label))

    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain("https://b.example/set")
  })

  it.each([
    ["the grant", mit.slice(mit.indexOf("The above"))],
    ["the condition", mit.replace(/The above[^.]*\./, "")],
    ["the end of the disclaimer", mit.slice(0, mit.indexOf("IN NO EVENT"))],
    ["all of it", ""],
  ])("reports a licence comment that leaves out %s", (_part, text) => {
    const problems = problemsOf([setRow], page(comment(text), label))

    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain("full MIT text")
  })

  it("reports a licence comment without a copyright line of the row", () => {
    const row = `${setRow}; Copyright (c) 2021 B`
    const problems = problemsOf([row], page(comment(), label))

    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain("Copyright (c) 2021 B")
  })

  it('holds "modified" together in the row and the comment', () => {
    const changed = comment().replace("set)", "set), modified")

    expect(problemsOf([`${setRow}, modified`], page(changed, label))).toEqual(
      []
    )
    expect(
      problemsOf([`${setRow}, modified`], page(comment(), label))
    ).toHaveLength(1)
    expect(problemsOf([setRow], page(changed, label))).toHaveLength(1)
  })

  it("reports a licence comment whose set has no row", () => {
    const problems = problemsOf([], page(comment(), ""))

    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain("https://a.example/set")
    expect(problems[0]).toContain("NOTICE")
  })

  it("reports a licence comment that names no address", () => {
    const html = page(`<!-- MIT License\n${mit} -->`, "")

    expect(problemsOf([], html)).toHaveLength(1)
  })

  it.each([
    "저작권(copyright) 메모",
    "commit the omitted permission row",
    "BM 한나체 (SIL OFL 1.1) https://fonts.example/a.css",
  ])("leaves alone a comment that is no licence notice: %s", (text) => {
    expect(problemsOf([], page(`<!-- ${text} -->`, ""))).toEqual([])
  })

  it.each([
    "Set A https://a.example/set, MIT",
    "Set A https://a.example/set, Apache-2.0",
    "Set A https://a.example/set Copyright (c) 2020 A",
    "Set A https://a.example/set Copyright 2020 A",
    "Set A https://a.example/set COPYRIGHT\n(C) A",
    "Set A https://a.example/set Copyright A",
    "Set A https://a.example/set © 2020 A",
    "Set A https://a.example/set Copyright 네이버",
    "Set A https://a.example/set (c) 2020 A",
    "Set A https://a.example/set Copyright: 2020 A",
    "Set A https://a.example/set, Apache 2.0",
    "Set A https://a.example/set, Apache Version 2.0",
    "Set A https://a.example/set, CC0",
    "Set A https://a.example/set, mit license",
    "Set A https://a.example/set, apache-2.0",
    "Set A https://a.example/set Apache\n  License",
    "Set A https://a.example/set Permission is hereby\n granted",
    "Set A https://a.example/set Permission to use,\n copy",
  ])("reads a notice without its licence text as one: %s", (text) => {
    expect(problemsOf([], page(`<!-- ${text} -->`, ""))).toHaveLength(1)
  })

  const isc = `Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.`
  // An Apache-2.0 text as a package ships it, not one written to fit the reader.
  const apache = readRepoFile("node_modules/typescript/LICENSE.txt")

  it.each([
    ["ISC", isc, isc.slice(0, isc.indexOf("IN NO EVENT"))],
    [
      "ISC",
      isc.replace("SHALL THE AUTHOR", "SHALL ISC"),
      isc.slice(0, isc.indexOf("ACTION OF CONTRACT")),
    ],
    ["Apache-2.0", apache, apache.slice(0, apache.indexOf("7. Disclaimer"))],
  ])("takes the whole %s text and no part of it", (licence, whole, cut) => {
    const row = setRow.replace("MIT", licence)

    expect(problemsOf([row], page(comment(whole), label))).toEqual([])
    const problems = problemsOf([row], page(comment(cut), label))
    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain(`full ${licence} text`)
  })

  it("asks no comment of a CC0 set", () => {
    const row = "one: Set C https://c.example/set, CC0"

    expect(problemsOf([row], page("", label))).toEqual([])
  })

  it.each([
    "one: Set A https://a.example/set, GPL-3.0, Copyright (c) 2020 A",
    "one: Set A https://a.example/set, MIT",
    "one: Set A, MIT, Copyright (c) 2020 A",
    `  ${setRow}`,
    "one Set A https://a.example/set",
    "one: Set A https://a.example/set, MIT, ",
    "one: Set A https://a.example/set, MIT, Set A",
    "one: Set A https://a.example/set, MIT, Copyright (c)",
    "one: Set A https://a.example/set, MIT, Copyright (c) 2020 A; ",
    "one: Set A https://a.example/set, MIT, Copyright (c) 2020 A; Set A",
    "one: Set A https://a.example/set, MIT, modified",
    "one: Set A https://a.example/set, CC0, Set A",
    "one: Set A https://a.example/set, Set B https://b.example/set, CC0",
    "one: Set A https://a.example/set, MIT, copyright notice",
    "one: Set A https://a.example/set, MIT, Copyright (c) <year> <copyright holders>",
    "one: Set A https://a.example/set, Apache-2.0, Copyright [yyyy] [name of copyright owner]",
    "one:Set A, MIT",
    "one:drawn for this preview",
  ])("reports a line outside the row shape: %s", (row) => {
    const problems = problemsOf([row], page("", ""))

    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain(row)
  })

  it("reports a set written twice for one preview", () => {
    expect(problemsOf([setRow, setRow], page(comment(), label))).toHaveLength(1)
  })

  it("reads rows from a CRLF checkout", () => {
    const crlf = (text: string) => text.replace(/\n/g, "\r\n")

    expect(
      standInArtProblems(
        crlf(notice(setRow)),
        new Map([["one", crlf(page(comment(), label))]])
      )
    ).toEqual([])
  })

  it("says so when NOTICE has no such list", () => {
    const problems = standInArtProblems("NOTICE — Brand assets\n", new Map())

    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain("Stand-in art")
  })
})
