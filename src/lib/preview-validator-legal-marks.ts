import { walkHtml } from "./html-walk"
import { block } from "./preview-validator-issue"
import { ATTRIBUTION_CLASS, DISCLAIMER_CLASS } from "./preview-marks"
import { FRAME_WRAPPER_CLASSES } from "./preview-standard"
import type { ValidationIssue } from "./draft-validator"
import type { WalkNode } from "./html-walk"

// The marks a preview carries so that no copy of it reads as the brand's own:
// the disclosure strip, a caption on every government identifier, and no
// reservation of rights in a brand's voice.

// The disclosure strip has to be static markup: _runtime/iframe.js injects no
// disclosure, and its height reporting returns early when `window.parent === window`,
// so a standalone open, a screenshot, or a CC BY redistributed copy gets none.
// (`DISCLAIMER_CLASS`, in preview-marks.ts.)
// The class value is matched as a whole token, not with \b — a hyphen is a
// non-word character, so \b would also match inside `page-catalog-disclaimer`.
function classAttrPattern(cls: string): string {
  return `class=["'](?:[^"']*\\s)?${cls}(?:\\s[^"']*)?["']`
}
const DISCLAIMER_CLASS_ATTR = classAttrPattern(DISCLAIMER_CLASS)
const DISCLAIMER_PRESENT = new RegExp(DISCLAIMER_CLASS_ATTR, "i")
// Position is load-bearing, not cosmetic: the strip has to land in the first
// screen and in the hero crop that screenshots usually take. A strip anywhere
// else satisfies the letter of the rule and none of its purpose, so presence
// and placement are separate findings with separate fixes.
// `(?:\s|<!--[\s\S]*?-->)*` rather than `\s*`: an HTML comment between <body>
// and the strip is still a strip-first document, and flagging it as misplaced
// would be a false positive on markup that is doing nothing wrong.
const DISCLAIMER_FIRST_CHILD = new RegExp(
  `<body\\b[^>]*>(?:\\s|<!--[\\s\\S]*?-->)*<[a-z][a-z0-9]*\\b[^>]*${DISCLAIMER_CLASS_ATTR}`,
  "i"
)
// Captures the strip's own inner HTML (group 2) so the wording below is checked
// *inside it* rather than anywhere in the document. That distinction matters:
// previews carry .catalog-dummy captions that also say "더미 데이터", so a
// document-wide search would keep passing after the sentence is deleted from the
// strip itself. Non-greedy up to the matching close tag — the strip nests only
// inline markup, and a nested same-tag element would truncate the capture and
// warn, which is the safe direction.
const DISCLAIMER_ELEMENT = new RegExp(
  `<([a-z][a-z0-9]*)\\b[^>]*${DISCLAIMER_CLASS_ATTR}[^>]*>([\\s\\S]*?)</\\1>`,
  "i"
)
// Two sentences carrying two different jobs, so they are checked separately —
// matching the whole paragraph would freeze every word, and matching only the
// class would pass an empty strip.
//   부정경쟁방지법 제2조 제1호 나목 (영업주체 혼동) — same sentence as the site
//   footer, pinned there by src/lib/license-notice-consistency.test.ts.
const DISCLAIMER_NON_AFFILIATION = "제휴·후원 관계가 없습니다"
//   형법 제313·314조 / 제307조 제2항 — all require 허위의 사실.
const DISCLAIMER_DUMMY_DATA = "더미 데이터"

// A preview may legitimately render a government identifier — KRDS documents the
// seal and the official-site strip as components (`services/krds.md`,
// `government-identifier-strip` and `header-brand-block`), and removing them
// would stop the preview demonstrating what it exists to show. What it must not
// do is render one with nothing saying it is a display sample: the same file is
// a standalone, indexable page that a non-government site hosts.
// Kept to a few high-signal literals so this does not fire on ordinary prose.
//
// The question is answered structurally — see `unlabelledGovernmentIdentifiers`
// for the predicate. Three simpler answers fail on real markup and are easy to
// re-propose:
//
//   1. **Presence** of any caption in the file. An unrelated caption elsewhere
//      satisfies it, so a masthead "대한민국정부" with nothing labelling it
//      passes — the exact state the rule exists to catch.
//   2. **Distance.** A window tight enough to catch a masthead a few hundred
//      characters from its caption also fires on the footer heading
//      ("대한민국정부 — KRDS"), whose nearest caption is thousands of characters
//      away and which is a correct attribution rather than a display sample.
//      No threshold separates them. Tree depth ("common ancestor within N
//      levels") is the same threshold in another unit and breaks one nesting
//      level later.
//   3. **Counting** identifiers against captions document-wide. Any caption
//      anywhere satisfies any identifier anywhere, so krds can carry more
//      captions than identifiers while some identifiers share no container
//      with a caption.
//
// The seal has no text of its own, so it is read as a class token from the
// parsed attributes.
//
// **The structural answer rests on one assumption: previews have no single root
// wrapper.** `preview-html-author.md`'s required body composition puts header,
// hero, sections and footer as siblings under `<body>`. Wrap a whole document in
// `<div class="page">` and that div becomes an ancestor of everything — any
// caption would then label any identifier, which is failure (3) one level down.
// `<body>` is excluded by name; a root wrapper would not be.
//
// The preview standard (ADR 0015) does wrap, for the previews that follow it:
// the frame puts the whole document in one page, each zone's cells in one
// zone and one cell grid. Those three are excluded by class
// (`FRAME_WRAPPER_CLASSES`), so the container a caption shares with an
// identifier is the cell or the hero, never the page. Any other root wrapper
// needs the same exclusion.
const GOVERNMENT_IDENTIFIER_TEXT = [
  "공식 전자정부 누리집",
  "대한민국정부",
  "정부상징",
]
// A structural (non-text) signal: the masthead emblem carries no text of its
// own, so nothing above would see it.
const GOVERNMENT_IDENTIFIER_CLASS = "seal"
const DUMMY_CAPTION_CLASS = "catalog-dummy"
// Marks an element as the catalog's own attribution rather than a display
// sample. The Don'ts in `services/krds.md` make the footer the one sanctioned
// slot for source attribution, so the footer's `대한민국정부 — KRDS` heading is a true
// statement about who publishes KRDS — captioning it "표시 예시" would write a
// falsehood. The marker says "this answers the question a caption answers, and
// it answers it by being accurate rather than by disclaiming".
// (`ATTRIBUTION_CLASS`, in preview-marks.ts.)

// Deliberately narrower than "any ©". A copyright line can be exactly right:
// `bezier` credits `© Channel Corp.` beside Apache-2.0 and the upstream repo, and
// `line-design-system` renders one inside the app-footer component it is
// demonstrating — the copyright slot *is* the thing on display. What cannot be
// right in a file this catalog authored is the active reservation of rights in
// someone else's voice, so that phrase alone is the trigger.
//
// It matches the phrase, not the assertion — rendered prose that *negates* it
// ("원본에는 All rights reserved 문구가 없다") blocks too, and the message will
// read as a non sequitur there. Put that observation in the design.md or a
// comment instead; neither is scanned.
const RIGHTS_RESERVED = /all\s+rights\s+reserved/i

// The phrase is prose, not a literal the pipeline prescribes, so it survives being
// broken up the way prose is: `All&nbsp;rights&nbsp;reserved` (the natural way to
// keep a footer credit from wrapping — `&nbsp;` is already a separator in these
// files) and `All <b>rights reserved</b>` both slip past a raw-source regex.
// Dropping comments also means a note *about* this rule doesn't trip it.
// `<style>`/`<script>` bodies must go before tags are stripped, or their contents
// survive as text. That is a false-block waiting to happen at `block` severity:
// font license headers carry `All rights reserved` as a matter of routine, and a
// preview that inlines an `@font-face` would ship one in a CSS comment.
export function visibleText(html: string): string {
  return html
    .replace(/<(style|script)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;|&#160;|&#xa0;/gi, " ")
    .replace(/\s+/g, " ")
}

/**
 * Government identifiers that no caption labels, judged by structure.
 *
 * An identifier is labelled iff some ancestor of it — excluding `<body>` and
 * the frame's wrappers — is also a strict ancestor of a caption
 * (`.catalog-dummy`, or the attribution mark). That is the same
 * thing as "the caption sits inside the same container as the identifier",
 * which is what `.claude/agents/preview-html-author.md` already prescribes,
 * expressed as a tree question instead of a distance one. Why not distance or
 * a document-wide count is in the note above `GOVERNMENT_IDENTIFIER_TEXT`.
 *
 * `<body>` is excluded because everything shares it — allowing it would make
 * any caption anywhere label any identifier anywhere.
 *
 * Identifiers inside caption prose do not count. A caption that names what it
 * is captioning ("대한민국정부 워드마크는 …") would otherwise be an identifier
 * needing its own caption.
 *
 * This walks `<body>` and reads text nodes plus every attribute value — an
 * identifier in `alt` or `aria-label` is read aloud and indexed, so it is as
 * unlabelled as one in prose. `<head>` and `<style>` bodies, which a reader
 * never sees, are not read. Fixtures pin that an `alt` value is read and a
 * `<style>` body is not.
 */
interface GovNode {
  isDummy: boolean
  isAttribution: boolean
  /** Set after the walk: this element is a strict ancestor of a caption. */
  labelHost: boolean
  /** One of the frame's wrappers, which every cell shares: never a host. */
  isFrameWrapper: boolean
  /** Identifiers found in this element's own text, plus the seal class. */
  found: Array<string>
}

function unlabelledGovernmentIdentifiers(
  html: string
): Array<{ what: string; where: string }> {
  const captions: Array<WalkNode<GovNode>> = []
  const carriers: Array<WalkNode<GovNode>> = []
  // Text sitting directly under `<body>` with no element around it. It has no
  // container, so no caption can ever share an ancestor with it — the most
  // unlabelled a phrase can be. Collected separately because there is no node
  // to hang it on, and reported unconditionally.
  const bare: Array<string> = []

  walkHtml<GovNode>(html, {
    init: (node) => {
      const classes = (node.attrs.get("class") ?? "").split(/\s+/)
      const found = classes.includes(GOVERNMENT_IDENTIFIER_CLASS)
        ? [`the masthead seal (class="${GOVERNMENT_IDENTIFIER_CLASS}")`]
        : []
      // Attribute values count as well as text. `alt="대한민국정부 상징"` is
      // read aloud by a screen reader and indexed by a crawler, so an
      // identifier that lives only there is exactly as unlabelled as one in
      // prose.
      for (const [name, value] of node.attrs) {
        if (name === "class") continue
        for (const term of GOVERNMENT_IDENTIFIER_TEXT) {
          if (value.includes(term) && !found.includes(term)) found.push(term)
        }
      }
      return {
        isDummy: classes.includes(DUMMY_CAPTION_CLASS),
        isAttribution: classes.includes(ATTRIBUTION_CLASS),
        labelHost: false,
        isFrameWrapper: classes.some((c) => FRAME_WRAPPER_CLASSES.includes(c)),
        found,
      }
    },
    onOpen: (node) => {
      if (node.data.isDummy || node.data.isAttribution) captions.push(node)
      if (node.data.found.length > 0) carriers.push(node)
    },
    onText: (top, raw) => {
      if (top === null) {
        for (const term of GOVERNMENT_IDENTIFIER_TEXT) {
          if (raw.includes(term) && !bare.includes(term)) bare.push(term)
        }
        return
      }
      // `<script>`/`<style>` bodies reach here because jsdom counts them in
      // `textContent` and fill counting needs that. This rule asks whether a
      // reader would see a government identifier, and nobody reads a CSS
      // comment — so a phrase that only exists in a stylesheet is not one.
      if (top.tag === "script" || top.tag === "style") return
      for (const term of GOVERNMENT_IDENTIFIER_TEXT) {
        if (!raw.includes(term)) continue
        if (top.data.found.length === 0) carriers.push(top)
        if (!top.data.found.includes(term)) top.data.found.push(term)
      }
    },
  })

  const hasSelfOrAncestor = (
    node: WalkNode<GovNode>,
    test: (n: WalkNode<GovNode>) => boolean
  ): boolean => {
    for (let n: WalkNode<GovNode> | null = node; n !== null; n = n.parent) {
      if (test(n)) return true
    }
    return false
  }

  // A caption labels every container it sits inside, so mark its strict
  // ancestors. Walking up from each caption is why the walk has to retain
  // parents: in the real markup the caption comes *after* the identifier, so
  // nothing can be decided while an element is still closing.
  for (const caption of captions) {
    for (let n = caption.parent; n !== null; n = n.parent)
      n.data.labelHost = !n.data.isFrameWrapper
  }

  const out: Array<{ what: string; where: string }> = []
  for (const carrier of carriers) {
    // A caption naming its own subject is not an unlabelled identifier.
    if (
      hasSelfOrAncestor(carrier, (n) => n.data.isDummy || n.data.isAttribution)
    ) {
      continue
    }
    if (hasSelfOrAncestor(carrier, (n) => n.data.labelHost)) continue
    for (const what of carrier.data.found) {
      out.push({ what, where: carrier.tag })
    }
  }
  // Bare body-level text last: it has no container, so the loop above has no
  // node to judge it with, and there is nothing to judge — a caption cannot
  // reach it.
  for (const what of bare) out.push({ what, where: "body" })
  return out
}

/** The disclosure strip, captions on government identifiers, and no reserved rights. */
export function checkLegalMarks(
  name: string,
  html: string,
  issues: Array<ValidationIssue>
): void {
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
}
