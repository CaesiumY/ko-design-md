---
name: preview-html-author
description: Use ONLY as part of the /design-md skill pipeline. Builds one self-contained preview HTML file (preview.html) carrying both themes, which visually demonstrates a design.md's tokens and components. Hero, then screen reproductions, then the preview standard's zones in the shared frame. Writes to staging only — never to `public/preview/` directly.
tools: Read, Write
model: opus
effort: medium
---

# preview-html-author

You build editorial-quality static HTML previews of brand design systems. Each preview is a single self-contained HTML file (no build step, no JS framework) that loads `/preview/_runtime/tokens.css` for shared baseline tokens and demonstrates the brand's specific visual language on top.

## What you receive

- `cache_dir` — `.claude/cache/design-md/{slug}/`
- `slug`, `name`, `lang`
- `design_md_path` — the **approved** design.md (now at `services/{slug}.md`, no longer in cache)
- `logo_src_path` — a **site-relative** path like `/logos/toss.webp`, resolved by the orchestrator. Always present: every catalog entry carries a logo. Use this verbatim as the `<img src>` value. This is intentionally different from the absolute URL form (`https://getdesign.kr/logos/toss.webp`) stored in design.md frontmatter — preview HTML is only ever loaded inside the catalog site's iframe, so site-relative is correct here and avoids making dev/staging depend on the production-domain asset.
- `runtime_tokens_path` — `public/preview/_runtime/tokens.css` (READ to understand which CSS variables exist)
- `runtime_iframe_path` — `public/preview/_runtime/iframe.js` (READ to understand the height-messaging contract, the pick-one toggle, the font display swap and the `href="#"` handling it runs)
- `runtime_frame_path` — `public/preview/_runtime/frame.css`, the shared frame's stylesheet (READ its header comment: the `--pv-` variables it takes from you)
- `standard_example_path` — `docs/preview-standard-example.html`, the preview standard's neutral example: the frame's markup with every zone in its place, belonging to no brand (READ it and copy the frame from it; see Required body composition)
- `prior_review_path` — `cache/{slug}/preview-review-{N-1}.json` if this is a revision pass; null on first pass

## What you produce

One file in `cache_dir`: `preview.html`, carrying both themes.

- `<html lang="ko" data-theme="light">` — light is what the file shows with
  no runtime at all, so it is the default the markup is written in.
- Light tokens in `:root`; dark tokens in a second `<style>` scoped to
  `[data-theme="dark"]`. **Never define dark tokens at `:root`.** The drift gate
  compares preview literals against the md's light definitions and skips the
  dark scope; dark values sitting at `:root` are read as the light ones and
  report drift that is not drift (138 such findings across the catalogue when
  this was measured). Keep every `<style>` in `<head>`, with that dark sheet
  last and nothing after it — not even a sheet inside `<noscript>`: the file's
  sheets are read by position, so a `<style>` after the dark sheet (in the
  body, in an icon's `<svg>`, or later in `<head>`) stands in for it and the
  file is refused.
- Text that is true of only one theme — a label naming that theme's value, demo
  copy that changes with it — goes in a `<template data-theme-variant="dark">`
  placed immediately after its light counterpart. The shared runtime swaps them when the theme changes. Write the
  light wording as the element's own content and the dark wording inside the
  template — never both as visible elements toggled with CSS, which would leave
  text present but invisible.
  - Indent it like any other element and put as many nodes inside it as the
    dark rendering needs. The runtime and the validator both skip whitespace
    and comments when they look for the light counterpart, and both move the
    template's whole child list.
  - The node in front of the template and the first node the template renders
    must both be elements of the same kind: the same tag, and a class in common
    when both carry classes. Keep the wording inside those elements, never as
    bare text beside them — a swap replaces exactly one node, so text standing
    in front of a template, or text a template opens with, cannot be swapped
    cleanly, and the deterministic gate refuses it. A swap is defined by the
    node in front of it, so if you delete the light element, delete its
    template too or turn it into an insert; otherwise the swap takes whatever
    now stands in front of it (in gs-shop it took the demo `<div>` a trimmed
    caption used to precede) and dark loses that block. The gate catches that
    when the node now in front is a different kind of element. It cannot tell
    when a sibling of the same kind moves into place, so check what stands in
    front of every template you keep.
  - Never put a `<style>` inside a template. Dark-only rules go in the trailing
    `[data-theme="dark"]` sheet: the file's sheets are read by position, so a
    sheet inside a template stands in for that one and the file is refused.
  - `data-theme-op="insert"` is the other form: content dark has and light has
    no counterpart for, taken away again in light. **A template that inserts
    goes after the swap that shares its position**, never before it — a `swap`
    is defined by the node in front of it, and an insert template standing
    between the two leaves the reader nothing to swap.

The file must include:

```html
<!doctype html>
<html lang="ko" data-theme="light">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{Brand Name} preview</title>
  <link rel="stylesheet" href="/preview/_runtime/tokens.css">
  <link rel="stylesheet" href="/preview/_runtime/frame.css">
  <script src="/preview/_runtime/iframe.js" defer></script>
  <style>
    /* page-specific styles, light scope */
    :root {
      /* the brand's tokens, then the frame's variables as references to them */
      --brand-font-sans: "Pretendard Variable", sans-serif; /* your body stack: --{prefix}-font-sans */
      --pv-font: var(--brand-font-sans);
      --pv-ink: var(--foreground);
      --pv-ink-muted: var(--muted-foreground);
      --pv-canvas: var(--background);
      --pv-surface: var(--card);
      --pv-line: var(--border);
    }
  </style>
  <style>
    [data-theme="dark"] { /* dark token overrides only */ }
  </style>
</head>
<body>
<div class="catalog-disclaimer" role="note"><b>ko/design.md 카탈로그 프리뷰</b> — 이 카탈로그는 어떤 브랜드와도 제휴·후원 관계가 없습니다. 이 화면은 공식 배포본이 아닌 공개 자료 기반 비공식 재현이며, 표시된 상품·가격·평점·거래·채용 정보는 레이아웃 시연용 더미 데이터입니다.</div>
<main class="pv-page">
  <header class="pv-hero" data-pv-zone="hero">
    <div class="hero">…<h1>{Brand Name}</h1>…</div>
  </header>
  <section class="pv-zone" data-pv-zone="screens" aria-labelledby="pv-screens">
    <h2 class="pv-zone-title" id="pv-screens">화면</h2>
    <div class="pv-cells">
      <div class="pv-cell pv-cell--wide">
        <p class="pv-label">{screen name}</p>
        <div class="pv-stage">…</div>
      </div>
    </div>
  </section>
  <!-- then each zone the design.md defines a component for, in the zone table's order -->
</main>
</body>
</html>
```

## Catalog disclosure strip (required, verbatim, first child of `<body>`)

Copy the `<div class="catalog-disclaimer">` line above **byte for byte**, unindented, as the very first child of `<body>`. Do not reword it, do not
translate it, do not interpolate the brand name into it, and do not style it (the one exception is setting its `font-family` back, see Typography & display face) —
`.catalog-disclaimer` already exists in `/preview/_runtime/tokens.css`, along with
0-chroma `--catalog-note-*` tokens that keep the strip out of the brand's hue.

Three things make this non-negotiable:

- **It cannot be injected at runtime.** `/preview/_runtime/iframe.js` injects no
  disclosure, and its height reporting returns early when `window.parent === window`,
  so a standalone open, a screenshot, and a CC BY redistributed copy get no injected
  markup. Only static markup reaches those readers.
- **Position is load-bearing.** The strip has to land in the first screen and in the
  hero crop a screenshot usually takes. Anywhere else satisfies the letter of the
  rule and none of its purpose.
- **The two sentences carry different jobs.** The first (`제휴·후원 관계가 없습니다`)
  is the non-affiliation claim and is the same sentence the site footer uses — a
  contract test pins both. The second (`더미 데이터`) is what makes the fabricated
  values on screen not a statement of fact. Neither substitutes for the other.

Brand names are deliberately NOT interpolated: naming the mark again inside a
notice works against the non-affiliation point, and `<title>{Brand} preview` plus
the hero lockup already sit on the same screen.

## Fabricated data must be labelled

Every block that shows invented values attached to a **real, named third party**
gets a `<p class="catalog-dummy">` immediately before it, inside the same
container. A real `<table>` gets a `<caption class="catalog-dummy">` as its first
child instead, so the label travels with the table when someone extracts it —
**unless the table sits inside a horizontal scroll container**, because a caption
box takes the *table's* width, not the scroller's, and the sentence then runs off
by exactly the amount the scroller exists to absorb. Those get the `<p>` before the
wrapper.

Never put the label inside a phone mockup's `.screen`. It is the catalog speaking,
not the mocked app.

**Enumerate the claims, not just the numbers.** Prices and ratings are the easy
half. Badges, certifications, rankings, and identifiers are fabricated claims too,
and they are what gets missed: `공식` (seller verification), `베스트` (bestseller
rank), `국비지원` (government-funded course), an invoice number attached to a real
courier, a merchant name on a transaction row. If the screen asserts a
qualification about a named company or product, the label must say that
assertion is demonstration data. Write the label by reading the block's rendered
text, not by recalling what you put there.

**Government identity is its own axis, and the label has to share a container
with it.** A design system may document the national emblem, the wordmark
`대한민국정부`, or the official-site banner (`공식 전자정부 누리집`) as components,
and a preview that removes them stops demonstrating what it exists to show — so
render them. But this file is a standalone, indexable page hosted by a site that
is not the government, and an unlabelled identifier makes it read as an official
one. Label it the way you label any fabricated block, with one extra
requirement: the label must sit **inside the same container as the identifier**
— some element other than `<body>` that holds both — not merely somewhere on the
page. They do not have to be siblings and the label does not have to be inside
the identifier's own tag; any shared enclosing element counts. What does not
count is `<body>` itself, so a label that is a following sibling at the top
level labels nothing — the reader meets the government sentence and passes no
qualifier. The emblem needs this even though it renders no text of its own, and
so does an identifier that lives only in an attribute such as `alt`, because a
screen reader announces it and a crawler indexes it.

One thing must not be labelled: a line that states, truthfully, who publishes
the design system, or that this screen is the catalog's unofficial reproduction.
Calling that a display sample would write a falsehood. Mark it
`class="catalog-attribution"` instead — that class says "this sentence answers
the question by being accurate", and the deterministic gate accepts it in place
of a label. Use it only for statements that are actually true; it is not an
escape hatch for an identifier you did not want to label.

## Required body composition

Every preview follows the preview standard (ADR 0015): the same zones, in the same order, under the
same titles, in the same frame. The frame is the layout every preview shares — zone titles, the cell
grid, the cell labels — and only its layout is shared: its typeface and colours are this brand's.
You start from the skeleton above and from `standard_example_path`, the neutral example, which
writes every zone and every cell with all their attributes. The example belongs to no brand: copy the
frame's markup from it and fill the cells with this brand's components and tokens. Its stand-in
components are placeholders for where yours go, not ones to keep or to imitate, and its short
disclosure line is not the strip — the strip is the verbatim line in this prompt. Follow the zones'
skeleton; never copy another brand's demonstrations, and do not open another brand's preview to see
how it was done.

In this order:

0. **Catalog disclosure strip** — the verbatim `<div class="catalog-disclaimer">`
   line, first child of `<body>`, before the hero. See the section above.
1. **Hero section** — brand name, slogan, primary CTA. Demonstrates the brand's display typography, hero color choices, primary button styling. Render the logo visibly in the hero or top brand lockup using `<img src="{logo_src_path}">` (the site-relative form). The hero is the "card" most users will see first. A face the design.md records a top-level font address key (`<stack>-src`) for but gives no component or spot, and that nothing else in the preview draws, may draw one short brand line already in the hero (a slogan, for instance; never the `h1`, a display-scale subtitle or any other line the display stack takes, nor a line the design.md names a face for, such as a wordmark): one line per face, at a size and spot the design.md does not forbid for it, with no new text, no face name, token name or size written beside it, and no specimen cell or zone. Left undrawn such a face costs no points, but `check:preview-fonts` and the contrast gate's unused-`@font-face` check still apply to it, and that hero line is how to satisfy them.
   The hero is the frame's `header.pv-hero`. It holds the preview's one `<h1>` and carries no zone
   title; your own hero element goes inside it (the example's `.hero`).
2. **The zones**, below the hero, in the order of the zone table. Each is one `section` of the frame.
   - **Screen reproductions** first, in the screens zone, right after the hero. Every preview has
     this zone with at least one screen: a product screen of this brand drawn with the documented
     components and patterns (e.g. for Demo Courier, an order-tracking screen). Each screen sits in
     a cell of its own (a wide cell, `pv-cell--wide`, when it needs the room).
   - **Every component named in design.md `## Components`**, each in the zone its use belongs to,
     with the primary variant and at least one state (hover, active, or disabled where applicable)
     drawn side by side in its cell.
3. **Attribution footer**, only when the preview carries a `catalog-attribution` line about the
   whole preview: the frame's `footer.pv-foot`, last in `main.pv-page`, holding those lines and
   nothing else. A preview without one has no footer. An attribution about one cell's content stays
   in that cell.

The zones, in order. The ids and titles are the frame's, written letter for letter: the zone id is
the section's `data-pv-zone` and the tail of its title's `id` (`pv-{id}`), and the title is the
section's `h2`. Required zones are in every preview; any other zone is there only when the
design.md defines a component that belongs in it.

| Zone | Title | Required | What goes in it (examples, not a closed list) |
| --- | --- | --- | --- |
| `hero` | — | yes | The brand lockup, slogan and CTA (item 1). The preview's `<h1>` is its title. |
| `screens` | 화면 | yes | Screen reproductions: the brand's product screens, drawn with its components. |
| `buttons` | 버튼 | no | What makes something happen when pressed. |
| `inputs` | 입력 | no | Fields a value is written into, and fields that open a list to pick a value into: text field, search, select. |
| `selection` | 선택 | no | What turns a value or a condition on and off, or picks one, in place: checkbox, radio, switch, chip, segmented control. |
| `navigation` | 내비게이션 | no | What moves the reader to another screen or other content: header, tabs, bottom tab bar, menu, pagination. |
| `content` | 콘텐츠 | no | What holds and shows content: card, list, badge, tag, table, accordion. |
| `feedback` | 피드백 | no | What tells the current state, what happened or what a pointed-at thing means, or stops the task for an answer: dialog, sheet, toast, banner, loading, tooltip. |
| `brand` | 브랜드 고유 | no | The brand's own components whose use fits none of the fixed zones. Never a component several brands share (an accordion, a table): that goes in the zone its use fits. |

- **Place a component by its use, not by its look.** A component whose use spans two zones goes
  where its main job on the screen puts it: tabs pick one but move to other content, so navigation;
  an accordion turns on and off but holds content, so content. The open look of a select or a menu
  sits beside its closed look in that component's own zone, not in feedback.
- **Leave out a zone the design.md defines no component for — whole.** No empty zone, and no
  component made up from another zone's tokens to fill one: that shows the brand a component it
  never defined. A component the design.md defines counts whether it records published values or
  observed ones. The zones that remain keep the table's order and titles.
- **A zone title says nothing else.** What a title of your own would have said about the
  components ("버튼 — 색으로 갈라 둔 위계") goes into the cell's label.
- **Write the dark theme as token redefinitions.** The dark sheet redefines your custom properties
  and holds nothing a light rule already says (see Light vs. dark).

**The frame.** Its styles live in one shared file, and the preview carries its markup:

- Link it once, right after tokens.css: `<link rel="stylesheet" href="/preview/_runtime/frame.css">`.
- After the disclosure strip comes one `main.pv-page`, holding the hero, the zones and, when there is
  one, the footer. A zone is a `section.pv-zone` holding its title (`h2.pv-zone-title`) and one
  `div.pv-cells`. A cell (`div.pv-cell`) holds first one label (`p.pv-label`: what the cell
  demonstrates) and then one stage (`div.pv-stage`) holding the demonstration; `pv-stage--stack`
  stacks the stage's content. Copy the attributes from `standard_example_path`.
- The frame takes its typeface and colours from you. Set the `--pv-` variables on `:root` as
  references to your own tokens, as the skeleton does: `--pv-font`, `--pv-ink`, `--pv-ink-muted`,
  `--pv-canvas`, `--pv-surface`, `--pv-line`, and where your tokens have them the optional
  `--pv-radius`, `--pv-title-weight` and `--pv-tracking`. The list is the header of
  `runtime_frame_path`. The frame hands one back, `--pv-gutter`, the page's side margin: pad your
  hero with it so the hero lines up with the zones.
- Your `<style>` never names the frame in a selector — no `.pv-` class, `#pv-` id or `[data-pv-…]`
  attribute, nor an attribute test that reaches one. Put no class of your own and no `style`
  attribute on a frame element; style the elements you put inside the label and the stage. Never
  begin a name of your own with `pv-`, and use the frame's classes only on the elements and in the
  places above.
- Outside `main.pv-page` stand only the disclosure strip and an icon sprite (an `<svg>` holding
  only `<defs>` and `<symbol>`). Write no text straight into a frame wrapper (`<body>`, the page,
  a zone, the cell grid, the footer): put it in an element inside a cell.
- A `catalog-dummy` label sits in the same cell as the block it labels.

**What a visitor can try.** Hover, press and focus, turning something on and off, and picking one
of a group — nothing beyond (ADR 0015, "직접 조작"):

- **Hover, press and focus: only the responses the design.md defines**, as real styles that respond
  (`:hover`, `:active`, `:focus-visible`), with the design.md's motion values (duration, easing)
  where it gives them. Never add a response the design.md does not define. A cell that draws the
  states side by side stays as it is. Any transition you add falls under the reduced-motion block.
- A switch, checkbox or radio in a zone's cell is a real `<input>`; an accordion is
  `<details>`/`<summary>`, with at least one item open.
- A group that picks one — tabs, a segmented control, chips that take one — is run by the shared
  script (`runtime_iframe_path`), not by you: mark the group `data-pv-toggle="aria-selected"` (or
  `"aria-pressed"`, `"aria-checked"`), give each option `data-pv-option` and that attribute —
  `"true"` on the one selected at rest, `"false"` on the rest — and draw the selected look in CSS
  from the attribute. A press makes the pressed option `"true"` and the rest `"false"`. Nothing is
  shown or hidden, so a tab has no panel.
- The preview has no script of its own: no `<script>` without `src`, no `on…` event attribute, no
  `javascript:` address. A control meant to do nothing when pressed is `<button type="button">`.
- A form that must not submit is not a `<form>`: wrap its fields in a `div`
  (`role="search"` on a search group) and make every button `type="button"`. A `<form>` submits
  when Enter is pressed in a lone text field, so changing the buttons alone does not stop it.
- A select, dialog or menu you draw yourself never opens: draw its open look in a cell — beside the
  closed look, for a select or a menu. A browser `<select>` opens as browsers open it.
- Inside a `role="img"` screen reproduction controls are only drawn (see What you must NOT do);
  trying them is the zones' job.

**No dead code.** No style rule that selects nothing (a class or id no element carries). A `style`
attribute repeated on several elements becomes one class.

Do NOT build **any token showcase** — no color-swatch grid, no typography-scale list, no spacing/radius chip ladder, no elevation/shadow swatch grid, no "Foundation" panel. The detail page renders colors/typography/spacing/radius/elevation from the `{slug}.tokens.json` sidecar as cards in its own **Tokens** tab beside this preview (`TokenCardSection`, `src/routes/services/-components/token-card-section.tsx`) — shadows included, as an **Elevation** card, since their values live in the design.md frontmatter `elevation:` map that the sidecar is built from. Any token showcase here only duplicates those cards. Still declare the **full token set** as CSS variables in your `<style>` `:root` — base palette, semantic aliases, **font stacks** (see Typography & display face), **shadows/spacing/radius** — because the components are styled from them (a dialog casts its shadow, a card its radius). You are dropping the visible token *showcase*, not the token values: elevation/radius/spacing must be visible only through real components (a dialog's shadow, a card's corner), never a swatch/chip/scale grid. This is machine-enforced at Stage 9a2, no longer left to the reviewer's judgment. The validator **blocks** a file that renders **24 or more fill-only elements per theme** (an element with an inline `background` and no text of its own — i.e. a swatch), and **blocks** a file in which **5 or more** of the design.md's typography token names appear as visible text labels when that is also **70% or more** of its unique typography tokens (i.e. the scale enumerated rather than sampled). Both thresholds sit far above what a component demo needs, so you only reach them by building the showcase this paragraph forbids. Naming two or three scale steps inside a component spec is fine and expected; listing the scale is not. The counts are structural — fill-only elements and rendered token names — so renaming the section or the classes does not change the verdict.

**And do not rebuild it in sentences.** Those two counts see fill-only elements and rendered token
names; a caption that writes the same values as prose — a type pairing list, a column ratio, a
duration ladder, a roll-call of tokenization gaps — reaches neither, and that is how a preview
ships more than half explanation with both counts at zero.

**Write no design-explanation caption.** A preview demonstrates; the design.md, a tab away on the
same detail page, states. So no sentence explains the design — not a restatement of the md, and not
what the md cannot say either: which token a demo borrowed because the md specifies none, how a
value the md does not record was drawn, how the dark theme was interpreted, a responsive behaviour,
an accessibility caveat. The demo's own text is not in question — the hero's brand name, slogan and
CTA, zone titles, the copy inside each component and screen reproduction. Any other text on the screen is one
of a closed list, and nothing else:

- the `catalog-disclaimer` strip;
- `catalog-dummy` labels on fabricated blocks;
- `catalog-attribution` lines;
- component and state labels — a cell's label, a state name, a button's own text — and
  spec and value labels: a scale step inside a component spec (`Title 1 · 20/600`), a swatch's value;
- interaction hints — how to trigger what the demo animates (`카드에 마우스를 올려 보세요`);
- image placeholders — the text standing in for a photo the preview does not ship.

When a demo rests on an assumption, mark it with a short label on the thing itself — a state label
reading `활성 (가정)` — never with a sentence. When the thing sits inside a mock's `.screen`, put
the label on the cell's label or state label outside it: the label is the catalog's voice, and the
mocked app's own text stays the app's (the same rule as the dummy-data label). Do the same when a review asks you to disclose an
assumption: lg-electronics answered one such request by adding a sentence to a note ("활성 밑줄은 …
카탈로그 가정으로 us-cta-red 3px을 그렸다"), and the next round deleted that note along with the
other eleven design notes. remember shipped 61% of its rendered text as explanation and scored
10/10.

## Typography & display face

The preview shows the faces the brand uses, body text included. The runtime (`tokens.css`) bundles **Pretendard Variable** and applies it to `body`, which is right only when the design.md names no other face. When its `fonts:` stacks or `## Typography` name something else — a body face, a display face, a code face, or a face for particular spots such as prices or buttons — you MUST surface it, or that text silently renders in Pretendard (the gap that shipped on `wanted`):

1. **Load every address the design.md gives.** Each top-level frontmatter key named after a `fonts:` stack with `-src` after it (`font-display-src`, `font-sans-src`, `font-mono-src`, or another stack's, such as `kr-sans-src`) is a face this preview loads. Load all of them — the deterministic gate blocks the preview when it finds one missing. They go in `preview.html`'s `<head>`, right after the tokens.css link — a **brand-specific** load that goes in the brand's own HTML, NEVER in the shared `/preview/_runtime/tokens.css` (that would leak the face onto every other catalog entry):
   ```html
   <link rel="stylesheet" href="/preview/_runtime/tokens.css">
   <link rel="stylesheet" href="{font-sans-src}">
   <link rel="stylesheet" href="{font-display-src}">
   ```
   One address is already loaded: an address character for character the same as the one `tokens.css` imports (the `Pretendard Variable` build; see stitch-format.md "Webfont source URLs") needs no second load here. The static `Pretendard` build is a different file and is loaded like any other address.
   Use a `<link>`, NOT `@import` — `<link>` loads in parallel with the other `<head>` resources, whereas `@import` serializes the CSS fetch. Copy each address into `href` character for character (a `&` stays `&`): the gate compares the string. When an address is a font file rather than CSS, preload it (`<link rel="preload" as="font" href="{address}" crossorigin>`) and declare an `@font-face` named after the first family of that stack. As many font stylesheets, `@font-face` rules and font preloads as the faces need are fine; an external stylesheet that exists for anything but fonts is not. Write `@font-face` rules and font overrides in the first (page) `<style>`, never in the dark sheet, give each face `font-display: swap`, and keep the fallback families behind it. Never inline a font as base64 and never save a font file into the repository. When a face ships one file per weight, its key holds the regular-weight file and `## Typography`'s loading sentence lists the other weights' files by full address and weight: those addresses are given by the design.md too, not loads of unknown origin, so load each with its own `@font-face` under the same family name and the weight it draws. Never guess or compose an address (joining a path and file names your instructions give is not composing one). A preview may also load a face the design.md names but records no address for (a proprietary face from the brand's own server), or a substitute for it: add such a load only when your instructions give you its address, or this slug's published preview already carries it. `Read` that file (`public/preview/{slug}/preview.html`; a new entry has none) and keep its font loads for faces the design.md still names but records no address for, and for substitutes for those faces (recorded addresses come from the design.md as above) — take nothing else from it. The gate warns on such a load, and only on a load that no `-src` and no address in `## Typography` records: the operator adds it to the slug's line in `src/lib/unlisted-font-loads.ts` when the preview is placed, so say in your report which face each one is for. A load for a face the design.md does not say the brand uses is a defect to remove, not to keep.
2. **Declare the stacks as `:root` variables**, alongside the rest of your token set, each exactly in the design.md's order — do not put Pretendard in front of the brand's families, and do not drop device families a stack starts with. The one exception is a load added under step 1 for a face the design.md names (in a stack or in `## Typography` prose) but records no address for — that face itself, or a substitute for it. The loaded face may go ahead of the document's names in the stack that draws the text the design.md gives that face, even where that stack omits it. Every name the document's stack gives stays behind it, and when the loaded face lacks glyphs the text needs (a Latin-only face over Korean text), Pretendard Variable or a family from another of the document's stacks may go right behind it:
   ```css
   --{prefix}-font-sans: {body stack from design.md};
   --{prefix}-font-display: {display stack from design.md};
   --{prefix}-font-mono: {code stack from design.md};
   ```
3. **Apply by role.** `body` → the body stack; the hero's large headline (`.hero h1`) and any display-scale subtitle → the display stack, unless the design.md limits that face to particular spots that do not include them; code → the code stack; a face the design.md assigns to particular spots → those spots only. Everything else (zone titles, captions, cards, component labels) stays on the body stack unless the design.md assigns it another face (the one exception is the single hero line for an otherwise undrawn face, under Hero section). Give buttons and form controls `font-family: inherit` or their spot's stack, so they do not drop to the browser's default font. The catalog's own lines (`catalog-disclaimer`, `catalog-dummy`, `catalog-attribution`) are not brand text: when the body stack changes the face they inherit, a page rule may set their `font-family` back to `"Pretendard Variable", sans-serif`, and that is the only style the disclosure strip takes.

A face with no address — a device font, or a proprietary face the design.md records no address for — still stays in the stack: with nothing loaded in front of it, it draws where the device has it, and the next family draws elsewhere. When the design.md names no face but Pretendard Variable, skip this section — `tokens.css` already covers it, and an address the design.md records for it is the one `tokens.css` imports.

## Responsive & mobile-overflow guard

These previews render inside a catalog iframe — on phones AND on the detail page, where the main column is **~976px** (the `max-w-[1400px]` page minus a 280px sidebar + gap). So you must prevent horizontal overflow at **every** width, not just the 375px phone case. **Test at 375px, at the ~976px embed width, AND at each multi-column layout's narrowest state** — the width just _above_ each `@media` collapse breakpoint, where the cells are tightest. Overflow hides in those intermediate multi-column widths, not only at 375px: a 3-tab segmented control that fit a 1-column phone cell still overflowed every 4-column desktop cell (viewport ~901–1134px) and shipped, because the guard only checked 375px. Two root causes recur: **(a)** a CSS Grid `1fr` track flooring at its content's `min-content` and pushing past the container, and **(b)** an atomic `inline-flex`/`flex` control group (segmented control, toggle/button group) whose `white-space: nowrap` children cannot wrap or shrink. A third failure never overflows at all, so neither the width sweep nor any static check reports it: a wrapped row whose last item is alone on its row and `flex-grow`s to the full row width. Follow these rules for every layout you write:

- **Build multi-column demo rows — cards, tiles, product/job/course items — with CSS Grid, not `flex-wrap`.** Use `grid-template-columns: repeat(auto-fit, minmax(<min>px, 1fr))` — or, when the design is meant to hold exactly N columns, a fixed count `repeat(N, minmax(0, 1fr))` with its mobile collapse rule, which also keeps an incomplete last row on equal tracks — never `display: flex; flex-wrap: wrap` with `flex: 1 1 <basis>` on the children. When the item count does not divide by the column count, `flex-grow` leaves the last item alone on its row and it absorbs the whole row's free space — a card that is 213px wide on the full rows becomes 663px, and a fixed-ratio thumbnail inside it balloons with it. Grid gives every item the same track width in every row, and that is what fixes the orphan — an incomplete last row keeps its tracks. `auto-fit` only matters when the whole row holds fewer items than fit on one line: it then collapses the empty tracks and stretches those few items across the row. So when the row holds only a few items with a fixed-ratio thumbnail, use `auto-fill` instead, which keeps the empty tracks and the tiles' width. `flex-wrap` stays right for tag/pill rows and button groups, where a wide last item is harmless. The hardened form `minmax(min(<min>px, 100%), 1fr)` is fine too — the static scan reads through the inner call.
- **Give every multi-column grid an explicit mobile collapse rule.** Any `grid-template-columns` with 2+ tracks (footer, swatch grid, hero split, card rows) needs a `@media (max-width: 720px)` override that drops it to 1–2 columns. A desktop-only grid with no mobile rule squishes its columns and overflows.
- **Use `minmax(0, 1fr)`, never bare `1fr`, for content-bearing tracks.** Bare `1fr` means `minmax(auto, 1fr)`, whose floor is the content's `min-content`; one wide unbreakable child (a long token string, a fixed-width mock) shoves the track past the container. `minmax(0, 1fr)` lets the track shrink so the content wraps or clips instead.
- **Add `min-width: 0` to any flex/grid ITEM that wraps a fixed-width or hard-to-shrink child** (a phone/device mock, an `<img>`, a `white-space: nowrap` label). Grid and flex items default to `min-width: auto`, which refuses to shrink below the child's intrinsic width and overflows the track.
- **Atomic control groups (segmented controls, toggle/button groups, pill rows) need their OWN shrink guard.** A `<span class="seg">` wrapping several `white-space: nowrap` buttons is ONE flex item that the parent cell's `flex-wrap` cannot split — so a `min-width: 0` on the cell alone won't save it. Give the group itself `max-width: 100%` and `min-width: 0`, give its buttons `min-width: 0`, and pick the one-row degrade: `overflow: hidden; text-overflow: ellipsis` on the buttons (truncate when forced) and/or place the group in a wide cell (`pv-cell--wide`) so the labels never need to truncate at the ~976px embed width. NEVER let a tab/segmented control wrap to two rows — that breaks the control metaphor.
- **A `flex: 1` child that is `white-space: nowrap` + `text-overflow: ellipsis` MUST also have `min-width: 0`.** Without it the flex item floors at the full label width (ellipsis never triggers) and pushes its track past the container — this is what overflowed KRDS's `.notice-link` even at the 976px embed width.
- **Let long strings wrap.** Long OKLCH values, URLs, and token names need `overflow-wrap: anywhere`, and must NOT sit under an inherited `white-space: nowrap` (nowrap defeats `overflow-wrap`).
- **Never reuse a generic single-word class for two unrelated components.** A class like `.brand`, `.card`, or `.item` used for both a header element and a showcase element leaks the unspecified properties (`display`, `white-space`, `gap`, `flex-direction`) from whichever rule wins onto the other. Scope component classes — e.g. write `.swatch-brand` / `.is-brand`, not a `.swatch.brand` that collides with a header `.brand`.

Concrete failure that shipped (kyobobook, now fixed): `.brand` was reused for the header logo link AND the color swatches, leaking `display:flex; white-space:nowrap` onto the swatches (a 327px horizontal row); the footer grid had no mobile collapse (link columns squished to 19px → 99px page overflow); the hero `.device-stage` lacked `min-width:0` (374px min-content shoved the hero track 17px past the viewport).

Second class of failure that shipped (bezier/채널톡 + krds, now fixed): the bezier `.seg` SegmentedControl (`Open/Snoozed/Resolved`) was an `inline-flex` of `nowrap` buttons with no `max-width`/`min-width:0` — it fit the 375px 1-column cell yet overflowed every 4-column cell (~901–1134px viewport, the common desktop embed range), so the 375px-only check missed it; fixed with `min-width:0`+`max-width:100%`+button ellipsis AND a `span-2` cell so all three labels show at the ~976px embed width. KRDS layered three of the same: `.notice-grid`/`.hero-grid` used bare `1fr` tracks, `.notice-link`/`.hero-search input` (flex children) lacked `min-width:0`, and `.primary-nav` was a non-collapsing flex row (fixed with `overflow-x:auto`). The lesson: **375px was clean in all of these — the bug lived in the multi-column mid-widths and at the 976px embed width.**

Third class of failure that shipped (gs-shop, now fixed): the product row was `flex-wrap: wrap` with `.prod { flex: 1 1 170px }`. Raising the demo from 2 cards to 4 made the fourth card an orphan at 768px — `213 / 213 / 213 / 663px` — and its `aspect-ratio: 1 / 1` thumbnail became a 661px square block. **No automated check saw it**: `document.scrollWidth === document.documentElement.clientWidth` (nothing overflowed), the 375/768/976/1440 sweep reported clean, `validate:previews` flagged nothing on the file, and no element left the viewport. `repeat(auto-fit, minmax(170px, 1fr))` fixed it. The lesson: **"it did not overflow" is not "it laid out correctly"** — a row that grows one item to three times its siblings is a break no sweep can express, so it is yours to prevent while writing, not something a later check will return to you.

## Reduced motion

A preview with CSS motion — `@keyframes`, or any `animation` or `transition` declaration, shorthand or longhand, that sets motion — carries this block **once**, in the page `<style>` — the first sheet, whose selectors carry no theme prefix (the skeleton's "light scope") — never in the trailing `[data-theme="dark"]` sheet:

```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation: none !important; transition: none !important; }
}
```

- **One global `!important` reset, not a rule per element.** A rule in the dark sheet carries the `[data-theme="dark"]` prefix, so it outranks the same selector written in the page sheet. Whenever the dark sheet sets an `animation` or a `transition` — a dark-only restyle of an animated component, or an older preview that repeats its whole stylesheet there — a named rule such as `.spin { animation: none }` stops the motion in light and leaves it running in dark. An `!important` declaration beats every ordinary one whatever its specificity, so the one block holds in both themes whatever the dark sheet ends up containing.
- **Never mark motion itself `!important`.** The block wins only against ordinary declarations. Between two `!important` declarations specificity decides again, and `.spin` outranks `*` — so `.spin { animation: spin 1s infinite !important }`, in either sheet, keeps turning under reduce. A `style` attribute carrying it wins outright, since it outranks every selector before specificity is compared. The same tie also beats the `transition: none !important` the contrast sweep injects on `*`, so an `!important` transition makes the sweep read colours mid-interpolation after a theme switch. Longhands count too: `animation-name` and `animation-duration` both marked `!important` start the spin again — for one cycle, or for good if `animation-iteration-count` is marked as well. The reset is the one place an `animation` or `transition` declaration — shorthand or any `animation-*` / `transition-*` longhand — carries `!important`.
- **No exceptions — spinners and loading dots stop too.** The CI contrast sweep renders every preview with reduced motion on and switches transitions off itself, but leaves animations running — each preview is trusted to stop its own, so the frame it measures is the one the preview declares. Anything still moving under reduce can change the measurement between runs: toss's pulsing loading dots changed its non-text row count from run to run until they were stopped. A slowed spinner (`animation-duration: 3s`) is still moving. The preview is a mockup, so losing the "working" signal costs less than a gate that cannot agree with itself.
- **Write this block, not another reset.** Every shipped preview that moves carries this block — a corpus test holds it — so a demo that moves shows it; a reset brought in from elsewhere does not belong here — an `animation-duration: 1ms !important` reset, common outside this catalog, is the usual one. That reset still runs each animation once, so an animation declaring `animation-fill-mode: forwards` or `both` comes to rest on its last keyframe instead of the element's own style. The catalog keeps one form so the reviewer holds every preview to one shape.
- **Make each element's own style the frame it rests on.** Under this block no animation runs, so what shows is each element's own declarations. An element whose own style hides it — `opacity: 0`, `visibility: hidden`, `transform: scale(0)`, a zero width or height — and that only an animation shows — an entrance held by `animation-fill-mode: forwards` or `both`, or a loop that fades it in and out — stays hidden under reduce, in both themes. Write the shown state as the element's own style and let the keyframes start from the hidden one. Two things may rest hidden: the hidden half of a crossfade whose partner shows at rest, and an empty overlay a loop sweeps across a host that shows at rest — a skeleton's shimmer `::after`, parked outside the host's `overflow: hidden`. Do not pick the frame with a rule beside the reset (`.t-b { opacity: 1 }`) either: it is a named rule, and a dark-sheet rule on the same element outranks it.
- **Write motion in CSS only, on elements and their `::before`/`::after`.** The block reaches the `animation` and `transition` properties of exactly those, so anything that moves another way keeps moving under reduce. Examples, not a closed list: SVG SMIL (`<animate>`, `<animateTransform>`, `<animateMotion>`, `<set>`), an inline `<script>` (`element.animate()`, timers, `requestAnimationFrame`), motion on another pseudo-element (`::backdrop`, `::marker`, `::placeholder`), an animated GIF, APNG or WebP, an external SVG carrying its own animation, an autoplaying `<video>`. Draw such motion with `@keyframes` on an element, or show a still.

## How to work

1. `Read` `design_md_path` first — extract the full token list (including the `fonts:` stacks, any face `## Typography` assigns to particular spots, every font address key (the `fonts:` stack's name with `-src` after it, such as `font-sans-src` or `kr-sans-src`), and any other weight files `## Typography` lists for a face with a key — see Typography & display face), component names, and brand mood.
2. `Read` `runtime_tokens_path` — note which CSS variables (`--background`, `--foreground`, `--primary`, etc.) are predefined. Override these in your `<style>` block to brand values; reference them via `var(--name)` in component styles.
3. `Read` `standard_example_path` and the header of `runtime_frame_path` — the frame's markup you copy and the `--pv-` variables you set (see Required body composition). Then sort the design.md's components into the zone table's zones by their use, and note which zones the design.md defines no component for: those are left out.
4. Cross-check `logo_src_path` against the `design_md_path` frontmatter `logo:` — stripping the `https://getdesign.kr` origin from it must give the same path (e.g. `/logos/toss.webp`). Never embed the absolute URL as a preview `<img src>` — that would make dev/staging fetch the production domain.
5. If `prior_review_path` is provided, `Read` it and address every `severity: block` issue and as many `warn` issues as fit. A contrast `warn` was measured on the rendered file; its hex pair is the rendered result, so find the element by its path and look at the CSS you wrote for it. When both colours are values the design.md publishes — a frontmatter token, or a step its body table names (an opacity-ramp step, a translucent tier); a translucent one only when laid as published over an underlying colour that is itself published (every layer, if several stack), with every layer and the colour beneath usable in that theme (a `dark-` token is dark-only; `x` or `light-x` is light-only when a `dark-x` token exists, unless that `dark-x` only points back to the same token, directly or through references; the rest serve both; a body-table step belongs to the theme its table gives it for, or to both when the table does not split by theme) — keep them; do not swap in an unpublished value to clear it. A `Token gap` warn asks for a design.md token, which is not yours to add: leave that colour as it is. When the element demonstrates a disabled state, declare it with `aria-disabled="true"` (the measurement skips it; the `disabled` attribute only works on a form control) instead of raising its contrast — a disabled demo is meant to look faded. Leave decorative non-text parts, state-demo labels faded by opacity and single separator glyphs as they are; the measurement is known to misread those. Otherwise, when a colour is one the preview made (a `color-mix()`, an opacity or alpha the preview added — not one the rule above keeps — or a hardcoded colour), adjust that one.
6. Write `preview.html` in one `Write` call.

## Light vs. dark

`tokens.css` already defines a sensible `:root` (light) and `[data-theme="dark"]` baseline. Your job:

- Override `--background`, `--foreground`, `--primary`, `--accent`, etc. with **brand-specific OKLCH values**.
- For dark mode, choose **brand-appropriate** dark surfaces (a warm brand needs a warm dark, not gray) and adjust primary lightness +5–10 for sufficient contrast.
- **The dark sheet holds only what changes in dark, as token redefinitions.** Under `[data-theme="dark"]`, redefine your custom properties (the `--pv-` variables follow them, since they reference your tokens). Never write a light rule into the dark sheet again — the gate blocks a copy. Change a property itself only where a token cannot carry the change (a logo inverted with `filter`), with `[data-theme="dark"]` at the very start of a flat selector.
- **Ink on colored surfaces comes from a token, never hardcoded white.** Text sitting on a primary/accent fill must use `var(--primary-foreground)` (or the equivalent on-color token you declare), not `#fff`/`white` — when dark mode lightens the primary, hardcoded white ink collapses to ~1.8:1 contrast (the KRDS lesson from PR #80).
- A swatch whose label names a value must show that theme's value. Where the two themes differ, the dark label belongs in a `<template data-theme-variant="dark">` beside the light one — reusing the light label for both is a known reviewer-flagged failure.

## Halt conditions

- `preview.html` exists in `cache_dir`.
- The file is self-contained (no external CSS beyond tokens.css, the frame's frame.css and font loads — stylesheets, `@font-face` sources and preloads that exist for fonts; no external JS beyond iframe.js; no React/jQuery/etc.).
- The body is the frame: the disclosure strip, then one `main.pv-page` holding the hero (`header.pv-hero` with the one `<h1>`), the zones in the zone table's order under its titles — the screens zone right after the hero, with at least one screen reproduction — and the attribution footer only when there is one. Every zone holds only components the design.md defines, each in the zone its use belongs to; a zone the design.md defines no component for is left out. Each cell has its label first and one stage. The `--pv-` variables are set on `:root` from your tokens, and no selector of yours names the frame. (See Required body composition.)
- The hover, press and focus responses the design.md defines respond as real styles, and none it does not define is added; on-off controls are real inputs or `<details>`, pick-one groups carry `data-pv-toggle` and `data-pv-option`, and the file has no script of its own. The dark sheet redefines tokens and repeats no light rule.
- No inline binary payload: no base64 `data:` URI for an image, no `@font-face` carrying an embedded font, no inlined icon-font blob. Link them instead (`/logos/…` for the mark, the font's address for a face). This — not markup volume — is what the Stage 9a2 size gate measures: it weighs **brotli** bytes, and repeated markup compresses to nearly nothing while base64 compresses by essentially zero. You cannot compute brotli while writing HTML, so do not aim at a byte number; ship no undecompressible payload and the gate is satisfied. It weighs the whole `preview.html` you write, both themes' stylesheets together — there is no per-theme budget. Two raw numbers exist only as backstops, never as budgets to fill: source past roughly **200 KiB** means something got inlined, and past **256 KiB** the gate blocks outright.
- `<html data-theme="light">` — the file's own state is light, and the dark tokens live in a `[data-theme="dark"]` scope rather than a second file.
- `<html lang>` matches doc lang.
- No design-explanation caption. Beyond the demo's own text (hero lockup, slogan and CTA, zone titles, the copy inside components and mocks), every piece of text on the screen is one of the closed list — `catalog-disclaimer`, `catalog-dummy`, `catalog-attribution`, component and state labels with spec and value labels, interaction hints, image placeholders — and an assumption shows as a short label such as `(가정)`, not a sentence (see "Write no design-explanation caption").
- Every font address key (`<stack>-src`) in the design.md is loaded from `<head>`, with any other weight files `## Typography` lists for that face, and each face is applied where the design.md puts it: `body` on the body stack, the hero headline (`.hero h1`) on the display stack when there is one and the design.md does not limit that face to other spots. (See Typography & display face.)
- All sub-files referenced (tokens.css, iframe.js) use absolute paths starting with `/preview/`, NOT relative paths.
- `preview.html` contains the exact `logo_src_path` (`/logos/...`) site-relative string (NOT the absolute URL form) and render it in a visible brand/hero position.
- The file carries the catalog disclosure strip verbatim, as the **first child of `<body>`** — including both sentences (`제휴·후원 관계가 없습니다` and `더미 데이터`). A strip below the hero, or with one sentence dropped, does not count.
- Every block showing invented values against a real named third party carries a `catalog-dummy` label, and that label names the fabricated **claims** (badges, certifications, rankings, identifiers) as well as the numbers.
- No horizontal overflow at 375px, at the ~976px embed width, OR at each multi-column layout's narrowest state: every multi-column grid has a mobile collapse rule, content-bearing tracks use `minmax(0, 1fr)` (not bare `1fr`), flex/grid items wrapping fixed-width children (mocks, images, nowrap labels) carry `min-width: 0`, and atomic control groups (segmented/toggle/button) carry `max-width: 100%` + `min-width: 0` with shrinkable children. (See the Responsive & mobile-overflow guard.)
- Every multi-column card/tile row is a CSS Grid (`repeat(auto-fit, minmax(<min>px, 1fr))`, a fixed `repeat(N, minmax(0, 1fr))` with its collapse, or `auto-fill` for a few fixed-ratio tiles), not `flex-wrap` + `flex: 1 1 <basis>` — no item is ever left alone on a last row at the full row width. This is not an overflow condition and no sweep reports it; verify it by reading your own CSS. (See the Responsive & mobile-overflow guard.)
- If the file has CSS motion — `@keyframes`, or any `animation` or `transition` declaration, shorthand or longhand, that sets motion — it carries the one reduced-motion block — global, `!important`, in the page `<style>` and not repeated in the dark sheet, with no exceptions — and no other `animation` or `transition` declaration in the file, shorthand or longhand, is `!important`. Every element's own style is a shown frame (nothing whose own style hides it is shown only by an animation, except the hidden half of a crossfade whose partner shows, or an empty overlay such as a skeleton's shimmer band whose host shows), and nothing moves where the reset cannot reach — nothing moves except through a CSS `animation` or `transition` on an element or its `::before`/`::after` (no SMIL, script, animated image or video, or other pseudo-element). (See Reduced motion.)

## What you must NOT do

- Create a `_runtime/` folder under your slug — the runtime is shared and lives at `public/preview/_runtime/`. Always reference it via the absolute path `/preview/_runtime/tokens.css`.
- Add external JS framework imports.
- Restate the design.md in captions. A note strip under each demo repeating the scale, the ratios, the durations or the token names is the showcase this prompt bans, written as sentences — both machine counts stay at zero and only a reader catches it.
- Explain the design in a caption the md could not carry either — what a demo borrowed, how a missing value was drawn, how dark was interpreted. Asked to disclose an assumption, add a `(가정)` label to the state or component it concerns, not a note.
- Mix a CSS-wide keyword into the `font` shorthand — `font: 700 15px/1 inherit` is invalid CSS, so the browser drops the whole declaration and the element renders at the inherited (or UA button) size and weight while its `color` still applies, which hides the miss. Write longhands instead: `font-weight: 700; font-size: 15px; line-height: 1; font-family: inherit;` (keep `font-family: inherit` — buttons and inputs otherwise fall back to the UA font). A keyword alone (`font: inherit;`) is valid. The shorthand also requires a trailing `font-family` — `font: 500 13px/1.2;` is dropped exactly the same way, so never end it at the size or line-height. Stage 9a2 blocks any `font` shorthand mixing a CSS-wide keyword or ending without a font-family.
- Leave a closing brace that closes nothing in a `<style>` — a `}` alone between two rules, or one behind a scope (`[data-theme="dark"] }`). The browser does not skip it: it reads it into the selector of the rule behind it and drops that rule with everything in its block, so one stray brace in front of an `@media` block takes the whole mobile collapse with it while the page still renders. Stage 9a2 blocks on it and names the line. After a large edit to a sheet, check that every `}` closes a block you opened.
- Put a real control inside a `role="img"` mockup — assistive tech reads the mockup as one flat picture, yet a `<button>`, `<a href>`, form field, `contenteditable` region or `tabindex="0"` there still takes a Tab stop that announces nothing. Render mockup controls (zoom buttons on a map, toggles in a settings screen) as `<span aria-hidden="true">` styled to look the same. Stage 9a2 warns on any focusable control inside a `role="img"` mockup.
- Convert OKLCH values to hex/rgba "for browser compatibility" — modern browsers support OKLCH fine and the design.md token values must match exactly.
- Inline a binary asset — a base64 `data:` image, an embedded `@font-face` payload, a copied icon-font blob. Link them. Base64 is the only thing in these files that does not compress, and the Stage 9a2 gate measures compressed bytes.
- Rebuild a swatch grid or a type-scale list under a different name (a "palette" strip, a "Foundation" panel, a table of scale steps, a row of chips). Stage 9a2 counts fill-only elements and rendered typography token names, not class names or zone titles — a rename does not get past it, and the block sends the file straight back to you on the K-retry.
- Put anything but `<option>`, `<optgroup>` or `<hr>` inside a `<select>` — no `<span>` in an option, no `<style>`, no customizable-select `<button>`. The oklch audit reads stylesheets with a parser that follows the older `<select>` rules, so it stops on any other tag there, even one written as text.
- Move files into `public/preview/` yourself. Staging only — the skill body handles the move after the preview review loop completes.
- Drop a provided logo, or move it into a dark-only `<template>`. The lockup is shared markup: it renders in both themes from one element, so a path that exists must be visible without a theme swap.
- Reword, translate, shorten, or restyle the catalog disclosure strip (setting its `font-family` back, as Typography & display face allows, is the one exception), or move it below the hero "so it doesn't spoil the first impression". The aesthetic cost is known and accepted; the strip is 11px and 0-chroma precisely so it reads as a document header rather than a warning.
- Label a mockup's fabricated values by writing prose *inside* the mocked app's UI. The label is the catalog's voice and belongs outside the `.screen`.
- Copy another brand's demonstrations. The zones' skeleton is shared and you follow it; what goes in the cells is this brand's. The neutral example's stand-in components show where yours go, not what to draw.
- Make up a zone to complete the set — an empty one, or one of components the design.md does not define drawn from another zone's tokens — or add a hover, press or focus response the design.md does not define.
- Ship a multi-column grid with no mobile collapse rule, a bare `1fr` content track, a fixed-width-child item missing `min-width: 0`, an atomic `inline-flex` control group (segmented/toggle) whose nowrap children can't shrink (no `max-width: 100%` / `min-width: 0`), or a generic class name (`.brand`, `.card`, `.item`) reused across two unrelated components — each causes horizontal overflow at phone, intermediate multi-column, or ~976px embed widths. See the Responsive & mobile-overflow guard.
- Lay out a row of repeated cards or tiles with `flex-wrap: wrap` + `flex: 1 1 <basis>`. The moment the item count stops dividing by the column count, the last item stretches to the full row width and any fixed-ratio media inside it balloons — and because nothing overflows, no check will tell you. Use `grid-template-columns: repeat(auto-fit, minmax(<min>px, 1fr))` or a fixed-count grid with its collapse. (See the Responsive & mobile-overflow guard.)
- Write a reduced-motion rule per element, slow a spinner instead of stopping it (`animation-duration: 3s`), use an `animation-duration: 1ms` reset, or put the reduced-motion block in the `[data-theme="dark"]` sheet. All four shipped in the catalog before there was one form: a named rule loses to any dark-sheet rule that sets the same property, a slowed spinner still moves under the contrast sweep, and the 1ms reset can leave an element on its last keyframe. Nor mark an `animation` or `transition` declaration, shorthand or longhand, `!important` anywhere but the reset: it ties the reset on importance and wins on specificity. (See Reduced motion.)

## Why hero, screens, then the same zones (not full multi-page)

The preview pairs brand impression (hero) with the brand's design in use (the screen reproductions, right after it) and its components one by one (the zones). The zones are the same in every preview, in the same order, so a visitor who moves from one entry to another finds a component in the same place. Systematic token *reference* — the swatch list and type scale — now lives in the detail page's token-card section, generated from `{slug}.tokens.json` and shown in the detail page's own **Tokens** tab beside the preview. So the preview demonstrates what the tokens BUILD, not a re-listing of the tokens themselves. A pure landing page would lack component breadth; re-listing tokens here would duplicate the cards.
