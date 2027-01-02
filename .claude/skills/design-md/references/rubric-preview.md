# RUBRIC — preview HTML review (10 points; pass: ≥ 8 and no `block`)

The preview-html-reviewer subagent scores `preview.html` against the approved `draft.md` (now `services/{slug}.md`). Reviewer reads only — no edits.

## Item 1 — File structure (2 pts, hard requirement)

The HTML file exists and conforms:

- `<html lang="ko" data-theme="light">` — the file's own state is light; dark is reached by changing this attribute, not by loading another file.
- `<link rel="stylesheet" href="/preview/_runtime/tokens.css">` — absolute path, not relative or under `{slug}/_runtime/`.
- The preview standard's frame and zones — the frame's link (`/preview/_runtime/frame.css`) and markup, the zones in order under their titles, the screens zone right after the hero, each cell's label and stage, no script of the preview's own. The gate checks these; a block from it is this item's.
- `<script src="/preview/_runtime/iframe.js" defer></script>` — required for the parent route to grow the iframe to fit content.
- Page CSS lives in `<style>` blocks inside `<head>`, and the **last one carries the
  `[data-theme="dark"]` scope with nothing after it** — the sheets are read by position, so a
  sheet written after the dark one stands in for it and the file is refused. Two is the floor,
  not the ceiling: a light scope plus the trailing dark scope. Every shipped preview carries
  two or three. Beyond tokens.css and the shared frame (`/preview/_runtime/frame.css`), external stylesheets are for fonts only — as many as the
  page's faces need (`<link>` or `@import`), next to `@font-face` rules with an external
  `src` and font preloads, whether or not the design.md records the address (this item judges only what a load is for; where an address came from is Item 3's check). A stylesheet
  that exists for anything else (a CSS framework, a reset, an icon kit, a site's page
  styles) is a foreign stylesheet.
- No external JS frameworks (no React, no jQuery — these are static HTML pages).
- Transfer size within budget. The gate measures **brotli** bytes, not raw — Vercel serves these files with `content-encoding: br`, so raw size was never the transfer cost. Repetitive markup compresses to nearly nothing; inline binary payloads (base64 `data:` images, embedded fonts) do not compress and cost their full size. The hard caps are **40 KiB brotli** and, as a safety net against generated markup that has run away, **256 KiB raw**. A separate **24 KiB brotli budget is advisory** — the gate emits a `warn` for it, and a warn never costs this item's 2 points; only a block does. The unit is the file a browser downloads — one `preview.html` carrying both themes, not either theme on its own. Without a machine report you cannot compute brotli, so judge the payload instead: a file that inlines no `data:` asset and stays under roughly 180 KiB of source is inside both hard caps.
- Every entry carries a logo, so `preview.html` must contain a `<img src="{expected_logo_src_path}">` rendered in a visible brand/hero position. The required form is **site-relative** (e.g. `/logos/toss.webp`) — NOT the absolute URL (`https://getdesign.kr/logos/toss.webp`) that design.md frontmatter stores. Preview HTML lives inside the catalog site's iframe, so site-relative is correct; the absolute URL exists only in frontmatter so that copied design.md files stay meaningful outside the site.
- The file carries the catalog disclosure strip — `<div class="catalog-disclaimer" role="note">` as the **first child of `<body>`**, verbatim, carrying both `제휴·후원 관계가 없습니다` and `더미 데이터`. In a preview that holds stand-in art the stand-in label follows that text as the strip's last sentence, and that is not a rewording; the Stand-in art section judges the label. It cannot be injected at runtime (`iframe.js` injects no disclosure, and its height reporting returns early when `window.parent === window`), so a standalone open or a redistributed copy sees only what is in the file. Position counts: the strip has to land in the first screen and in the hero crop a screenshot takes.

**Pass**: 2 pts if all checks pass. 0 pts if any structural element missing or wrong path. No partial credit.

**Failure modes**: writing `tokens.css` as a relative path; creating a per-slug `_runtime/` folder (the runtime is shared); adding `<script src="https://cdn.../react.js">`; inlining the hero image as a base64 `data:` URI, or embedding a webfont as `@font-face { src: url(data:font/woff2;base64,…) }` instead of loading it from its address — base64 is the one payload in these files that brotli cannot recover, and it is what the size cap exists to catch; frontmatter says `logo: https://getdesign.kr/logos/toss.webp` but `preview.html` omits the `<img src="/logos/toss.webp">` site-relative form (or worse, embeds the absolute URL itself in `<img src>`); the disclosure strip is absent, reworded, moved below the hero, or reduced to one of its two sentences.

## Item 2 — Color fidelity (2 pts)

The preview is a **component demo**, not a swatch catalog — the standalone color-swatch grid moved to the token cards (`{slug}.tokens.json`, rendered on the detail page). Color fidelity is therefore checked in **application**: the brand/semantic roles documented in `## Colors` (primary, accent, surface, text, state colors) are visibly applied to components with their exact OKLCH expression — character-for-character, no rounding, no hex/rgb conversion — through CSS custom properties (inline `:root` or inherited from tokens.css).

**Only a colour the preview draws with counts** — on a component, on the page itself or through the shared frame. A role that is declared and drawn nowhere is an unused role, the same as one left out; a role drawn from an OKLCH literal is used. The preview declares only the tokens it draws with, so a palette step the design.md gives no role and no component needs is no miss when it is left undeclared. Mirror the machine report's `warn` on custom properties nothing reads into `issues`; it takes no points by itself.

**Pass criteria**:
- 2 pts: the key roles (primary, accent, surface, text) are applied to real components through tokens with exact OKLCH values, and every documented role is drawn somewhere.
- 1 pt: colors applied but one or two roles hardcoded as hex/rgb, key roles written into styles as OKLCH literals instead of through tokens, or one or two documented roles drawn nowhere.
- 0 pts: ≥ 3 roles missing/unused, or values converted to hex/rgba in component styles.

**Fills copied with a set's shape do not count here.** An icon or picture copied from an openly licensed set, the brand's own included, keeps
the hex its file came with. Take no points for those fills, and do not mirror the machine report's warn about chromatic hex or rgb
values when every such value in the file is one of them (the warn lists only the first five, so look through the file). A fill counts as
copied only when the shape matches the file a row of `index.md` in `art_dir` names and the value is in that file. Judge every other hex or rgb value as above.

**A machine block on this item forces `earned` to 0.** The deterministic gate now checks the swatch catalog clause above: it counts **fill-only elements per theme** — an element carrying an inline `background` with no text of its own — and blocks at **24 or more**. When the machine report carries that block, Item 2 is **0**, adopted wholesale exactly as Item 1 adopts a machine block. Do not re-count it, and do not trade it against how faithfully the rest of the palette is applied: the block says the preview re-lists a ramp the token cards already render, and that is the whole of what this item asks. Mirror it into `issues` as a `severity: block` naming the file.

**Failure modes**: rebuilding a color-swatch showcase grid (that catalog belongs in the token cards, not the preview); hardcoding `#E69245` in a button instead of the documented `oklch(0.7 0.18 50)` token.

## Item 3 — Typography hierarchy (2 pts)

No standalone type-scale showcase — the documented scale lives in the token cards. Typography is checked in **application**: the component demo renders text across the documented hierarchy (display/heading, body, caption at minimum) at the documented sizes/weights. Body text and any face the design.md assigns to particular spots follow what the brand uses, as the design.md's stacks give it — a stack that leads with a brand face or with device fonts is correct as written. When the design.md names no other face, body text in Pretendard Variable (inherited from the tokens.css `body` rule) is correct. Tabular-nums (`font-feature-settings: "tnum"`) used wherever the design.md specifies.

**Brand face check**: for every face the design.md names beyond Pretendard Variable, the preview must (a) apply its stack, declared in the documented order, where the design.md puts it — the body stack on `body`, a `font-display` stack on the hero headline (`.hero h1`, via `var(--*-font-display)` or the stack) unless the design.md limits that face to particular spots and the hero headline is not one of them — and (b) load every top-level font address key the design.md records (the `fonts:` stack's name with `-src` after it, such as `font-sans-src` or `kr-sans-src`), from the `<head>`. The preview gate blocks a recorded address the preview does not load. Where it instead warns that the preview loads its fonts in a way it cannot read, it has checked no address at all, so check each one yourself; where it warns of a style sheet address that does not parse as a URL, nothing loads from that line; where it warns that a recorded address cannot be read as one on another server, it has not compared that one, so check it yourself. When a face ships one file per weight, the key holds the regular-weight file and `## Typography`'s loading sentence lists the other weights' files by full address: those are addresses the design.md gives too, loaded as `@font-face` rules under the same family name, and not loads whose source you cannot trace. An address the same character for character as the one `tokens.css` imports (the `Pretendard Variable` build) is already loaded by the runtime, so a preview that does not load it again is correct; the static `Pretendard` build is a different file and must be loaded. A documented brand face that renders in Pretendard because a load or a stack was omitted is a fidelity miss. A face with no recorded address needs only its stack. A preview may also load a face the design.md names (in a stack or in `## Typography` prose) but records no address for — that face itself (a proprietary face from the brand's own server) or a substitute for it — and put it ahead of the document's names in the stack that draws the text the design.md gives that face, even where that stack omits it. Every name the stack gives stays behind it, and when the loaded face lacks glyphs the text needs (a Latin-only face over Korean text), Pretendard Variable or a family from another of the document's stacks may go right behind it. That is not a defect: none of this item's lines on documented order, on the document's stacks, on a font the design.md does not give, on an overriding `font-family` or on Pretendard put in front counts against it. Nor do they count against setting the catalog's own lines (`catalog-disclaimer`, `catalog-dummy`, `catalog-attribution`) back to Pretendard Variable when the body stack changes the face they inherit: those lines are not brand text. The exemption for a loaded face (not the one for the catalog's own lines) holds only for a load whose address you can trace: the slug's published preview (`public/preview/{slug}/preview.html` as it stood before this work) already carries it, or the instructions for this work (a ticket and the spec it points to, a dispatch) give it, whole or as a path and the file names to join. A load for a face with no recorded address that you cannot trace is judged by this item's ordinary lines and gets a `warn` naming the address and asking where it came from (the machine report's `font-load-unlisted` warn for that address is the same finding: adopt it, do not add a second). A face the design.md records a top-level font address key (`<stack>-src`) for but gives no component or spot, and that nothing else in the preview draws, may draw one short brand line already in the hero (a slogan, for instance; never the `h1`, a display-scale subtitle or any other line the display stack takes, nor a line the design.md names a face for, such as a wordmark): one line per face, at a size and spot the design.md does not forbid for it, with no new text, no face name, token name or size written beside it, and no specimen cell or section. None of this item's lines on a font the design.md does not give or on an overriding `font-family` counts against that line. A preview that leaves such a face undrawn is not marked down for it, but gets a `warn` naming the face: `check:preview-fonts` reports it when it comes from a linked style sheet, and the contrast gate's unused-`@font-face` check when the preview declares the face itself. Where the hero has a line that meets the conditions above, that is the way to draw it.

**Pass criteria**:
- 2 pts: hierarchy visible across components at documented sizes/weights; body and assigned spots on the design.md's stacks and every face with a recorded font address key (`<stack>-src`, with the other weight files `## Typography` lists for it) loaded + applied (a face the design.md gives no component or spot may be left undrawn without losing points, with the `warn` Brand face check describes); sample uses real Korean text for `lang: ko` previews to verify Korean fallback chain.
- 1 pt: hierarchy present but one tier unused or wrong weight.
- 0 pts: single flat text size; text drawn in a font the design.md does not give it (the browser's default, or a system stack the document never names); English-only sample for a Korean-lang doc.

**A machine block on this item forces `earned` to 0.** The deterministic gate now checks the no-standalone-showcase clause above: it counts how many of the design.md's typography token names appear in the preview as **visible text labels**, and blocks when **5 or more** do **and** that is **70% or more** of the design.md's unique typography tokens. Both conditions are required, and the ratio is what separates the two behaviours: naming two or three scales inside a component spec is what this item wants, while enumerating the scale is the violation. When the machine report carries that block, Item 3 is **0**, adopted wholesale exactly as Item 1 adopts a machine block, and mirrored into `issues` as a `severity: block`.

**Failure modes**: rebuilding a typography-scale showcase section (that belongs in the token cards); a `font-family` the design.md never gives overriding its stack somewhere, or Pretendard put in front of the brand's families; a recorded brand face (e.g. Wanted Sans) that never loads — no `<head>` load for its address, the hero headline left rendering in Pretendard; loading a webfont stylesheet via `@import` instead of `<link>` (functional, but `<link>` is required for parallel load — emit a `warn`).

## Item 4 — Component coverage (2 pts)

Each component named in `## Components` of the design.md is visibly rendered in the preview, with documented variants and states (hover, active, disabled where applicable), in the zone the preview standard (ADR 0015) puts it.

**Zone composition.** Every preview shows these zones in this order, under these titles; the required ones are in every preview:

| Zone | Title | Required |
| --- | --- | --- |
| `hero` | — | yes |
| `screens` | 화면 | yes |
| `buttons` | 버튼 | no |
| `inputs` | 입력 | no |
| `selection` | 선택 | no |
| `navigation` | 내비게이션 | no |
| `content` | 콘텐츠 | no |
| `feedback` | 피드백 | no |
| `brand` | 브랜드 고유 | no |

Which use belongs to which zone is defined in ADR 0015's 「구역」 (`docs/adr/0015-preview-shows-screen-then-same-zones.md`): a component goes in a zone by its use, not its look, and one whose use spans two zones goes where its main job on the screen puts it (tabs in navigation, an accordion in content, the open look of a select or a menu beside its closed look in that component's zone). Three cases are settled there: a menu that picks a value to fill in is inputs, and one that moves to another screen or other content is navigation; an input control inside a sheet goes with the sheet, in feedback, when the cell shows the sheet, and in its own zone when the cell shows the control itself; a tab-shaped filter that narrows the list in place by a condition is selection, and one that moves to other content is navigation (a component the design.md describes only as a tab, without saying what it filters or picks, is navigation even when the sample text names states or conditions). The machine gate holds what the HTML alone settles — the frame's markup and link, the zones present in this order under these titles, the required ones there, each cell's label and stage — and its blocks reach this review through Item 1's adopt-wholesale rule. What needs the design.md is yours:

- **No made-up zone.** A zone that is not required is there only when the design.md defines a component that belongs in it. A zone filled with components the design.md does not define (drawn from another zone's tokens to fill the slot) shows the brand a component it never defined: a `block` naming the zone and those components, and at most 1 pt for this item. A component the design.md defines counts whether it records published values or observed ones.
- **Each component in its zone.** A component in a zone its use does not belong to is a `warn` naming the zone it belongs in; however many there are, they cost this item at most 1 pt and none is counted as an absent component, since reading a component's main job can go either way. A zone left out although the design.md defines a component for it is that component missing.
- **The responses the design.md defines.** The hover, press and focus responses the design.md defines respond as real styles (`:hover`, `:active`, `:focus-visible`), with its motion values where it gives them. One it defines and the preview does not carry is a `warn` and counts as a state missing; a response it does not define is a `warn` asking for that response to go. States drawn side by side in a cell stay either way. <!-- copy:focus-floor -->One exception is the frame's, not the brand's: the element drawn right after a hidden checkbox, radio or switch carries `data-pv-mark`, and the frame rings it on keyboard focus. That ring is no undefined response; a missing `data-pv-mark` there is a `warn`. When the drawing does not stand right after the input (a whole tile or row, a mark reached by `for`), the frame cannot reach it: the preview rings it on focus itself, which is no undefined response either, and a drawing with no focus ring at all (nor a defined focus style showing it) is the `warn`, asking for that rule and not for the attribute. For an input outside a picture (an image role), hidden by `opacity: 0` or absolutely positioned at a width of 1px or less, the machine gate already stops one with neither the mark nor a `:focus-visible` rule, led from that input and not only for forced colours, that only that input's focus makes pick an element other than the one right after it; do not repeat what it reported. A hidden input it did not read as hidden (hidden another way, or by a rule its parser does not apply) is yours to check. The gate reads that rule's selector and not what the rule draws, so one that shows no ring is still your `warn`. Either way a defined focus style wins: when it is no outline or sits on another element (the whole row), the drawn element's own outline is off on focus, and two rings stacked is a `warn`. When the defined focus style cannot be seen in some state (a brand hairline on a control filled with brand once it is on), an inset line in the design.md's own colour tokens, or the defined line made thicker, in that state only, is the same floor and no undefined response; an outer ring there, or that state left with no visible focus, is a `warn`. Forced colours (Windows high contrast) erase box-shadow and replace border and background colours, so when the focus of a switch, checkbox or radio is box-shadow or a change of those colours alone, the element that shows that focus (the one drawn in place of a hidden input, a real input styled with `appearance: none`, the whole row) carries an outline while the real input has keyboard focus (the input's `:focus-visible`), and inside `@media (forced-colors: active)` only: inside it when the design.md's focus is an inner line or an outer ring is forbidden, outside otherwise (an outer ring, another form such as a border or background colour change, or no focus style defined). That outline is no undefined response, and what is said above against an outline (the drawn element's own outline off on focus, the `warn` for an outer ring) is about the ordinary colours and does not apply to it; leaving it out, or putting it on the other side, is a `warn`. The same floor covers the control at rest in forced colours: a switch, checkbox or radio run by a real input shows its shape as a border, on filled with the system accent (`Highlight`), a switch's knob visible so that its place tells on from off too, and no tick showing while it is off (one hidden by a transparent colour shows there), whatever the design.md says. The frame draws that on an element marked `data-pv-mark`, so do not ask the preview for it there, with one exception: the only tick it hides while off is an svg directly inside that element. It paints the element's `::before`, `::after` and any other child as a knob while off, so a tick drawn by one of those is the preview's to hide while off, by `display`, `opacity` or `visibility` or by making it only once on, and one that is not is a `warn`. While on, it fills their background only in a switch, a radio and an element marked `data-pv-mark="dot"`, and it knows a switch only by `role="switch"` on the input, so a marked switch whose input lacks that role is a `warn`. A checkbox that is no switch and shows a dot filled by a background carries that value, and one without it is a `warn`, as is a tick inside a marked switch or radio drawn by anything but an svg directly inside that element. Focus takes the place of the border the frame draws, so when the focus outline sits on another element (the whole row) the preview keeps a 1px outline on the shape during focus in this mode, and a shape left with no edge then is a `warn`. Do not ask for anything on a control the browser draws itself, nor for a border and a fill on a radio with no drawn shape (a menu or list row that shows a tick on the picked row alone, visible in this mode). What the frame cannot reach or finish (any other tick drawn as text, a real input styled with `appearance: none`, a whole tile or card, a mark reached by `for`), the preview draws it itself inside `@media (forced-colors: active)` only, in system colour keywords: that rule is no undefined response and no off-palette colour, and a control left without any one of these (the border, the fill, the knob, the hidden tick) is a `warn`, as is a focus outline that cannot be told from that border.<!-- /copy:focus-floor -->

The frame's styles are not in this file: the zone titles, the cell grid and the labels are styled by the shared `/preview/_runtime/frame.css` the preview links. Do not look for those styles in the file and do not mark it down for lacking them — the gate checks the frame.

**Nothing submits.** The gate does not flag a bare `<form>`, so look for one yourself. A `<form>` in the preview is a `warn` that takes no points, asking for a `div` in its place (`role="search"` on a search group) and `type="button"` on every button: a `<form>` submits when Enter is pressed in a lone text field.

**Render size (9a3).** When the machine report carries `render.observed` and an item in its `issues` whose `section` starts with `text elements —`, the preview shows fewer text elements in some theme than the CI contrast job's floor (`MIN_TEXT_ELEMENTS`), and that job blocks the PR on it (ADR 0013). Mirror the item into `issues` as `warn` with its `section` and `fix` — that is how the next author pass learns which theme is short and by how much — and give this item at most 1 pt, however complete the components look. Without that item, judge this item by the criteria below. The count is the text the contrast collector reads, so disabled demos do not raise it; the item's `fix` says what does. Under `render.skipped` nothing was counted: judge from the HTML alone and say so in this item's notes.

**Pass criteria**:
- 2 pts: every named component rendered, in the zone its use belongs to; primary variant + at least one state variation per interactive component; the responses the design.md defines respond; no made-up zone; no thin-preview item (see **Render size (9a3)**).
- 1 pt: most components present but one missing, in the wrong zone, showing only a default state or lacking a response the design.md defines; or a made-up zone.
- 0 pts: ≥ 2 named components absent.

**Failure modes**: naming `EtaBanner` and `RiderMapPin` in design.md but only rendering generic buttons; showing buttons but no hover/disabled states; a feedback zone of toasts drawn from the primary token when the design.md defines no toast; tabs put in the selection zone; a press response the design.md never defines.

## Item 5 — Light↔dark distinction (2 pts)

The `[data-theme="dark"]` scope uses brand-appropriate dark variants — not a literal inversion of the `:root` scope. Specifically:

- Surface colors shift to dark variants chosen to match the brand mood (e.g. a warm brand uses a warm dark, not gray).
- Primary color lightness is adjusted +5–10 (or whatever is needed) for sufficient contrast against the dark surface.
- All component surfaces, text, and accents are updated to dark-mode token values.
- Text remains comfortably legible (WCAG AA contrast at minimum).

**Unused font (9a3).** When the machine report carries an item in its `issues` whose `section` starts with `unused font declaration —`, the preview declares a font in its own `@font-face` that no text asks the browser for. It is not a contrast shortfall and is not part of Item 5's legibility input: mirror it into `issues` as `warn` with its `section` and `fix`, and take no points for it in any item. The loop decision does not read it either; it reaches the author on the next author pass if there is one, and otherwise the person in the final report's warn list.

**Render observation (9a3).** When the machine report carries `render.observed`, its contrast `warn` items are shortfalls measured on the rendered file, and they are this item's legibility input. Mirror every one into `issues` as `warn` — that is how the next author pass sees it — but only some count against the score:

- **Counts:** a **dark-theme text** shortfall where a colour is one the preview made — a `color-mix()`, an opacity or alpha the preview added (not one the next item lets stay), or a hardcoded value. Follow the item's element path to the CSS that colours it: the item's hex pair is the rendered result and will not match the design.md's OKLCH text, so compare declarations, not values.
- **Does not count:** a shortfall between two colours the design.md publishes — each a frontmatter token, or a step its body table names (an opacity-ramp step, a translucent tier); a translucent one only when laid as published over an underlying colour that is itself published (every layer, if several stack), with every layer and the colour beneath usable in that theme (a `dark-` token is dark-only; `x` or `light-x` is light-only when a `dark-x` token exists, unless that `dark-x` only points back to the same token, directly or through references; the rest serve both; a body-table step belongs to the theme its table gives it for, or to both when the table does not split by theme) — the brand's own limit, so both values stay (a step laid over a surface the preview made is a colour the preview made); light-theme shortfalls (this item scores the dark scope); non-text shortfalls; and the shapes the measurement is known to misread — a single separator glyph, a disabled demo drawn only by a class, a state-demo label faded by opacity, a decorative non-text part. A disabled demo should be declared with `aria-disabled="true"` (the `disabled` attribute only works on a form control), which the measurement skips; the others stay as they are.
- **Token gap:** the contrast classifier and the token sidecar read only the frontmatter, so a kept body-table step that is not a frontmatter token is flagged for the design.md. Add one more `warn` with `section: "Token gap"`:
  - **When:** for every body-table step the keep rule above lets stay in a listed shortfall, in either theme and whether or not it is scored here, that has no token in the design.md frontmatter `colors:`. Once per value, however many elements use it.
  - **Not when:** the step is light-only and the md publishes no dark value for it. No frontmatter name can mark such a step light-only (an unprefixed name serves both themes), so it stays in the body table with no warn.
  - **`fix`:** name the value and its body table row, and ask for the step itself — not the role that uses it, which stays in the body table — to be added to the frontmatter `colors:` as a palette token named for its theme: an unprefixed name for a step the table gives for both themes; `dark-…` for a dark-only step; for a light-only step, `x` beside a `dark-x` holding the dark value the md publishes for it, never an invented one. Note that the entry is already placed, so adding the token also means re-running `pnpm tokens:build {slug}`, then `pnpm test src/lib/token-coverage.test.ts`, and pasting the `TOKEN_COVERAGE` row it prints for a new entry, or updating the counts it reports for an existing row.
  - It changes no score. Its section must not start with `contrast —`, so the Stage 13 report lists its `fix` instead of folding it into the render contrast line.

The list is capped, dark-theme text first. When `render.observed.omittedDarkText` is above 0, dark-theme text shortfalls sit past the cap where you cannot see them — some may be colours the preview made — so check the dark scope's text colours in the CSS before giving this item full marks.

Render contrast never adds a `block`. Under `render.skipped` nothing was rendered: judge legibility from the CSS alone and say so in this item's notes.

**Repeated token.** The validator passes a dark rule that changes only ordinary properties and repeats a custom property at its light value (`[data-theme="dark"] .card { --radius: 8px; border-color: … }`, where light has the same `--radius`), though `.claude/rules/preview.md` does not allow it. Emit one `warn` per such rule, with `section` as `dark sheet — repeated token`, and name the selector and the properties to take out in `fix`. It changes no score.

**Pass criteria**:
- 2 pts: the dark scope shows considered dark adaptation; primary still recognizable but contrast-adjusted; no text below WCAG AA (of the measured shortfalls, only those **Render observation (9a3)** counts).
- 1 pt: the dark scope exists and is distinct, but one or two tokens that need a dark value forgotten at light values, or contrast borderline. A token repeated at its light value beside ones that change is allowed and is not by itself a forgotten one.
- 0 pts: the dark scope repeats the light one, or just sets `body { background: black; color: white }` without per-token thinking.

**Failure modes**: copying the light scope and only flipping `background` and `color`; leaving the primary at its light-mode OKLCH; illegible accent text on dark.

## Mobile overflow (advisory check — emits `warn` issues, does NOT change the 10-point score)

Measured overflow comes from the machine report: under `render.observed`, each width and theme where the page is wider than its viewport is an item whose `section` starts with `responsive —`. A part that leaves its cell is an item whose `section` starts with `cell overflow —`. Mirror each of both kinds into `issues` as `warn` with its `section` and `fix`; it takes no points. The rest of this section is a STATIC scan of the page's `<style>` blocks, because the reviewer cannot render and sees at most still pictures of two widths. It is kept for what the measurement does not see: a width between the ones it renders, a part that spills out of a box inside its cell without leaving the cell, a text that spills out of its own box (even past the cell), a row that lays out wrong, a text whose own font is wider than the fallback font it was measured in, and everything under `render.skipped`. When a measured item already names the same element, do not add a second `warn` for it. The scan adds **no points** — the score stays out of 10 across Items 1–5. Instead, append one `warn` issue per distinct violation so the author fixes it on the next pass. Overflow does NOT live only at 375px — it hides in the intermediate multi-column widths and at the ~976px detail-page embed width (a 3-tab segmented control fit a 1-column phone cell yet overflowed every 4-column desktop cell), so flag a risk even when a phone collapse rule exists. The recurring causes are a CSS Grid `1fr` track flooring at `min-content` and an atomic `inline-flex` control group whose `nowrap` children can't shrink. The last pattern below is not an overflow at all — the row lays out wrong while `scrollWidth` stays clean — which is exactly why a reader has to catch it; it is also the one pattern the CSS alone cannot settle, so for it trace the container's selector into the markup (you have the whole file). Scan for these six patterns:

- **Multi-column grid with no mobile collapse.** A `grid-template-columns` declaring 2+ tracks with no `@media (max-width: …)` override reducing the column count. Footer, swatch grid, and hero split are the usual offenders.
- **Bare `1fr` on a content-bearing grid.** `1fr` / `repeat(n, 1fr)` (instead of `minmax(0, 1fr)`) on a track holding wide content (token strings, device mocks). Skip if the same selector also has a mobile rule collapsing it to one column.
- **Flex/grid item with a fixed-width child but no `min-width: 0`.** A container that is itself a grid/flex item and wraps a device/phone mock, an `<img>`, or a `white-space: nowrap` label.
- **Atomic `inline-flex`/`flex` control group with `nowrap` children and no shrink guard.** A segmented control, toggle group, or button/pill row (`.seg`, `.tg-group`, `.btn-group`, `.tabs`) whose buttons are `white-space: nowrap` while the group itself lacks `max-width: 100%` + `min-width: 0` (and its children lack `min-width: 0`). The group is one un-wrappable flex item, so a parent's `flex-wrap`/`min-width:0` cannot contain it — it overflows the cell at multi-column widths even when 375px is clean. Also flag a `flex: 1` + `white-space: nowrap` + `text-overflow: ellipsis` child missing `min-width: 0` (the ellipsis never fires and the track overflows).
- **Generic class-name collision.** The same single-word class (`.brand`, `.card`, `.item`) used both as a standalone selector and in a compound selector (e.g. `.brand` AND `.swatch.brand`) — the standalone rule's `display`/`white-space`/`gap` leak onto the compound element.
- **Card/tile row built on `flex-wrap` instead of grid.** A row of repeated cards or tiles (`.prod-row`, `.card-row`, `.item-row` — repeated siblings each carrying a media/thumbnail box) declared `display: flex; flex-wrap: wrap` with children on `flex: <grow ≥ 1> <shrink> <basis>`. When the item count does not divide by the column count, the last item sits alone on its row and `flex-grow` stretches it to the full row width; a child with `aspect-ratio` then balloons in height with it (gs-shop shipped `213/213/213/663px` at 768px with a 661px square thumbnail). Ask for `grid-template-columns: repeat(auto-fit, minmax(<min>px, 1fr))` — or `auto-fill` when the row holds only a few fixed-ratio tiles: `auto-fit` collapses the tracks those few items cannot fill, so on a wide row it stretches every tile and its thumbnail with it (gmarket's 3-card `.items-row` uses `auto-fill` for this reason). Judge this by what the row *is*, not by the declaration alone — `flex-wrap` is correct for tag/pill rows and button groups, where a wide last item is harmless (tabs, menus, page numbers and weekdays are the Recurring faults section's) — so find the container's selector in the markup, count its repeated children and look for a media box inside them; flag only rows of repeated cards/tiles, and flag hardest when a child sets `aspect-ratio`. A fixed-count `repeat(N, minmax(0, 1fr))` with its mobile collapse is as good an answer as `auto-fit`. Unlike the five above, this one does **not** overflow: the machine report stays silent, its render measurement included, so if you skip it nothing else catches it.

Emit each as e.g. ``{"severity":"warn","section":"footer grid","fix":"`.brand-footer` declares 4 columns with no mobile collapse; add a `@media (max-width:720px)` override to 1–2 columns + `min-width:0` on items."}``. These are **non-blocking** (the whole preview review is non-blocking), but compounding — a preview that overflows at 375px reads as broken on the device most catalog users browse from, so surface them even when the 10-point score passes.

## Recurring faults (advisory check — emits `warn` issues, does NOT change the 10-point score)

Five faults that came back in many published previews and that the machine checks mostly miss. Adds **no points** —
append one `warn` per place, with `section` as `recurring fault — {the name below}, {zone or cell}`. Look
for each in the pictures the machine report lists in `render.observed.pictures.files` (375 and 1440px), then trace it
in the CSS and the markup, in both themes and at 375, 768, 976 and 1440px. A cut at the edge of a
picture is no fault: the next one repeats only the bottom of it, so judge a part cut in both from the two together and
the code. With no picture to read, use the code alone and say "화면 사진을 보지 못함" in the verdict. Name
the selector and the width or theme in the `fix`. When a machine report item already names the same fault on the same element, do not add a second. <!-- copy:recurring-faults -->

- **Surfaces apart in dark.** In dark, a raised surface (a dialog, an open list, a card), a selected
  option, an icon or a chat bubble cannot be told by eye from the surface right behind it. A shadow or
  white fill that did it in light does not count in dark. When the design.md's dark values give both
  surfaces the same colour, those values stay: ask for another sign, such as a border, with the
  `(가정)` label when the design.md does not have it.
- **Runs that stay whole.** Only the last item of tabs, a menu, page numbers or weekdays drops to a second row at a
  narrow width; or an amount with its unit, a tracking number, a date or a name of two or three characters
  breaks in the middle. Rows of separate tags, pills or buttons that wrap are no fault, nor is a card row
  whose last row is not full.
- **One screen, one story.** Inside a screen reproduction the title and the selected tab, a written count
  and the items shown, the chosen filters and their results, or the words for one state disagree; or a cell's label
  names a number of states other than what the cell draws.
- **Nothing covered.** A floating notice, button, badge or picture covers text or another button at any of the
  four widths. A preview is a still picture that nobody can scroll clear: ask for empty room where it sits.
- **The menu at a narrow width.** The design.md defines the narrow header and the preview draws another; or it defines none
  and the menu is just hidden, with neither a button that opens it nor a row that scrolls sideways, or
  that row does not show that there is more. That button is only drawn: do not ask for it to open anything.<!-- /copy:recurring-faults -->

Emit each as e.g. ``{"severity":"warn","section":"recurring fault — nothing covered, 화면","fix":"`.toast` sits at `bottom: 72px` over the last
row of `.list` at 375px and hides its price; add bottom padding to `.list` so the notice has empty room."}``.

## Drawn values (advisory check — emits `warn` issues, does NOT change the 10-point score)

The machine report's `render.observed.componentValues` lists what the browser drew for each component the preview marks with `data-component`. Hold it against the design.md, row by row: `component` is the document's `###` heading, `part` is `outer` for the marked box or the tag and first two classes of an element inside it, `count` how many elements the row stands for, `wide` the values at 1440px and `narrow` only what 375px changes. A light colour with no `dark` one beside it is the dark colour too; `dark color not drawn` means the dark theme draws nothing the reading could match to the element, and a row with dark colours alone is an element it could match to no light one. Neither is a difference by itself.

For each row, look for the value the document gives that part of that component: in the component's own section (its prose, its spec block), in the frontmatter `components:` map, and in a general section that names the element (Rounded, Shapes, Elevation and the like). The document often gives a value to a part, not to the outer box: a menu bar's side padding is on the cells inside it. A map row's `textColor` and `typography` are the component's main text, its `backgroundColor` is the component's own background or, when the body gives it none, that of the repeated cells that make up most of the surface, and its other values are the outer box's. When it gives a value and the row shows another, at either width, emit one `warn`.

It is not a difference when:

- the document gives no value for that property, or gives a range or an approximate value (`≈`) the drawn one falls in or rounds to;
- the cell's `(가정)` label, or the state label beside the element, already names that difference;
- the same element is drawn there in a use another section gives its own value for (a button the document sizes separately in a search bar): hold it against that section;
- the drawn size only follows from the content, and the document gives the property as a minimum, a maximum or `auto`.

One `warn` per component, listing every part that differs, with `section` as `render values — {component name}`. The `fix` names, for each, the part, the property, the document's value and where it is written, the drawn value and the width. Check a value in the preview's CSS before writing it up, and never write one the table does not show. When the machine report carries the item whose `section` is `render values — component marks`, copy it into `issues` with its `section` and `fix`. When `omitted` is above 0 the table is not whole: say so in the verdict.

Under `render.skipped` there is no table. Say in the verdict that the drawn values could not be compared, and write no `render values —` item from the CSS.

## Dummy-data labelling (advisory content check — emits `warn` issues, does NOT change the 10-point score)

The disclosure strip itself is Item 1 (structural, machine-checked). This block is
the part a machine cannot check: **whether each label actually enumerates what
its block fabricates.** `validate:previews` verifies the label literals exist; only
a reader can tell whether the label is complete. Adds **no points** — append one
`warn` per gap.

For every block that shows invented values attached to a real, named third party
(a brand, a company, a product, a person, a public body), check:

- **Is there a label at all?** A `catalog-dummy` `<p>` immediately before the block
  in the same container, or a `<caption>` as the table's first child. A table inside
  an `overflow-x` wrapper must use the `<p>` form — a caption box takes the table's
  width, not the scroller's, so the sentence runs off screen at phone widths.
- **Is the label outside the mocked UI?** It must not sit inside a phone mockup's
  `.screen`. It is the catalog's voice, not the mocked app's.
- **Does the enumeration cover the claims, not just the numbers?** This is the one
  that gets missed. Prices, ratings, and counts are the easy half; badges,
  certifications, rankings, and identifiers are fabricated claims too — `공식`
  (seller verification), `베스트` (bestseller rank), `국비지원` (government-funded
  course), an invoice number attached to a real courier, a merchant name on a
  transaction row. Read the block's rendered text and compare item by item.
- **Does the label read as an observation, not a norm?** "…는 레이아웃 시연용 더미
  데이터입니다" describes the screen. A label that instead asserts what the brand
  *does* is an unsourced claim about a real company and belongs in design.md with a
  `[src:N]`, not here.

Emit each as e.g. ``{"severity":"warn","section":"kyobobook — device mock","fix":"The label lists prices and delivery badges but the screen also shows a `베스트` rank badge and a 9.6 rating with 2,481 reviews; add those to the enumeration."}``.

## Stand-in art (advisory content check — emits `warn` issues, does NOT change the 10-point score)

Stand-in art is an icon or picture drawn in place of the brand's original. The rule is
`.claude/rules/preview.md` 「대체 그림」. Adds **no points** — append one `warn` per gap.

A tile where the brand's own screen shows a multicolour drawing (a service or category menu) is a picture
spot, not an icon spot. A row marked `picture` in `index.md` says so, and so may the design.md.

The HTML does not say where a shape came from. Judge the gaps marked *(needs the index)* by `index.md` in
`art_dir`, and only for the shapes that match the file a row names. When `art_dir` is `"none"` or no row
matches, emit nothing for them rather than guess:

- an icon or picture spot left as text (`[아이콘]`, `[이미지]`);
- a text symbol or emoji character in an icon's or picture's place, unless the design.md says the brand uses one there. An
  SVG drawing is neither;
- *(needs the index)* a shape from a set under any licence but MIT, ISC, Apache-2.0 and CC0;
- *(needs the index)* when the design.md names no set, or names one under another licence, substitute icons from a set
  other than Lucide, Phosphor, Tabler and Material Symbols;
- *(needs the index)* a picture from Fluent Emoji when the design.md forbids emoji;
- *(needs the index)* icons from more than one substitute set, or from a set other than the one the design.md names when it
  names one under MIT, ISC, Apache-2.0 or CC0 (when you cannot tell that set's licence, emit nothing). The brand's own icons and simple shapes drawn by hand are fine;
- *(needs the index)* a picture spot with an icon set's shape as its picture, at any size. A simple shape drawn by hand is not one, and a spot
  where the brand's own screen shows an icon is an icon spot;
- a picture that resembles a real work, product or person, or carries an invented title, author or rank;
- pictures in more than one drawing style, or in a style unlike the one the design.md describes for the
  brand's illustrations. Simple or neutral shapes drawn by hand do not count as another style;
- a picture that hides the text laid on it or makes it hard to read, or that shows a signature or text drawn into the source file;
- *(needs the index)* a set that is not CC0 without its HTML comment in `<head>` giving the set's name and address and
  its whole licence text (compare with `licenses/{set}.txt` in `art_dir`);
- a `<style>` left inside a copied SVG instead of `fill` and `stroke` attributes on its elements, one id on two elements of one theme's screen,
  or a `url(#…)`, or an `href` inside the SVG, that names an id that screen does not have;
- in a preview that holds stand-in art, the label missing, repeated, somewhere other than the last sentence of the `catalog-disclaimer` strip,
  not one of the wordings below, or naming a kind the preview has no spot for. It reads `아이콘은 대체 그림입니다.`, `그림은 대체 그림입니다.` or
  `아이콘과 그림은 대체 그림입니다.`, with `일부` in front when a named kind also has the brand's originals in it;
- *(needs the index)* that label naming a kind whose spots hold only the brand's originals, or leaving out `일부` when a named kind
  also has the brand's originals in it.

## Explanatory prose (advisory content check — emits `warn` issues, does NOT change the 10-point score)

Items 1–5 all score what the preview **renders**. None scores how much of the screen is explanation
of it. remember passed every item at 2/2 — 10/10 — while 61% of its rendered text was captions
restating `services/remember.md`. This section adds **no points** — append one `warn` per gap.

A preview carries **no design-explanation caption**. The demo's own text is not in question — the
hero's brand name, slogan and CTA, zone titles, the copy inside each component and screen reproduction. Any
other text on the screen is one of a closed list, and these are out of scope:

- the `catalog-disclaimer` strip (Item 1);
- `catalog-dummy` labels and `catalog-attribution` lines (the section above — required);
- component and state labels — a cell's label, a state name, a button reading `검색`, a tab reading
  `전체` — and spec and value labels (`Title 1 · 20/600` inside a component spec, a swatch's value),
  which are the demo, not an explanation of it;
- interaction hints — how to trigger what the demo animates; without one nobody finds the animation;
- image placeholders — the text standing in for a photo the preview does not ship (allowed as text;
  in a new preview the Stand-in art section asks for a drawing instead);
- the stand-in label at the end of the strip (the Stand-in art section).

Every other explanatory element — a hero lede about the system, a description under a zone title, a note or
caption under a demo, a dark-only note in a `<template>` — is a design-explanation caption. Flag it
whether or not the design.md says the same thing. The detail page carries the token cards and the
design.md itself in tabs beside this iframe (`DetailTabsList` in `src/routes/services/-components/detail-tabs.tsx`);
those tabs are exclusive, so the md is a tab away rather than on screen at once, and that is not the
reason a caption goes. It goes because **a preview demonstrates and the md states**.

- **Restatement.** The sentence names a value, a scale step, a ratio, a duration, a token name or a
  known gap the md states. Quote the md's own line in the `fix` so the author can delete without
  re-deriving. A scale step named as a component's own spec label (`Title 1 · 20/600`) is a
  label, not a restatement — Item 3's machine-block paragraph calls naming two or three scales inside
  a component spec what the item wants. The two machine content blocks count fill-only elements
  and rendered token names, and a value written as a sentence renders neither, so nothing else
  reaches it.
- **What the md cannot say either.** Which token a demo borrowed because the md specifies none, how
  a value the md does not record was drawn, how the dark theme was interpreted, a responsive
  behaviour, an accessibility caveat. These are design-explanation captions too. Ask for the
  sentence to go. A contract test pins this list to the author prompt's, word for word.
- **An assumption is a label, not a sentence.** Where a demo rests on a value the md does not give,
  the disclosure is a short label on the element itself — a state label reading `활성 (가정)`. When
  the element sits inside a mock's `.screen`, the label goes on the cell's label or state label
  outside it, never into the mocked app's own text — the same rule as the dummy-data label. When
  you would otherwise ask the author to admit an assumption, ask for that label instead.
- **Volume is the symptom, not the rule.** Do not compute a percentage — you cannot render, and a
  character count read by eye is not evidence. Judge each element against the list above.

Emit each as e.g. ``{"severity":"warn","section":"hero — cell note","fix":"The note says the round
control borrows `us-promo-bar` because the md records the surface only as dark. That is a
design-explanation caption. Delete it; if the borrowed fill needs marking, label the control
`(가정)`."}``.

## Reduced motion (advisory static check — emits `warn` issues, does NOT change the 10-point score)

A static read of the `<style>` blocks (and of the markup, for `style` attributes and motion the block cannot reach), like Mobile overflow. Adds **no points** — append one `warn`
per gap. It applies when the file moves something. Motion the block cannot reach — anything that
moves other than through a CSS `animation` or `transition` on an element or its `::before`/`::after`
— is flagged on its own (last bullet). CSS motion — `@keyframes`, or any `animation` or `transition`
declaration (shorthand or `animation-*` / `transition-*` longhand) that sets motion, in a sheet or in
a `style` attribute — needs the block; a file with no CSS motion needs no block. When it is
needed, the page `<style>` — not the trailing `[data-theme="dark"]` sheet — carries it exactly once:

```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation: none !important; transition: none !important; }
}
```

- **No block at all.** The preview keeps animating for a reader who asked for no motion.
- **Named rules instead of, or beside, the global reset** (`.spin { animation: none }`, or a
  rest-frame rule such as `.t-b { opacity: 1 }` inside the block). Each loses to a dark-sheet rule on
  the same element, whose `[data-theme="dark"]` prefix outranks it: one that sets motion keeps
  `.spin` running in dark, and one that sets the same property (`opacity`) overrides the rest frame
  there. Flag the form even when the dark sheet sets neither today; the next dark-only restyle
  breaks it. The global reset without `!important` is worse:
  `.spin`, like any selector but `*`, outranks it in the page sheet too, so it stops nothing in
  either theme.
- **A different global reset**, such as `animation-duration: 1ms !important`. It still runs each
  animation once, so one declaring `animation-fill-mode: forwards` or `both` rests on its last
  keyframe instead of the element's own style. Ask for the block above in its place.
- **An exception.** A spinner slowed rather than stopped (`animation-duration: 3s`), or a selector
  left out so a loading indicator keeps moving. The contrast sweep turns reduced motion on and
  switches transitions off itself, but leaves animations to the preview; any animation the preview
  leaves running can make it disagree with itself between runs.
- **The block in the dark sheet.** Written there under the sheet's `[data-theme="dark"]` prefix it
  stops nothing in light; repeated there beside the page-sheet copy it is the per-theme duplication
  the global reset exists to remove.
- **Motion marked `!important` outside the block.** An `animation` or `transition` declaration —
  shorthand or any `animation-*` / `transition-*` longhand — carrying `!important` anywhere else ties
  the reset on importance, and then specificity decides — `.spin` outranks `*`, so it keeps moving
  under reduced motion in either sheet. (One longhand alone restarts nothing, since the reset's
  shorthand has zeroed the rest; `animation-name` with `animation-duration` runs one cycle, and
  `animation-iteration-count` marked too loops it.) In a `style`
  attribute it wins before specificity is even compared, so read the markup for it too. Ask for the
  `!important` to come off.
- **An element hidden at rest.** An element whose own style hides it — `opacity: 0`,
  `visibility: hidden`, `transform: scale(0)`, a zero width or height — and that only an animation
  shows (held by `animation-fill-mode: forwards` or `both`, or faded in and out by a loop) stays
  hidden under the block, in both themes. The contrast sweep skips fully transparent and
  `visibility: hidden` elements, so nothing else reports it. Ask for the shown state as the element's own style, with the
  keyframes starting from the hidden one. The hidden half of a crossfade whose partner shows at rest
  is fine, and so is an empty overlay a loop sweeps across a host that shows at rest (a skeleton's
  shimmer band).
- **Motion the block cannot reach.** Anything that moves other than through a CSS `animation` or
  `transition` on an element or its `::before`/`::after` keeps moving under the block, and the
  trigger above may never see it — read the markup as well as the sheets. Examples, not a closed
  list: SVG SMIL (`<animate>`, `<animateTransform>`, `<animateMotion>`, `<set>`); motion on another
  pseudo-element (`::backdrop`, `::marker`); an inline `<script>` (`element.animate()`, a timer or
  `requestAnimationFrame` swapping classes); an animated GIF, APNG or WebP; an external SVG carrying
  its own animation; an autoplaying `<video>`. Ask for the motion as `@keyframes` on an element, or
  for a still.

Emit each as e.g. ``{"severity":"warn","section":"reduced motion","fix":"`.spin` and `.dots span`
animate, but the only reduced-motion rule is `.spin { animation-duration: 3s }`, in the page sheet
and again in the dark sheet, so the dots keep pulsing and the spinner keeps turning. Replace it with the one global block —
`animation: none !important; transition: none !important` on `*, *::before, *::after` — and delete
the copy in the dark sheet."}``.

## Output JSON shape

```json
{
  "score": 9,
  "passed": true,
  "iteration": 1,
  "rubric": [
    {"item": "File structure", "earned": 2, "max": 2, "notes": "All structural checks pass."},
    {"item": "Color fidelity", "earned": 2, "max": 2, "notes": "All 6 documented colors applied across components; OKLCH values match exactly."},
    {"item": "Typography hierarchy", "earned": 2, "max": 2, "notes": "Display/body/caption hierarchy applied across components with Korean sample text."},
    {"item": "Component coverage", "earned": 2, "max": 2, "notes": "EtaBanner, RiderMapPin both rendered with hover state."},
    {"item": "Light↔dark distinction", "earned": 1, "max": 2, "notes": "Dark adaptation considered, but accent retained light-mode OKLCH."}
  ],
  "issues": [
    {"severity": "warn", "section": "dark scope — accent color", "fix": "Adjust the accent token to its dark-mode OKLCH (currently still 0.92 lightness; should be ~0.75 for dark contrast)."}
  ],
  "verdict": "Pass. One swatch missed the dark-mode adjustment; non-blocking."
}
```

`passed = score >= 8 && issues.every(i => i.severity !== "block")`. The skill treats the preview review loop as **non-blocking** — a `block` keeps a round from passing and buys the author another one, but if, at iteration 3, the review still has not passed or the machine report still carries the thin-preview item (**Render size (9a3)** under Item 4) or a cell-overflow item, or the review a `render values —` item, the skill proceeds to WRITE_PREVIEW with a warning rather than asking the user, since visual previews iterate naturally during real use.
