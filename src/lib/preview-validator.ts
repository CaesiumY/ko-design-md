import { defined } from "./defined"
import { buildDoc } from "./site-frontmatter"
import { bodyOf } from "./html-walk"
import {
  ATTRIBUTION_CLASS,
  DISCLAIMER_CLASS,
  IFRAME_JS_SRC,
  TOKENS_CSS_HREF,
} from "./preview-marks"
import { previewStandardProblems } from "./preview-standard"
import { hasAppliedReduceBlock, hasCssMotion } from "./reduced-motion-block"
import { withoutStrings } from "./selector-text"
import {
  holdsNestedBlock,
  parseCssRules,
  readSheets,
  stripCssComments,
  styleContent,
  walkCssRules,
} from "./preview-validator-css"
import { checkDarkSheetCopy } from "./preview-validator-dark-sheet"
import {
  checkFontLoadsRecorded,
  checkFontSrcsLoaded,
  findFontSrcs,
  inlineInvalidFonts,
  invalidFontDeclarations,
  readFontLoads,
  typographySection,
} from "./preview-validator-fonts"
import { block, warn } from "./preview-validator-issue"
import {
  DISCLAIMER_DUMMY_DATA,
  DISCLAIMER_ELEMENT,
  DISCLAIMER_FIRST_CHILD,
  DISCLAIMER_NON_AFFILIATION,
  DISCLAIMER_PRESENT,
  DUMMY_CAPTION_CLASS,
  RIGHTS_RESERVED,
  unlabelledGovernmentIdentifiers,
  visibleText,
} from "./preview-validator-legal-marks"
import {
  SWATCH_FILL_LIMIT,
  focusableInImg,
  swatchFillCount,
} from "./preview-validator-mockup"
import { checkServedSize } from "./preview-validator-size"
import { checkStrayBraces } from "./preview-validator-stray-braces"
import { checkVariantAnchors } from "./preview-validator-variant-anchors"
import { ColorRefError, extractTokensFromMarkdown } from "./token-extractor"
import type { CssRule } from "./preview-validator-css"
import type { ValidationIssue } from "./draft-validator"
import type { FontSrc } from "./preview-validator-fonts"
import type { PageFontLoads } from "./preview-external-fonts"
import type { ServedDocument } from "./preview-validator-size"
import type { VariantAnchor } from "./preview-validator-variant-anchors"

// Deterministic validator for preview HTML pairs — CODEGEN/CI ONLY. Encodes
// the mechanically checkable half of
// `.claude/skills/design-md/references/rubric-preview.md` (Item 1 structure
// checks and the static slices of Items 2-5). Rendering-dependent checks
// (actual overflow, visual dark adaptation) stay with the /design-md skill's
// Stage 12 dev-server sweep and the preview-html-reviewer subagent.

export interface PreviewValidationInput {
  slug: string
  lightRaw: string
  darkRaw: string
  // Byte sizes come from the caller (fs.stat) so the core stays fs-free.
  lightBytes: number
  darkBytes: number
  // What a browser actually downloads — see `PreviewHalves.served`. Under the
  // merged layout this is ONE document (both sheets), not the two halves, and
  // the size gate reads this instead of `light/darkRaw`.
  //
  // Optional so a caller that only has two documents still validates; when it
  // is absent the halves are treated as their own download units, which is
  // exactly true of the split layout and of the unit fixtures. Both real
  // callers (`scripts/validate-preview.ts` in bulk and staging mode) pass it,
  // so no production path takes the fallback.
  served?: Array<ServedDocument>
  // The dark variant pairing of the authored file — see `checkVariantAnchors`.
  // Required, so a caller cannot leave it out and switch that rule off without
  // the compiler noticing; a caller with no templates passes `[]`.
  variantAnchors: ReadonlyArray<VariantAnchor>
  designMdRaw: string
  // Skill mode: the orchestrator's resolved site-relative logo paths. When
  // either is present the hero-logo check is a block, mirroring the Stage 10
  // deterministic grep. When both are absent (CI bulk mode) only the softer
  // logo-img-missing warn applies.
  expectedLogoSrc?: string
  expectedWordmarkSrc?: string
  // The text of a style sheet on this site by its path from the root
  // (`/preview/_runtime/tokens.css`), undefined when there is none, so the
  // font source check counts what a linked sheet loads in turn — the shared
  // base sheet imports the base face. A caller without one leaves it out, and
  // such an address then reads as not loaded: a warning, never a silent pass.
  readSheet?: (path: string) => string | undefined
  // Addresses this preview may load although its design.md records none of
  // them under a font address key (`UNLISTED_FONT_LOADS[slug]`, `[]` for a slug
  // with no line). A caller that gives a register judges a published preview;
  // one that leaves it out is a draft, and an unrecorded load only warns.
  knownUnlistedFontLoads?: ReadonlyArray<string>
}

export interface CoverageMetric {
  matched: number
  total: number
}

export interface PreviewValidationResult {
  issues: Array<ValidationIssue>
  passed: boolean
  metrics: { light: CoverageMetric; dark: CoverageMetric }
}

// design.md `## Typography` 토큰 이름이 프리뷰 본문에 텍스트 라벨로 몇 개
// 등장하는가. 스탠드얼론 타입 스케일 쇼케이스는 필연적으로 각 단계에 이름을
// 달기 때문에, 마크업 구조나 클래스명과 무관하게 그 형태를 잡는다.
// rubric-preview.md Item 3(Typography hierarchy)의 "No standalone type-scale
// showcase" 조항을 기계화한 것이다. 줄 번호가 아니라 항목으로 가리키는 이유는
// 루브릭 본문이 편집되면 줄이 밀리기 때문이다.
//
// 위반의 정체는 "스케일을 통째로 열거"하는 것이므로 비율로 잰다. 절대 개수만으로는
// 타입 토큰이 7개인 시스템이 7개를 다 열거해도 통과하고, 22개인 시스템이 6개만
// 적용 맥락에서 언급해도 걸린다.
//
// 바닥(5)만으로는 작은 스케일을 보호하지 못한다. 루브릭은 컴포넌트 맥락에서
// 6개 안팎을 이름 붙이기를 원하는데, 비율이 0.5 면 타입 토큰이 10개 이하인
// 시스템은 이름 5개만 등장해도 block 된다. 0.7 은 10개 스케일에서 "맥락 속에서
// 몇 개만 이름 붙임"을 block 구간 밖에 두면서, 스케일을 다 열거한 경우(8/8,
// 7/7)는 그대로 막는다.
const TYPE_SCALE_LABEL_FLOOR = 5
const TYPE_SCALE_LABEL_RATIO = 0.7

// 이름이 "단독 라벨"로 등장한 경우만 센다. 앞뒤를 공백이나 구두점으로 묶어
// `scale1` 이 `scale10` 안에서 매칭되는 것을 막는다. visibleText 가 태그를
// 공백으로 치환하므로 태그 경계도 자연히 경계로 잡히고, 속성값은 제거된다.
//
// 뒤쪽 경계에 한글 음절을 포함하는 이유: 이 카탈로그의 프리뷰는 전부 한국어
// 산문이고 `title1 은 60px, title2 는 48px` 대신 `title1은`, `title2는` 처럼
// 조사를 붙여 쓰는 것이 자연스러운 문형이다. 구두점·공백만 경계로 두면 규칙이
// 자기가 검사하는 언어의 기본 서법에서 눈이 멀어, 스케일을 통째로 열거하고도
// 조사 하나로 빠져나간다. 토큰명은 ASCII 이므로 바로 뒤에 붙은 한글 음절은
// 사실상 조사다.
const HANGUL_SYLLABLE = "\\uac00-\\ud7a3"

function labelledTokenNames(html: string, names: Array<string>): number {
  const text = visibleText(bodyOf(html))
  let found = 0
  for (const raw of new Set(names)) {
    const name = raw.trim()
    if (name.length < 2) continue
    const re = new RegExp(
      `(?:^|[\\s(·|,/])${escapeRegExp(name)}(?:$|[\\s)·|,/:]|[${HANGUL_SYLLABLE}])`,
      "u"
    )
    if (re.test(text)) found++
  }
  return found
}

// Same dedup as `labelledTokenNames`'s numerator — a design.md that declares a
// typography token name twice must not deflate the ratio by counting it twice
// in the denominator while the numerator (a Set) counts it once.
function uniqueTokenNameCount(names: Array<string>): number {
  return new Set(names.map((n) => n.trim())).size
}

// `minmax(min(170px, 100%), 1fr)` — the inner call's ")" is not the outer
// call's. `/minmax\([^)]*\)/` stops at the FIRST ")" and leaves ", 1fr)"
// behind: `scanCss` then reads a guarded track as a bare `1fr`, and
// `countTracks` reads one track as two (a false no-mobile-collapse). Counting
// parenthesis depth handles any nesting — a one-level regex
// (`/minmax\((?:[^()]|\([^()]*\))*\)/`) would still miss
// `minmax(calc(var(--gap) * 2), 1fr)`, and miss it silently. Same idiom as
// `parseCssRules` (`preview-validator-css.ts`), including its string
// tracking: a `var()` fallback may quote a parenthesis (`var(--min,
// "fallback(")`), and counting that one would never close the call and
// swallow the genuine track behind it. An
// unterminated call runs to the end of the value (EOF closes what is open),
// which errs toward fewer tracks and no warning — the direction that cannot
// manufacture a finding out of broken CSS.
function replaceMinmax(value: string, replacement: string): string {
  const head = "minmax("
  let out = ""
  let i = 0
  while (i < value.length) {
    const start = value.indexOf(head, i)
    if (start === -1) break
    let depth = 0
    let quote: '"' | "'" | null = null
    // Start on the call's own "(" so it is the first thing counted.
    let j = start + head.length - 1
    for (; j < value.length; j++) {
      const ch = value[j]
      if (quote !== null) {
        if (ch === quote && value[j - 1] !== "\\") quote = null
        continue
      }
      if (ch === '"' || ch === "'") quote = ch
      else if (ch === "(") depth++
      else if (ch === ")") {
        depth--
        if (depth === 0) {
          j++
          break
        }
      }
    }
    out += value.slice(i, start) + replacement
    i = j
  }
  return out + value.slice(i)
}

// Track counting for `grid-template-columns` values. `repeat(auto-fill|fit,…)`
// self-collapses, so it never counts as a fixed multi-column layout. Numeric
// repeat() expands into its full track list so mixed values
// (`repeat(1, minmax(0,1fr)) minmax(0,1fr)`) count correctly. It still splits
// the repeat body on whitespace and stops at the first ")", so
// `repeat(2, calc(50% - 1rem))` is over-counted (6, not 2); no preview writes
// that, and fixing it means a real track tokenizer, not another regex.
function countTracks(value: string): number {
  let v = value.trim()
  if (/repeat\(\s*(auto-fill|auto-fit)/.test(v)) return 1
  v = replaceMinmax(v, "T")
  v = v.replace(
    /repeat\(\s*(\d+)\s*,([^)]*)\)/g,
    (_, n: string, body: string) => {
      const perRepeat = body.trim().split(/\s+/).filter(Boolean).length || 1
      return Array<string>(Number(n) * perRepeat)
        .fill("T")
        .join(" ")
    }
  )
  return v.split(/\s+/).filter(Boolean).length
}

interface FileScan {
  bareOneFr: number
  uncollapsedSelectors: Array<string>
  invalidFontSites: Array<string>
}

function scanCss(css: string): FileScan {
  const rules = parseCssRules(stripCssComments(css))
  let bareOneFr = 0
  const multiColRoot = new Map<string, string>()
  const mediaRedeclared = new Set<string>()
  const invalidFontSites: Array<string> = []

  for (const rule of rules) {
    for (const problem of invalidFontDeclarations(rule.declarations)) {
      invalidFontSites.push(`${rule.selector} (${problem})`)
    }
    // A rule's selector may be a grouped list (`.two-up, .comp-grid`) — the
    // collapse bookkeeping must work per individual selector.
    const selectors = rule.selector.split(/\s*,\s*/).filter(Boolean)
    for (const decl of rule.declarations.matchAll(
      /grid-template-columns\s*:\s*([^;]+)/g
    )) {
      const value = defined(decl[1], "a grid-template-columns value")
      const bare = replaceMinmax(value, "")
      if (/\b1fr\b/.test(bare)) bareOneFr++
      if (rule.inMedia) {
        for (const sel of selectors) mediaRedeclared.add(sel)
      } else if (countTracks(value) >= 2) {
        for (const sel of selectors) multiColRoot.set(sel, value.trim())
      }
    }
  }

  const uncollapsedSelectors = [...multiColRoot.keys()].filter(
    (sel) => !mediaRedeclared.has(sel)
  )
  return { bareOneFr, uncollapsedSelectors, invalidFontSites }
}

// ── reduced motion ───────────────────────────────────────────────────────────

/**
 * A preview that moves must carry a reduced-motion block, or a viewer who asked
 * their system for less motion still gets all of it.
 *
 * What counts as motion and what counts as an applied block are not decided
 * here. `hasCssMotion` and `hasAppliedReduceBlock` are the definitions the
 * shipped-catalogue gate holds every preview to, so this warn — which reaches a
 * draft in the skill loop, before it lands — does not pass a file the gate
 * would block for a missing, misplaced, second or differently headed block.
 * Deciding either here would drift from the gate: a block nested in `@supports`,
 * motion behind a no-preference query, and heads the browser reads alike but
 * the gate does not (`screen and …`) are all what the gate rejects. What is left
 * to the gate alone is the block's body — whether the declarations inside are
 * the prescribed ones.
 *
 * A warn, not a block: leaving the block out breaks no spec, it is policy.
 * Whether the block actually stops anything takes a render.
 *
 * One finding per document a browser receives, like `checkServedSize` — not
 * per half. The dark half of a merged file keeps only the trailing dark sheet,
 * and the block belongs in the page sheet, so a per-half check would fire on
 * every merged preview whose dark sheet carries a transition.
 */
function checkReducedMotion(
  doc: ServedDocument,
  issues: Array<ValidationIssue>
): void {
  if (!hasCssMotion(doc.html) || hasAppliedReduceBlock(doc.html)) return
  issues.push(
    warn(
      "reduced-motion-missing",
      doc.name,
      `${doc.name} has CSS motion (\`@keyframes\`, or an \`animation\`/\`transition\` that moves) but no single reduced-motion block that applies, so a viewer who asked their system for less motion may still get it. Put one \`@media (prefers-reduced-motion: reduce)\` block at the top level of the page sheet — the first \`<style>\`, with no \`media\` attribute, not inside another at-rule — setting \`animation: none !important; transition: none !important\` on \`*, *::before, *::after\`, and handle reduced motion nowhere else: no second block, no \`no-preference\` branch, no copy in the dark sheet.`
    )
  )
}

// ── color hygiene ────────────────────────────────────────────────────────────

const ACHROMATIC_HEX = new Set(["#fff", "#ffffff", "#000", "#000000"])

// Color hygiene scans only CSS-bearing surfaces: <style> blocks plus
// style/fill/stroke attributes. Display text may legitimately QUOTE a hex
// (bezier's hero copy and stat cards show "#6157ea" as content, mirroring the
// design.md prose-provenance convention), and ids/anchors must never match.
function cssSurfaces(html: string): string {
  // The attribute name must follow whitespace or a quote — a bare \b would
  // also match hyphenated attributes (`data-style=`), since a hyphen is a
  // non-word character. The value runs lazily to the SAME quote that opened
  // it (backreference) so nested quotes (`url('…')` inside a double-quoted
  // style) don't cut the capture short and let later hex values escape.
  const attrValues = [
    ...html.matchAll(/[\s"'](?:style|fill|stroke)=(["'])(.*?)\1/gi),
  ]
    .map((m) => m[2])
    .join("\n")
  return `${styleContent(html)}\n${attrValues}`
}

function chromaticHexValues(css: string): Array<string> {
  const found = new Set<string>()
  for (const m of css.matchAll(/#[0-9a-fA-F]{3,8}\b/g)) {
    const v = m[0].toLowerCase()
    if (!ACHROMATIC_HEX.has(v)) found.add(v)
  }
  return [...found]
}

function chromaticRgbaValues(css: string): Array<string> {
  const found = new Set<string>()
  for (const m of css.matchAll(
    /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)[^)]*\)/g
  )) {
    const [r, g, b] = [m[1], m[2], m[3]].map(Number)
    const achromatic =
      (r === 0 && g === 0 && b === 0) || (r === 255 && g === 255 && b === 255)
    if (!achromatic) found.add(m[0].replace(/\s+/g, ""))
  }
  return [...found]
}

// ── quote-agnostic attribute matching ────────────────────────────────────────
// Generated previews use double quotes, but hand-authored entries
// (CONTRIBUTING allows them) may use single quotes — block-level rules must
// not false-positive on quote style.

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

function hasAttrValue(
  html: string,
  attr: "href" | "src",
  value: string
): boolean {
  // The halves of a merged preview are serialized again, which writes `&` in an
  // attribute as `&amp;`. Read it back, or an address with a query never matches.
  const read = html.replaceAll("&amp;", "&")
  // `[\s"']` (not \b) so `data-src=` / `data-href=` can never satisfy the
  // check — a hyphen is a non-word character, so \b matches inside them.
  return new RegExp(`[\\s"']${attr}=["']${escapeRegExp(value)}["']`).test(read)
}

// ── design.md helpers ────────────────────────────────────────────────────────

function coverage(html: string, values: Array<string>): CoverageMetric {
  const haystack = html.replace(/\s+/g, " ")
  const matched = values.filter((v) => haystack.includes(v)).length
  return { matched, total: values.length }
}

// ── per-half checks ──────────────────────────────────────────────────────────

// These labels name a THEME, not a file. Under the merged layout there is one
// `preview.html` and no `light.html` or `dark.html`, so telling an author to fix
// `dark.html` names a path they cannot open. That matters beyond readability:
// this output is fed back to `preview-html-author` as `prior_review_path` JSON
// by the skill's Stage 6a2/9a2 gate, and that agent is instructed to clear every
// blocking issue while being allowed to write exactly one file. Pointing it at a
// path that does not exist is an instruction it cannot follow.
//
// The checks stay pair-wise (the head comment of `preview-halves.ts` says why):
// the validator holds two halves, the `:root` scope and the `[data-theme="dark"]`
// scope of one document, which `preview-halves.ts` reconstructs.

function checkFile(
  name: "the light half" | "the dark half",
  html: string,
  expectedTheme: "light" | "dark",
  expectedLang: string,
  heroSrc: string | undefined,
  typographyNames: Array<string>,
  issues: Array<ValidationIssue>
): void {
  const theme = html.match(/<html\b[^>]*\sdata-theme=["']([^"']*)["']/)?.[1]
  if (theme !== expectedTheme) {
    issues.push(
      block(
        "data-theme-mismatch",
        name,
        `<html data-theme="${theme ?? "(none)"}"> must be "${expectedTheme}" in ${name}.`
      )
    )
  }
  // \s (not \b) so `xml:lang=` / `data-lang=` never shadow the real lang.
  const lang = html.match(/<html\b[^>]*\slang=["']([^"']*)["']/)?.[1]
  if (lang !== expectedLang) {
    issues.push(
      block(
        "lang-mismatch",
        name,
        `<html lang="${lang ?? "(none)"}"> must match the design.md lang "${expectedLang}".`
      )
    )
  }
  if (!hasAttrValue(html, "href", TOKENS_CSS_HREF)) {
    issues.push(
      block(
        "missing-tokens-css",
        name,
        `${name} must load the shared runtime via <link rel="stylesheet" href="${TOKENS_CSS_HREF}"> (absolute path).`
      )
    )
  }
  const scriptSrcs = [
    ...html.matchAll(/<script\b[^>]*\ssrc=["']([^"']*)["'][^>]*>/gi),
  ]
  const iframeTag = scriptSrcs.find((m) => m[1] === IFRAME_JS_SRC)
  if (!iframeTag) {
    issues.push(
      block(
        "missing-iframe-js",
        name,
        `${name} must load <script src="${IFRAME_JS_SRC}" defer></script> for the height-messaging contract.`
      )
    )
  } else if (!/\bdefer\b/.test(iframeTag[0])) {
    issues.push(
      warn(
        "iframe-js-defer",
        name,
        `${name} loads iframe.js without \`defer\` — add it so the script never blocks parsing.`
      )
    )
  }
  for (const m of scriptSrcs) {
    if (m[1] !== IFRAME_JS_SRC) {
      issues.push(
        block(
          "foreign-script",
          name,
          `${name} loads a script other than the shared runtime: \`${m[1]}\`. Previews must stay self-contained (no frameworks, no per-slug runtime copies).`
        )
      )
    }
  }
  const surfaces = cssSurfaces(html)
  const hex = chromaticHexValues(surfaces)
  if (hex.length > 0) {
    issues.push(
      warn(
        "hex-colors-present",
        name,
        `${name} carries ${hex.length} chromatic hex value(s) (${hex.slice(0, 5).join(", ")}${hex.length > 5 ? ", …" : ""}) — brand colors must be the design.md OKLCH values.`
      )
    )
  }
  const rgba = chromaticRgbaValues(surfaces)
  if (rgba.length > 0) {
    issues.push(
      warn(
        "rgba-colors-present",
        name,
        `${name} carries ${rgba.length} chromatic rgb/rgba value(s) (${rgba.slice(0, 5).join(", ")}${rgba.length > 5 ? ", …" : ""}) — express chromatic colors in OKLCH (achromatic shadow alphas are fine).`
      )
    )
  }
  if (heroSrc && !hasAttrValue(html, "src", heroSrc)) {
    issues.push(
      block(
        "hero-logo-missing",
        name,
        `${name} must render the hero logo <img src="${heroSrc}"> (site-relative form, both themes).`
      )
    )
  }

  const scaleLabels = labelledTokenNames(html, typographyNames)
  const scaleTotal = uniqueTokenNameCount(typographyNames)
  const scaleShare = scaleTotal ? scaleLabels / scaleTotal : 0
  if (
    scaleLabels >= TYPE_SCALE_LABEL_FLOOR &&
    scaleShare >= TYPE_SCALE_LABEL_RATIO
  ) {
    issues.push(
      block(
        "type-scale-showcase",
        name,
        `${name} prints ${scaleLabels} of the design.md's ${scaleTotal} typography token names as text labels (${Math.round(scaleShare * 100)}% — limit is ${TYPE_SCALE_LABEL_RATIO * 100}% once ${TYPE_SCALE_LABEL_FLOOR} names appear) — rubric-preview.md forbids a standalone type-scale showcase; the documented scale lives in {slug}.tokens.json. Naming a few scales in component context is fine; enumerating the scale is not.`
      )
    )
  }

  const swatchFills = swatchFillCount(html)
  if (swatchFills >= SWATCH_FILL_LIMIT) {
    issues.push(
      block(
        "swatch-catalog",
        name,
        `${name} renders ${swatchFills} fill-only elements per theme (limit ${SWATCH_FILL_LIMIT}) — rubric-preview.md says the preview is a component demo, not a swatch catalog. The ramp catalogue belongs in {slug}.tokens.json; show colours applied to components instead.`
      )
    )
  }

  // `block`, matching the sibling structural rules (missing-tokens-css,
  // missing-iframe-js, hero-logo-missing). .claude/agents/preview-html-author.md
  // carries the verbatim strip and its halt conditions, so the pipeline can
  // always satisfy its own Stage 9a2 gate and the fix is mechanical.
  if (!DISCLAIMER_PRESENT.test(html)) {
    issues.push(
      block(
        "missing-disclaimer-banner",
        name,
        `${name} must open <body> with <div class="${DISCLAIMER_CLASS}" role="note">…</div> — iframe.js cannot inject it into a standalone or redistributed copy.`
      )
    )
  } else {
    if (!DISCLAIMER_FIRST_CHILD.test(html)) {
      issues.push(
        block(
          "disclaimer-banner-misplaced",
          name,
          `${name} has a .${DISCLAIMER_CLASS} strip but it is not the first child of <body> — move it there so it lands in the first screen and in the hero crop a screenshot takes.`
        )
      )
    }
    // Every preview is held to the Korean wording: entries are Korean-only
    // (docs/adr/0001-korean-design-md-only.md), so there is no English strip
    // to exempt.
    const strip = html.match(DISCLAIMER_ELEMENT)?.[2] ?? ""
    const missing = [DISCLAIMER_NON_AFFILIATION, DISCLAIMER_DUMMY_DATA].filter(
      (phrase) => !strip.includes(phrase)
    )
    if (missing.length > 0) {
      // Separate rule from `missing-disclaimer-banner`, for the same reason
      // `disclaimer-banner-misplaced` is separate: "there is no strip" and
      // "the strip lost a sentence" are different fixes, and a consumer
      // filtering by rule name should not have to parse the message to tell
      // them apart.
      issues.push(
        block(
          "disclaimer-banner-incomplete",
          name,
          `${name} has a .${DISCLAIMER_CLASS} strip but is missing ${missing.map((p) => `"${p}"`).join(" and ")} — the non-affiliation and dummy-data sentences each carry a separate claim and both must survive edits.`
        )
      )
    }
  }

  const unlabelled = unlabelledGovernmentIdentifiers(html)
  if (unlabelled.length > 0) {
    issues.push(
      block(
        "government-identifier-unlabelled",
        name,
        `${name} renders ${unlabelled.length} government identifier(s) with no .${DUMMY_CAPTION_CLASS} dummy-data label anywhere under a shared ancestor — ${unlabelled.map((u) => `${u.what} in <${u.where}>`).join(", ")}. A standalone, indexable copy of this file would read as an official government page. Put the label inside the same container as the identifier (a label elsewhere in the document does not cover it), or mark a genuine attribution with class="${ATTRIBUTION_CLASS}".`
      )
    )
  }

  // `block`: `public/preview` carries no occurrence and the pipeline never
  // prescribes this phrase, so no author can emit it and then be unable to fix
  // itself against a Stage 9a2 block.
  //
  // No `.catalog-dummy` exemption, unlike the government-identifier rule above.
  // That rule asks "is this identifier labelled?", so a caption answers it. This
  // one asks something a label cannot answer: the phrase is wrong in a file this
  // catalog wrote *regardless* of how it is framed, because the reservation is
  // asserted in a brand's voice either way. The fix is to rewrite it, and the
  // message below says which way.
  if (RIGHTS_RESERVED.test(visibleText(html))) {
    issues.push(
      block(
        "rights-reserved-claim",
        name,
        `${name} contains "All rights reserved" — this catalog authored the markup, so a reservation of rights in a brand's voice cannot be accurate here. Name who publishes the design system instead.`
      )
    )
  }

  const inImg = focusableInImg(html)
  if (inImg.length > 0) {
    issues.push(
      warn(
        "focusable-in-img",
        name,
        `${name} has ${inImg.length} focusable control(s) inside a role="img" mockup (${[...new Set(inImg)].join(", ")}) — assistive tech reads the mockup as one picture, yet each still takes a Tab stop with nothing to announce. Render mockup controls as <span aria-hidden="true">.`
      )
    )
  }

  const scan = scanCss(styleContent(html))
  const invalidFontSites = [
    ...scan.invalidFontSites,
    ...inlineInvalidFonts(html),
  ]
  if (invalidFontSites.length > 0) {
    const list = [...new Set(invalidFontSites)].slice(0, 5).join(", ")
    issues.push(
      block(
        "font-shorthand-invalid",
        name,
        `${name} has ${invalidFontSites.length} invalid \`font\` shorthand declaration(s) — mixing a CSS-wide keyword (inherit/initial/unset/revert/revert-layer) with other values, or ending without a font-family — and the browser drops each whole declaration: ${list}. Write longhands instead (\`font-weight\` · \`font-size\` · \`line-height\` · \`font-family: inherit\`); a keyword alone (\`font: inherit\`) is fine.`
      )
    )
  }
  if (scan.bareOneFr > 0) {
    issues.push(
      warn(
        "bare-1fr",
        name,
        `${name} has ${scan.bareOneFr} bare \`1fr\` grid track(s) — prefer \`minmax(0, 1fr)\` so a wide child can't floor the track at min-content and overflow.`
      )
    )
  }
  if (scan.uncollapsedSelectors.length > 0) {
    const list = scan.uncollapsedSelectors.slice(0, 5).join(", ")
    issues.push(
      warn(
        "no-mobile-collapse",
        name,
        `${name} has multi-column grid(s) with no @media grid-template-columns redeclaration: ${list} — add a mobile collapse rule.`
      )
    )
  }
}

// ── entry point ──────────────────────────────────────────────────────────────

/**
 * The selectors a sheet writes anywhere but as a rule's own selector, each
 * once: the prelude of every `@scope` in the sheets (its root and its
 * `to (…)` limit are selectors), and the selector of every rule nested in
 * another rule's body, at any depth. `walkCssRules` hands a rule's body over
 * unopened and keeps an at-rule's prelude apart from the rules under it, so a
 * name written in either place reaches no reader of `selector`.
 *
 * The preludes are read off the sheets' text, comments out, and not off the
 * rules: an `@scope` that holds declarations and no rule styles its root
 * (`@scope (.a) { padding: 0 }`), and the walk makes no rule of it. An empty
 * one is read the same and styles nothing; it has no reason to be there.
 */
function selectorsElsewhere(
  css: string,
  rules: ReadonlyArray<CssRule>
): Array<string> {
  const found = new Set<string>()
  // A string is blanked so that a brace or a semicolon in one does not end
  // the prelude, and the prelude is taken as written.
  for (const m of withoutStrings(css).matchAll(/@scope\b[^{};]*/gi))
    found.add(css.slice(m.index, m.index + m[0].length).trim())
  const read = (rule: CssRule): void => {
    if (!holdsNestedBlock(rule.declarations)) return
    const nested: Array<CssRule> = []
    walkCssRules(rule.declarations, false, { text: "", key: "" }, nested, [])
    for (const inner of nested) {
      found.add(inner.selector)
      read(inner)
    }
  }
  rules.forEach(read)
  return [...found]
}

/**
 * The preview standard (ADR 0015), held to what a browser downloads: the one
 * served document, not the two halves dealt out of it. A split pair is two
 * downloads, and a finding both of them carry is reported once.
 *
 * The rules themselves, and what they leave to the review rubric, are in
 * `preview-standard.ts`. This only decides how much a finding weighs.
 */
function checkStandard(
  input: PreviewValidationInput,
  issues: Array<ValidationIssue>
): void {
  const seen = new Set<string>()
  for (const doc of input.served ?? [
    { name: "the light half", html: input.lightRaw },
    { name: "the dark half", html: input.darkRaw },
  ]) {
    const { rules } = readSheets(doc.html)
    const found = previewStandardProblems({
      html: doc.html,
      selectors: rules.map((rule) => rule.selector),
      selectorsElsewhere: selectorsElsewhere(
        stripCssComments(styleContent(doc.html)),
        rules
      ),
    })
    for (const problem of found) {
      const key = `${problem.rule} ${problem.fix}`
      if (seen.has(key)) continue
      seen.add(key)
      issues.push({
        severity: problem.advisory ? "warn" : "block",
        rule: problem.rule,
        section: doc.name,
        fix: problem.fix,
      })
    }
  }
}

export function validatePreviewPair(
  input: PreviewValidationInput
): PreviewValidationResult {
  const issues: Array<ValidationIssue> = []

  let expectedLang = "ko"
  let mdLogo: string | undefined
  let colorValues: Array<string> = []
  let typographyNames: Array<string> = []
  let fontSrcs: Array<FontSrc> = []
  let typography = ""
  let designMdRead = false
  try {
    const doc = buildDoc(`/services/${input.slug}.md`, input.designMdRaw)
    expectedLang = doc.frontmatter.lang
    mdLogo = doc.frontmatter.logo
    const tokens = extractTokensFromMarkdown(doc.raw)
    // The palette only: a role reference row (`ref`) carries a palette value it
    // shares, and counting it would scale the metric with the role layer.
    colorValues = tokens.colors
      .filter((c) => c.ref === undefined)
      .map((c) => c.value)
    typographyNames = tokens.typography.map((t) => t.name)
    fontSrcs = findFontSrcs(doc.raw)
    typography = typographySection(doc.raw)
    designMdRead = true
  } catch (e) {
    issues.push(
      block(
        "design-md-unreadable",
        "design.md",
        e instanceof ColorRefError
          ? `The paired design.md parses, but a \`colors:\` reference row does not end at a colour: ${e.message}.`
          : `The paired design.md failed to parse: ${e instanceof Error ? e.message : String(e)}`
      )
    )
  }

  const heroSrc = input.expectedWordmarkSrc ?? input.expectedLogoSrc

  checkFile(
    "the light half",
    input.lightRaw,
    "light",
    expectedLang,
    heroSrc,
    typographyNames,
    issues
  )
  checkFile(
    "the dark half",
    input.darkRaw,
    "dark",
    expectedLang,
    heroSrc,
    typographyNames,
    issues
  )

  // Sizes, the reduced-motion block and stray braces are per download, not per
  // theme — see `checkServedSize`, `checkReducedMotion` and `checkStrayBraces`.
  // The fallback treats each half as its own file, which is what the split
  // layout is and what every fixture that omits `served` means.
  const served = input.served ?? [
    { name: "the light half", html: input.lightRaw, bytes: input.lightBytes },
    { name: "the dark half", html: input.darkRaw, bytes: input.darkBytes },
  ]
  for (const doc of served) {
    checkServedSize(doc, issues)
    checkReducedMotion(doc, issues)
    checkStrayBraces(doc, issues)
  }
  checkVariantAnchors(input, issues)
  checkStandard(input, issues)

  // CI bulk mode has no orchestrator-resolved logo paths; fall back to a soft
  // "renders any /logos/ image" check driven by the design.md frontmatter.
  if (!heroSrc && mdLogo) {
    for (const [name, html] of [
      ["the light half", input.lightRaw],
      ["the dark half", input.darkRaw],
    ] as const) {
      if (!/<img\b[^>]*\ssrc=["']\/logos\//.test(html)) {
        issues.push(
          warn(
            "logo-img-missing",
            name,
            `${name} renders no /logos/* image although the design.md frontmatter declares a logo — the hero should carry the brand mark.`
          )
        )
      }
    }
  }

  // Fonts are per download too: a merged file is one page to the browser.
  const fontReads: Array<{ name: string; found: PageFontLoads }> = []
  for (const { name, html } of served) {
    const found = readFontLoads(name, html, fontSrcs, input.readSheet, issues)
    if (found === undefined) continue
    fontReads.push({ name, found })
    if (fontSrcs.length > 0) checkFontSrcsLoaded(name, found, fontSrcs, issues)
  }
  // A design.md that could not be read records nothing, so judging against it
  // would block an address it does record; `design-md-unreadable` already blocks.
  if (designMdRead)
    checkFontLoadsRecorded(
      fontReads,
      fontSrcs,
      typography,
      input.knownUnlistedFontLoads,
      fontReads.length === served.length,
      input.readSheet,
      issues
    )

  // Compare styles after stripping comments and collapsing whitespace — a
  // dark file that differs only by a `/* dark */` comment is still a copy.
  //
  // Whitespace AROUND the structural punctuation goes too, and that is not
  // cosmetic tidying. The catalogue's dark sheets keep the spacing of the
  // converter that merged them (`prelude + " {"`, a selector list joined with
  // `", "`, rules with "\n"), and their light twins keep the author's own bytes,
  // so a dark sheet copied verbatim from light would still differ here by
  // spacing alone. `preview-halves.test.ts` pins that spacing with the
  // converter's captured output. `src/lib/preview-halves.ts` takes the scope
  // prefix back off but cannot put those bytes back, so the comparison meets
  // the spacing on a canonical form instead. Nothing is lost by it: two sheets
  // that agree once brace and comma spacing is normalised ARE the same sheet.
  //
  // The two spellings of the theme root are folded together for the same
  // reason. The merge replaced a leading `:root` with the attribute and left an
  // author's own `[data-theme="dark"]` alone, so the merged file does not record
  // which was which, and the deal-out guesses `:root`. A dark sheet carrying a
  // `:root` block AND a `[data-theme="dark"]` one (codeit's) comes back as two
  // `:root` blocks while light keeps one of each, and without the fold the copy
  // goes unseen. Folding asks the question in the vocabulary that survived the
  // merge, on both sides equally.
  //
  // Neither normalisation can invent a match: a pair that agrees only after
  // whitespace and root-scope spelling are folded is a copy.
  //
  // The fold does not ask which layout it was handed, and that is deliberate
  // rather than an oversight to guard later. A split `dark.html` whose rules
  // differ from `light.html` only in spelling the root as the attribute is a
  // copy under a new scope, which is the thing this rule exists to name — so
  // reading both spellings as one is the right answer for a pair too, not a
  // merged-only shortcut. A pair reaches here from staging mode, where an
  // author may hand over two files.
  //
  // The fold is textual, and it does not always leave valid CSS behind: an
  // attribute compounded onto an element (`html[data-theme="dark"]`) comes out
  // as `html:root`. That is harmless HERE and only here — both sides get the
  // identical rewrite and the result is never parsed, only compared for
  // equality. Anything that reuses this to reason about selectors, rather than
  // to test two strings for sameness, needs a real parser instead.
  const normalizeStyle = (css: string): string =>
    stripCssComments(css)
      .replace(/\s+/g, " ")
      .replace(/\s*([{};,])\s*/g, "$1")
      .replace(/\[data-theme="dark"\]/g, ":root")
      .trim()
  const lightStyle = normalizeStyle(styleContent(input.lightRaw))
  const darkStyle = normalizeStyle(styleContent(input.darkRaw))
  if (lightStyle !== "" && lightStyle === darkStyle) {
    issues.push(
      warn(
        "identical-style-blocks",
        "pair",
        // Named by scope rather than by file for the reason given above
        // `checkFile`, and here the scope is also the more accurate word: the
        // two sides being compared are the `:root` rules and the
        // `[data-theme="dark"]` rules of one `preview.html`, folded to a common
        // spelling by `normalizeStyle` just above.
        'the :root scope and the [data-theme="dark"] scope carry the same <style> rules — dark must be a considered adaptation (surface hue, primary lightness shift), not a copy.'
      )
    )
  }

  checkDarkSheetCopy(input, issues)

  return {
    issues,
    passed: !issues.some((i) => i.severity === "block"),
    metrics: {
      light: coverage(input.lightRaw, colorValues),
      dark: coverage(input.darkRaw, colorValues),
    },
  }
}
