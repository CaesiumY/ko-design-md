# Stitch v0.1 design.md format reference

A catalog entry is a YAML-frontmatter + Markdown document that encodes a brand's design language in a single text file consumable by both humans and AI coding agents. **Stitch v0.1** is this catalog's name for the **section structure** it adopted from Google Stitch's design.md; the file format itself is specified by Google Labs as DESIGN.md (see *Relationship to Google's published DESIGN.md spec* below). Entries carry that spec's token maps in frontmatter, next to catalog-specific keys (`slug`, `category`, `created_at`, …).

## Standard section order (use as ## headings, in this order)

Before the first section, directly under the H1, a new entry carries its **tagline line** (한 줄 소개): one plain-prose sentence, not a blockquote. The site takes the first non-blank line that is not a heading or a blockquote (an HTML comment counts as a line), strips bold, citation markers and backticks, and shows it on the home list, the detail header, the meta description (trimmed to fit), `llms.txt` and the RSS item description; the share card shows its first sentence. Its rules:

- Subject is the frontmatter `name` (the brand name the detail page shows), even when the H1 names the design system.
- One sentence, 90 characters or fewer as the reader sees it (citation markers not counted; an emoji or other character outside the Basic Multilingual Plane counts as two, the larger of the share card's two counts, so the line shows whole whether or not it ends a sentence).
- Says what the service does, then how its screens look. The service definition uses the cited source's own words. No brand slogan or campaign line, reproduced or paraphrased, and no mission, vision or positioning line, even when a source phrases it that way.
- Every claim carries a `[src:N]`. No color values, no bold, no em dash (`—`).

1. **Brand & Style** — design philosophy, target audience, emotional tone. Prose, body lang.
2. **Colors** — palette with semantic roles. Values are declared as OKLCH in the frontmatter `colors:` map (see the token rules below); the section carries the prose, plus a table only where it adds what the map cannot (usage matrix, light/dark pairing).
3. **Typography** — the font families the brand uses (Pretendard Variable for Korean coverage when the sources name no Korean face), scale, weights, line heights. Which faces get a load address is set by "Webfont source URLs" below.
4. **Spacing** — base unit + scale.
5. **Rounded** — radius tokens.
6. **Elevation & Depth** — shadow system, depth language.
7. **Shapes** — visual language (curves vs. sharp, geometric vs. organic).
8. **Components** — signature components with variants and states. Code identifiers stay English. Include short ```tsx examples where a snippet clarifies the API.
9. **Do's and Don'ts** — guardrails for downstream LLMs. Always include at least one brand-specific *domain-boundary* Don't: consumers should borrow the visual treatment, not the source brand's product concepts, flows, or copy. (The catalog-wide statement of this principle lives in the README; per entry, write only the brand-specific line.) When the entry is a design system, add a second Don't enforcing **vendor neutrality**: the system's own name, its package names, and its class prefixes must not be surfaced in the consumer's generated UI copy, headers, titles, labels, or class names — borrow the visual language, not the system's name. The primary trigger is an explicit `design_system_name` (or a `name`/`slug` that is itself a design system, e.g. KRDS); a slug ending in `-design`, `-design-system`, `-ds` is a *secondary hint only*, so confirm the entry is genuinely a reusable design system before applying. Substitute *this* entry's own actual identifiers — do not copy the example verbatim (the Vapor UI entry uses `Vapor UI` / `@vapor-ui/*` / `vp-*`; use whatever name, package names, and class prefixes this brand actually ships). Like the domain-boundary Don't, this guardrail is catalog policy rather than a brand claim, so it needs no `[src:N]` citation.
10. **References** — the entry's only list of sources, numbered 1..N; `[src:N]` points at entry N. There is no frontmatter copy of this list. **Every entry must be an externally-accessible public URL** that both readers and `pnpm validate:sources` can open. Ephemeral or private sources (a user-supplied Claude Design handoff bundle at `api.anthropic.com/v1/design/h/...`, a local `.claude/cache/...` path) are NOT valid sources — do not list them in `## References`, and do not keep label-only placeholder entries. If a claim's only basis is such a source, either cite the public page that backs it or leave the claim uncited.

If a brand genuinely lacks information for a section (e.g. no published shadow system), keep the section heading and write one short line explaining the gap (`(no published elevation system; observed shadows are minimal)`). Do not delete sections — downstream agents rely on a stable structure.

An entry that gives motion a section of its own writes it as `## Motion`, between `## Shapes` and `## Components`. The section is optional. The official linter (`@google/design.md`) checks that place from package version 0.5.0 on; 0.4.0 skips the heading.

A fill-in skeleton for all of the above lives at [`design-md-template.md`](./design-md-template.md). This file is the normative reference; the template is the shape.

### Relationship to Google's published DESIGN.md spec

Google Labs published the DESIGN.md format spec (`github.com/google-labs-code/design.md`, version `alpha`, Apache-2.0) after this catalog adopted the Stitch section structure. The two agree, and the ordering above already satisfies the spec — verified by running the official linter (`@google/design.md`) over every entry: `src/lib/google-designmd-corpus.test.ts` runs it inside `pnpm test` (the CI gate), and `pnpm validate:spec` prints the same findings for local diagnosis (warnings of some rules — `orphaned-tokens` — only as a count unless `--verbose`).

Three facts about the spec matter when editing this list:

- **All of its canonical sections are optional.** There is no missing-section rule. Its `missing-sections` diagnostic inspects the frontmatter `spacing`/`rounded` token maps, not body headings, and is info-level.
- **Its order check ignores headings it does not know.** Catalog-only sections (`Spacing`, `Rounded`, `References`, `Responsive Behavior`, `Known Gaps`) pass through silently. A later linter release can start to know a heading, as `@google/design.md` 0.5.0 did with `Motion`, and from then on its place is checked too.
- **`Brand & Style` is the spec's own alias for `Overview`.** Do not rename it.

The one place the two structures diverge on purpose: the spec has a single `Layout` section (alias `Layout & Spacing`) where this catalog keeps **`Spacing` and `Rounded` separate**. Keep them separate — tokens are now keyed by the frontmatter `spacing:` / `rounded:` maps, so a merge no longer empties the sidecar (the extractor does not read body headings at all), but the draft gate requires both headings and blocks a merged `Layout`.

The catalog is also, in two places, *more* expressive than the `alpha` schema. Conforming would mean deleting real published values, so the values stay:

- `%` units in radius tokens (`50%` for a circle) — valid CSS, but the spec's `Dimension` accepts only `px`/`em`/`rem`. Keep them in `rounded:` and record the count in `KNOWN_SPEC_LIMITATIONS` (`src/lib/spec-limitations.ts`); the corpus test pins it.
- Multi-stop gradients — the spec's `Color` is a single colour. Put them in the catalog-only `gradients:` map, never `colors:`: there they raise no error, and in `colors:` each one fails to resolve and renders as an empty swatch on the site.

Catalog entries ARE spec documents, and they are published as-is: there is no
adapter. Tokens live in frontmatter in the shape Google's DESIGN.md defines, and
`/services/{slug}/DESIGN.md` serves the committed file byte-for-byte — the same
bytes as `/services/{slug}/llms.txt`, under the spec's filename. That only holds
while **the body carries no ```yaml fence**: the official linter merges every body
yaml fence into the frontmatter's schema namespace, reading each row as a
top-level key. So the draft gate blocks one in any section (`token-fence` in the
four token sections, `body-yaml-fence` everywhere else).

## Token expression

**Declare tokens in frontmatter**, under `colors:`, `typography:`, `spacing:` and
`rounded:`, and shadows under `elevation:`. This is a reversal: entries used to
carry tokens in body ```yaml fences, and every entry was migrated. If you are
looking at an older draft or an outside example that fences its tokens, that form
is legacy and the draft gate blocks it. Motion easing and durations go in a body
```` ```text ```` fence, which readers see and the linter does not. The spec has a
frontmatter `motion:` map for them (from `@google/design.md` 0.5.0 on), but **this
catalog does not use it**: the map groups a duration and an easing curve under one
name, some brands publish the two unpaired, and filling its shape would invite a
pairing nobody published. Component specs go in both places: the representative part's
values for the properties the spec has a slot for in `components:` (see
**Component tokens in the frontmatter `components:` map** below), and the full
spec in the body fence.

```yaml
colors:
  ## Brand
  primary: oklch(0.64 0.19 40)              # #E5581C 공식 발행값
  primary-foreground: oklch(0.99 0.005 40)
  ## Surface
  surface: oklch(0.99 0.01 80)
  text: oklch(0.18 0.02 60)
typography:
  display-1:
    fontSize: 56px
    fontWeight: 700
    lineHeight: 1.30
    letterSpacing: -0.005em
spacing:
  space-1: 4px
rounded:
  radius-s: 8px
elevation:
  shadow-1: 0 1px 2px oklch(0.2 0 0 / 0.06), 0 1px 1px oklch(0.2 0 0 / 0.04)   # card
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    rounded: "{rounded.radius-s}"
    height: 48px
  button-primary-hover:
    backgroundColor: "{colors.text}"
```

The details in that block are load-bearing, because they are what the sidecar
extractor reads:

- **`typography:` is the one map the sidecar reads that nests, and its property names are the
  spec's** — `fontSize`, `fontWeight`, `lineHeight`, `letterSpacing`, one per line
  under a bare style name, as above. A style that sets none of the four
  (`display-1: { size: 56px }`, or only a `fontFamily`) yields **no** type token
  while the official linter still counts it, so the draft gate blocks it — and
  a style written as one value or as a whole-style alias (`hero: "{typography.x}"`)
  the same way. A family with no published size goes in the catalog-only
  `fonts:` map instead; do not invent a size to get past the gate.
- **Names stay flat.** Do not nest a group as a sub-map — the validator blocks a
  map under a row of `colors:`, `spacing:`, `rounded:` or `elevation:`, and a
  map under a typography style (one level of nesting is the style itself).
  `brand.primary` would rename the token and break every `{colors.X}` prose
  reference and the preview's CSS-variable mapping along with them.
- **A `## Heading` comment row opens a group.** It becomes the sidecar's `group`
  field, which the site's Tokens tab renders as a section label.
- **`elevation:` holds one shadow per row.** A multi-layer shadow joins its
  layers with commas in that one value. Rows whose value is not a shadow (an
  easing curve, a z-index) are filtered out of the sidecar and blocked — put
  those in a `text` fence instead.
- **A trailing `# comment` becomes the token's `note`.** That is the only channel
  that reaches machine consumers — the sidecar carries it, and both the Tokens tab
  and the `use-design-md` skill read it. Put per-token caveats here, not only in
  the section's prose.
- **`components:` nests too, but the sidecar does not read it.** It reaches
  standard tools through the published DESIGN.md only; its rules are below.

### Every reader reads the frontmatter as YAML does

One module reads the frontmatter for the site, the validator, the token
extractor and the colour checks (docs/adr/0011), so a value means what YAML
reads it as — quoted or bare, indented two spaces or four. Write values bare by
habit (`primary: oklch(0.64 0.19 40)`); a quoted one is judged the same, so a
quoted `"#FF0038"` is still rejected as non-OKLCH. Bare `primary: #FF0038` is
not a value at all — the `#` opens a comment — and is blocked as a colour cut
off by it.

Two value shapes DO need quoting, because unquoted they are not the scalar you
meant:

- A reference: `fill-brand: "{colors.primary}"`. Bare, YAML reads `{...}` as a
  flow mapping and the value resolves to null.
- A font stack that starts with a quote:
  `fontFamily: '"Noto Sans KR", Roboto, sans-serif'`. Bare, the leading quote
  makes YAML fail to parse the whole frontmatter, and the validator then reports
  that one cause and nothing else — the site's build fails on it too. Seven
  entries once dropped to zero tokens on exactly this shape with every gate
  still green.

### Prose still uses inline backticks

Referring to a value inside a sentence is unchanged, and does not duplicate a
token — the frontmatter declaration is the definition, prose is commentary:

```markdown
- **primary**: 따뜻한 오렌지 `oklch(0.7 0.18 50)` — 핵심 CTA, ETA 강조
```

Every form must use OKLCH. Hex and rgba are rejected — `non-oklch-token-value` is
a **block**, checked against the frontmatter maps — because downstream LLMs cannot
reason about them the way they can about explicit lightness, chroma and hue. In
`colors:` the rule rejects anything but one lower-case `oklch(…)` or a quoted
reference into `colors:` (`"{colors.x}"`), so a named colour, another token's bare
name, `"{brand}"` with no map name or `"{fonts.x}"` too. Keep
the brand's published hex as the trailing comment; that is what it is for.

### Per-theme palettes need distinct names

When a brand publishes both a light and a dark value for the same semantic role, **do not declare the role twice under one name**. Nothing downstream can tell which declaration is authoritative: `readDefinitions` (`src/lib/oklch-drift.ts`) drops a name that disagrees with itself rather than guessing, so the preview-drift comparison switches off for that token entirely — and the official linter, which reads the file as published, keeps only one, because frontmatter keys must be unique.

Prefix the dark scale instead. This is the established catalog convention, not a new rule: `codeit` names 78 tokens that way and `seed-design` 109, and both carry zero name collisions. The light side keeps its bare name, and neither side takes a theme suffix (`bg-canvas-dark`, `bg-canvas-light`) — the card view recognises a dark token by its `dark-` prefix (or a group heading that opens with "Dark" or "다크"), so a suffixed one under any other heading lands among the light cards. A lightness step that is not a theme twin (`primary-dark` as a darker shade on the same canvas) is not a theme suffix.

```yaml
bg-canvas:      oklch(1 0 0)
dark-bg-canvas: oklch(0.148 0.004 277)
```

Measured cost of getting this wrong: `wanted` shipped 21 colliding names, which silenced 22 of its preview comparisons until they were renamed. `validate:catalog` warns on every collision and names the comparison it costs, so you do not have to spot them by eye.

### Role → palette reference rows

When the brand publishes a role layer on top of its palette (`bg-brand-solid` → `carrot-600`), carry it **twice, always**: as a role table in the body's `## Colors` and as frontmatter reference rows (ADR 0012). How the research describes the layer does not matter — a layer written up only in prose or in token-line comments, or a role the upstream points at a palette step but that arrived as that step's literal value, still owes both. A system with no palette under its roles, where each role holds its value directly, has no role layer and owes neither. Live example, `services/seed-design.md`:

```yaml
bg-brand-solid: "{colors.carrot-600}"
dark-bg-brand-solid: "{colors.dark-carrot-700}"
dark-bg-overlay: "{colors.static-black-alpha-700}"
```

The obligation and its limits:

- **"Published" means a brand publication (public docs, a package) or deployed code defines the role under that name.** Not published, so not owed: a name the catalogue author coined for values they observed (in a handoff bundle or in deployed code alike), a name the body itself says is not the official one, and a synthesized name.
- **The body table is required, with each role name as a backticked span in the first cell.** That is the only place the `CASES` guard below looks.
- **A reference row only for a role the upstream points at a single palette token or at one other role.** A role that goes through an opacity ramp stays out even when the value matches — codeit's `txt-primary` points at `gray-100-opacity-100`, not `gray-100`. Such roles, and pairs where the upstream disagrees with the table, stay in the body table only. When the upstream lacks what a row would need — the palette token to point at, or the mapped value — do not invent it; record it in Known Gaps.
- **Not under a spec `color_roles` name** (`primary` · `secondary` · `tertiary` · `neutral`). Tools read those as brand roles, so a table role named `secondary` (greeting's text colour) must not be published under it. `primary` is allowed only as the brand-colour alias (`primary: "{colors.x}"`, pointing at the colour the brand publishes as its own). A colour the brand itself publishes under one of these names (remember's `secondary`) is not a table role and is unaffected.
- **A role the upstream points at another role keeps that hop as a role reference** (decided 2026-11-08, #661): `primary-bg-normal: "{colors.bg-blue-normal}"` (with the two tier-prefix rules below, palette and role name, Channel Talk's alpha tier writes it `alpha-primary-bg-normal: "{colors.alpha-bg-blue-normal}"`), not the palette step at the end of the chain, so the upstream structure survives and a change to the middle role carries through. The token extractor follows the chain to a paintable colour and keeps the first hop as `ref`. The `primary` brand-colour alias is not a role and cannot be the target. The pointed-at role must itself be carried by these rules; if it lives in the body table only (an opacity ramp, a value the upstream writes directly), so does the role pointing at it. The dark pair points at the pointed-at role's `dark-` twin (`dark-primary-bg-normal` → `dark-bg-blue-normal`): the upstream writes the same hop in each theme block and lets the block pick the colour, but catalogue keys carry the theme, so pointing at the unprefixed role would paint the light colour in dark. When the pointed-at role's dark side lives in the table only (its dark cell is an opacity ramp or the like, so it has no `dark-` row), the pointing role's dark side stays in the table too. A pointed-at role with no `dark-` row and no dark cell in the table does not change with the theme, and both pairs point at it.
- **The dark pair is named with the `dark-` prefix only** — never a suffix such as `…-dark`. Where it points follows what the upstream paints in the dark theme. A system that redefines its palette per theme points into the dark palette (`dark-bg-brand-solid` → `dark-carrot-700`). A system with one palette whose dark block only re-points roles points the dark pair at an unprefixed key too, even a different step from the light one (bezier default tier `dark-bg-grey-lightest` → `stable-grey-850`, light `stable-grey-50`; beta `dark-text-neutral` → `white-80`, light `black-85`). A palette that does not change with the theme (seed-design's `static-*`) is pointed at by the same key in both pairs.
- **A role layer published in several tiers is carried tier by tier, each against its own tier's primitives** (decided 2026-11-02, bezier #647). A tier is one set of tokens a package publishes under the same primitive names as another, for you to pick one of (Channel Talk's default, beta and alpha); sets the upstream applies to one element together are parallel themes (below), not tiers. Same name, possibly different value — so every tier but the one carried as the unprefixed palette carries its primitives under a tier prefix and points its roles there: the default tier's `var(--grey-900)` is `stable-grey-900`. Never point at another tier's key, even when the values match; one tier changing alone would make it silently false. The alpha tier uses `alpha-` the same way.
- **When any of a tier's role names collides with a role already carried, every role of that tier takes the same tier prefix** (maintainer decision 2026-11-09, #661 in PR #667, first applied by #664) — frontmatter keys cannot repeat, and twelve Channel Talk alpha role names match carried default-tier roles. The table's first cell takes the prefix too, with `dark-` outermost (`dark-alpha-bg-grey-light`); role → role references join the prefixed names. This is a separate rule from the palette prefix above.
- **Parallel themes with no default: when any role name repeats across them, every role of every parallel theme takes a parallel-theme prefix** (maintainer decision 2026-11-09, recorded on #624 and PR #675, first applied by baemin #665). A parallel theme is a role set the upstream applies to one element at the same time as the others — a different axis from the light/dark theme. baemin's `base` and `mint` classes sit together on the page `body`, so both role sets (`--sem-base-*`, `--sem-mint-*`) are live at once. Being applied together is what separates a parallel theme from a tier (see the tier rule above); sets that redeclare the same primitive names but apply together are still parallel themes, and their palette follows the next rule. No parallel theme is the default, so unlike the tier rule above no set stays unprefixed. The prefix covers every role of each theme (including roles only one theme has and table-only roles), the table's first cell, and both ends of role → role references. The theme name is kept as the upstream writes it (`base-systemMainPrimary`), with `dark-` outermost (`dark-mint-systemMainPrimary`).
- **Parallel-theme blocks that redeclare the palette with identical values, light with light and dark with dark, share one palette pair without a parallel-theme prefix** (maintainer decision 2026-11-09, recorded on #624), whether or not their role names collide: light under unprefixed keys, dark under `dark-` keys, and each parallel theme's roles point at their own light or dark side (`dark-mint-systemSubPrimary` → `dark-blue6`). baemin's `--ref-color-*` is declared in both the `base` and `mint` blocks with every value equal, light with light and dark with dark (#668 audit memo). This lifts the tier rule's "never point at another tier's key, even when the values match" for this case, and only for systems whose parallel-theme classes apply to one element together; systems that switch classes are outside this rule. An entry under this rule records in the audit memo of the section carrying the palette which blocks were compared and when (and restates it whenever a re-audit overwrites that memo); re-audits compare every block again. If any block's values diverge, do not carry the palette: stop, record it in Known Gaps and get a maintainer decision (no rule covers that case yet).
- **The body table and the reference rows are two copies of one mapping — edit both.** The sidecar carries the reference rows but not the body table, so `tokens:check` cannot see the two drift apart.

**This shape owes a hand-written comparison in `CASES`** (`src/lib/role-reference-rows.test.ts`). The guard in that file finds entries by shape: a reference row whose key — less a `dark-` prefix, and with codeit's `text-` / `background-` read as `txt-` / `bg-` — appears as a backticked name in the first cell of a row in the entry's own `## Colors` section. Only rows whose first non-space character is `|` and whose first cell *starts* with a backtick are read (indented tables count), so a role cell like ``배경 `bg-x` `` or a table written without the leading pipe is not seen. Such an entry fails CI until `CASES` holds a function comparing its rows against its table. It is not a one-line row: entries lay out their role tables differently, so each comparison is written for its slug. The `primary` alias above does not count. The test file is outside this skill's write scope; the operator adds the function.

### Component tokens in the frontmatter `components:` map

Every new entry carries its components in the spec's `components:` map as well as in the body (#389). The body's `## Components` section keeps the full spec — the `text` fence readers follow, borders, focus rings and all — and the map carries the part standard tools can read. They are two copies of one spec: edit both.

- **Only the spec's eight properties:** `backgroundColor` · `textColor` · `typography` · `rounded` · `padding` · `size` · `height` · `width`. The pinned linter reads no others — one more is reported as "not a recognized component sub-token", and the draft gate blocks it (`unknown-component-property`). A component's row carries only the values **the map admits** — a value among the eight that belongs to its slot's representative part (the next rule) and is a quoted reference to a token declared in `colors:`/`typography:`/`rounded:`/`spacing:` or one `px`/`em`/`rem` dimension (the last rule below). A component with no such value stays in the body only; do not write an empty head row (`button-ghost:` with nothing under it), which YAML reads as null — the linter then builds no design system at all — and which the draft gate blocks (`empty-component`).
- **Each slot carries the value of one part, the representative one** (maintainer decision 2026-11-25, #765, ADR 0027). The body gives values to several parts of a component (a title, a cell, a label, a number), while a row has one slot per property. The part whose value a slot carries is its *representative part*. Every other part is a *supporting part*, and its value stays in the body only. Which part is representative depends on the kind of slot:
  - **Text slots** (`textColor`, `typography`): the component's main text. The text of a badge, a label or a secondary number inside the component is a supporting part.
  - **Background slot** (`backgroundColor`): the colour that makes up the component's surface, which is the component's own background or, when the body gives it none, the background of the repeated cells that make up most of the surface. A colour that covers only some of the surface (a header or footer cell, a block on one side, a label) is a supporting part's.
  - **Box slots** (`rounded`, `padding`, `size`, `height`, `width`): the component's own outer box, and nothing else. The box of an inner part (a holder, a label, a logo) never goes in, because the slot would then say the outer box has that radius or height.

  When the body gives no value for a slot's representative part, leave the slot out; do not fill it with a supporting part's value. A value tied to a state follows the state's heading: a state with its own `###` entry has its own row, and a state written inside its parent's spec stays in the body only. Four examples:
  - A menu has repeated cells and a head cell with different backgrounds, and the body gives the menu no background of its own. `backgroundColor` carries the cells' colour, and the head cell's stays in the body.
  - The only text colour the body gives a list is the one on its distance numbers. Those are a supporting part, so the row has no `textColor`.
  - A list's main text is the item name. `typography` carries the name's style.
  - A square-cornered band holds an input holder with a 23px radius, and the holder's is the only radius the body gives. `rounded` describes the band's own box, so the row has none, and 23px stays in the body.
- **Variants are flat names**, the same names as the body's `###` entries: `button-primary`, `button-primary-hover`, `button-primary-disabled`. One exception: a row whose component is itself a component token the brand's token package publishes under a path (such as `checkbox.unchecked.backgroundHover`) is keyed by that path in kebab case without its last step: a final colour step (`background`, `text`) becomes the map property (`backgroundColor`, `textColor`), its `Hover` form becomes a `-hover` suffix, and the colour steps of one path share one row per form: the plain steps (`background`, `text`) one row, their `Hover` forms (`backgroundHover`, `textHover`) one `-hover` row (`button.solidPrimary.background` and `.text` both land on `button-solid-primary`, `.backgroundHover` and `.textHover` both land on `button-solid-primary-hover`, maintainer decision 2026-11-10, #624 item 6; the entry states any other path step it drops — no rule yet says which steps may be dropped, so it names each one). Its colour values pair with the rows of a body table that lists those package tokens by path in its first column (one map row gathers the table rows its key folds together), not with a `###` entry (maintainer decision 2026-11-10, #624 item 1). Any other value the row carries that the package does not publish — a `rounded`, `height` or `padding` from the brand's own spec — pairs with the `###` entry for that component, whose spec fence states it; that entry needs no map row of its own for those values (maintainer decision 2026-11-10, #624 item 5; first case teamsparta, #659). Some package component tokens are not covered yet, so do not key them: leave them out of the map, keep them in the body's package token table, and list each under `## Known Gaps` as one bullet in the fixed form `` `button.primary.radius` — 키 미정(패키지 컴포넌트 토큰) `` (the form the reviewer checks and the Stage 7 checkpoint looks for, to show the maintainer; the bullet starts with it and may go on with a clause saying the value is in the body's package token table); it stays out of the map until a keying rule for it is added here (maintainer decision 2026-11-10, #624 item 7, and how it reaches the maintainer, 2026-11-11 in the comments after it; the author cannot ask the user directly): one the map admits that is not a colour (a radius, height, padding, size, width or type style under a component path), a final step that starts with `background` or `text` and carries any suffix other than `Hover` (`backgroundPressed`, `backgroundSelected`, `textSubtle`; a state earlier in the path, as in `checkbox.checked.background`, is not one), and a colour token whose final step starts with none of `background`, `text`, `border`, `icon`, `accent`, `color` (`bg`, `fg`, `fill`, `surface`; maintainer decision 2026-11-11, #624). The same holds for any token whose final key — made by these rules, after any path step the entry drops — would collide with another key: another package path's, as `button.primaryHover.background` and `button.primary.backgroundHover` both fold to `button-primary-hover`, or a bundle component's `###` name or map row key (maintainer decision 2026-11-11, #624). A package component token outside the eight properties (a shadow, such as teamsparta's `card.shadow`) needs no such note: it stays in the body's package token table only, as the next rule has it. Nor does a colour token whose final step starts with `border`, `icon`, `accent` or `color` (`border`, `borderDisabled`, `icon`, `accent`, `color`, as in `spinner.indicator.color`; `backgroundPressed` starts with `background`, so it is the undecided case above, not this one; maintainer decision 2026-11-11, #624): it gets no map row and stays in the body's package token table only (maintainer decision 2026-11-10, #624 item 8). A row for any other component keeps the `###` name, even when its colours point at published tokens. A nested `hover:` under `button-primary` is read as one opaque value and its children are lost. The draft gate judges the map as YAML reads it, so indentation, a quoted key or a one-line `{ … }` component change nothing; it blocks a component that is not a map of properties, and a property that holds a map or a list instead of one value, or no value at all (`noncanonical-component-shape`).
- **Everything outside the eight stays in the body** — border, gap, overflow, hover transforms, shadow references. Moving a component to the map never drops a value.
- **No prose in a value.** `28 또는 32` or `top-left (10, 10)` is a note, not a token; write it in the body.
- **Colours and type are references to declared tokens**, quoted: `"{colors.primary}"`, `"{typography.display-1}"`. **Dimensions are a reference when a token exists** (`"{rounded.radius-s}"`, `"{spacing.space-1}"`) **and a `px`/`em`/`rem` value when none does** (`48px`, `0px` — see the next section; the spec's Dimension takes no other unit, so a `%`, `vw` or `dp` value stays in the body only). If no declared colour or type token holds a `backgroundColor`/`textColor`/`typography` value, do not invent one to point at: leave that property out of the map and keep it in the body. A dimension needs no token — without one it is written as its value. So every value is exactly one of two forms: **a quoted reference to a declared token, or one `px`/`em`/`rem` dimension.** The draft gate blocks every other value (`component-value-form`, #525) and names the likely cause, because the linter accepts each of them without a word: an **unquoted** reference (`backgroundColor: {colors.primary}`) is read by YAML as a map and reaches standard tools as no colour at all, a **multi-value shorthand** (`padding: 12px 16px`) and **prose** (`28 또는 32`) are kept as raw text, a **missing unit** (`height: 48`) as a bare number, and a quoted dimension, a literal colour (`oklch(…)` included) or a row with no space after the colon (`height:48px`, which YAML reads as one string) is not one of the two forms either. A reference to an undeclared key is blocked too (`unresolved-token-ref`). A reference resolves only into `colors:`, `typography:`, `rounded:` or `spacing:` — one into a catalog-only map (`"{fonts.x}"`) resolves nowhere, which the pinned linter reports as a broken reference: a warning in the draft gate (`spec-unrecorded-limitation`), a failure in CI. A shorthand or a note stays in the body only. A value the gate cannot find in the body where the rules above pair the two is a warning (`component-value-not-in-body`); it looks for the token's name or the number only. What the gate does not see is whether a reference fits its property (`height: "{colors.primary}"`), whether the entry gives the value to that part, property and theme, whether a slot's value is its representative part's, and whether a row is missing — the reviewer checks those.

The map's component count owes a `COMPONENT_COUNTS` row (Stage 10's registry list; the test file is outside this skill's write scope, so the operator adds it). Once an entry carries a component, the linter wakes two advisory rules: `orphaned-tokens` warns on every colour no component references — expected, since the catalog records the whole palette, and `pnpm validate:spec` prints it as a count — and `contrast-ratio` warns on a component's background/text pair below 4.5:1, which follows the brand's published values and is not a reason to change them.

`services/teamsparta.md`'s map is not yet a full example of these rules. Some of its body-only components still hold values the map admits (the card's background, radius and padding, the sidebar's width and background, the form input's radius), and its bundle rows are keyed per variant while the body states them in the fences of broader headings (`### Button` holds `button-ghost`, `### Topbar and search` and `### Pill and badge` the rest), so no `###` entry carries their names. Follow the rules above, not that map's shape.

### Dimension values carry a unit — including zero

Write `0em`, not `0`. A bare zero is valid CSS but not a valid `Dimension` under Google's spec, which accepts only `px`, `em` and `rem`; `pnpm validate:spec` reports it as an error. This applies to `tracking`/`letterSpacing` most often, since zero tracking is common.

The frontmatter token maps feed the **token-card sidecar**
(`services/{slug}.tokens.json`, generated at Stage 8 by `pnpm tokens:build` and
loaded as `doc.tokens` for the detail page's card view). The extractor reads
these maps as YAML does — how a flat map is indented or broken across lines
changes nothing, but a token indented under another token is a nested map,
which the draft gate blocks — one `name: value` entry per token: `name: oklch(...)` (colors; a named colour such
as `white` or an upper-case `OKLCH(…)` the linter reads but the sidecar drops,
so the draft gate blocks it row by row — `non-oklch-token-value`),
`name: 16px` (spacing/rounded), `name: 0 1px 2px oklch(...)` (elevation). **Typography is the exception — it nests**, as
shown above: a bare style name, then `fontSize` / `fontWeight` /
`lineHeight` / `letterSpacing` under it. Forms that set none of those four —
`name: { size, weight, … }`, `name: 16 / 24 / 700`, a whole-style alias — yield
**zero** type tokens and are blocked by the draft gate, and the extractor reads nothing in the body. A reference row whose value points at another colour
(`fill-brand: "{colors.red}"`) is carried as the colour it resolves to, with
`ref` naming the key it points at, and the Tokens tab shows it as a role card —
except the `primary` brand-colour alias, which sits with the palette (still with
its "→ key" line).
A reference that names a missing key, loops, or ends at a value that is not a
colour fails `pnpm tokens:build` — the draft gate blocks each one first. `pnpm tokens:check` compares the regenerated sidecar byte-for-byte, so
a formatting slip here fails CI rather than silently changing a card.

### Webfont source URLs (`<stack>-src`)

The `fonts:` map names the families the brand uses, in the brand's order, a proprietary one under its own name. A load address is narrower: when `## Typography` names **a brand face whose open license a source confirms** (Wanted Sans, or Pretendard when the brand uses it), record its loadable address on a **top-level frontmatter key** named after the stack it loads: `font-display-src` for `font-display`, `font-sans-src` for the body stack `font-sans`, `font-mono-src` for the code stack `font-mono`, and in general the stack's name with `-src` after it (`kr-sans-src` for a `kr-sans` stack). The stack itself goes in the `fonts:` map; the `-src` key sits beside it at column 0, which is where `findFontSrcs` looks — it reads every top-level `*-src` key, whatever the stack's name:

```yaml
fonts:
  font-display: "\"Wanted Sans Variable\", \"Wanted Sans\", \"Pretendard Variable\", system-ui, sans-serif"
font-display-src: https://cdn.jsdelivr.net/npm/wanted-sans@1.0.3/fonts/webfonts/variable/split/WantedSansVariable.css
```

The stack is quoted because it begins with a quote character — see "Every
reader reads the frontmatter as YAML does" above.

These keys are where the **preview-html-author** gets the addresses it loads into the preview, and where anyone who takes the document into their own project learns where each face loads from — they do not have the catalog's preview runtime. Without one, a face is drawn only where the device already has it and falls to the next family elsewhere (the gap that shipped on the wanted entry). Rules:

- **Only an openly licensed brand face gets an address** (and a free-to-download face that meets the three criteria below). Confirmed means a cited source states terms that let anyone load and use the face (the SIL Open Font License, for example). Which faces the brand uses is read from the entry's `## Typography` prose and its citations; when they do not show it, confirm it first, and record no address while it stays unconfirmed. Record no address for a proprietary face (restricted terms, or none you could find) and none for a substitute — a face standing in for a proprietary one, or a face the catalog chose because the brand names none (Pretendard as the default when the sources name no Korean face is one). Do not write a substitute into a stack as if the brand used it (a fallback the brand's own stack lists is the brand's choice and stays). A preview may still load such a face: that load lives in the preview file, not in this document.
- **A free-to-download face (one its maker gives away but not under an open license) gets an address only when all three hold** (decided 2026-12-09, issue 877). Judge each face afresh against them; no face is a precedent for another.
  1. The maker's own license text, read in full, allows embedding the face or hosting it on a web server. The text counts wherever it is reproduced (a font-list site such as noonnu may carry it), but a font-list site's own summary table is not enough on its own: read it together with the license text.
  2. A version-pinned public copy of the file opens at a stable address (a tagged jsDelivr path, for example) and lets other sites load it.
  3. The entry states the terms of use and says the address is a third-party copy, not the maker's server.
  - **11번가 고딕 meets the three.** 11번가's license text, which the noonnu page (https://noonnu.cc/font_page/1758) carries, allows redistributing the face embedded or bundled as long as the copyright notice goes with it, and recommends crediting the source where the copyright notice is hard to include; the page's usage table marks embedding (loading the face on a website or program server) as allowed. The address is the noonnu project's version-pinned jsDelivr copy, one file per weight (all three returned 200 and allowed other sites to load them, checked 2026-12-09):
    - https://cdn.jsdelivr.net/gh/projectnoonnu/2601-4@1.1/11StreetGothic-KorLight.woff2
    - https://cdn.jsdelivr.net/gh/projectnoonnu/2601-4@1.1/11StreetGothic-Kor.woff2
    - https://cdn.jsdelivr.net/gh/projectnoonnu/2601-4@1.1/11StreetGothic-KorBold.woff2
  - **여기어때 잘난체 fails criterion 1 and keeps its address as a knowing exception**, not because it passed. Its usage guide (https://gccompany.co.kr/font) marks hosting on a web server with a △ it does not define, so no license text plainly allows it. The address is the version-pinned copy in the noonnu font-list repository, a third-party copy; the brand's own server does not let other sites load its file. The entry states the terms of use, cites the guide, and says the address is a third-party copy. That risk was taken knowingly for this face only. Its entry must also tell whoever builds a screen from it to load the face and to tell the user that the file is a third-party copy whose web-font use is not confirmed. The face is dropped only if the user says so (ADR 0016).
- **A face shipped as one file per weight** records its regular-weight file on the `-src` key, and `## Typography`'s loading sentence lists every other weight's file by its full address and the weight it draws. The key stays a single address because the preview validator looks for that one string among what the preview loads, and a consumer builds one `@font-face` from it under the stack's first family; the other weights are further `@font-face` rules under the same family name, which neither of them rejects.
- **Say how to load it in the body too.** For every face with an address, `## Typography` carries one sentence saying where the face loads from (the key, or the address itself), so a reader who never sees the frontmatter keys still gets the face.
- **Pretendard has two builds that declare different family names.** Pick the address by the first Pretendard name the stack lists (both pinned to v1.3.9, checked 2026-12-09), and record it even when the brand hosts Pretendard on its own server:
  - First Pretendard name is `Pretendard Variable` → https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css — the same address the preview runtime's `tokens.css` imports.
  - First Pretendard name is `Pretendard` → https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard-dynamic-subset.min.css

  Other Pretendard builds (Pretendard GOV, Pretendard JP, for example) declare their own names and need their own source.

  When another face comes first in the stack, that stack's one `-src` key holds the first face's address and has no room for Pretendard's (wanted, yeogi). Record no key for Pretendard then: the `## Typography` sentence on how to load it gives its address instead. No check reads that sentence, so copy the address from the list above exactly.
- **A loaded face is one the type scale uses, or its `fonts:` line says where else it goes.** A reader builds screens from the `typography:` styles, so a face that has an address and that no style's `fontFamily` names downloads and shows nowhere (the gmarket body face sat that way, issue 1007). When a stack has a `-src` key, name its first family in the styles that use it. When the face is meant for a place outside the type scale (an emoji face, a marketing headline the scale's sizes are borrowed for), open the comment on its `fonts:` line with `타입 스케일 밖:` and say that place: `font-family-emoji: "Tossface"   # 타입 스케일 밖: 이모지 글리프`. The draft gate blocks a loaded face with neither (`loaded-font-unused`) and the note on a face a style does name (`out-of-scale-font-used`). An entry whose styles name no family at all is not judged.
- Point at a **loadable address** — a CSS entry point (`<link>`-able), or the font file itself when there is no CSS — not a demo or marketing page. Prefer a foundry's **dynamic-subset / split** build where one exists (lighter for Korean pages), and **pin a version or commit** when the host allows it, rather than `@latest` or a moving branch — refresh the pin alongside the catalog entry when the typeface library publishes an update.
- A font address key (`<stack>-src`) is a **top-level key, outside every token map**, and the token-card extractor reads only the token maps — that is why it never appears as a bogus type card. Keep it top-level: written inside `typography:` it is not a key the preview validator's `*-src` check reads, so the source goes missing and nothing checks that the preview loads it. That check takes every top-level `*-src` address and looks for each one among what the preview loads: a `<link>`, an `@import`, an `@font-face` `src`, and the same in the shared base sheet the preview links.

## Body language

Body prose is Korean (`lang: ko` — the only value): editorial register (ends with ~다, no honorifics overuse, no marketing fluff).

Section **headings stay in English** even though the body is Korean, so the structure is parseable by downstream agents that key off heading text.

## Token reference syntax (recommended)

Within prose sections (`## Components`, `## Do's and Don'ts`, `## Responsive Behavior`, etc.), reference tokens using `{group.name}` syntax:

- `{colors.primary}`, `{colors.fg-1}`
- `{typography.body-m}`, `{typography.display-l}`
- `{rounded.pill}`, `{rounded.medium}`
- `{spacing.section}`, `{spacing.lg}`
- `{component.button-primary}`, `{component.card-elevated}`

Shadows are `{elevation.shadow-1}`. Token definitions (the frontmatter `colors:` / `typography:` / `spacing:` / `rounded:` / `elevation:` maps) keep their bare key names. The `{group.name}` form is for prose references only.

**A reference must name a key that map declares.** `{rounded.pill}` is valid only when `rounded:` has a `pill:` row — when the row is `radius-pill`, write `{rounded.radius-pill}`. Fonts live in `fonts:` (`{fonts.font-heading}`), not `typography:`. No entry has a `motion:` map, so a duration or easing named in a ```` ```text ```` fence is written as a plain code span (`dur-base`). The same goes for a name the brand publishes that the entry does not tokenize, such as a role listed only in a prose table: code span, no braces. Never add a token just to make a reference resolve unless a `[src:N]` supports its value. `validate:draft` blocks an unresolved reference (`unresolved-token-ref`). What it reads:

- **Shapes.** A single key must be declared. A pattern (`{colors.gray-*}`, `{colors.color-border-{intent}}`) needs at least one declared key to match. Shorthand like `{motion.dur-fast/base/slow}` is not one reference — write each name. It blocks under a map or phantom name — so does a file list starting with a map name (`{colors.ts,fonts.ts}`); write paths separately. Under any other namespace, typo (`{colours.a/b}`) or not, it is indistinguishable from a file list or a function call and is left.
- **Namespaces.** A map name, or a typo or case slip of one (`{colours.x}`, `{Colors.x}`), is judged. `{component.*}` (a `###` heading) and `{group.*}` (the `{group.name}` placeholder that describes this syntax) are not. Neither is a capitalised name far from any map (`{Palette.x}`) nor a brace-expanded list (`{app.jsx, screens.jsx}`).
- **Fences.** Prose fences (no language, `text`, `txt`, `plain`, `plaintext`, `md`, `markdown`) and stylesheet fences (`css`, `scss`, `sass`, `less`) are read in full. Data fences (`json`, `jsonc`, `json5`) quote a publication and are not read at all — a Tokens Studio alias such as `"{spacing.4}"` belongs to that system even when the name matches. Any other language is source code: only `//`, `/* */` and `<!-- -->` comments and string literals are read. A comment is judged like prose (`// border-radius: {rounded.x}`). Inside a string literal only this catalog's map names are judged, so another system's alias quoted in code (`"{color.carrot.600}"`, `"{radius.sm}"`) is left. Bare braces there are the language's own — put JSX examples in a `tsx` fence, since a dotted reference in prose is judged even when glued (`bg={colors.x}`).
- **A lost dot.** A standalone `{typography}` naming a map this entry declares blocks. Any other bare map or phantom name, a declared key (`{primary}`) or a text-fence name used in prose (`{ease-out}`) warns (`dotless-token-ref`). A Korean particle may follow it (`{typography}로` is judged).
- **Left alone:** a dotless `{word}` glued on either side to an ASCII identifier character or to `=`/`$`/`@`/`/` (`color-{role}`, `spacing={4}`, LESS `@{name}`, `/{section}/`) or inside a source-code string (`t("{title}")`); doubled braces (`{{user.name}}`); escaped braces (`\{colors.x\}`); template interpolation (`${styles.root}`, SCSS `#{color.adjust(…)}` in a stylesheet fence); whitespace inside braces; a reference split across lines. A reference on one line inside a multi-line block comment or template literal is still read.

This syntax makes downstream LLM consumption unambiguous — "use `{colors.primary-50}` background" is mechanically resolvable to the OKLCH value, whereas "use the primary blue background" requires inference.

## Component variant decomposition (recommended)

Within `## Components`, decompose functionally distinct variants and meaningful states into separate `###` entries rather than nesting them inside one parent section.

When to decompose:
- Multiple button "kinds" (primary, secondary, danger, ghost) → each its own `###`.
- Card states with distinct visual treatment (default, elevated, selected) → each its own `###`.
- Singular components (SearchBar, Pagination, Breadcrumb) with no variant branching → keep as one `###`.

State variants (`-active`, `-focus`, `-disabled`) also live as their own entries when they have distinct token references (e.g. `button-primary-active` shifts to `{colors.primary-60}` fill).

**Give a `###` only to what can be drawn:** a component, a variant or a state. The preview marks the element that draws each `###` entry (ADR 0025), so a heading with nothing to draw warns on each measured preview pass and spends the author's passes with nothing to fix. Shared conventions (a size ladder, a common focus treatment), measurement tables, the package token table and coverage lists are not components: put them in the section's body before the first `###`, or in the section they belong to (type measurements in `## Typography`). A heading that groups several components is outside this rule.

Use the same names in the frontmatter `components:` map, so a `###` entry and its map row are found by one name. Rows keyed by a published package path pair their colours with the body's package token table and their other values with that component's `###` entry instead (the exception under "Variants are flat names").

## Optional sections (recommended)

These sections extend the 10 standard sections. They are recommended for new entries but **not required** by the rubric. If included, place them between `## Do's and Don'ts` and `## References`.

- **`## Responsive Behavior`** — breakpoint table with a "Key Changes" column, touch target rules, per-component collapsing strategy, image/aspect-ratio behavior at small widths. Its input source is research.md's `## Responsive & breakpoints (observed)` section; include whenever that section surfaces any breakpoint or mobile-specific information.
- **`## Known Gaps`** — honest 2~5 bullet list of what wasn't surfaced from research. Signals to downstream consumers what they need to fill in themselves. It also lists every package component token whose key is undecided ("Variants are flat names"), one bullet each in the fixed form `` `{package path}` — 키 미정(패키지 컴포넌트 토큰) ``, which may go on to say its value is in the body's package token table; those bullets do not count toward the 2~5, and one alone makes the section required. A colour of research.md's `## Color tokens` and `## Components` that the entry leaves out on purpose is recorded there too: one bullet per reason, starting with the fixed form `싣지 않은 색:`, then the colours as `oklch(…)` and why, such as `` - 싣지 않은 색: `oklch(0.628 0.258 29)` — 앱 값은 면 색만 싣는다 [src:3] ``. A colour with no row in a colour table that says a colour it lacks is not used stays out here too. The list of omitted colours skips a colour given there, and the source check does not look the bullet up as an unknown value, unless its words say something is not known. These bullets do not count toward the 2~5 either.

`## Motion` is optional too, but its place is not here: it goes between `## Shapes` and `## Components` ("Standard section order").

## What's NOT in design.md

- Implementation code beyond short illustrative snippets — design.md describes intent and tokens, not full components.
- Marketing copy, brand slogans, campaign lines, or hero messaging — those belong in product surfaces. The tagline line under the H1 (see Standard section order) is the entry's own introduction, not a slogan, and is held to this rule too.
- Brand mission statements — keep `## Brand & Style` focused on visual/UX intent, not corporate positioning.

## Sources

- Google Labs announcement: https://blog.google/innovation-and-ai/models-and-research/google-labs/stitch-design-md/
- Spec repo: https://github.com/google-labs-code/design.md
- Curated examples: https://getdesign.md, https://github.com/VoltAgent/awesome-design-md
