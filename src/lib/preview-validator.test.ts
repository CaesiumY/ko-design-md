import { describe, expect, it } from "vitest"
import { defined } from "./defined"
import { splitMergedPreview } from "./preview-halves"
import { STANDARD_RULES } from "./preview-standard"
import { validatePreviewPair } from "./preview-validator"
import {
  hasCssMotion,
  normalizeCss,
  reducedMotionBlock,
  reducedMotionViolations,
} from "./reduced-motion-block"
import { PREVIEW_HTML_AUTHOR_AGENT, readRepoFile } from "./skill-asset-paths"
import type { PreviewValidationInput } from "./preview-validator"
import type {
  AnchorSig,
  ElementSig,
  VariantAnchor,
} from "./preview-validator-variant-anchors"

// ── fixtures ─────────────────────────────────────────────────────────────────

function makeDesignMd(
  opts: {
    fontDisplaySrc?: string
    logo?: boolean
    /** Further top-level font address keys (a `fonts:` stack name plus `-src`), key → address. */
    fontSrcs?: Record<string, string>
    /** A line under `## Typography`, where a face's other weight files are listed. */
    typography?: string
    /** A line under `## Components`, a place that records no font address. */
    components?: string
  } = {}
) {
  const logoLine =
    opts.logo === false ? "" : "logo: https://getdesign.kr/logos/demo.png\n"
  const fontSrc = [
    ...(opts.fontDisplaySrc
      ? [`font-display-src: ${opts.fontDisplaySrc}`]
      : []),
    ...Object.entries(opts.fontSrcs ?? {}).map(([k, v]) => `${k}: ${v}`),
  ].join("\n")
  return [
    "---",
    "name: 데모",
    "slug: demo",
    "category: finance",
    'last_updated: "2026-07-03"',
    "lang: ko",
    logoLine.trim(),
    "colors:",
    "  primary: oklch(0.62 0.18 250)",
    "  surface: oklch(0.98 0.005 250)",
    "fonts:",
    "  sans: Pretendard Variable, sans-serif",
    fontSrc.trim(),
    "---",
    "",
    "# 데모",
    "",
    "## Colors",
    "",
    "## Typography",
    "",
    opts.typography ?? "",
    "## Components",
    "",
    "버튼과 카드가 있다.",
    opts.components ?? "",
  ]
    .filter((l) => l !== "")
    .join("\n")
}

interface HtmlOpts {
  theme?: "light" | "dark"
  lang?: string
  tokensCss?: boolean
  iframeJs?: boolean
  extraHead?: string
  style?: string
  body?: string
  /** Replace the strip wholesale — pass "" to drop it, or partial prose. */
  disclaimer?: string
}

const FULL_DISCLAIMER =
  '<div class="catalog-disclaimer" role="note">이 카탈로그는 어떤 브랜드와도 ' +
  "제휴·후원 관계가 없습니다. 표시된 정보는 레이아웃 시연용 더미 데이터입니다.</div>"

function makeHtml(opts: HtmlOpts = {}): string {
  const theme = opts.theme ?? "light"
  const lang = opts.lang ?? "ko"
  const tokensCss =
    opts.tokensCss === false
      ? ""
      : '<link rel="stylesheet" href="/preview/_runtime/tokens.css">'
  const iframeJs =
    opts.iframeJs === false
      ? ""
      : '<script src="/preview/_runtime/iframe.js" defer></script>'
  const style =
    opts.style ??
    `:root { --primary: oklch(0.62 0.18 250); --surface: ${
      theme === "dark" ? "oklch(0.22 0.01 250)" : "oklch(0.98 0.005 250)"
    }; } .hero { color: var(--primary); }`
  const body =
    opts.body ??
    '<main class="hero"><img src="/logos/demo.png" alt="데모"><h1>데모</h1></main>'
  return [
    "<!doctype html>",
    `<html lang="${lang}" data-theme="${theme}">`,
    "<head>",
    '<meta charset="utf-8">',
    tokensCss,
    opts.extraHead ?? "",
    iframeJs,
    `<style>${style}</style>`,
    "</head>",
    `<body>${opts.disclaimer ?? FULL_DISCLAIMER}${body}</body>`,
    "</html>",
  ].join("\n")
}

function makeInput(
  overrides: Partial<PreviewValidationInput> = {}
): PreviewValidationInput {
  const light = overrides.lightRaw ?? makeHtml({ theme: "light" })
  const dark = overrides.darkRaw ?? makeHtml({ theme: "dark" })
  return {
    slug: "demo",
    lightRaw: light,
    darkRaw: dark,
    lightBytes: Buffer.byteLength(light),
    darkBytes: Buffer.byteLength(dark),
    designMdRaw: makeDesignMd(),
    variantAnchors: [],
    unringedInputs: [],
    ...overrides,
  }
}

function rulesOf(
  input: PreviewValidationInput,
  severity?: "block" | "warn"
): Array<string> {
  return validatePreviewPair(input)
    .issues.filter((i) => !severity || i.severity === severity)
    .map((i) => i.rule)
}

// These fixtures are not built on the frame, so the standard stops every one of
// them; a document that follows it is held to the whole validator in
// preview-standard.test.ts.
function blocksOutsideStandard(input: PreviewValidationInput): Array<string> {
  const standard: ReadonlyArray<string> = STANDARD_RULES
  return rulesOf(input, "block").filter((rule) => !standard.includes(rule))
}

// ── structure blocks ─────────────────────────────────────────────────────────

describe("validatePreviewPair — structure", () => {
  it("fails a valid pair on the preview standard alone", () => {
    const input = makeInput()
    expect(blocksOutsideStandard(input)).toEqual([])
    expect(validatePreviewPair(input).passed).toBe(false)
  })

  it("blocks when data-theme does not match the file role", () => {
    const input = makeInput({ darkRaw: makeHtml({ theme: "light" }) })
    expect(rulesOf(input, "block")).toContain("data-theme-mismatch")
  })

  it("blocks when <html lang> differs from the design.md lang", () => {
    const input = makeInput({ lightRaw: makeHtml({ lang: "en" }) })
    expect(rulesOf(input, "block")).toContain("lang-mismatch")
  })

  it("blocks a missing tokens.css link", () => {
    const input = makeInput({ lightRaw: makeHtml({ tokensCss: false }) })
    expect(rulesOf(input, "block")).toContain("missing-tokens-css")
  })

  it("blocks a missing iframe.js script", () => {
    const input = makeInput({ darkRaw: makeHtml({ iframeJs: false }) })
    expect(rulesOf(input, "block")).toContain("missing-iframe-js")
  })

  it("blocks any script src other than the shared iframe.js", () => {
    const input = makeInput({
      lightRaw: makeHtml({
        extraHead:
          '<script src="https://unpkg.com/react@18/umd/react.js"></script>',
      }),
    })
    expect(rulesOf(input, "block")).toContain("foreign-script")
  })

  it("does not block or warn on raw size alone below the raw safety net", () => {
    // 크기 게이트는 brotli 기준이다. raw 바이트는 안전망 전용이라 256 KiB
    // 아래에서는 아무 이슈도 만들지 않는다 — 실제 전송량이 아니기 때문.
    const rawHeavy = makeInput({ lightBytes: 130 * 1024 })
    expect(rulesOf(rawHeavy, "block")).not.toContain("file-too-large")
    expect(rulesOf(rawHeavy, "block")).not.toContain("file-too-large-raw")
    expect(rulesOf(rawHeavy, "warn")).not.toContain("file-size-budget")
  })
})

// ── size gate (brotli) ───────────────────────────────────────────────────────

describe("validatePreviewPair — size gate (brotli)", () => {
  // High-entropy bytes in base64 are what an inline
  // `<img src="data:image/png;base64,…">` looks like, the payload shape this gate
  // exists to catch. They compress to a flat 75% at every size (base64's 4/3
  // expansion is all brotli can recover), with no plateau. xorshift32 stays in 32-bit
  // integer math, so unlike an LCG it never loses precision and degenerates into a
  // short repeating cycle, and the fixed seed gives every run the same bytes.
  function inlineAssetPayload(bytes: number): string {
    const raw = Buffer.alloc(Math.ceil((bytes * 3) / 4))
    let x = 0x9e3779b9
    for (let i = 0; i < raw.length; i++) {
      x ^= x << 13
      x >>>= 0
      x ^= x >> 17
      x ^= x << 5
      x >>>= 0
      raw[i] = x & 0xff
    }
    return raw.toString("base64").slice(0, bytes)
  }

  it("does not warn on a large but highly repetitive file", () => {
    // Repeated markup compresses to a few KiB, so its raw size costs the user
    // nothing. The repeat count stays well below BLOCK_RAW_BYTES (256 KiB):
    // close to it, a small bump in the fixture or in makeHtml's boilerplate
    // would move the test onto the block path while it kept passing. The
    // file-too-large-raw assertion below makes crossing that line a failure.
    const repeated = '<div class="row"><span>본문</span></div>\n'.repeat(4000)
    const html = makeHtml({ body: `<main>${repeated}</main>` })
    const input = makeInput({
      lightRaw: html,
      darkRaw: makeHtml({ theme: "dark", body: `<main>${repeated}</main>` }),
      lightBytes: Buffer.byteLength(html),
      darkBytes: Buffer.byteLength(html),
    })
    expect(rulesOf(input)).not.toContain("file-size-budget")
    expect(rulesOf(input)).not.toContain("file-too-large")
    expect(rulesOf(input)).not.toContain("file-too-large-raw")
  })

  it("blocks when an inline-asset-shaped payload exceeds the brotli hard cap", () => {
    // 64 KiB of base64-encoded high-entropy bytes — models an inline
    // `data:` asset, the failure mode this gate exists to catch. Compresses
    // to a flat 75% (base64's own 4/3 expansion is all brotli recovers),
    // landing ~48 KiB brotli — 20% above the 40 KiB cap, with no plateau to
    // worry about as the fixture scales.
    const blob = inlineAssetPayload(64 * 1024)
    const html = makeHtml({ body: `<main><p>${blob}</p></main>` })
    const input = makeInput({
      lightRaw: html,
      darkRaw: makeHtml({ theme: "dark", body: `<main><p>${blob}</p></main>` }),
      lightBytes: Buffer.byteLength(html),
      darkBytes: Buffer.byteLength(html),
    })
    expect(rulesOf(input, "block")).toContain("file-too-large")
  })

  it("warns between the brotli budget and the hard cap", () => {
    // 40 KiB of the same inline-asset-shaped payload lands ~30 KiB brotli —
    // 25% above the 24 KiB budget and 25% below the 40 KiB cap.
    const blob = inlineAssetPayload(40 * 1024)
    const html = makeHtml({ body: `<main><p>${blob}</p></main>` })
    const input = makeInput({
      lightRaw: html,
      darkRaw: makeHtml({ theme: "dark", body: `<main><p>${blob}</p></main>` }),
      lightBytes: Buffer.byteLength(html),
      darkBytes: Buffer.byteLength(html),
    })
    expect(rulesOf(input, "warn")).toContain("file-size-budget")
    expect(rulesOf(input, "block")).not.toContain("file-too-large")
  })

  it("keeps a raw safety net for runaway generated markup", () => {
    const repeated = '<div class="row"><span>본문</span></div>\n'.repeat(8000)
    const html = makeHtml({ body: `<main>${repeated}</main>` })
    const input = makeInput({
      lightRaw: html,
      darkRaw: makeHtml({ theme: "dark", body: `<main>${repeated}</main>` }),
      lightBytes: 300 * 1024,
      darkBytes: 300 * 1024,
    })
    expect(rulesOf(input, "block")).toContain("file-too-large-raw")
  })

  // The merged layout breaks the assumption every test above rests on:
  // `lightRaw`/`darkRaw` stop being files. Each is a RECONSTRUCTION — the
  // document minus one stylesheet — and no browser receives either; both
  // themes download the whole `preview.html`. Weighing the halves therefore
  // weighs neither what is stored nor what is sent.
  describe("weighs the download, not the reconstructed half", () => {
    // `inlineAssetPayload` with a second seed. The seed is the point: an
    // identical payload in both halves would compress away on concatenation
    // and the merged document would weigh no more than one half, which is the
    // opposite of the case under test. Two independent streams do not share a
    // back-reference, so the served figure really is the sum.
    function seededPayload(bytes: number, seed: number): string {
      const raw = Buffer.alloc(Math.ceil((bytes * 3) / 4))
      let x = seed >>> 0
      for (let i = 0; i < raw.length; i++) {
        x ^= x << 13
        x >>>= 0
        x ^= x >> 17
        x ^= x << 5
        x >>>= 0
        raw[i] = x & 0xff
      }
      return raw.toString("base64").slice(0, bytes)
    }

    // 29 KiB apiece puts each half at ~22.4 KiB brotli — 9% UNDER the 24 KiB
    // advisory budget, so measured per half this payload raises nothing at
    // all — while the two together reach ~44.7 KiB, 9% over the 40 KiB hard
    // cap. Symmetric margins, so neither arm is one fixture tweak from
    // flipping.
    const lightHalf = makeHtml({
      body: `<main><p>${seededPayload(29 * 1024, 0x9e3779b9)}</p></main>`,
    })
    const darkHalf = makeHtml({
      theme: "dark",
      body: `<main><p>${seededPayload(29 * 1024, 0x85ebca6b)}</p></main>`,
    })
    // Stands in for the merged file: both payloads in one document, which is
    // what a viewer of either theme actually fetches.
    const servedHtml = lightHalf + darkHalf

    it("blocks a payload that only exceeds the cap once both sheets are counted", () => {
      const halvesOnly = makeInput({
        lightRaw: lightHalf,
        darkRaw: darkHalf,
        lightBytes: Buffer.byteLength(servedHtml),
        darkBytes: Buffer.byteLength(servedHtml),
      })
      // The control: measured per half, the payload is under the hard cap and
      // the advisory budget too, so a per-half gate says nothing about a
      // payload 9% over its blocking limit on the wire.
      expect(rulesOf(halvesOnly)).not.toContain("file-too-large")
      expect(rulesOf(halvesOnly)).not.toContain("file-size-budget")

      const served = makeInput({
        lightRaw: lightHalf,
        darkRaw: darkHalf,
        lightBytes: Buffer.byteLength(servedHtml),
        darkBytes: Buffer.byteLength(servedHtml),
        served: [
          {
            name: "preview.html",
            html: servedHtml,
            bytes: Buffer.byteLength(servedHtml),
          },
        ],
      })
      expect(rulesOf(served, "block")).toContain("file-too-large")
    })

    it("reports one file once, not twice under two theme labels", () => {
      const issues = validatePreviewPair(
        makeInput({
          lightRaw: lightHalf,
          darkRaw: darkHalf,
          lightBytes: 300 * 1024,
          darkBytes: 300 * 1024,
          served: [
            { name: "preview.html", html: servedHtml, bytes: 300 * 1024 },
          ],
        })
      ).issues.filter((i) => i.rule.startsWith("file-"))
      expect(issues.map((i) => i.rule)).toEqual([
        "file-too-large-raw",
        "file-too-large",
      ])
      // And it names a path the author can open — `light.html` does not exist
      // under this layout, so a section naming it is unactionable.
      expect(new Set(issues.map((i) => i.section))).toEqual(
        new Set(["preview.html"])
      )
    })
  })
})

// ── color hygiene warns ──────────────────────────────────────────────────────

describe("validatePreviewPair — color hygiene", () => {
  it("does not warn for achromatic shorthand (#fff, rgba(0,0,0,.05))", () => {
    const input = makeInput({
      lightRaw: makeHtml({
        style:
          ".a { color: #fff; background: #000000; box-shadow: 0 1px rgba(0,0,0,.05); border-color: rgba(255, 255, 255, .12); }",
      }),
    })
    const rules = rulesOf(input, "warn")
    expect(rules).not.toContain("hex-colors-present")
    expect(rules).not.toContain("rgba-colors-present")
  })

  it("warns for chromatic hex and rgba values", () => {
    const input = makeInput({
      lightRaw: makeHtml({
        style: ".a { color: #6157ea; outline-color: rgba(97, 87, 234, .3); }",
      }),
    })
    const rules = rulesOf(input, "warn")
    expect(rules).toContain("hex-colors-present")
    expect(rules).toContain("rgba-colors-present")
  })
})

// ── logo rules ───────────────────────────────────────────────────────────────

describe("validatePreviewPair — logo", () => {
  it("blocks a missing expected hero logo (skill mode)", () => {
    const input = makeInput({
      expectedLogoSrc: "/logos/demo.png",
      darkRaw: makeHtml({ theme: "dark", body: "<main><h1>데모</h1></main>" }),
    })
    expect(rulesOf(input, "block")).toContain("hero-logo-missing")
  })

  it("requires the wordmark (not the symbol) in the hero when both are expected", () => {
    const withWordmark = makeInput({
      expectedLogoSrc: "/logos/demo.png",
      expectedWordmarkSrc: "/logos/demo-logotype.svg",
      lightRaw: makeHtml({
        body: '<main><img src="/logos/demo-logotype.svg" alt=""><h1>데모</h1></main>',
      }),
      darkRaw: makeHtml({
        theme: "dark",
        body: '<main><img src="/logos/demo-logotype.svg" alt=""><h1>데모</h1></main>',
      }),
    })
    expect(rulesOf(withWordmark, "block")).not.toContain("hero-logo-missing")
  })

  it("warns (CI mode) when the design.md has a logo but the HTML renders none", () => {
    const input = makeInput({
      lightRaw: makeHtml({ body: "<main><h1>데모</h1></main>" }),
      darkRaw: makeHtml({ theme: "dark", body: "<main><h1>데모</h1></main>" }),
    })
    expect(rulesOf(input, "warn")).toContain("logo-img-missing")
  })
})

// ── catalog disclosure strip ─────────────────────────────────────────────────

describe("validatePreviewPair — disclosure banner", () => {
  const bothThemes = (disclaimer: string, lang = "ko") =>
    makeInput({
      lightRaw: makeHtml({ disclaimer, lang }),
      darkRaw: makeHtml({ theme: "dark", disclaimer, lang }),
    })

  it("flags a preview with no disclosure strip at all", () => {
    expect(rulesOf(bothThemes(""), "block")).toContain(
      "missing-disclaimer-banner"
    )
  })

  it("flags a strip that dropped the non-affiliation sentence", () => {
    const partial =
      '<div class="catalog-disclaimer" role="note">표시된 정보는 레이아웃 시연용 더미 데이터입니다.</div>'
    expect(rulesOf(bothThemes(partial), "block")).toContain(
      "disclaimer-banner-incomplete"
    )
  })

  it("flags a strip that dropped the dummy-data sentence", () => {
    const partial =
      '<div class="catalog-disclaimer" role="note">이 카탈로그는 어떤 브랜드와도 제휴·후원 관계가 없습니다.</div>'
    expect(rulesOf(bothThemes(partial), "block")).toContain(
      "disclaimer-banner-incomplete"
    )
  })

  // The wording has to be checked inside the strip, not across the document:
  // .catalog-dummy captions also say "더미 데이터", so a document-wide search
  // keeps passing after the sentence leaves the strip.
  it("flags a gutted strip even when a caption elsewhere repeats the wording", () => {
    const gutted =
      '<div class="catalog-disclaimer" role="note">이 카탈로그는 어떤 브랜드와도 제휴·후원 관계가 없습니다.</div>'
    const captionBelow =
      '<p class="catalog-dummy">가격은 레이아웃 시연용 더미 데이터입니다.</p>'
    const input = makeInput({
      lightRaw: makeHtml({
        disclaimer: gutted,
        body: `${captionBelow}<main class="hero"><h1>데모</h1></main>`,
      }),
      darkRaw: makeHtml({
        theme: "dark",
        disclaimer: gutted,
        body: `${captionBelow}<main class="hero"><h1>데모</h1></main>`,
      }),
    })
    expect(rulesOf(input, "block")).toContain("disclaimer-banner-incomplete")
  })

  // The mirror case: a class name that merely ends in the token must not count
  // as the strip (a hyphen is a non-word character, so \b would match inside).
  it("does not accept a class that only ends with the disclosure token", () => {
    const lookalike =
      '<div class="page-catalog-disclaimer">이 카탈로그는 어떤 브랜드와도 제휴·후원 관계가 없습니다. 더미 데이터입니다.</div>'
    expect(rulesOf(bothThemes(lookalike), "block")).toContain(
      "missing-disclaimer-banner"
    )
  })

  // Entries are Korean-only (docs/adr/0001-korean-design-md-only.md), so
  // declaring English must not buy a way out of the Korean disclosure sentences.
  it("holds a preview declaring lang: en to the Korean wording too", () => {
    const english =
      '<div class="catalog-disclaimer" role="note">This catalog is not affiliated with any brand. Values shown are dummy data.</div>'
    const input = makeInput({
      lightRaw: makeHtml({ disclaimer: english, lang: "en" }),
      darkRaw: makeHtml({ theme: "dark", disclaimer: english, lang: "en" }),
      designMdRaw: makeDesignMd().replace("lang: ko", "lang: en"),
    })
    expect(rulesOf(input, "block")).toContain("disclaimer-banner-incomplete")
  })

  it("accepts a complete strip", () => {
    const rules = rulesOf(makeInput())
    expect(rules).not.toContain("missing-disclaimer-banner")
    expect(rules).not.toContain("disclaimer-banner-misplaced")
    expect(rules).not.toContain("disclaimer-banner-incomplete")
  })

  // A strip below the fold satisfies the letter of the rule and none of its
  // purpose — it misses the first screen and the hero crop screenshots take.
  it("flags a complete strip that is not the first child of <body> as misplaced, not missing", () => {
    const buried = makeInput({
      lightRaw: makeHtml({ disclaimer: "" }).replace(
        "</body>",
        `${FULL_DISCLAIMER}</body>`
      ),
      darkRaw: makeHtml({ theme: "dark", disclaimer: "" }).replace(
        "</body>",
        `${FULL_DISCLAIMER}</body>`
      ),
    })
    const rules = rulesOf(buried, "block")
    expect(rules).toContain("disclaimer-banner-misplaced")
    expect(rules).not.toContain("missing-disclaimer-banner")
  })

  // The block depends on preview-html-author.md teaching the strip: without it
  // the author cannot fix what it was never told about, the Stage 9a2 gate's
  // K=2 exhausts, Stage 9c ships anyway, and main fails. The author prompt's side is asserted in
  // `design-md-preview-disclaimer.test.ts`; this test pins only the verdict.
  it("blocks a missing strip rather than warning", () => {
    expect(rulesOf(bothThemes(""), "block")).toContain(
      "missing-disclaimer-banner"
    )
  })
})

// ── government identifiers ───────────────────────────────────────────────────

describe("validatePreviewPair — government identifiers", () => {
  const GOV_BODY =
    '<div class="gov-strip">이 누리집은 대한민국 공식 전자정부 누리집입니다.</div>' +
    '<main class="hero"><h1>데모</h1></main>'

  it("blocks a government identifier that carries no dummy-data caption", () => {
    const input = makeInput({
      lightRaw: makeHtml({ body: GOV_BODY }),
      darkRaw: makeHtml({ theme: "dark", body: GOV_BODY }),
    })
    expect(rulesOf(input, "block")).toContain(
      "government-identifier-unlabelled"
    )
  })

  it("accepts a government identifier captioned inside the same container", () => {
    const captioned =
      "<section>" +
      '<div class="gov-strip">이 누리집은 대한민국 공식 전자정부 누리집입니다.</div>' +
      '<p class="catalog-dummy">위 문장은 표시 예시입니다.</p>' +
      "</section>" +
      '<main class="hero"><h1>데모</h1></main>'
    const input = makeInput({
      lightRaw: makeHtml({ body: captioned }),
      darkRaw: makeHtml({ theme: "dark", body: captioned }),
    })
    expect(rulesOf(input, "block")).not.toContain(
      "government-identifier-unlabelled"
    )
  })

  it("judges by container, not by distance to the caption", () => {
    const filler = "<p>본문 문단입니다.</p>".repeat(200)
    const far =
      "<footer>" +
      "<h2>대한민국정부</h2>" +
      filler +
      '<p class="catalog-dummy">위 표기는 표시 예시입니다.</p>' +
      "</footer>"
    const input = makeInput({
      lightRaw: makeHtml({ body: far }),
      darkRaw: makeHtml({ theme: "dark", body: far }),
    })
    expect(rulesOf(input, "block")).not.toContain(
      "government-identifier-unlabelled"
    )
  })

  it("leaves previews with no government identifier alone", () => {
    expect(rulesOf(makeInput(), "block")).not.toContain(
      "government-identifier-unlabelled"
    )
  })

  // The case this rule exists for. A caption that is merely a following
  // sibling under <body> shares no container with the identifier, so it labels
  // nothing — a reader of the strip sees the government sentence and no
  // qualifier. Counting captions document-wide would accept it.
  it("rejects a caption that only shares <body> with the identifier", () => {
    const siblings =
      '<div class="gov-strip">이 누리집은 대한민국 공식 전자정부 누리집입니다.</div>' +
      '<div><p class="catalog-dummy">위 문장은 표시 예시입니다.</p></div>' +
      '<main class="hero"><h1>데모</h1></main>'
    const input = makeInput({
      lightRaw: makeHtml({ body: siblings }),
      darkRaw: makeHtml({ theme: "dark", body: siblings }),
    })
    expect(rulesOf(input, "block")).toContain(
      "government-identifier-unlabelled"
    )
  })

  // services/krds.md makes the footer the one sanctioned slot for source
  // attribution, so the footer heading naming the publisher is true. Captioning
  // it "표시 예시" would write a falsehood, which is why the exemption is a
  // marker rather than a caption.
  it("accepts an identifier marked as the catalog's own attribution", () => {
    const attributed =
      "<footer><div>" +
      "<h4>대한민국정부 — 데모</h4>" +
      '<p class="catalog-attribution">이 화면은 카탈로그가 만든 비공식 재현입니다.</p>' +
      "</div></footer>" +
      '<main class="hero"><h1>데모</h1></main>'
    const input = makeInput({
      lightRaw: makeHtml({ body: attributed }),
      darkRaw: makeHtml({ theme: "dark", body: attributed }),
    })
    expect(rulesOf(input, "block")).not.toContain(
      "government-identifier-unlabelled"
    )
  })

  // The identifier's own element counts as a container, so a caption nested
  // directly inside it labels it. Nothing in the catalogue is written this way;
  // the fixture exists so the choice is a decision rather than an accident.
  it("accepts a caption nested inside the identifier's own element", () => {
    const nested =
      '<div class="gov-strip">이 누리집은 대한민국 공식 전자정부 누리집입니다.' +
      '<span class="catalog-dummy">표시 예시입니다.</span></div>' +
      '<main class="hero"><h1>데모</h1></main>'
    const input = makeInput({
      lightRaw: makeHtml({ body: nested }),
      darkRaw: makeHtml({ theme: "dark", body: nested }),
    })
    expect(rulesOf(input, "block")).not.toContain(
      "government-identifier-unlabelled"
    )
  })

  // An identifier can live in an attribute rather than in prose. A screen
  // reader announces `alt`, and a crawler indexes it, so a standalone copy of
  // the file carries the claim just as plainly. Reading only text nodes would
  // narrow the rule silently.
  it("blocks an identifier that only appears in an attribute value", () => {
    const inAlt =
      '<img src="/logos/demo.svg" alt="대한민국정부 상징">' +
      '<main class="hero"><h1>데모</h1></main>'
    const input = makeInput({
      lightRaw: makeHtml({ body: inAlt }),
      darkRaw: makeHtml({ theme: "dark", body: inAlt }),
    })
    expect(rulesOf(input, "block")).toContain(
      "government-identifier-unlabelled"
    )
  })

  it("accepts an attribute identifier captioned in the same container", () => {
    const captioned =
      "<section>" +
      '<img src="/logos/demo.svg" alt="대한민국정부 상징">' +
      '<p class="catalog-dummy">위 이미지는 표시 예시입니다.</p>' +
      "</section>" +
      '<main class="hero"><h1>데모</h1></main>'
    const input = makeInput({
      lightRaw: makeHtml({ body: captioned }),
      darkRaw: makeHtml({ theme: "dark", body: captioned }),
    })
    expect(rulesOf(input, "block")).not.toContain(
      "government-identifier-unlabelled"
    )
  })

  // The most unlabelled a phrase can be: bare text under <body> with no element
  // around it. It has no container, so no caption can ever share an ancestor
  // with it — which is exactly why an ancestor-based rule can skip it by
  // accident. It must be reported, not ignored for lack of a node to blame.
  it("blocks an identifier in bare text directly under body", () => {
    const bare =
      "이 누리집은 대한민국 공식 전자정부 누리집입니다." +
      '<main class="hero"><h1>데모</h1></main>'
    const input = makeInput({
      lightRaw: makeHtml({ body: bare }),
      darkRaw: makeHtml({ theme: "dark", body: bare }),
    })
    expect(rulesOf(input, "block")).toContain(
      "government-identifier-unlabelled"
    )
  })

  // Nobody reads a CSS comment, so an identifier inside a <style> body is left
  // out on purpose.
  it("does not count an identifier that only appears inside a style block", () => {
    const inStyle =
      "<style>/* 대한민국정부 워드마크 자리 */ .x { color: red }</style>" +
      '<main class="hero"><h1>데모</h1></main>'
    const input = makeInput({
      lightRaw: makeHtml({ body: inStyle }),
      darkRaw: makeHtml({ theme: "dark", body: inStyle }),
    })
    expect(rulesOf(input, "block")).not.toContain(
      "government-identifier-unlabelled"
    )
  })

  // A document-wide presence check (`html.includes(DUMMY_CAPTION_CLASS)`) is
  // true because of the strip's caption, so it stays silent on the footer's
  // uncaptioned identifier.
  it("blocks when one identifier is captioned and another is not", () => {
    const twoIdentifiersOneCaption =
      '<div class="gov-strip">이 누리집은 대한민국 공식 전자정부 누리집입니다.</div>' +
      '<p class="catalog-dummy">위 문장은 표시 예시입니다.</p>' +
      "<footer>대한민국정부 — 데모</footer>" +
      '<main class="hero"><h1>데모</h1></main>'
    const input = makeInput({
      lightRaw: makeHtml({ body: twoIdentifiersOneCaption }),
      darkRaw: makeHtml({ theme: "dark", body: twoIdentifiersOneCaption }),
    })
    expect(rulesOf(input, "block")).toContain(
      "government-identifier-unlabelled"
    )
  })

  // The self-reference case: a caption's own prose names the identifier it is
  // labelling ("대한민국정부 워드마크는 표시 예시입니다."). Naive whole-document
  // counting sees 2 identifier occurrences (the wordmark itself + the mention
  // inside the caption) against 1 caption, and warns on a preview that is
  // already correctly captioned. The caption's inner text must be excluded
  // from the identifier count before comparing against the caption count.
  it("does not block when the caption's own prose names the identifier it labels", () => {
    const body =
      "<section>" +
      '<span class="wordmark">대한민국정부</span>' +
      '<p class="catalog-dummy">대한민국정부 워드마크는 표시 예시입니다.</p>' +
      "</section>" +
      '<main class="hero"><h1>데모</h1></main>'
    const input = makeInput({
      lightRaw: makeHtml({ body }),
      darkRaw: makeHtml({ theme: "dark", body }),
    })
    expect(rulesOf(input, "block")).not.toContain(
      "government-identifier-unlabelled"
    )
  })

  // The masthead seal (services/krds.md) is a 44×44 circular emblem rendered
  // as `<div class="seal" aria-hidden="true"><img … alt=""></div>` — no text
  // at all, so none of the literal phrases can match it. `class="seal"` is a
  // structural signal that counts the emblem whether or not any text names it.
  it('counts the masthead seal via class="seal" even though it renders no identifying text', () => {
    const body =
      '<div class="seal" aria-hidden="true"><img src="/logos/demo.svg" alt=""></div>' +
      '<main class="hero"><h1>데모</h1></main>'
    const input = makeInput({
      lightRaw: makeHtml({ body }),
      darkRaw: makeHtml({ theme: "dark", body }),
    })
    expect(rulesOf(input, "block")).toContain(
      "government-identifier-unlabelled"
    )
  })

  it("accepts a masthead seal captioned inside the same container", () => {
    const body =
      "<section>" +
      '<div class="seal" aria-hidden="true"><img src="/logos/demo.svg" alt=""></div>' +
      '<p class="catalog-dummy">정부상징 표시 예시입니다.</p>' +
      "</section>" +
      '<main class="hero"><h1>데모</h1></main>'
    const input = makeInput({
      lightRaw: makeHtml({ body }),
      darkRaw: makeHtml({ theme: "dark", body }),
    })
    expect(rulesOf(input, "block")).not.toContain(
      "government-identifier-unlabelled"
    )
  })

  // A search for the literal `class="seal"` misses a class list like `seal
  // brand-mark`. The walk parses attributes, so the class is a token in a list
  // rather than a substring, and quote style is not a variable at all. This
  // must block exactly like the plain `class="seal"` case above.
  it("counts a seal written as part of a class list the same as a bare seal class", () => {
    const body =
      '<div class="seal brand-mark" aria-hidden="true"><img src="/logos/demo.svg" alt=""></div>' +
      '<main class="hero"><h1>데모</h1></main>'
    const input = makeInput({
      lightRaw: makeHtml({ body }),
      darkRaw: makeHtml({ theme: "dark", body }),
    })
    expect(rulesOf(input, "block")).toContain(
      "government-identifier-unlabelled"
    )
  })

  // The disclosure banner is a fixed, page-level notice in every preview and
  // says nothing about government identifiers — it is not a per-identifier
  // label, and an identifier inside its own prose is as unlabelled as one
  // anywhere else. `.catalog-disclaimer` is not one of the two classes that
  // make a label host, and this markup has no `.catalog-dummy` anywhere, so the
  // rule must block.
  it("blocks a government identifier that appears only inside the disclosure banner's own prose", () => {
    const disclaimerWithIdentifier =
      '<div class="catalog-disclaimer" role="note">이 카탈로그는 대한민국정부 누리집과 ' +
      "제휴·후원 관계가 없습니다. 표시된 정보는 레이아웃 시연용 더미 데이터입니다.</div>"
    const input = makeInput({
      lightRaw: makeHtml({ disclaimer: disclaimerWithIdentifier }),
      darkRaw: makeHtml({
        theme: "dark",
        disclaimer: disclaimerWithIdentifier,
      }),
    })
    expect(rulesOf(input, "block")).toContain(
      "government-identifier-unlabelled"
    )
  })

  // The block depends on preview-html-author.md teaching government identity:
  // no author can fix what it was never told, so without it the pipeline cannot
  // satisfy its own Stage 9a2 gate. The two assertions live in one test, so if
  // the guidance is stripped out of the author, this fails here rather than
  // silently on the next onboarding.
  it("blocks, and the author prompt it depends on teaches the axis", () => {
    const input = makeInput({
      lightRaw: makeHtml({ body: GOV_BODY }),
      darkRaw: makeHtml({ theme: "dark", body: GOV_BODY }),
    })
    expect(rulesOf(input, "block")).toContain(
      "government-identifier-unlabelled"
    )

    const author = readRepoFile(PREVIEW_HTML_AUTHOR_AGENT)
    // Two of the literals the rule keys on (the author prompt does not use the
    // third, `정부상징`), so the author can recognise them…
    expect(author).toContain("대한민국정부")
    expect(author).toContain("공식 전자정부 누리집")
    // …and the exemption class the rule reads, or an author faced with a true
    // attribution has no move that is not a falsehood.
    expect(author).toContain('class="catalog-attribution"')
  })
})

describe("rights-reserved-claim", () => {
  // A footer this repository writes must not reserve rights in a brand's voice,
  // as `© Ministry of the Interior and Safety, Republic of Korea. All rights
  // reserved.` does.
  it("blocks a reservation of rights in a brand's voice", () => {
    const body =
      "<footer>© Demo Ministry, Republic of Korea. All rights reserved.</footer>" +
      '<main class="hero"><h1>데모</h1></main>'
    const input = makeInput({
      lightRaw: makeHtml({ body }),
      darkRaw: makeHtml({ theme: "dark", body }),
    })
    expect(rulesOf(input, "block")).toContain("rights-reserved-claim")
  })

  // The narrowness is the point. `bezier` credits `© Channel Corp.` beside
  // Apache-2.0 and the upstream repo — correct attribution, not a claim over
  // this file. A rule that fired on any `©` would demand deleting it.
  it("leaves an accurate third-party copyright credit alone", () => {
    const body =
      "<footer><p>Apache-2.0</p><p>© Demo Corp.</p><p>demo/demo-react</p></footer>" +
      '<main class="hero"><h1>데모</h1></main>'
    const input = makeInput({
      lightRaw: makeHtml({ body }),
      darkRaw: makeHtml({ theme: "dark", body }),
    })
    expect(rulesOf(input, "block")).not.toContain("rights-reserved-claim")
  })

  // Both evasions are idioms these files already use: `&nbsp;` is a separator in
  // greeting's own note prose, and `<b>` appears inside most cards' notes. A
  // footer written to avoid wrapping would take exactly this shape.
  it("sees through &nbsp; separators and inline markup", () => {
    for (const line of [
      "<footer>© Demo Corp. All&nbsp;rights&nbsp;reserved.</footer>",
      "<footer>© Demo Corp. All <b>rights reserved</b>.</footer>",
    ]) {
      const body = `${line}<main class="hero"><h1>데모</h1></main>`
      const input = makeInput({
        lightRaw: makeHtml({ body }),
        darkRaw: makeHtml({ theme: "dark", body }),
      })
      expect(rulesOf(input, "block")).toContain("rights-reserved-claim")
    }
  })

  // Font license headers carry the phrase as a matter of routine, and this rule
  // is `block` — a preview that inlines an @font-face would fail CI on its own
  // license comment. Neither <style> nor <script> content is rendered prose.
  it("ignores the phrase inside <style> and <script> bodies", () => {
    for (const block of [
      "<style>/* Demo Sans © Demo Foundry. All rights reserved. */</style>",
      '<script>const notice = "All rights reserved"</script>',
    ]) {
      const body = `${block}<main class="hero"><h1>데모</h1></main>`
      const input = makeInput({
        lightRaw: makeHtml({ body }),
        darkRaw: makeHtml({ theme: "dark", body }),
      })
      expect(rulesOf(input, "block")).not.toContain("rights-reserved-claim")
    }
  })

  // A comment warning future authors off the phrase must not itself trip the
  // rule — otherwise the only way to document the rule is to not document it.
  it("ignores the phrase inside an HTML comment", () => {
    const body =
      "<!-- 이 자리에 All rights reserved 를 쓰지 말 것 -->" +
      '<main class="hero"><h1>데모</h1></main>'
    const input = makeInput({
      lightRaw: makeHtml({ body }),
      darkRaw: makeHtml({ theme: "dark", body }),
    })
    expect(rulesOf(input, "block")).not.toContain("rights-reserved-claim")
  })

  // The phrase is prose, not a prescribed literal, so casing and inter-word
  // spacing vary with whoever typed it.
  it("matches across casing and inter-word spacing", () => {
    const body =
      "<footer>ALL   RIGHTS\n  Reserved</footer>" +
      '<main class="hero"><h1>데모</h1></main>'
    const input = makeInput({
      lightRaw: makeHtml({ body }),
      darkRaw: makeHtml({ theme: "dark", body }),
    })
    expect(rulesOf(input, "block")).toContain("rights-reserved-claim")
  })
})

// ── typography & theme warns ─────────────────────────────────────────────────

describe("validatePreviewPair — typography and themes", () => {
  it("blocks when the design.md names a font-display-src that no <link> loads", () => {
    const src = "https://cdn.example.com/wanted-sans.css"
    const input = makeInput({
      designMdRaw: makeDesignMd({ fontDisplaySrc: src }),
    })
    expect(rulesOf(input, "block")).toContain("font-display-link-missing")
  })

  it("does not block when the font-display-src is loaded via <link>", () => {
    const src = "https://cdn.example.com/wanted-sans.css"
    const link = `<link rel="stylesheet" href="${src}">`
    const input = makeInput({
      designMdRaw: makeDesignMd({ fontDisplaySrc: src }),
      lightRaw: makeHtml({ extraHead: link }),
      darkRaw: makeHtml({ theme: "dark", extraHead: link }),
    })
    expect(rulesOf(input, "block")).not.toContain("font-display-link-missing")
  })

  describe("every font address key's address, however the preview loads it", () => {
    const DISPLAY = "https://cdn.example.com/display.css"
    const BODY = "https://cdn.example.com/body.css"
    const link = (href: string) => `<link rel="stylesheet" href="${href}">`
    const missingFontIssues = (input: PreviewValidationInput) =>
      validatePreviewPair(input).issues.filter(
        (i) => i.rule === "font-display-link-missing"
      )
    const both = (extraHead: string, style?: string) => ({
      lightRaw: makeHtml({ extraHead, style }),
      darkRaw: makeHtml({ theme: "dark", extraHead, style }),
    })

    it("blocks when the preview leaves out the second address, and passes once it loads", () => {
      const designMdRaw = makeDesignMd({
        fontDisplaySrc: DISPLAY,
        fontSrcs: { "font-sans-src": BODY },
      })
      const missing = missingFontIssues(
        makeInput({ designMdRaw, ...both(link(DISPLAY)) })
      )
      expect(missing.map((i) => i.severity)).toEqual(["block", "block"])
      for (const issue of missing) {
        expect(issue.fix).toContain("font-sans-src")
        expect(issue.fix).toContain(BODY)
      }
      expect(
        missingFontIssues(
          makeInput({ designMdRaw, ...both(link(DISPLAY) + link(BODY)) })
        )
      ).toEqual([])
    })

    it("reads the address of a key whose stack name has several words", () => {
      const designMdRaw = makeDesignMd({
        fontSrcs: { "font-family-mono-src": BODY },
      })
      const missing = missingFontIssues(makeInput({ designMdRaw }))
      expect(missing.map((i) => i.fix).join("\n")).toContain(
        "font-family-mono-src"
      )
      expect(
        missingFontIssues(makeInput({ designMdRaw, ...both(link(BODY)) }))
      ).toEqual([])
    })

    it("reads the address of a stack whose name does not start with font-", () => {
      const designMdRaw = makeDesignMd({ fontSrcs: { "kr-sans-src": BODY } })
      expect(missingFontIssues(makeInput({ designMdRaw }))).toHaveLength(2)
      expect(
        missingFontIssues(makeInput({ designMdRaw, ...both(link(BODY)) }))
      ).toEqual([])
    })

    it("takes an @import of the address as loading it", () => {
      const designMdRaw = makeDesignMd({ fontDisplaySrc: DISPLAY })
      const style = `@import url("${DISPLAY}"); :root { --primary: oklch(0.62 0.18 250); }`
      expect(
        missingFontIssues(makeInput({ designMdRaw, ...both("", style) }))
      ).toEqual([])
    })

    it("takes an @font-face src of the address as loading it", () => {
      const file = "https://cdn.example.com/face.woff2"
      const designMdRaw = makeDesignMd({ fontDisplaySrc: file })
      const style = `@font-face { font-family: "Face"; src: url("${file}") format("woff2"); } :root { --primary: oklch(0.62 0.18 250); }`
      expect(
        missingFontIssues(makeInput({ designMdRaw, ...both("", style) }))
      ).toEqual([])
    })

    it("does not take an address written only in an <a href> as loading it", () => {
      const designMdRaw = makeDesignMd({ fontDisplaySrc: DISPLAY })
      const body = `<main class="hero"><img src="/logos/demo.png" alt="데모"><h1>데모</h1><a href="${DISPLAY}">글꼴</a></main>`
      expect(
        missingFontIssues(
          makeInput({
            designMdRaw,
            lightRaw: makeHtml({ body }),
            darkRaw: makeHtml({ theme: "dark", body }),
          })
        )
      ).toHaveLength(2)
    })

    describe("what the shared base sheet loads", () => {
      const BASE = "https://cdn.example.com/base-face.css"
      const readSheet = (path: string) =>
        path === "/preview/_runtime/tokens.css"
          ? `@import url("${BASE}");\n:root { --x: 1px; }`
          : undefined

      it("counts the base sheet's address when the preview links the sheet", () => {
        const designMdRaw = makeDesignMd({ fontDisplaySrc: BASE })
        expect(
          missingFontIssues(makeInput({ designMdRaw, readSheet }))
        ).toEqual([])
      })

      it("does not count it when the preview does not link the sheet", () => {
        const designMdRaw = makeDesignMd({ fontDisplaySrc: BASE })
        const input = makeInput({
          designMdRaw,
          readSheet,
          lightRaw: makeHtml({ tokensCss: false }),
          darkRaw: makeHtml({ theme: "dark", tokensCss: false }),
        })
        expect(missingFontIssues(input)).toHaveLength(2)
      })

      it("does not count it when the caller gives no way to read the sheet", () => {
        const designMdRaw = makeDesignMd({ fontDisplaySrc: BASE })
        expect(missingFontIssues(makeInput({ designMdRaw }))).toHaveLength(2)
      })
    })

    it("only warns, under its own rule, on a preview whose loads it cannot read", () => {
      const designMdRaw = makeDesignMd({ fontDisplaySrc: DISPLAY })
      const extraHead = `${link(DISPLAY)}<base href="https://elsewhere.example/">`
      const input = makeInput({ designMdRaw, ...both(extraHead) })
      const unreadable = validatePreviewPair(input).issues.filter(
        (i) => i.rule === "font-load-unreadable"
      )
      expect(unreadable.map((i) => i.severity)).toEqual(["warn", "warn"])
      expect(unreadable[0]?.fix).toContain("<base href>")
      expect(missingFontIssues(input)).toEqual([])
    })

    // `new URL` throws on such an address, and the browser loads nothing from it.
    it("reads a stylesheet <link> whose address does not parse as loading nothing, without throwing", () => {
      const designMdRaw = makeDesignMd({
        fontDisplaySrc: DISPLAY,
        fontSrcs: { "font-sans-src": BODY },
      })
      const extraHead = link(DISPLAY) + link("//[")
      expect(
        missingFontIssues(makeInput({ designMdRaw, ...both(extraHead) })).map(
          (i) => i.fix.includes(BODY)
        )
      ).toEqual([true, true])
    })

    it("warns about a sheet address that does not parse, even with every address loaded", () => {
      const designMdRaw = makeDesignMd({ fontDisplaySrc: DISPLAY })
      const extraHead = link(DISPLAY) + link("//[")
      const issues = validatePreviewPair(
        makeInput({ designMdRaw, ...both(extraHead) })
      ).issues.filter((i) => i.rule === "font-load-unreadable")
      expect(issues.map((i) => [i.severity, i.fix.includes("//[")])).toEqual([
        ["warn", true],
        ["warn", true],
      ])
    })

    // The page asks for nothing inside a <template> until something moves it
    // out, and a dark variant moves out only in the dark theme.
    it("does not take a <link> kept in a <template> as loading the address", () => {
      const designMdRaw = makeDesignMd({ fontDisplaySrc: DISPLAY })
      const extraHead = `<template data-theme-variant="dark" data-theme-op="insert">${link(DISPLAY)}</template>`
      expect(
        missingFontIssues(makeInput({ designMdRaw, ...both(extraHead) }))
      ).toHaveLength(2)
    })

    // A swap takes the node in front of it out of the dark theme, and a
    // <template>'s markup never shows in light: what either loads, one theme has.
    describe("a load only one theme keeps", () => {
      const designMdRaw = makeDesignMd({ fontDisplaySrc: DISPLAY })
      const swap = (dark: string, op = "") =>
        `<template data-theme-variant="dark"${op}>${dark}</template>`
      const issuesFor = (extraHead: string) =>
        missingFontIssues(makeInput({ designMdRaw, ...both(extraHead) }))

      it.each([
        ["nothing", link(DISPLAY) + swap("")],
        ["another sheet", link(DISPLAY) + swap(link(BODY))],
        // The runtime leaves a comment where a variant stood, so the next swap
        // passes over it to the same node.
        [
          "nothing, behind an insert template",
          link(DISPLAY) + swap("", ' data-theme-op="insert"') + swap(""),
        ],
        ["nothing, behind another swap", link(DISPLAY) + swap("") + swap("")],
        [
          "nothing, past a comment and a line break",
          `${link(DISPLAY)}\n<!-- dark -->\n${swap("")}`,
        ],
      ])(
        "does not count as loading when dark takes %s in its place",
        (_, head) => {
          expect(issuesFor(head)).toHaveLength(2)
        }
      )

      it("does not count as loading inside an element that is swapped out", () => {
        const body = `<main class="hero"><img src="/logos/demo.png" alt="데모"><h1>데모</h1><div>${link(DISPLAY)}</div>${swap("<div></div>")}</main>`
        const input = makeInput({
          designMdRaw,
          lightRaw: makeHtml({ body }),
          darkRaw: makeHtml({ theme: "dark", body }),
        })
        expect(missingFontIssues(input)).toHaveLength(2)
      })

      it("counts as loading when the template only inserts", () => {
        const head = link(DISPLAY) + swap("", ' data-theme-op="insert"')
        expect(issuesFor(head)).toEqual([])
      })

      const imports = `<style>@import url("${DISPLAY}");</style>`
      const declares = `<style>@font-face { font-family: "F"; src: url("${DISPLAY}"); }</style>`

      it.each([
        ["an @import in a swapped-out <style>", imports + swap("")],
        ["an @font-face in a swapped-out <style>", declares + swap("")],
        ["a <style> only dark gets", swap(imports, ' data-theme-op="insert"')],
      ])("does not count %s as loading", (_, head) => {
        expect(issuesFor(head)).toHaveLength(2)
      })

      // The runtime keeps a template that is no variant, so the swap takes it.
      it("counts a <link> behind a plain <template> that the swap takes", () => {
        const head = `${link(DISPLAY)}<template></template>${swap("")}`
        expect(issuesFor(head)).toEqual([])
      })

      // Both themes do load it, but the check reads what stays put, and the
      // message says to write the <link> where no swap reaches it.
      it("does not count a <link> swapped for a copy of itself", () => {
        expect(issuesFor(link(DISPLAY) + swap(link(DISPLAY)))).toHaveLength(2)
      })

      it("counts a <style> both themes keep", () => {
        const head = imports + swap("", ' data-theme-op="insert"')
        expect(issuesFor(head)).toEqual([])
      })
    })

    it.each([
      "/fonts/face.woff2",
      "fonts/face.woff2",
      "data:font/woff2,AA",
      "https://[",
    ])(
      "only warns about a recorded address that names no other server: %s",
      (address) => {
        const designMdRaw = makeDesignMd({ fontDisplaySrc: address })
        const style = `@font-face { font-family: "F"; src: url("${address}"); } :root { --x: 1px; }`
        const input = makeInput({ designMdRaw, ...both("", style) })
        expect(missingFontIssues(input)).toEqual([])
        expect(
          validatePreviewPair(input)
            .issues.filter((i) => i.rule === "font-load-unreadable")
            .map((i) => i.severity)
        ).toEqual(["warn", "warn"])
      }
    )

    // A browser drops an @import written after another rule, so the address
    // does not load (NOTICE's list still counts it, to stay on the safe side).
    it("does not take an @import below another rule as loading the address", () => {
      const designMdRaw = makeDesignMd({ fontDisplaySrc: DISPLAY })
      const late = `:root { --primary: oklch(0.62 0.18 250); } @import url("${DISPLAY}");`
      expect(
        missingFontIssues(makeInput({ designMdRaw, ...both("", late) }))
      ).toHaveLength(2)
      const early = `@charset "utf-8"; @import url("${BODY}"); @import url("${DISPLAY}"); :root { --x: 1px; }`
      expect(
        missingFontIssues(makeInput({ designMdRaw, ...both("", early) }))
      ).toEqual([])
    })

    it("says the @import's place is why the address does not load", () => {
      const designMdRaw = makeDesignMd({ fontDisplaySrc: DISPLAY })
      const late = `:root { --x: 1px; } @import url("${DISPLAY}");`
      const [issue] = missingFontIssues(
        makeInput({ designMdRaw, ...both("", late) })
      )
      expect(issue?.fix).toContain("after another rule")
    })

    const WGHT = "https://fonts.example.com/css2?family=A:wght@400;700"
    it.each([
      ["a quoted earlier @import holding ;", `@import "${WGHT}";`, true],
      ["a bare url() earlier @import holding ;", `@import url(${WGHT});`, true],
      ["a statement @layer", "@layer base, theme;", true],
      ["an @layer block", "@layer base { :root { --x: 1px; } }", false],
      ["an @font-face block", '@font-face { font-family: "F"; }', false],
      ["an @media block holding it", "@media screen {", false],
    ])("after %s, reads the @import as loading: %s", (_, before, loads) => {
      const designMdRaw = makeDesignMd({ fontDisplaySrc: DISPLAY })
      const close = before.endsWith("{") ? " }" : ""
      const style = `${before} @import url("${DISPLAY}");${close} :root { --x: 1px; }`
      expect(
        missingFontIssues(makeInput({ designMdRaw, ...both("", style) }))
      ).toHaveLength(loads ? 0 : 2)
    })

    // `styleBlocks` wraps such a sheet in an at-rule, and the @import at its top
    // still loads when the media matches.
    it("takes an @import at the top of a <style media> sheet as loading", () => {
      const designMdRaw = makeDesignMd({ fontDisplaySrc: DISPLAY })
      const extraHead = `<style media="screen">@import url("${DISPLAY}"); :root { --x: 1px; }</style>`
      expect(
        missingFontIssues(makeInput({ designMdRaw, ...both(extraHead) }))
      ).toEqual([])
    })

    // The merged file keeps its page sheets in both themes, while the dark half
    // rebuilt from it keeps only the dark sheet.
    describe("a merged preview", () => {
      const designMdRaw = makeDesignMd({
        fontDisplaySrc: DISPLAY,
        fontSrcs: { "font-sans-src": BODY },
      })
      const mergedFontInput = (pageStyle: string, darkSheet: string) => {
        const merged = makeHtml({
          extraHead: link(DISPLAY),
          style: `${pageStyle} :root { --primary: oklch(0.62 0.18 250); }`,
        }).replace(
          "</head>",
          `<style>${darkSheet} [data-theme="dark"] { --surface: oklch(0.22 0.01 250) }</style></head>`
        )
        const bytes = Buffer.byteLength(merged)
        const halves = splitMergedPreview(merged, bytes)
        return makeInput({
          designMdRaw,
          lightRaw: halves.light,
          darkRaw: halves.dark,
          lightBytes: bytes,
          darkBytes: bytes,
          served: halves.served,
          variantAnchors: halves.variantAnchors,
          unringedInputs: halves.unringedInputs,
        })
      }

      it("counts what its page sheet loads for the dark theme too", () => {
        expect(
          missingFontIssues(mergedFontInput(`@import url("${BODY}");`, ""))
        ).toEqual([])
      })

      // An @font-face in the dark sheet is not scoped to the dark theme.
      it("counts what its dark sheet loads for the light theme too", () => {
        const face = `@font-face { font-family: "B"; src: url("${BODY}"); }`
        expect(missingFontIssues(mergedFontInput("", face))).toEqual([])
      })

      it("reports once, on the file as served, when nothing loads the address", () => {
        expect(
          missingFontIssues(mergedFontInput("", "")).map((i) => i.section)
        ).toEqual(["preview.html"])
      })
    })
  })

  // An attribute may write `&` as it is or as `&amp;`; both name one address.
  const QUERY_SRC = "https://fonts.example.com/css2?family=A&family=B"
  function mergedInput(fontDisplaySrc: string, href: string) {
    const merged = makeHtml({
      extraHead: `<link rel="stylesheet" href="${href}">`,
    }).replace(
      "</head>",
      '<style>[data-theme="dark"] { --surface: oklch(0.22 0.01 250) }</style></head>'
    )
    const halves = splitMergedPreview(merged, Buffer.byteLength(merged))
    return makeInput({
      designMdRaw: makeDesignMd({ fontDisplaySrc }),
      lightRaw: halves.light,
      darkRaw: halves.dark,
      served: halves.served,
    })
  }

  it.each(["&", "&amp;"])(
    "does not block when a merged preview links an address with a query, written with %s",
    (ampersand) => {
      const href = QUERY_SRC.replace("&", ampersand)
      expect(rulesOf(mergedInput(QUERY_SRC, href), "block")).not.toContain(
        "font-display-link-missing"
      )
    }
  )

  it("blocks when only the design.md writes the ampersand of the address as &amp;", () => {
    const doc = QUERY_SRC.replace("&", "&amp;")
    expect(rulesOf(mergedInput(doc, QUERY_SRC), "block")).toContain(
      "font-display-link-missing"
    )
  })

  it("warns when light and dark carry byte-identical <style> blocks", () => {
    const style = ":root { --primary: oklch(0.62 0.18 250); }"
    const input = makeInput({
      lightRaw: makeHtml({ style }),
      darkRaw: makeHtml({ theme: "dark", style }),
    })
    expect(rulesOf(input, "warn")).toContain("identical-style-blocks")
  })
})

// ── responsive heuristics ────────────────────────────────────────────────────

describe("validatePreviewPair — responsive heuristics", () => {
  it("warns on bare 1fr tracks but not on minmax(0, 1fr)", () => {
    const bare = makeInput({
      lightRaw: makeHtml({
        style:
          ".grid { display: grid; grid-template-columns: 1fr 1fr; } @media (max-width: 720px) { .grid { grid-template-columns: 1fr; } }",
      }),
    })
    expect(rulesOf(bare, "warn")).toContain("bare-1fr")

    const guarded = makeInput({
      lightRaw: makeHtml({
        style:
          ".grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); } @media (max-width: 720px) { .grid { grid-template-columns: minmax(0, 1fr); } }",
      }),
    })
    expect(rulesOf(guarded, "warn")).not.toContain("bare-1fr")
  })

  it("warns on a multi-column grid with no @media redeclaration", () => {
    const input = makeInput({
      lightRaw: makeHtml({
        style:
          ".cols { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); }",
      }),
    })
    expect(rulesOf(input, "warn")).toContain("no-mobile-collapse")
  })

  it("recognizes a collapse declared through a grouped selector list", () => {
    // toss convention: `@media … { .two-up, .comp-grid { grid-template-columns: 1fr; } }`
    const input = makeInput({
      lightRaw: makeHtml({
        style:
          ".two-up { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); } .comp-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); } @media (max-width: 720px) { .two-up, .comp-grid { grid-template-columns: minmax(0, 1fr); } }",
      }),
    })
    expect(rulesOf(input, "warn")).not.toContain("no-mobile-collapse")
  })

  it("does not warn when the multi-column grid collapses in a media query", () => {
    const input = makeInput({
      lightRaw: makeHtml({
        style:
          ".cols { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); } @media (max-width: 720px) { .cols { grid-template-columns: minmax(0, 1fr); } }",
      }),
    })
    expect(rulesOf(input, "warn")).not.toContain("no-mobile-collapse")
  })

  // A regex like `/minmax\([^)]*\)/` stops at min()'s ")", leaving ", 1fr)"
  // behind — read as a bare track by scanCss and as a second track by
  // countTracks.
  it("does not read a nested minmax() as a bare 1fr track", () => {
    const input = makeInput({
      lightRaw: makeHtml({
        style:
          ".cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(170px, 100%), 1fr)); }",
      }),
    })
    expect(rulesOf(input, "warn")).not.toContain("bare-1fr")
  })

  it("counts a nested minmax() as a single track", () => {
    // One column, no @media needed — a leftover ", 1fr)" would make it two.
    const input = makeInput({
      lightRaw: makeHtml({
        style:
          ".hero { display: grid; grid-template-columns: minmax(min(170px, 100%), 1fr); }",
      }),
    })
    expect(rulesOf(input, "warn")).not.toContain("no-mobile-collapse")
  })

  it("still warns on a genuine bare 1fr beside a nested minmax()", () => {
    const input = makeInput({
      lightRaw: makeHtml({
        style:
          ".mix { display: grid; grid-template-columns: minmax(min(170px,100%),1fr) 1fr; }",
      }),
    })
    const warns = rulesOf(input, "warn")
    expect(warns).toContain("bare-1fr")
    // …and the guarded track is still counted: two tracks, no @media.
    expect(warns).toContain("no-mobile-collapse")
  })

  it("counts only the genuinely bare declaration", () => {
    // bareOneFr counts declarations, so "exactly once" needs two of them.
    // Counting the nested minmax() as bare would say "has 2 bare".
    const input = makeInput({
      lightRaw: makeHtml({
        style:
          ".cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(170px, 100%), 1fr)); } " +
          ".pair { display: grid; grid-template-columns: 1fr 1fr; } " +
          "@media (max-width: 720px) { .pair { grid-template-columns: minmax(0, 1fr); } }",
      }),
    })
    const bare = validatePreviewPair(input).issues.filter(
      (i) => i.rule === "bare-1fr"
    )
    expect(bare).toHaveLength(1)
    expect(bare[0]?.fix).toContain("has 1 bare")
  })

  it("strips a minmax() at any nesting depth", () => {
    // `calc(var(--gap) * 2)` is what a one-level regex still cannot reach —
    // this pins the depth scanner against a future "simplify to a regex".
    const input = makeInput({
      lightRaw: makeHtml({
        style:
          ".split { display: grid; grid-template-columns: minmax(clamp(120px, 20%, 200px), 1fr) minmax(calc(var(--gap) * 2), 1fr); }",
      }),
    })
    const warns = rulesOf(input, "warn")
    expect(warns).not.toContain("bare-1fr")
    expect(warns).toContain("no-mobile-collapse")
  })

  it("does not let an unterminated minmax() manufacture tracks", () => {
    // Broken CSS: the call runs to the end of the value, one track, no
    // warning — the scanner must not invent a finding out of it.
    const input = makeInput({
      lightRaw: makeHtml({
        style:
          ".broken { display: grid; grid-template-columns: minmax(0, 1fr; }",
      }),
    })
    const warns = rulesOf(input, "warn")
    expect(warns).not.toContain("bare-1fr")
    expect(warns).not.toContain("no-mobile-collapse")
  })

  it("expands a numeric repeat() holding a nested minmax()", () => {
    // replaceMinmax runs before the repeat() expansion, so the inner call is
    // one token by the time the body is split — a leftover would read as a
    // bare track AND as extra tracks.
    const input = makeInput({
      lightRaw: makeHtml({
        style:
          ".pair { display: grid; grid-template-columns: repeat(2, minmax(min(170px, 100%), 1fr)); }",
      }),
    })
    const warns = rulesOf(input, "warn")
    expect(warns).not.toContain("bare-1fr")
    expect(warns).toContain("no-mobile-collapse")
  })

  it("skips a parenthesis quoted inside a var() fallback", () => {
    // Without string tracking the quoted "(" never closes, the scan swallows
    // the genuine bare track behind it, and both warnings go quiet.
    const input = makeInput({
      lightRaw: makeHtml({
        style:
          '.mix { display: grid; grid-template-columns: minmax(var(--minimum, "fallback("), 1fr) 1fr; }',
      }),
    })
    const warns = rulesOf(input, "warn")
    expect(warns).toContain("bare-1fr")
    expect(warns).toContain("no-mobile-collapse")
  })
})

// ── reduced motion ───────────────────────────────────────────────────────────

// A preview that moves must carry a reduced-motion block that applies.
// Motion and "applies" are the shipped-catalogue gate's definitions
// (`reduced-motion-block.ts`), so a draft the warn passes is one the gate
// passes, short of the declarations inside the block.
describe("validatePreviewPair — reduced motion", () => {
  const RULE = "reduced-motion-missing"
  const RESET =
    "{ *, *::before, *::after { animation: none !important; transition: none !important; } }"
  const REDUCE = `@media (prefers-reduced-motion: reduce) ${RESET}`
  const SPIN =
    "@keyframes spin { to { transform: rotate(1turn); } } .spinner { animation: spin 1s linear infinite; }"
  const withStyle = (style: string, body?: string) =>
    makeInput({ lightRaw: makeHtml({ style, body }) })
  // The gate's verdict on the same file. Every case below that judges a whole
  // file asserts the warn agrees with it, so "a draft the warn passes is one
  // the gate passes" is checked, not just claimed. The halves-only case at the
  // end is the exception, and says why.
  const FORM = normalizeCss(
    reducedMotionBlock(
      readRepoFile(PREVIEW_HTML_AUTHOR_AGENT),
      "preview-html-author.md"
    )
  )
  const gateBlocks = (html: string) =>
    hasCssMotion(html) && reducedMotionViolations(html, FORM).length > 0
  const warns = (style: string, body?: string) => {
    const warned = rulesOf(withStyle(style, body), "warn").includes(RULE)
    expect(warned, `warn and gate disagree on: ${style}`).toBe(
      gateBlocks(makeHtml({ style, body }))
    )
    return warned
  }
  // The same, for a whole merged file handed over as the served document.
  const warnsServed = (html: string, label: string) => {
    const warned = rulesOf(
      makeInput({
        served: [
          { name: "preview.html", html, bytes: Buffer.byteLength(html) },
        ],
      }),
      "warn"
    ).includes(RULE)
    expect(warned, `warn and gate disagree on: ${label}`).toBe(gateBlocks(html))
    return warned
  }

  it("warns when the page moves and nothing turns the motion off", () => {
    expect(warns(SPIN)).toBe(true)
  })

  it("stays quiet once the block is there", () => {
    expect(warns(`${SPIN} ${REDUCE}`)).toBe(false)
  })

  it("does not count `none` or a zero time as motion", () => {
    expect(warns(".a { animation: none; transition: 0s; }")).toBe(false)
  })

  it("counts @keyframes alone, prefixed or not, and a style attribute", () => {
    expect(warns("@keyframes pulse { to { opacity: 0.5; } }")).toBe(true)
    expect(warns("@-webkit-keyframes pulse { to { opacity: 0.5; } }")).toBe(
      true
    )
    const body =
      '<main class="hero"><img src="/logos/demo.png" alt="데모"><h1 style="transition: color 0.2s">데모</h1></main>'
    expect(warns(".hero { color: red; }", body)).toBe(true)
  })

  it("counts a transition whose time comes from a variable", () => {
    // The catalogue writes durations as tokens (greeting, gs-shop). A time
    // that cannot be read is not a zero time.
    expect(warns(".a { transition: background-color var(--d-fast); }")).toBe(
      true
    )
  })

  it("accepts the block's head as the author prompt writes it", () => {
    // Laid out freely — the gate compares with whitespace collapsed.
    for (const head of [
      "@media (prefers-reduced-motion: reduce)",
      "@media  (prefers-reduced-motion: reduce)\n",
    ]) {
      expect(warns(`${SPIN} ${head} ${RESET}`), head).toBe(false)
    }
  })

  it("does not take another spelling of the head for the block", () => {
    // The gate compares the block letter for letter with the author prompt's,
    // so a head written any other way fails it — even one the browser reads
    // the same (`screen and`, the boolean form, `not (… no-preference)`).
    // Accepting those would pass drafts the gate blocks. The last two the
    // browser rejects outright: `only` needs a media type after it, and `not(`
    // is a function token.
    for (const prelude of [
      "screen and (prefers-reduced-motion: reduce)",
      "(prefers-reduced-motion)",
      "not (prefers-reduced-motion: no-preference)",
      "(prefers-reduced-motion:reduce)",
      "only (prefers-reduced-motion: reduce)",
      "not(prefers-reduced-motion: no-preference)",
    ]) {
      expect(warns(`${SPIN} @media ${prelude} ${RESET}`), prelude).toBe(true)
    }
  })

  it("does not take a block that misses some viewers for one", () => {
    // Each of these stops motion only in some contexts or for some widths —
    // the gate rejects every one, so the warn must not pass them.
    for (const style of [
      `@supports (display: grid) { ${REDUCE} }`,
      `@media print { ${REDUCE} }`,
      `@media print and (prefers-reduced-motion: reduce) ${RESET}`,
      `@media not print and (prefers-reduced-motion: reduce) ${RESET}`,
      `@media (prefers-reduced-motion: reduce) and (min-width: 600px) ${RESET}`,
      `@media (prefers-reduced-motion: no-preference) and (not (hover: none)) ${RESET}`,
      `@media (prefers-reduced-motion: no-preference) ${RESET}`,
    ]) {
      expect(warns(`${SPIN} ${style}`), style).toBe(true)
    }
  })

  it("wants reduced motion handled in one place only", () => {
    // The gate allows the condition to appear once in the file: a second block,
    // a no-preference branch beside the block, or a copy in another sheet each
    // fail it, so each warns here too.
    for (const style of [
      `${REDUCE} ${REDUCE}`,
      `${REDUCE} @supports (display: grid) { ${REDUCE} }`,
      `${REDUCE} @media (prefers-reduced-motion: no-preference) { .b { transition: opacity 0.2s; } }`,
    ]) {
      expect(warns(`${SPIN} ${style}`), style).toBe(true)
    }
  })

  it("does not exempt motion behind a no-preference query", () => {
    // The author prompt allows one way to handle reduced motion — the block —
    // and the gate holds every moving file to it, opt-in form included.
    expect(
      warns(
        "@keyframes fade { from { opacity: 0; } } @media (prefers-reduced-motion: no-preference) { .b { animation: fade 0.2s; } }"
      )
    ).toBe(true)
  })

  it("reads the block only from the page sheet, and not under a media attribute", () => {
    const merged = (pageAttrs: string, page: string, dark: string) =>
      makeHtml({ style: page })
        .replace("<style>", `<style${pageAttrs}>`)
        .replace("</head>", `<style>${dark}</style>\n</head>`)
    const darkWithBlock = `[data-theme="dark"] .hero { color: red; } ${REDUCE}`
    for (const [label, html] of [
      ["block only in the dark sheet", merged("", SPIN, darkWithBlock)],
      [
        "page sheet under media=print",
        merged(' media="print"', `${SPIN} ${REDUCE}`, ""),
      ],
      [
        "a second copy in the dark sheet",
        merged("", `${SPIN} ${REDUCE}`, darkWithBlock),
      ],
    ] as const) {
      expect(warnsServed(html, label), label).toBe(true)
    }
  })

  // The merged file is split into halves before most rules run, and the dark
  // half keeps only the trailing dark sheet — so the page sheet's block is not
  // in it. The rule must read the document a browser receives.
  it("judges the served document, not the dark half", () => {
    const darkSheet = '[data-theme="dark"] .hero { transition: color 0.2s; }'
    const darkHalf = makeHtml({ theme: "dark", style: darkSheet })
    const lightHalf = makeHtml({ style: `${SPIN} ${REDUCE}` })
    const merged = makeHtml({ style: `${SPIN} ${REDUCE}` }).replace(
      "</head>",
      `<style>${darkSheet}</style>\n</head>`
    )

    const served = makeInput({
      lightRaw: lightHalf,
      darkRaw: darkHalf,
      served: [
        {
          name: "preview.html",
          html: merged,
          bytes: Buffer.byteLength(merged),
        },
      ],
    })
    expect(rulesOf(served, "warn")).not.toContain(RULE)
    // The served file is one the gate passes too.
    expect(gateBlocks(merged)).toBe(false)

    // Without `served` each half is its own document, and this dark half
    // really does move with nothing to stop it. The gate never sees a half —
    // it reads the file — so this is the one case with no gate verdict to hold
    // the warn to.
    const halvesOnly = makeInput({ lightRaw: lightHalf, darkRaw: darkHalf })
    expect(rulesOf(halvesOnly, "warn")).toContain(RULE)
  })
})

// ── font shorthand ───────────────────────────────────────────────────────────

// A CSS-wide keyword is only valid as the *whole* value. `font: 700 15px/1
// inherit` is invalid, so the browser drops the declaration at parse time and
// the element keeps the inherited (or UA button) font — while the same rule's
// `color` still applies, so the page looks nearly right.
describe("validatePreviewPair — font shorthand with a CSS-wide keyword", () => {
  function withStyle(style: string): PreviewValidationInput {
    return makeInput({
      lightRaw: makeHtml({ theme: "light", style }),
      darkRaw: makeHtml({ theme: "dark", style }),
    })
  }

  it("blocks a keyword mixed into the shorthand", () => {
    for (const value of [
      "700 15px/1 inherit",
      "14px/1 inherit",
      "500 13px/1.4 initial",
      "600 14px unset",
      "400 16px revert",
      "700 15px revert-layer",
    ]) {
      expect(
        rulesOf(withStyle(`.a { font: ${value}; }`), "block"),
        value
      ).toContain("font-shorthand-invalid")
    }
  })

  it("names each half once, with the offending selector", () => {
    const issues = validatePreviewPair(
      withStyle(".wcell-ti { font: 600 15px/1.4 inherit; color: red; }")
    ).issues.filter((i) => i.rule === "font-shorthand-invalid")
    expect(issues.map((i) => i.section).sort()).toEqual([
      "the dark half",
      "the light half",
    ])
    expect(issues[0]?.fix).toContain(".wcell-ti")
  })

  it("accepts a keyword that is the whole value, and longhands", () => {
    for (const style of [
      "button { font: inherit; }",
      "button { font: inherit !important; }",
      "button { font:revert-layer }",
      "button { font-size: inherit; font-weight: 700; font-family: inherit; }",
      ".a { font: 700 14px/18px var(--font-sans); }",
      '.a { font: 400 13px/1 "Inherit Sans", sans-serif; }',
    ]) {
      expect(rulesOf(withStyle(style)), style).not.toContain(
        "font-shorthand-invalid"
      )
    }
  })

  it("blocks a shorthand with no font-family", () => {
    // `font-family` is required at the end of the shorthand; without it the
    // declaration is invalid and dropped just like the keyword case
    // (`.field-label { font: 500 13px/1.2; }`).
    for (const value of [
      "500 13px/1.2",
      "500 16px/1",
      "700 12px",
      "13px",
      // A spaced math function is one token: split into several, the size is
      // never the last one and the missing family goes unnoticed.
      "700 calc(1rem + 2px)/1.2",
      "500 clamp(13px, 2vw, 15px)",
      "700 clamp(1rem, 2vw, 1.5rem)",
      "16px/calc(1em + 4px)",
      // Something follows the size, but it cannot be a family name.
      "700 16px/1.2 50%",
      "700 16px 12px",
      "700 16px sans-serif 50%",
      // The shorthand's width slot takes keywords only (`condensed`); a
      // percentage there makes the browser drop the whole declaration.
      "700 50% 16px sans-serif",
    ]) {
      expect(
        rulesOf(withStyle(`.a { font: ${value}; }`), "block"),
        value
      ).toContain("font-shorthand-invalid")
    }
  })

  it("accepts a shorthand that ends in a family, a var(), or a system font", () => {
    for (const value of [
      "500 13px/1.2 sans-serif",
      "500 13px / 1.2 Pretendard, sans-serif",
      '700 15px "Wanted Sans"',
      "700 14px/18px var(--font-sans)",
      "var(--type-body)",
      "caption",
      "italic small-caps 700 1.2rem/1.5 serif",
      "700 calc(1rem + 2px) / 1.2 sans-serif",
      // An unquoted family may be several identifiers long.
      "500 14px Apple SD Gothic Neo, sans-serif",
      // CSS identifiers take non-ASCII too — an unquoted Korean family is valid.
      "500 14px 나눔고딕, sans-serif",
      "500 14px 맑은 고딕",
      // A comma inside a quoted family is part of the name, not a separator.
      '500 14px "Foo, Bar Sans", sans-serif',
      // An oblique angle is not the size.
      "oblique 10deg 16px Arial",
      "oblique -14deg 700 16px/1.2 serif",
      "oblique 40deg 700 16px sans-serif",
      "condensed 700 16px sans-serif",
      // CSS identifier escapes.
      String.raw`16px Gill\ Sans`,
      String.raw`16px \31 23Font, sans-serif`,
    ]) {
      expect(rulesOf(withStyle(`.a { font: ${value}; }`)), value).not.toContain(
        "font-shorthand-invalid"
      )
    }
  })

  it("blocks a keyword followed by a quoted family", () => {
    // Stripping quotes before the keyword-alone test would reduce this to a
    // bare `inherit` and pass it.
    expect(
      rulesOf(withStyle(`.a { font: inherit "Open Sans"; }`), "block")
    ).toContain("font-shorthand-invalid")
  })

  it("sees rules inside @layer, @scope and @starting-style", () => {
    for (const style of [
      "@layer components { .btn { font: 700 15px/1 inherit; } }",
      "@scope (.card) { .ti { font: 600 15px/1.4 inherit; } }",
      "@starting-style { .t { font: 500 13px/1 unset; } }",
    ]) {
      expect(rulesOf(withStyle(style), "block"), style).toContain(
        "font-shorthand-invalid"
      )
    }
  })

  it("sees the rule right after a statement at-rule", () => {
    // `@import …;` / `@layer a, b;` have no block. Glued onto the next rule's
    // selector, they would make the splitter skip that rule — a sheet that
    // opens with @imports would never have its first rule scanned.
    for (const style of [
      '@import url("https://example.com/x.css");\n.btn { font: 700 15px/1 inherit; }',
      "@layer reset, base;\n.btn { font: 700 15px/1 inherit; }",
    ]) {
      expect(rulesOf(withStyle(style), "block"), style).toContain(
        "font-shorthand-invalid"
      )
    }
  })

  it("scans inline style attributes too", () => {
    const body = (style: string) =>
      `<main class="hero"><img src="/logos/demo.png" alt="데모"><button style="${style}">확인</button></main>`
    const input = (style: string) =>
      makeInput({
        lightRaw: makeHtml({ theme: "light", body: body(style) }),
        darkRaw: makeHtml({ theme: "dark", body: body(style) }),
      })
    expect(
      rulesOf(input("color: red; font: 700 15px/1 inherit"), "block")
    ).toContain("font-shorthand-invalid")
    expect(
      rulesOf(input("font: 700 15px/1 var(--font-sans)"), "block")
    ).not.toContain("font-shorthand-invalid")
    // Comments inside an inline value are whitespace to the CSS parser.
    for (const style of [
      "font: 16px /* fallback */ Arial",
      "font:16px/**/Arial",
    ]) {
      expect(rulesOf(input(style), "block"), style).not.toContain(
        "font-shorthand-invalid"
      )
    }
    // A double-quoted attribute spells its quotes as entities; the browser
    // decodes them before CSS sees the value.
    expect(
      rulesOf(
        input("font: 700 15px &quot;Wanted Sans&quot;, sans-serif"),
        "block"
      )
    ).not.toContain("font-shorthand-invalid")
  })

  it("blocks the example the author prompt teaches the rule with", () => {
    // The prompt's example of the invalid form must be one the gate actually
    // blocks — a prompt example the gate passes would teach the wrong rule.
    const example = "font: 700 15px/1 inherit"
    expect(readRepoFile(PREVIEW_HTML_AUTHOR_AGENT)).toContain(example)
    expect(
      rulesOf(
        makeInput({ lightRaw: makeHtml({ style: `.a { ${example}; }` }) }),
        "block"
      )
    ).toContain("font-shorthand-invalid")
  })
})

// ── a closing brace with no block to close ───────────────────────────────────

// A browser does not skip a "}" that closes nothing. It reads it into the next
// rule's prelude, finds no selector there, and drops that rule with its block.
// A stray brace can sit bare in the page's sheet or with the dark scope in
// front of it in the dark sheet. Either takes an `@media (max-width: 720px)`
// block behind it, and the grids it collapses never collapse at any width.
describe("validatePreviewPair — stray closing brace", () => {
  const RULE = "stray-closing-brace"
  const MEDIA = "@media (max-width: 720px) { .b { color: blue; } }"

  function withStyle(style: string): PreviewValidationInput {
    return makeInput({
      lightRaw: makeHtml({ theme: "light", style }),
      darkRaw: makeHtml({ theme: "dark", style }),
    })
  }

  function strays(input: PreviewValidationInput) {
    return validatePreviewPair(input).issues.filter((i) => i.rule === RULE)
  }

  function strayIssue(input: PreviewValidationInput) {
    return defined(strays(input)[0], "the stray-brace finding")
  }

  function lineOf(html: string, needle: string): number {
    return html.slice(0, html.indexOf(needle)).split("\n").length
  }

  it.each([
    ["alone in front of an @media block", `.a { color: red; }\n}\n${MEDIA}`],
    [
      "with a scope written in front of it",
      `.a { color: red; }\n[data-theme="dark"] }\n${MEDIA}`,
    ],
    // jsdom's "Could not parse CSS stylesheet" is silent on this one: it keeps
    // `} .b` as a rule. A browser drops it all the same.
    ["in front of a plain rule", ".a { color: red; }\n}\n.b { color: blue; }"],
    ["as the first thing in the sheet", `}\n${MEDIA}`],
    ["closing an @media block a second time", `${MEDIA}\n}\n.a { gap: 0; }`],
    ["behind a statement at-rule", `@charset "utf-8";\n}\n.a { color: red; }`],
    // Read the way the rule walk reads it, the "}" would be cut off with the
    // statement behind it: the walk keeps only what follows the last ";".
    [
      "in front of a statement at-rule",
      ".a { color: red; }\n}\n@import url(x.css);\n.b { color: blue; }",
    ],
  ])("blocks a brace %s", (_name, style) => {
    const found = strays(withStyle(style))
    expect(found.map((i) => i.severity)).toEqual(["block", "block"])
  })

  // A browser reads the statement into the same prelude as the brace, and
  // drops it with the rule behind it.
  it("names a statement behind the brace with the block it takes", () => {
    const issue = strayIssue(
      withStyle(
        ".a { color: red; }\n}\n@import url(x.css);\n.b { color: blue; }"
      )
    )
    expect(issue.fix).toContain("after `.a`")
    expect(issue.fix).toContain("`@import url(x.css); .b`")
  })

  it("says where it is, what is in front of it and what the browser drops", () => {
    const html = makeHtml({
      style: `.a { color: red; }\n.fx-grad::after {\n  content: "";\n}\n}\n\n${MEDIA}`,
    })
    const issue = strayIssue(makeInput({ lightRaw: html }))
    expect(issue.section).toBe("the light half")
    expect(issue.fix).toContain(`line ${lineOf(html, "\n}\n\n@media") + 1}`)
    expect(issue.fix).toContain("<style> #1")
    expect(issue.fix).toContain("after `.fx-grad::after`")
    expect(issue.fix).toContain("`@media (max-width: 720px)`")
  })

  it("shows the scope written in front of the brace", () => {
    const issue = strayIssue(
      withStyle(`.a { color: red; }\n[data-theme="dark"] }\n${MEDIA}`)
    )
    expect(issue.fix).toContain('`[data-theme="dark"] }`')
  })

  // Nothing is dropped yet, so the finding must not say something was. It is
  // still refused: the next rule appended to the sheet would be the one lost.
  it("blocks a brace that ends the sheet, without naming a dropped block", () => {
    const issue = strayIssue(withStyle(".a { color: red; }\n}\n"))
    expect(issue.severity).toBe("block")
    expect(issue.fix).toContain("after `.a`")
    expect(issue.fix).toContain("ends the sheet")
    expect(issue.fix).not.toContain("{ … } with it")
    expect(issue.fix).not.toContain("read the block behind it")
  })

  // A statement behind the brace is read into the same prelude as the brace,
  // and a prelude the sheet ends on is dropped like one with a block. So it is
  // lost already, and the finding names it.
  it("names a statement between the brace and the end of the sheet", () => {
    const issue = strayIssue(withStyle(".a { color: red; }\n}\n@layer x;\n"))
    expect(issue.severity).toBe("block")
    expect(issue.fix).toContain("after `.a`")
    expect(issue.fix).toContain("takes `@layer x;` with it")
    expect(issue.fix).not.toContain("{ … } with it")
    expect(issue.fix).not.toContain("ends the sheet, so")
    expect(issue.fix).not.toContain("read the block behind it")
  })

  it("names a block with nothing written in front of it in words", () => {
    const issue = strayIssue(
      withStyle(".a { color: red; }\n}\n{ color: blue; }")
    )
    expect(issue.fix).toContain("takes the block behind it { … } with it")
    expect(issue.fix).not.toContain("``")
  })

  it("reads a comment behind the last brace as nothing written", () => {
    const issue = strayIssue(withStyle(".a { color: red; }\n}\n/* end */\n"))
    expect(issue.fix).toContain("ends the sheet, so")
  })

  it("names every place, each by its own line", () => {
    const html = makeHtml({
      style: `.a { color: red; }\n}\n${MEDIA}\n.c { gap: 0; }\n}\n.d { gap: 0; }`,
    })
    const issue = strayIssue(makeInput({ lightRaw: html }))
    expect(issue.fix).toContain("2 closing brace(s)")
    expect(issue.fix).toContain(`line ${lineOf(html, "\n}\n@media") + 1}`)
    expect(issue.fix).toContain(`line ${lineOf(html, "\n}\n.d") + 1}`)
    expect(issue.fix).toContain("after `.c`")
  })

  // A browser reads braces with no block between them into one prelude, and
  // drops one block for all of them. So they are one place: where the first
  // one is, and what is behind the last.
  describe("braces with no block between them", () => {
    const places = (fix: string): number => fix.split("(<style> #").length - 1

    it("are one place at the top of the sheet", () => {
      const html = makeHtml({
        style: "}\n}\n.a { color: red; }\n.b { color: blue; }",
      })
      const issue = strayIssue(makeInput({ lightRaw: html }))
      const first = lineOf(html, "}\n}\n.a")
      expect(issue.fix).toContain("2 closing brace(s)")
      expect(places(issue.fix)).toBe(1)
      expect(issue.fix).toContain(
        `lines ${first}, ${first + 1} (<style> #1), at the top of the sheet: ` +
          "`} }` takes `.a` { … } with it"
      )
    })

    it("are placed after the block closed in front of the first", () => {
      const issue = strayIssue(
        withStyle(".z { color: red; }\n}\n}\n.a { color: red; }")
      )
      expect(places(issue.fix)).toBe(1)
      expect(issue.fix).toContain("after `.z`: `} }` takes `.a` { … } with it")
      expect(issue.fix).not.toContain("at the top of the sheet")
    })

    it("are quoted with what is written between them", () => {
      const issue = strayIssue(
        withStyle(".z { color: red; }\n}\n@layer x;\n}\n.a { color: red; }")
      )
      expect(issue.fix).toContain("2 closing brace(s)")
      expect(places(issue.fix)).toBe(1)
      expect(issue.fix).toContain("`} @layer x; }` takes `.a` { … } with it")
    })

    it("end the sheet together", () => {
      const issue = strayIssue(withStyle(".z { color: red; }\n}\n}\n"))
      expect(issue.fix).toContain("2 closing brace(s)")
      expect(places(issue.fix)).toBe(1)
      expect(issue.fix).toContain("`} }` ends the sheet, so")
    })

    it("are given one line when they share it", () => {
      const html = makeHtml({
        style: ".z { color: red; }\n} }\n.a { color: red; }",
      })
      const issue = strayIssue(makeInput({ lightRaw: html }))
      expect(issue.fix).toContain("2 closing brace(s)")
      expect(issue.fix).toContain(
        `line ${lineOf(html, "\n} }\n.a") + 1} (<style> #1), after \`.z\`: \`} }\``
      )
    })

    // The pair sits behind the places named, where a count of places would
    // come out short.
    it("are counted by the brace, behind the places named too", () => {
      const issue = strayIssue(
        withStyle(
          "}\n.a { gap: 0; }\n}\n.b { gap: 0; }\n}\n.c { gap: 0; }\n}\n.d { gap: 0; }\n}\n}\n.e { gap: 0; }"
        )
      )
      expect(issue.fix).toContain("6 closing brace(s)")
      expect(places(issue.fix)).toBe(3)
      expect(issue.fix).toContain("; and 3 more of them.")
    })

    // The statement is a rule of its own, and a browser keeps it.
    it("leave out a statement in front of the first", () => {
      const issue = strayIssue(
        withStyle("@layer x;\n}\n}\n.a { color: red; }\n.b { color: blue; }")
      )
      expect(places(issue.fix)).toBe(1)
      expect(issue.fix).toContain("`} }` takes `.a` { … } with it")
      expect(issue.fix).not.toContain("@layer")
    })

    it("are a place in each sheet when a sheet ends between them", () => {
      const html = makeHtml({
        extraHead: "<style>.a { color: red; }\n}</style>",
        style: "}\n.b { color: blue; }",
      })
      const issue = strayIssue(makeInput({ lightRaw: html }))
      expect(issue.fix).toContain("2 closing brace(s)")
      expect(places(issue.fix)).toBe(2)
      expect(issue.fix).toContain(
        "(<style> #1), after `.a`: `}` ends the sheet"
      )
      expect(issue.fix).toContain(
        "(<style> #2), at the top of the sheet: `}` takes `.b` { … } with it"
      )
    })

    it("are each to be deleted", () => {
      const issue = strayIssue(withStyle("}\n}\n.a { color: red; }"))
      expect(issue.fix).toContain("Delete each brace")
    })
  })

  it.each([
    ["a brace in a string", '.a::after { content: "}"; }'],
    ["a brace in a single-quoted string", ".a::after { content: '}'; }"],
    ["a brace in a comment", ".a { color: red; } /* } */ .b { gap: 0; }"],
    ["a comment that closes a block's worth", "/* .a { */ .b { gap: 0; }"],
    // A browser reads a comment that is never closed to the end of the sheet.
    ["a brace in a comment that is never closed", ".a { gap: 0; }\n/* } .b"],
    // A comment opener that only spells characters opens no comment. Taken
    // for one, it would run to the closer of the real comment behind it and
    // take the "}" of its own rule along, leaving `.b`'s without a block.
    [
      "a comment opener in a string, with a comment behind it",
      '.a::before { content: "/*"; } .b { gap: 0; } /* c */ .d { gap: 0; }',
    ],
    [
      "a comment opener in an unquoted url",
      ".a { background: url(a/*b.png); } .b { gap: 0; } /* c */",
    ],
    ["an escaped brace in a selector", ".btn\\}x { gap: 0; }"],
    ["a brace in an attribute value", '.btn[title="}"] { gap: 0; }'],
    ["a brace in an unquoted url", ".a { background: url(a}b.png); }"],
    [
      "nested conditional blocks",
      "@media (min-width: 1px) { @supports (gap: 0) { .a { gap: 0; } } }",
    ],
    ["a nested rule", ".a { color: red; .b & { color: blue; } }"],
    [
      "keyframes",
      "@keyframes spin { from { rotate: 0deg; } to { rotate: 1turn; } }",
    ],
    ["a minified sheet", `.a{color:red}@media (max-width:720px){.b{gap:0}}`],
    ["an empty sheet", ""],
  ])("is quiet for %s", (_name, style) => {
    expect(strays(withStyle(style))).toEqual([])
  })

  // The other side of the same reading: a comment opener in a string must not
  // hide the brace behind it — to the next comment closer, or to the end of
  // the sheet when there is none.
  it.each([
    ["and nothing closes it", ""],
    ["and a comment follows", "\n/* c */"],
  ])(
    "still finds a brace behind a comment opener in a string %s",
    (_name, tail) => {
      const html = makeHtml({
        style: `.a::before {\n  content: "/*";\n}\n}\n.b { color: blue; }${tail}`,
      })
      const issue = strayIssue(makeInput({ lightRaw: html }))
      expect(issue.severity).toBe("block")
      expect(issue.fix).toContain(`line ${lineOf(html, "\n}\n.b") + 1}`)
      expect(issue.fix).toContain("after `.a::before`")
      expect(issue.fix).toContain("takes `.b`")
    }
  )

  it("counts lines through a comment, closed or not", () => {
    const html = makeHtml({
      style: `/* one\n   two } */\n.a { color: red; }\n}\n.b { color: blue; }\n/* } never\n closed`,
    })
    const issue = strayIssue(makeInput({ lightRaw: html }))
    expect(issue.fix).toContain("1 closing brace(s)")
    expect(issue.fix).toContain(`line ${lineOf(html, "\n}\n.b") + 1}`)
  })

  // The sheets of a document are separate stylesheets to a browser: a block
  // left open in one is closed at its end, and a "}" in the next closes
  // nothing. Read as one text, the two would balance.
  it("reads each sheet on its own", () => {
    const html = makeHtml({
      extraHead: "<style>.a { color: red;</style>",
      style: `}\n.b { color: blue; }`,
    })
    const issue = strayIssue(makeInput({ lightRaw: html }))
    expect(issue.fix).toContain("<style> #2")
    expect(issue.fix).toContain("1 closing brace(s)")
  })

  // An end tag is one with a space, a line break, a slash or an attribute
  // behind its name too. Read as text of the sheet, it runs two sheets into
  // one, and a block left open in the first pairs with the brace in the second.
  it.each([
    ["a space", "</style >"],
    ["a line break", "</style\n>"],
    ["a slash", "</style/>"],
    ["an attribute", '</style data-x="1">'],
  ])("ends a sheet at an end tag written with %s", (_name, endTag) => {
    const html = makeHtml({
      extraHead: `<style>.a { color: red;${endTag}`,
      style: `}\n${MEDIA}`,
    })
    const issue = strayIssue(makeInput({ lightRaw: html }))
    expect(issue.fix).toContain("1 closing brace(s)")
    expect(issue.fix).toContain("<style> #2")
    expect(issue.fix).toContain("at the top of the sheet")
  })

  // `</stylex>` is no end tag of a `<style>`: the sheet goes on behind it.
  // Cut at `</stylex>`, the first sheet would end in front of the brace and
  // nothing would be found.
  it("does not end a sheet at a longer tag name", () => {
    const html = makeHtml({
      extraHead: "<style>.a { color: red; } </stylex> }</style>",
      style: ".b { color: blue; }",
    })
    const issue = strayIssue(makeInput({ lightRaw: html }))
    expect(issue.fix).toContain("1 closing brace(s)")
    expect(issue.fix).toContain("<style> #1")
    expect(issue.fix).toContain("after `.a`")
  })

  it("does not end a sheet at a tag closed by a space that is not HTML's", () => {
    const NBSP = String.fromCharCode(0xa0)
    const html = makeHtml({
      extraHead: `<style>.a { color: red; } </style${NBSP}> }</style>`,
      style: ".b { color: blue; }",
    })
    const issue = strayIssue(makeInput({ lightRaw: html }))
    expect(issue.fix).toContain("1 closing brace(s)")
    expect(issue.fix).toContain("<style> #1")
    expect(issue.fix).toContain("after `.a`")
  })

  // A start tag is `<style` with its name ended: `<style-guide>` and `<styles>`
  // open no sheet. Read as one, each would hand the markup behind it over as
  // CSS, up to the end of the real sheet, and the "}" in the paragraph would
  // be a brace with no block to close.
  it.each([
    ["a custom element", "<style-guide>{ }</style-guide><p>}</p>"],
    ["a longer name", "<styles>{ }</styles><p>}</p>"],
  ])("does not open a sheet at %s", (_name, markup) => {
    const html = makeHtml({ extraHead: markup })
    expect(strays(makeInput({ lightRaw: html }))).toEqual([])
  })

  it.each([
    ["a slash", "<style/>"],
    ["a tab", "<style\t>"],
    ["a line break", "<style\n>"],
    ["an attribute", '<style media="all">'],
    ["capitals", "<STYLE>"],
  ])("opens a sheet at a start tag written with %s", (_name, startTag) => {
    const html = makeHtml({
      extraHead: `${startTag}.a { color: red; } }</style>`,
      style: ".b { color: blue; }",
    })
    const issue = strayIssue(makeInput({ lightRaw: html }))
    expect(issue.fix).toContain("1 closing brace(s)")
    expect(issue.fix).toContain("<style> #1")
    expect(issue.fix).toContain("after `.a`")
  })

  // A known miss, pinned so that a change to how the sheets are cut meets it.
  // A browser reads no `<style>` tag in any of these, and drops the @media
  // block behind the brace. Here the sheet is cut from that
  // `<style>` to the end tag of the real one, the "{" left open in front pairs
  // with the brace, and nothing is found (`styleSheets` says why).
  it.each([
    ["an HTML comment", "<!-- <style>.x { -->"],
    ["a script's string", "<script>const t = '<style>.x {'</script>"],
    ["a <textarea>", "<textarea><style>.x {</textarea>"],
    ["a <title>", "<title><style>.x {</title>"],
    ["an attribute's value", '<meta name="x" content="<style>.x {">'],
  ])(
    "misses a brace behind a <style> with no end tag in %s",
    (_name, hidden) => {
      const style = `.a { color: red; }\n}\n${MEDIA}`
      expect(strays(withStyle(style))).toHaveLength(2)
      const behind = (theme: "light" | "dark"): string =>
        makeHtml({ theme, style, extraHead: hidden })
      expect(
        strays(
          makeInput({ lightRaw: behind("light"), darkRaw: behind("dark") })
        )
      ).toEqual([])
    }
  )

  // The open "{" is what hides it: the same `<style>` with none is cut the same
  // way, and the brace is found.
  it("finds the brace behind such a <style> that leaves no block open", () => {
    const style = `.a { color: red; }\n}\n${MEDIA}`
    const behind = (theme: "light" | "dark"): string =>
      makeHtml({ theme, style, extraHead: "<!-- <style>.x -->" })
    expect(
      strays(makeInput({ lightRaw: behind("light"), darkRaw: behind("dark") }))
    ).toHaveLength(2)
  })

  // The merged layout, read the way the shipping gate reads it. The halves are
  // reconstructions: the dark one holds the dark sheet alone, with its scope
  // taken off. The finding is about the file the author wrote, so it is given
  // once, for that file, with the sheet counted as the file has it.
  it("reports a merged file once, by the sheet as the file has it", () => {
    const html = makeHtml({
      extraHead: `<style>:root { --bg: white; }\n.a { color: red; }</style>`,
      style: `[data-theme="dark"] { --bg: black; }\n[data-theme="dark"] .a { color: pink; }\n[data-theme="dark"] }\n${MEDIA}`,
    })
    const halves = splitMergedPreview(html, Buffer.byteLength(html))
    const found = strays(
      makeInput({
        lightRaw: halves.light,
        darkRaw: halves.dark,
        served: halves.served,
        variantAnchors: halves.variantAnchors,
        unringedInputs: halves.unringedInputs,
      })
    )
    expect(found).toHaveLength(1)
    expect(found[0]?.section).toBe("preview.html")
    expect(found[0]?.fix).toContain("<style> #2")
    expect(found[0]?.fix).toContain(
      `line ${lineOf(html, '\n[data-theme="dark"] }') + 1}`
    )
    expect(found[0]?.fix).toContain('after `[data-theme="dark"] .a`')
    expect(found[0]?.fix).toContain('`[data-theme="dark"] }`')
  })

  it("blocks the example the author prompt teaches the rule with", () => {
    // As for the font shorthand: an example in the prompt that the gate lets
    // through would teach a rule the gate does not hold.
    const example = '[data-theme="dark"] }'
    expect(readRepoFile(PREVIEW_HTML_AUTHOR_AGENT)).toContain(example)
    expect(
      rulesOf(withStyle(`.a { color: red; }\n${example}\n${MEDIA}`), "block")
    ).toContain(RULE)
  })
})

// ── focusable controls inside role="img" ─────────────────────────────────────

// A `role="img"` mockup is flattened to one picture for assistive tech, but a
// real control inside it still takes Tab focus — a focus stop with nothing to
// announce.
describe("validatePreviewPair — focusable control inside role=img", () => {
  function withBody(inner: string): PreviewValidationInput {
    const body = `<main class="hero"><img src="/logos/demo.png" alt="데모">${inner}</main>`
    return makeInput({
      lightRaw: makeHtml({ theme: "light", body }),
      darkRaw: makeHtml({ theme: "dark", body }),
    })
  }

  it("reads role as a token list when finding the image", () => {
    // ARIA `role` is a fallback list: the first recognised token wins.
    for (const role of [
      " img ",
      "graphics-unknown img",
      "IMG",
      "image",
      "image img",
    ]) {
      expect(
        rulesOf(
          withBody(`<div role="${role}"><button>+</button></div>`),
          "warn"
        ),
        role
      ).toContain("focusable-in-img")
    }
    expect(
      rulesOf(
        withBody('<div role="group img"><button>+</button></div>'),
        "warn"
      )
    ).not.toContain("focusable-in-img")
  })

  it("warns on a button inside a role=img mockup", () => {
    expect(
      rulesOf(
        withBody(
          '<div class="map" role="img" aria-label="지도"><div class="zoom"><button aria-label="확대">+</button></div></div>'
        ),
        "warn"
      )
    ).toContain("focusable-in-img")
  })

  it("warns on every element that takes a Tab stop", () => {
    for (const control of [
      '<a href="#">설정</a>',
      "<input>",
      "<select><option>1</option></select>",
      "<textarea></textarea>",
      '<span tabindex="0">칩</span>',
      '<span role="switch" aria-checked="true" tabindex="0"></span>',
      // `disabled` only disables form controls; a link ignores it.
      '<a href="#" disabled>설정</a>',
      // An editable region joins the Tab order with no tabindex at all.
      "<div contenteditable>메시지 입력</div>",
      '<div contenteditable="plaintext-only"></div>',
      // Natively focusable beyond form controls.
      "<details><summary>더보기</summary>본문</details>",
      '<iframe src="about:blank" title="지도"></iframe>',
      '<video controls src="a.mp4"></video>',
      '<audio controls src="a.mp3"></audio>',
      // An SVG link, in either spelling.
      '<svg><a href="#"><rect width="4" height="4"></rect></a></svg>',
      '<svg><a xlink:href="#"><rect width="4" height="4"></rect></a></svg>',
    ]) {
      expect(
        rulesOf(
          withBody(`<div role="img" aria-label="목업">${control}</div>`),
          "warn"
        ),
        control
      ).toContain("focusable-in-img")
    }
  })

  it("leaves inert mockup markup and controls outside the image alone", () => {
    for (const inner of [
      '<div role="img" aria-label="목업"><span aria-hidden="true">+</span><a>링크 아님</a><span tabindex="-1">x</span></div>',
      '<div role="img" aria-label="목업"></div><button>확대</button>',
      // Not in the Tab order: a negative tabindex removes even a native
      // control, an empty one is invalid and ignored, and disabled controls
      // and hidden inputs never take focus.
      '<div role="img" aria-label="목업"><button tabindex="-1">+</button></div>',
      '<div role="img" aria-label="목업"><span tabindex>칩</span><span tabindex="">칩</span></div>',
      '<div role="img" aria-label="목업"><button disabled>+</button><input type="hidden" value="1"></div>',
      '<div role="img" aria-label="목업"><button disabled tabindex="0">+</button></div>',
      '<div role="img" aria-label="목업"><input type="hidden" tabindex="0"></div>',
      // A widget role alone does not enter the Tab order, and inside role=img
      // it is flattened away with the rest of the picture.
      '<div role="img" aria-label="목업"><span role="switch" aria-checked="true"></span></div>',
      '<div role="img" aria-label="목업"><div contenteditable="false">x</div></div>',
      // An invalid value falls to the inherit state, not to editable.
      '<div role="img" aria-label="목업"><div contenteditable="banana">x</div></div>',
      // Media without controls, and a summary outside <details>, take no stop.
      '<div role="img" aria-label="목업"><video src="a.mp4"></video><summary>x</summary></div>',
      // Not rendered or not interactive at all: `hidden` and `inert` take the
      // element and its whole subtree out of the Tab order.
      '<div role="img" aria-label="목업"><button hidden>+</button><div inert><a href="#">x</a></div></div>',
    ]) {
      expect(rulesOf(withBody(inner), "warn"), inner).not.toContain(
        "focusable-in-img"
      )
    }
  })
})

// ── markup and CSS edge cases ────────────────────────────────────────────────

describe("validatePreviewPair — markup and CSS edge cases", () => {
  it("accepts single-quoted attributes in structural checks", () => {
    const single = (theme: "light" | "dark") =>
      [
        "<!doctype html>",
        `<html lang='ko' data-theme='${theme}'>`,
        "<head><meta charset='utf-8'>",
        "<link rel='stylesheet' href='/preview/_runtime/tokens.css'>",
        "<script src='/preview/_runtime/iframe.js' defer></script>",
        `<style>:root { --surface: ${
          theme === "dark" ? "oklch(0.22 0.01 250)" : "oklch(0.98 0.005 250)"
        }; }</style>`,
        "</head>",
        // Single-quoted here too — this is the suite's only single-quote fixture,
        // so it is also what covers the disclosure regexes' `["']` handling.
        "<body><div class='catalog-disclaimer' role='note'>이 카탈로그는 어떤 브랜드와도 제휴·후원 관계가 없습니다. 표시된 정보는 레이아웃 시연용 더미 데이터입니다.</div><main><img src='/logos/demo.png' alt=''><h1>데모</h1></main></body>",
        "</html>",
      ].join("\n")
    const input = makeInput({
      lightRaw: single("light"),
      darkRaw: single("dark"),
      expectedLogoSrc: "/logos/demo.png",
    })
    expect(blocksOutsideStandard(input)).toEqual([])
  })

  it("keeps CSS rule attribution sane when a declaration embeds a brace in a string", () => {
    // Without string-aware depth tracking, `content: "{"` swallows the whole
    // @media block into the .badge rule, losing the collapse redeclaration
    // and firing a false no-mobile-collapse on a properly-collapsed file.
    const input = makeInput({
      lightRaw: makeHtml({
        style:
          '.cols { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); } .badge::before { content: "{"; } @media (max-width: 720px) { .cols { grid-template-columns: minmax(0, 1fr); } }',
      }),
    })
    expect(rulesOf(input, "warn")).not.toContain("no-mobile-collapse")
  })

  it("counts tracks across mixed repeat() and standalone track values", () => {
    const input = makeInput({
      lightRaw: makeHtml({
        style:
          ".mix { display: grid; grid-template-columns: repeat(1, minmax(0, 1fr)) minmax(0, 1fr); }",
      }),
    })
    expect(rulesOf(input, "warn")).toContain("no-mobile-collapse")
  })

  it("scopes color hygiene to CSS surfaces, not display text", () => {
    // Hero copy and stat cards legitimately *display* the brand hex as text —
    // only CSS-bearing surfaces (style blocks, style/fill/stroke attributes)
    // are hygiene targets.
    const textOnly = makeInput({
      lightRaw: makeHtml({
        body: '<main><img src="/logos/demo.png" alt=""><p>Primary #6157ea</p></main>',
      }),
    })
    expect(rulesOf(textOnly, "warn")).not.toContain("hex-colors-present")

    const attrColor = makeInput({
      lightRaw: makeHtml({
        body: '<main><img src="/logos/demo.png" alt=""><i style="color:#6157ea">x</i></main>',
      }),
    })
    expect(rulesOf(attrColor, "warn")).toContain("hex-colors-present")
  })

  it("does not let data-* attributes satisfy attribute checks (hyphen boundary)", () => {
    // `\bsrc=` also matches `data-src=` (a hyphen is a non-word character), so
    // a lazy-load attribute must not satisfy the hero-logo block…
    const lazyOnly = makeInput({
      expectedLogoSrc: "/logos/demo.png",
      lightRaw: makeHtml({
        body: '<main><img data-src="/logos/demo.png" alt=""><h1>데모</h1></main>',
      }),
      darkRaw: makeHtml({
        theme: "dark",
        body: '<main><img data-src="/logos/demo.png" alt=""><h1>데모</h1></main>',
      }),
    })
    expect(rulesOf(lazyOnly, "block")).toContain("hero-logo-missing")

    // …and a data-style attribute is not a CSS surface.
    const dataStyle = makeInput({
      lightRaw: makeHtml({
        body: '<main><img src="/logos/demo.png" alt=""><i data-style="color:#6157ea">x</i></main>',
      }),
    })
    expect(rulesOf(dataStyle, "warn")).not.toContain("hex-colors-present")
  })

  it("captures the full style attribute across nested quotes", () => {
    // `[^"']*` stops at the inner quote of url('…'), letting everything after
    // it (the chromatic hex) escape the CSS-surface scan.
    const nestedQuotes = makeInput({
      lightRaw: makeHtml({
        body: '<main><img src="/logos/demo.png" alt=""><i style="background-image: url(\'/foo.png\'); color: #6157ea;">x</i></main>',
      }),
    })
    expect(rulesOf(nestedQuotes, "warn")).toContain("hex-colors-present")
  })

  it("flags styles identical after comment/whitespace normalization", () => {
    const base = ":root { --primary: oklch(0.62 0.18 250); }"
    const input = makeInput({
      lightRaw: makeHtml({ style: `${base} /* light */` }),
      darkRaw: makeHtml({ theme: "dark", style: `${base}  /* dark */` }),
    })
    expect(rulesOf(input, "warn")).toContain("identical-style-blocks")
  })
})

// ── metrics ──────────────────────────────────────────────────────────────────

describe("validatePreviewPair — OKLCH coverage metrics", () => {
  it("reports per-file coverage of design.md color values without raising issues", () => {
    const input = makeInput({
      lightRaw: makeHtml({
        style:
          ":root { --primary: oklch(0.62 0.18 250); --other: oklch(0.5 0.1 30); }",
      }),
      darkRaw: makeHtml({
        theme: "dark",
        style: ":root { --primary: oklch(0.3 0.1 250); }",
      }),
    })
    const result = validatePreviewPair(input)
    expect(result.metrics.light).toEqual({ matched: 1, total: 2 })
    expect(result.metrics.dark).toEqual({ matched: 0, total: 2 })
    const coverageRules = result.issues.filter((i) =>
      i.rule.includes("coverage")
    )
    expect(coverageRules).toEqual([])
  })

  // A role row resolves to a palette value it shares, so counting it would
  // grow the total by the size of the role layer and count one painted value
  // once per role pointing at it — the metric is about the palette.
  it("counts the palette only — role reference rows leave the metric as it was", () => {
    const withRoles = makeDesignMd().replace(
      "  surface: oklch(0.98 0.005 250)",
      [
        "  surface: oklch(0.98 0.005 250)",
        '  bg-brand: "{colors.primary}"',
        '  fg-brand: "{colors.primary}"',
        '  bg-canvas: "{colors.surface}"',
      ].join("\n")
    )
    const lightRaw = makeHtml({
      style: ":root { --primary: oklch(0.62 0.18 250); }",
    })
    const plain = validatePreviewPair(makeInput({ lightRaw }))
    const roles = validatePreviewPair(
      makeInput({ lightRaw, designMdRaw: withRoles })
    )
    expect(plain.metrics.light).toEqual({ matched: 1, total: 2 })
    expect(roles.metrics).toEqual(plain.metrics)
  })
})

// ── variables nothing reads ──────────────────────────────────────────────────

describe("validatePreviewPair — variables nothing reads", () => {
  const RULE = "unused-custom-property"
  const readSheet = (path: string): string | undefined =>
    ({
      "/preview/_runtime/tokens.css":
        ":root { --background: white; } body { background: var(--background); }",
      "/preview/_runtime/frame.css": ".pv-page { color: var(--pv-ink); }",
    })[path]

  function judge(css: string, body?: string, darkCss = "") {
    const merged = makeHtml({ style: css, body }).replace(
      "</head>",
      `<style>[data-theme="dark"] { ${darkCss} }</style></head>`
    )
    const halves = splitMergedPreview(merged, Buffer.byteLength(merged))
    return validatePreviewPair({
      ...makeInput({ readSheet }),
      lightRaw: halves.light,
      darkRaw: halves.dark,
      served: halves.served,
    })
  }
  const found = (...args: Parameters<typeof judge>) =>
    judge(...args).issues.filter((i) => i.rule === RULE)

  it("warns once per file, naming every variable no style reads", () => {
    const issues = found(
      ":root { --a: red; --b: 4px; --c: 8px; } .hero { color: var(--a); }",
      undefined,
      "--b: 6px;"
    )
    expect(issues).toHaveLength(1)
    expect(issues[0]).toMatchObject({ severity: "warn" })
    expect(issues[0]?.fix).toContain("`--b`, `--c`")
    expect(issues[0]?.fix).not.toContain("`--a`")
  })

  it.each([
    ["a shared sheet reads it", ":root { --background: red; --pv-ink: red; }"],
    [
      "the value of a property in use reads it",
      ":root { --a: red; --b: var(--a); } .hero { color: var(--b); }",
    ],
    [
      "a fallback reads it",
      ":root { --a: red; } .hero { color: var(--b, var( --a )); }",
    ],
    [
      "a keyframe reads it",
      ":root { --a: 0; } @keyframes k { to { opacity: var(--a); } }",
    ],
    [
      "a style query reads it",
      ":root { --a: 1; } @container style(--a: 1) { .hero { color: red; } }",
    ],
    [
      "a style query of several conditions reads it",
      ":root { --a: 1; --b: 2; } @container style((--a: 1) and (--b: 2)) { .hero { color: red; } }",
    ],
    [
      "a declaration behind a string holding a brace reads it",
      ':root { --q: "}"; --a: red; } .hero { content: var(--q); color: var(--a); }',
    ],
  ])("says nothing when %s", (_, css) => {
    expect(found(css)).toEqual([])
  })

  it("says nothing when an attribute of the markup reads it", () => {
    const body =
      '<main class="hero" style="gap: var(--a)"><svg fill="var(--b)"></svg></main>'
    expect(found(":root { --a: 4px; --b: red; }", body)).toEqual([])
  })

  it("says nothing when only the dark sheet reads it", () => {
    const dark = "--b: blue; background: var(--b);"
    expect(found(":root { --b: red; }", undefined, dark)).toEqual([])
  })

  it("names a token that only an unread alias points at", () => {
    const issues = found(":root { --a: red; --b: var(--a); }")
    expect(issues[0]?.fix).toContain("`--a`, `--b`")
  })

  it("does not take a read inside a comment for one", () => {
    expect(
      found(":root { --a: red; } /* .hero { color: var(--a); } */")
    ).toHaveLength(1)
  })

  it("leaves a colour that is only declared out of the coverage metric", () => {
    const unread = ":root { --primary: oklch(0.62 0.18 250); }"
    const use = " .hero { color: var(--primary); }"
    const dark = "--primary: oklch(0.98 0.005 250);"
    const covered = (css: string) => {
      const { light, dark: inDark } = judge(css, undefined, dark).metrics
      return [light.matched, inDark.matched]
    }
    expect(covered(unread)).toEqual([0, 0])
    expect(covered("/* oklch(0.62 0.18 250) */")).toEqual([0, 0])
    expect(covered(unread + use)).toEqual([1, 1])
  })

  it("judges nothing when the shared sheets cannot be read", () => {
    const html = makeHtml({ style: ":root { --a: red; }" })
    for (const sheet of [undefined, () => undefined])
      expect(
        rulesOf(makeInput({ lightRaw: html, readSheet: sheet }))
      ).not.toContain(RULE)
  })
})

// ── 루브릭 조항 기계화 ────────────────────────────────────────────────────────

function makeScaleDesignMd(count: number): string {
  const rows = Array.from({ length: count }, (_, i) => [
    `  scale${i + 1}:`,
    `    fontSize: 1${i}px`,
    "    lineHeight: 1.5",
  ]).flat()
  return [
    "---",
    "name: 데모",
    "slug: demo",
    "category: finance",
    'last_updated: "2026-07-03"',
    "lang: ko",
    "logo: https://getdesign.kr/logos/demo.png",
    "colors:",
    "  primary: oklch(0.62 0.18 250)",
    "typography:",
    ...rows,
    "---",
    "",
    "# 데모",
    "",
    "## Colors",
    "",
    "## Typography",
    "",
    "## Components",
    "",
    "버튼과 카드가 있다.",
  ].join("\n")
}

describe("validatePreviewPair — type-scale-showcase", () => {
  function labelRows(n: number): string {
    return Array.from(
      { length: n },
      (_, i) => `<div class="row"><span>scale${i + 1}</span><p>본문</p></div>`
    ).join("")
  }

  it("blocks when the scale is enumerated (8 of 8 names)", () => {
    const body = `<main>${labelRows(8)}</main>`
    const input = makeInput({
      lightRaw: makeHtml({ body }),
      darkRaw: makeHtml({ theme: "dark", body }),
      designMdRaw: makeScaleDesignMd(8),
    })
    expect(rulesOf(input, "block")).toContain("type-scale-showcase")
  })

  it("allows a handful named in component context (6 of 22 names)", () => {
    // Mirrors the real catalog case this threshold was calibrated on: naming a
    // few scales where a component uses them is exactly what the rubric wants.
    const body = `<main>${labelRows(6)}</main>`
    const input = makeInput({
      lightRaw: makeHtml({ body }),
      darkRaw: makeHtml({ theme: "dark", body }),
      designMdRaw: makeScaleDesignMd(22),
    })
    expect(rulesOf(input, "block")).not.toContain("type-scale-showcase")
  })

  it("allows a small scale below the floor even at 100% (4 of 4 names)", () => {
    // The floor keeps a 4-token system from tripping on incidental mentions.
    const body = `<main>${labelRows(4)}</main>`
    const input = makeInput({
      lightRaw: makeHtml({ body }),
      darkRaw: makeHtml({ theme: "dark", body }),
      designMdRaw: makeScaleDesignMd(4),
    })
    expect(rulesOf(input, "block")).not.toContain("type-scale-showcase")
  })

  it("blocks a small scale that is fully enumerated at the floor (7 of 7)", () => {
    // Absolute-count thresholds miss this shape; the ratio catches it.
    const body = `<main>${labelRows(7)}</main>`
    const input = makeInput({
      lightRaw: makeHtml({ body }),
      darkRaw: makeHtml({ theme: "dark", body }),
      designMdRaw: makeScaleDesignMd(7),
    })
    expect(rulesOf(input, "block")).toContain("type-scale-showcase")
  })

  it("does not count a token name that only appears inside a longer word (`scale1` in `scale10`) or in an attribute", () => {
    const body =
      "<main>" +
      Array.from(
        { length: 8 },
        (_, i) => `<div data-token="scale${i + 1}">scale1${i}</div>`
      ).join("") +
      "</main>"
    const input = makeInput({
      lightRaw: makeHtml({ body }),
      darkRaw: makeHtml({ theme: "dark", body }),
      designMdRaw: makeScaleDesignMd(8),
    })
    expect(rulesOf(input, "block")).not.toContain("type-scale-showcase")
  })

  it("counts a name a Korean particle is attached to", () => {
    // Previews in this catalog are Korean prose, where `title1은 60px` is the
    // natural phrasing — not `title1 은`. Without Hangul in the trailing
    // boundary the rule goes blind to its own subject language, and a full
    // enumeration escapes on a particle.
    const body =
      "<main>" +
      Array.from(
        { length: 8 },
        (_, i) => `<p>scale${i + 1}은 본문에 쓰는 단계다.</p>`
      ).join("") +
      "</main>"
    const input = makeInput({
      lightRaw: makeHtml({ body }),
      darkRaw: makeHtml({ theme: "dark", body }),
      designMdRaw: makeScaleDesignMd(8),
    })
    expect(rulesOf(input, "block")).toContain("type-scale-showcase")
  })
})

describe("validatePreviewPair — swatch-catalog", () => {
  function fills(n: number, themeOnly?: "light" | "dark"): string {
    const attr = themeOnly ? ` data-theme-only="${themeOnly}"` : ""
    return Array.from(
      { length: n },
      (_, i) =>
        `<div class="sw"${attr}><div class="chip" style="background:oklch(0.6 0.1 ${i})"></div></div>`
    ).join("\n")
  }

  it("counts fills painted on void elements", () => {
    // A void element has no closing tag, so the paired-tag pattern never sees
    // it. Left unhandled that is a trivial bypass of the whole gate.
    const body = Array.from(
      { length: 24 },
      (_, i) => `<hr class="sw" style="background:oklch(0.6 0.1 ${i})">`
    ).join("\n")
    const input = makeInput({
      lightRaw: makeHtml({ body: `<main>${body}</main>` }),
      darkRaw: makeHtml({ theme: "dark", body: `<main>${body}</main>` }),
    })
    expect(rulesOf(input, "block")).toContain("swatch-catalog")
  })

  it("blocks at 24 or more fill-only elements", () => {
    const body = `<main>${fills(24)}</main>`
    const input = makeInput({
      lightRaw: makeHtml({ body }),
      darkRaw: makeHtml({ theme: "dark", body }),
    })
    expect(rulesOf(input, "block")).toContain("swatch-catalog")
  })

  it("allows 23", () => {
    const body = `<main>${fills(23)}</main>`
    const input = makeInput({
      lightRaw: makeHtml({ body }),
      darkRaw: makeHtml({ theme: "dark", body }),
    })
    expect(rulesOf(input, "block")).not.toContain("swatch-catalog")
  })

  it("does not count an element that has text of its own", () => {
    const labelled = Array.from(
      { length: 30 },
      (_, i) =>
        `<div class="sw" style="background:oklch(0.6 0.1 ${i})">토큰 ${i}</div>`
    ).join("\n")
    const body = `<main>${labelled}</main>`
    const input = makeInput({
      lightRaw: makeHtml({ body }),
      darkRaw: makeHtml({ theme: "dark", body }),
    })
    expect(rulesOf(input, "block")).not.toContain("swatch-catalog")
  })

  it("counts per rendered theme, not the sum, when both themes are inlined", () => {
    // A merged single-file preview carries both themes and hides one with CSS.
    // 12 shared + 12 light-only + 12 dark-only renders 24 per theme — over the
    // limit — while a naive total would say 36 and a per-theme count says 24.
    const over = `<main>${fills(12)}${fills(12, "light")}${fills(12, "dark")}</main>`
    const overInput = makeInput({
      lightRaw: makeHtml({ body: over }),
      darkRaw: makeHtml({ theme: "dark", body: over }),
    })
    expect(rulesOf(overInput, "block")).toContain("swatch-catalog")

    // 9 + 9 + 9 renders 18 per theme — under the limit — but totals 27, which
    // a naive count would wrongly block.
    const under = `<main>${fills(9)}${fills(9, "light")}${fills(9, "dark")}</main>`
    const underInput = makeInput({
      lightRaw: makeHtml({ body: under }),
      darkRaw: makeHtml({ theme: "dark", body: under }),
    })
    expect(rulesOf(underInput, "block")).not.toContain("swatch-catalog")
  })

  it("attributes each fill to its own data-theme-only ancestor, not a sibling's", () => {
    // Serializing a merged preview can put both themes' wrappers on one line.
    // Each fill belongs to the wrapper it sits inside, so 12 light + 12 dark
    // renders 12 per theme — pass.
    const mixedOneLine =
      Array.from(
        { length: 12 },
        (_, i) =>
          `<div data-theme-only="light"><div class="chip" style="background:oklch(0.6 0.1 ${i})"></div></div>`
      ).join("") +
      Array.from(
        { length: 12 },
        (_, i) =>
          `<div data-theme-only="dark"><div class="chip" style="background:oklch(0.6 0.1 ${i + 12})"></div></div>`
      ).join("")
    const body = `<main>${mixedOneLine}</main>`
    const input = makeInput({
      lightRaw: makeHtml({ body }),
      darkRaw: makeHtml({ theme: "dark", body }),
    })
    expect(rulesOf(input, "block")).not.toContain("swatch-catalog")
  })

  // ── how a line-based scan miscounts ────────────────────────────────────────
  // Each fixture is a layout a line-based scan miscounts, and flips the verdict
  // if the count stops following the markup's structure.

  function chip(i: number): string {
    return `<div class="chip" style="background:oklch(0.6 0.1 ${i})"></div>`
  }

  it("counts a fill whose start tag is wrapped across lines", () => {
    // A line-based scan cannot match an element whose open tag, style, and
    // close tag land on different lines, so it reads 24 as 0 — a false pass:
    // the gate goes green while the swatch catalogue renders.
    const body = Array.from(
      { length: 24 },
      (_, i) =>
        `<div\n  class="chip"\n  style="background:oklch(0.6 0.1 ${i})"\n></div>`
    ).join("\n")
    const input = makeInput({
      lightRaw: makeHtml({ body: `<main>${body}</main>` }),
      darkRaw: makeHtml({ theme: "dark", body: `<main>${body}</main>` }),
    })
    expect(rulesOf(input, "block")).toContain("swatch-catalog")
  })

  it("does not over-count when a data-theme-only wrapper is wrapped across lines", () => {
    // The one that errs the other way. 9 shared + 9 light + 9 dark renders 18
    // per theme and must pass, but splitting the wrapper attribute from its
    // fill breaks attribution and reads 27 — the false block that the
    // `shared + max` formula exists to prevent.
    const group = (n: number, theme?: "light" | "dark", offset = 0): string => {
      const attr = theme ? `\n  data-theme-only="${theme}"` : ""
      return Array.from(
        { length: n },
        (_, i) => `<div\n  class="sw"${attr}\n>\n${chip(i + offset)}\n</div>`
      ).join("\n")
    }
    const body = `<main>${group(9)}${group(9, "light", 9)}${group(9, "dark", 18)}</main>`
    const input = makeInput({
      lightRaw: makeHtml({ body }),
      darkRaw: makeHtml({ theme: "dark", body }),
    })
    expect(rulesOf(input, "block")).not.toContain("swatch-catalog")
  })

  it("attributes a fill that follows a closed wrapper to no theme", () => {
    // Six lines of light1 + shared1 + dark3 render shared 6 + max(6, 18) = 24
    // and must block. A scan that does not check whether the wrapper has
    // closed binds each shared chip to the light wrapper before it and reads 18.
    const line = (i: number): string =>
      `<div data-theme-only="light">${chip(i)}</div>${chip(i + 100)}` +
      `<div data-theme-only="dark">${chip(i + 200)}${chip(i + 300)}${chip(i + 400)}</div>`
    const body = `<main>${Array.from({ length: 6 }, (_, i) => line(i)).join("\n")}</main>`
    const input = makeInput({
      lightRaw: makeHtml({ body }),
      darkRaw: makeHtml({ theme: "dark", body }),
    })
    expect(rulesOf(input, "block")).toContain("swatch-catalog")
  })

  it("counts both elements when the same tag nests on one line", () => {
    // Markup can nest the same tag on one line (`<span …><span …></span></span>`).
    // Non-greedy matching stops at the inner close tag, so the outer fill is
    // never counted. 12 nested pairs render 24 and must block.
    const body = Array.from(
      { length: 12 },
      (_, i) =>
        `<span class="av" style="background:oklch(0.6 0.1 ${i})">` +
        `<span class="ic" style="background:oklch(0.7 0.1 ${i})"></span></span>`
    ).join("")
    const input = makeInput({
      lightRaw: makeHtml({ body: `<main>${body}</main>` }),
      darkRaw: makeHtml({ theme: "dark", body: `<main>${body}</main>` }),
    })
    expect(rulesOf(input, "block")).toContain("swatch-catalog")
  })
})

// ── dark variant swap anchors ────────────────────────────────────────────────

describe("validatePreviewPair — dark variant swap anchors", () => {
  // The pairing is read with jsdom in preview-halves.ts and handed over as
  // `variantAnchors`. Most tests below feed it directly, so they pin the
  // judgement; what the parser pairs is pinned in preview-halves.test.ts.
  const el = (tag: string, ...classes: Array<string>): ElementSig => ({
    kind: "element",
    tag,
    classes: [...classes].sort(),
  })
  const TEXT: AnchorSig = { kind: "text" }
  const swap = (
    light: AnchorSig | null,
    dark: AnchorSig | null
  ): VariantAnchor => ({ op: "swap", light, dark })
  function withAnchors(
    variantAnchors: Array<VariantAnchor>
  ): PreviewValidationInput {
    const html = makeHtml()
    return makeInput({
      lightRaw: html,
      served: [{ name: "preview.html", html, bytes: Buffer.byteLength(html) }],
      variantAnchors,
    })
  }
  const fires = (...anchors: Array<VariantAnchor>): boolean =>
    rulesOf(withAnchors(anchors), "block").includes("dark-swap-anchor")
  const messageOf = (...anchors: Array<VariantAnchor>): string =>
    validatePreviewPair(withAnchors(anchors)).issues.find(
      (i) => i.rule === "dark-swap-anchor"
    )?.fix ?? ""
  // A merged file around `body`, with the dark sheet last as the converter
  // writes it.
  const mergedFile = (body: string): string =>
    makeHtml({ body }).replace(
      "</head>",
      '<style>[data-theme="dark"]{}</style>\n</head>'
    )

  // A caption trimmed from in front of a template: the template stays, the
  // `<p class="cell-note">` in front of it goes, and the swap takes the demo
  // `<div>` — dark loses the dialog and snackbar. End to end, through the same
  // parse the shipping gate uses.
  it("blocks a swap left facing the wrong node, read the way the gate reads it", () => {
    const html = mergedFile(
      '<div class="demo demo--stack"><div class="snackbar">장바구니에 담았습니다</div></div>' +
        '<template data-theme-variant="dark"><p class="cell-note">다크 메모</p></template>'
    )
    const halves = splitMergedPreview(html, Buffer.byteLength(html))
    const found = validatePreviewPair(
      makeInput({
        lightRaw: halves.light,
        darkRaw: halves.dark,
        served: halves.served,
        variantAnchors: halves.variantAnchors,
        unringedInputs: halves.unringedInputs,
      })
    ).issues.find((i) => i.rule === "dark-swap-anchor")
    // block, not warn: bulk CI prints warns only with --verbose and never
    // fails on them, and such a slip is a hand edit only CI can catch.
    expect(found?.severity).toBe("block")
    expect(found?.section).toBe("preview.html")
    expect(found?.fix).toContain("div.demo.demo--stack → p.cell-note")
    // The prose join with preview-html-author.md — no rule id crosses over.
    expect(found?.fix).toContain("a class in common")
    expect(found?.fix).toContain('data-theme-op="insert"')
  })

  // Real markup, end to end: each body goes through the parse the gate uses,
  // so a change on either side of the seam between reader and judge shows up.
  const MARKUP: Array<[string, string, boolean]> = [
    [
      "a mirrored element",
      '<p class="cap">L</p><template data-theme-variant="dark"><p class="cap">D</p></template>',
      false,
    ],
    [
      "prose split across text and markup, text in front",
      '<p>The <b>light</b> theme<template data-theme-variant="dark">The <b>dark</b> theme</template></p>',
      true,
    ],
    [
      "a template opening with text before a matching element",
      '<p>foo <b>bold</b><template data-theme-variant="dark">foo <b>dark</b></template></p>',
      true,
    ],
    [
      "a plain template in front",
      '<p class="a">L</p><template><i>x</i></template><template data-theme-variant="dark"><p class="a">D</p></template>',
      true,
    ],
    [
      "a script before the dark element",
      '<p class="a">L</p><template data-theme-variant="dark"><script>1</script><p class="a">D</p></template>',
      false,
    ],
    [
      "the dark element one level deeper, inside a wrapper of another tag",
      '<p class="cap">L</p><template data-theme-variant="dark"><div><p class="cap">D</p></div></template>',
      true,
    ],
    [
      "the light element one level deeper, inside a wrapper of another tag",
      '<div><p class="cap">L</p></div><template data-theme-variant="dark"><p class="cap">D</p></template>',
      true,
    ],
    [
      "the dark element one level deeper, inside a classless wrapper of its own tag",
      '<div class="demo">L</div><template data-theme-variant="dark"><div><div class="demo">D</div></div></template>',
      false,
    ],
  ]
  it.each(MARKUP)("%s → blocks: %s", (_label, body, blocks) => {
    const html = mergedFile(body)
    const halves = splitMergedPreview(html, Buffer.byteLength(html))
    expect(fires(...halves.variantAnchors)).toBe(blocks)
  })

  it("passes a template that mirrors the element in front of it", () => {
    expect(fires(swap(el("p", "cell-note"), el("p", "cell-note")))).toBe(false)
  })

  it("lets the dark element add a modifier class", () => {
    expect(
      fires(swap(el("p", "cell-note"), el("p", "cell-note", "cell-note--dark")))
    ).toBe(false)
  })

  // Most catalogue swaps are classless on both sides. Giving one side a class
  // is the commonest hand edit and still names the same node, so a classless
  // side is judged on the tag alone — in both directions.
  it("judges a classless side on the tag alone", () => {
    expect(fires(swap(el("p"), el("p", "dim")))).toBe(false)
    expect(fires(swap(el("p", "cell-note"), el("p")))).toBe(false)
  })

  it("blocks the same tag wearing a disjoint class set", () => {
    expect(fires(swap(el("div", "demo"), el("div", "cell-note")))).toBe(true)
  })

  // A swap replaces one node. Text on either side means the wording is split
  // across several, and which of those shapes render correctly depends on the
  // words — so text is a finding, and the fix is wording inside elements.
  it("blocks bare text on either side of the swap", () => {
    expect(fires(swap(TEXT, TEXT))).toBe(true)
    expect(fires(swap(TEXT, el("p", "cap")))).toBe(true)
    expect(messageOf(swap(TEXT, el("p", "cap")))).toContain("#text → p.cap")
    expect(fires(swap(el("p", "cell-note"), TEXT))).toBe(true)
    expect(messageOf(swap(el("p", "cell-note"), TEXT))).toContain(
      "p.cell-note → #text"
    )
  })

  // A template renders nothing. One in front means the runtime takes the inert
  // template away and leaves the real light node on screen beside the dark.
  it("blocks a template in front", () => {
    expect(fires(swap(el("template"), el("p", "a")))).toBe(true)
    expect(fires(swap(el("template"), el("template")))).toBe(true)
  })

  it("leaves alone what it has no answer for", () => {
    // A template that renders nothing is "absent in dark"; nothing in front is
    // refused by preview-halves before it gets here.
    expect(fires(swap(el("div", "demo"), null))).toBe(false)
    expect(fires(swap(null, el("p", "cell-note")))).toBe(false)
    expect(
      fires({
        op: "insert",
        light: el("div", "demo"),
        dark: el("p", "cell-note"),
      })
    ).toBe(false)
  })

  it("reports one finding per file, listing the first five", () => {
    const bad = swap(el("div", "demo"), el("p", "cell-note"))
    const found = validatePreviewPair(
      withAnchors(Array.from({ length: 6 }, () => bad))
    ).issues.filter((i) => i.rule === "dark-swap-anchor")
    expect(found).toHaveLength(1)
    expect(found[0]?.fix).toContain("6 dark swap template(s)")
    expect(found[0]?.fix.match(/div\.demo → p\.cell-note/g)).toHaveLength(5)
    expect(found[0]?.fix).toContain(", …")
  })

  it("judges nothing when the file has no templates", () => {
    expect(rulesOf(makeInput())).not.toContain("dark-swap-anchor")
  })
})

// ── fonts the preview loads that the design.md does not record ───────────────

describe("validatePreviewPair — a font load the design.md does not record", () => {
  const LISTED = "https://cdn.example.com/listed.css"
  const UNLISTED = "https://cdn.example.com/unlisted.css"
  const RULE = "font-load-unlisted"
  const link = (href: string) => `<link rel="stylesheet" href="${href}">`
  const loading = (...hrefs: Array<string>) => {
    const extraHead = hrefs.map(link).join("")
    return {
      lightRaw: makeHtml({ extraHead }),
      darkRaw: makeHtml({ theme: "dark", extraHead }),
    }
  }
  // A caller that hands over a register (even an empty one) is judging a
  // published preview; one that does not is a draft in staging.
  const judged = (overrides: Partial<PreviewValidationInput> = {}) =>
    makeInput({ knownUnlistedFontLoads: [], ...overrides })
  const found = (input: PreviewValidationInput) =>
    validatePreviewPair(input).issues.filter((i) => i.rule === RULE)

  it("blocks an address that no font address key records, and names the address", () => {
    const input = judged({
      designMdRaw: makeDesignMd({ fontSrcs: { "font-sans-src": LISTED } }),
      ...loading(LISTED, UNLISTED),
    })
    const issues = found(input)
    expect(issues.map((i) => i.severity)).toEqual(["block", "block"])
    for (const issue of issues) {
      expect(issue.fix).toContain(UNLISTED)
      expect(issue.fix).not.toContain(LISTED)
    }
  })

  it("only warns on a draft, which has no register to be judged against", () => {
    const input = makeInput({ ...loading(UNLISTED) })
    expect(found(input).map((i) => i.severity)).toEqual(["warn", "warn"])
    expect(rulesOf(input, "block")).not.toContain("font-load-register-stale")
  })

  it("passes when every address the preview loads is recorded", () => {
    const input = judged({
      designMdRaw: makeDesignMd({ fontSrcs: { "font-sans-src": LISTED } }),
      ...loading(LISTED),
    })
    expect(found(input)).toEqual([])
  })

  it("judges a design.md that records no font address at all", () => {
    expect(found(judged({ ...loading(UNLISTED) }))).toHaveLength(2)
  })

  describe("another weight file of a recorded face", () => {
    const LIGHT = "https://cdn.example.com/face-light.woff2"
    const withTypography = (typography: string) =>
      makeDesignMd({
        fontSrcs: { "font-sans-src": LISTED },
        typography,
      })

    it("is recorded by the address written in the Typography section", () => {
      const designMdRaw = withTypography(
        `Light 는 ${LIGHT} 에서 \`font-weight: 300\` 로 불러온다.`
      )
      expect(found(judged({ designMdRaw, ...loading(LISTED, LIGHT) }))).toEqual(
        []
      )
    })

    it("is not recorded by the address written in another section", () => {
      const designMdRaw = makeDesignMd({
        fontSrcs: { "font-sans-src": LISTED },
        components: `참고: ${LIGHT}`,
      })
      expect(
        found(judged({ designMdRaw, ...loading(LISTED, LIGHT) }))
      ).toHaveLength(2)
    })

    it.each([
      ["a query that continues it", "?v=2"],
      ["a second query field", "&display=swap"],
      ["a family chosen by the query", "?family=Noto+Sans+KR:wght@400;700"],
      ["a fragment", "#x"],
    ])("is not recorded by an address that goes on with %s", (_what, rest) => {
      const designMdRaw = withTypography(`${LIGHT}${rest} 에서 불러온다.`)
      expect(
        found(judged({ designMdRaw, ...loading(LISTED, LIGHT) }))
      ).toHaveLength(2)
    })

    it.each([
      ["bold that closes right after it", "**"],
      ["a table cell's edge", " |"],
      ["a full stop and a closing parenthesis", ".)"],
      ["a comma and a closing backtick", ",`"],
      ["a closing backtick", "`"],
      ["a closing parenthesis", ")"],
      ["a sentence's full stop", "."],
      ["a comma and a space", ", 굵게"],
      ["a Korean particle", "에서"],
    ])("is recorded when the address ends at %s", (_what, rest) => {
      const designMdRaw = withTypography(`Light: ${LIGHT}${rest}`)
      expect(found(judged({ designMdRaw, ...loading(LISTED, LIGHT) }))).toEqual(
        []
      )
    })

    it("is recorded by an address in the Typography section even in a sentence that denies loading it", () => {
      const designMdRaw = withTypography(`${LIGHT} 는 불러오지 않는다.`)
      expect(found(judged({ designMdRaw, ...loading(LISTED, LIGHT) }))).toEqual(
        []
      )
    })

    it("is not recorded by a longer address that starts with the same text", () => {
      const designMdRaw = withTypography(`${LIGHT}.map 은 지도 파일이다.`)
      expect(
        found(judged({ designMdRaw, ...loading(LISTED, LIGHT) }))
      ).toHaveLength(2)
    })
  })

  it("takes an @import and an @font-face src as loads too", () => {
    const file = "https://cdn.example.com/face.woff2"
    const style = `@import url("${UNLISTED}"); @font-face { font-family: "Face"; src: url("${file}") format("woff2"); } :root { --primary: oklch(0.62 0.18 250); }`
    const issues = found(
      judged({
        lightRaw: makeHtml({ style }),
        darkRaw: makeHtml({ theme: "dark", style }),
      })
    )
    expect(issues.map((i) => i.fix.match(/loads (\S+),/)?.[1])).toEqual([
      UNLISTED,
      file,
      UNLISTED,
      file,
    ])
  })

  it("does not judge a font load against a design.md that could not be read", () => {
    const input = judged({ designMdRaw: "not a design.md" })
    const rules = validatePreviewPair({
      ...input,
      lightRaw: makeHtml({ extraHead: link(UNLISTED) }),
      darkRaw: makeHtml({ theme: "dark", extraHead: link(UNLISTED) }),
    }).issues.map((i) => i.rule)
    expect(rules).toContain("design-md-unreadable")
    expect(rules).not.toContain("font-load-unlisted")
  })

  it("takes a font preload as a load", () => {
    const file = "https://cdn.example.com/face.woff2"
    const extraHead = `<link rel="preload" as="font" href="${file}" crossorigin>`
    const issues = found(
      judged({
        lightRaw: makeHtml({ extraHead }),
        darkRaw: makeHtml({ theme: "dark", extraHead }),
      })
    )
    expect(issues).toHaveLength(2)
    expect(issues[0]?.fix).toContain(file)
  })

  it("does not judge an @import below another rule, which a browser ignores", () => {
    const style = `:root { --primary: oklch(0.62 0.18 250); } @import url("${UNLISTED}");`
    const input = judged({
      lightRaw: makeHtml({ style }),
      darkRaw: makeHtml({ theme: "dark", style }),
    })
    expect(found(input)).toEqual([])
  })

  // The other check asks whether both themes load a recorded address; this one
  // asks whether any theme loads an unrecorded one, so a dark variant counts.
  it("judges a link only the dark variant has, since switching the theme loads it", () => {
    const template = `<template data-theme-variant="dark">${link(UNLISTED)}</template>`
    const input = judged({
      lightRaw: makeHtml({ extraHead: template }),
      darkRaw: makeHtml({ theme: "dark", extraHead: template }),
    })
    expect(found(input).length).toBeGreaterThan(0)
    expect(found(input)[0]?.fix).toContain(UNLISTED)
  })

  it("judges a font a dark variant's own style loads", () => {
    const file = "https://cdn.example.com/dark-only.woff2"
    const template = `<template data-theme-variant="dark"><style>@font-face { font-family: "D"; src: url("${file}"); }</style></template>`
    const input = judged({
      lightRaw: makeHtml({ extraHead: template }),
      darkRaw: makeHtml({ theme: "dark", extraHead: template }),
    })
    expect(found(input)[0]?.fix).toContain(file)
  })

  it("counts a register line for an address only the dark variant loads as in use", () => {
    const template = `<template data-theme-variant="dark">${link(UNLISTED)}</template>`
    const input = judged({
      knownUnlistedFontLoads: [UNLISTED],
      lightRaw: makeHtml({ extraHead: template }),
      darkRaw: makeHtml({ theme: "dark", extraHead: template }),
    })
    expect(found(input)).toEqual([])
    expect(validatePreviewPair(input).issues.map((i) => i.rule)).not.toContain(
      "font-load-register-stale"
    )
  })

  describe("the shared base sheet", () => {
    const BASE = "https://cdn.example.com/base-face.css"
    const readSheet = (path: string) =>
      path === "/preview/_runtime/tokens.css"
        ? `@import url("${BASE}");\n:root { --x: 1px; }`
        : undefined

    it("does not count what it loads for every preview as unrecorded", () => {
      expect(found(judged({ readSheet }))).toEqual([])
    })

    it("still judges what the preview adds beside it", () => {
      expect(found(judged({ readSheet, ...loading(UNLISTED) }))).toHaveLength(2)
    })

    it("warns instead of throwing when the shared sheet itself cannot be read", () => {
      const unreadable = () => "@font-face { font-family: a\\62 ; }"
      const result = validatePreviewPair(
        makeInput({ readSheet: unreadable, ...loading(UNLISTED) })
      )
      expect(result.issues.map((i) => i.rule)).toContain("font-load-unreadable")
    })

    it("excuses the base address wherever the preview writes it, since it is the same face", () => {
      expect(found(judged({ readSheet, ...loading(BASE) }))).toEqual([])
    })
  })

  describe("the register of known gaps", () => {
    const stale = (input: PreviewValidationInput) =>
      validatePreviewPair(input).issues.filter(
        (i) => i.rule === "font-load-register-stale"
      )

    it("lets a listed address stay, and names no stale line", () => {
      const input = judged({
        knownUnlistedFontLoads: [UNLISTED],
        ...loading(UNLISTED),
      })
      expect(found(input)).toEqual([])
      expect(stale(input)).toEqual([])
    })

    it("still blocks an address the register does not list, beside one it does", () => {
      const OTHER = "https://cdn.example.com/other.css"
      const input = judged({
        knownUnlistedFontLoads: [UNLISTED],
        ...loading(UNLISTED, OTHER),
      })
      expect(found(input).map((i) => i.fix)).toEqual([
        expect.stringContaining(OTHER),
        expect.stringContaining(OTHER),
      ])
    })

    it("blocks a line for an address the preview does not load", () => {
      const issues = stale(judged({ knownUnlistedFontLoads: [UNLISTED] }))
      expect(issues.map((i) => i.severity)).toEqual(["block"])
      expect(issues[0]?.fix).toContain(UNLISTED)
      expect(issues[0]?.fix).toContain("src/lib/unlisted-font-loads.ts")
    })

    it("blocks a line for an address the design.md records now", () => {
      const input = judged({
        designMdRaw: makeDesignMd({ fontSrcs: { "font-sans-src": UNLISTED } }),
        knownUnlistedFontLoads: [UNLISTED],
        ...loading(UNLISTED),
      })
      expect(stale(input)).toHaveLength(1)
      expect(found(input)).toEqual([])
    })

    it("judges a line against both halves of a pair, not each half alone", () => {
      const input = judged({
        knownUnlistedFontLoads: [UNLISTED],
        lightRaw: makeHtml({ extraHead: link(UNLISTED) }),
        darkRaw: makeHtml({ theme: "dark" }),
      })
      expect(stale(input)).toEqual([])
    })

    it("names no stale line for a document it could not read", () => {
      const extraHead = `${link(UNLISTED)}<base href="https://elsewhere.example/">`
      const input = judged({
        knownUnlistedFontLoads: [UNLISTED],
        lightRaw: makeHtml({ extraHead }),
        darkRaw: makeHtml({ theme: "dark", extraHead }),
      })
      expect(stale(input)).toEqual([])
    })
  })

  it("warns, and does not block, on a document it cannot read when the design.md records no font address", () => {
    const extraHead = `${link(UNLISTED)}<base href="https://elsewhere.example/">`
    const input = judged({
      lightRaw: makeHtml({ extraHead }),
      darkRaw: makeHtml({ theme: "dark", extraHead }),
    })
    const unreadable = validatePreviewPair(input).issues.filter(
      (i) => i.rule === "font-load-unreadable"
    )
    expect(unreadable.map((i) => i.severity)).toEqual(["warn", "warn"])
    expect(unreadable[0]?.fix).toContain("does not record")
    expect(found(input)).toEqual([])
  })
})
