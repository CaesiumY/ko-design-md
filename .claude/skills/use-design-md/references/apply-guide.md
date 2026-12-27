# Apply guide — translating a DESIGN.md into the current project

The fetched DESIGN.md is a *brief*, not code. The job is to express its intent in the
target project's own styling system without flattening the brand's character or fighting
the codebase you're in.

## 1. Change tokens at their source

Before editing, find where this project defines its tokens — a Tailwind theme, a `:root`
custom-property block, a CSS-in-JS theme object — and change them there, so the whole
surface moves together. Don't scatter literal values (`[#hex]`, inline colors) through
components; with no token layer at all, add a small variable block at the top scope.

## 2. Map the DESIGN.md sections

**Read `## Known Gaps` before applying any other section.** Most of its bullets are one of
five kinds, and each is handled differently (a bullet recording a retracted claim only
corrects an earlier version of the entry — nothing to apply):

- **Constraints you must follow.** Example: for toss's brand typeface (Toss Product Sans)
  no public usage terms were found, so a host app that has not confirmed permission
  substitutes Pretendard. Apply the substitute the entry names, even where the prose
  describes the original face.
- **Caveats on published values.** A low-contrast pair, or a token with no published dark
  pair. Carry the value as published, but don't use it where the caveat says it fails —
  a pair below 4.5:1 is not body text (keep it to large text or icons, or pick another
  step and mark that as *your* inference). If your UI needs something the brand didn't
  publish, fill it as your inference too (SKILL.md "Scope guardrails").
- **Entry values that differ from the brand's.** A bullet may say some of the entry's own
  values were synthesized or observed and name the brand's published value beside them.
  If the bullet says how to switch (replace the whole ramp, only when building on the
  brand's own package, …), do exactly that — don't swap just the values it names, or the
  rest of the ramp falls out of step. With no such instruction, use the published value;
  if you keep the entry's, mark it as your inference.
- **Scope disclosures.** Values the catalog recommends rather than the brand publishing them
  (e.g. breakpoints), or areas the sources didn't cover. Use them, but don't present them
  as the brand's spec. A bullet that starts with `싣지 않은 색:` is the exception: it names
  colours the entry leaves out on purpose, so don't apply them.
- **Package tokens with no map key.** A bullet that starts with a package path and
  `— 키 미정(패키지 컴포넌트 토큰)` names a component token the brand *did* publish, but
  the catalog has no rule yet for its `components:` map key. Take its value from the
  entry's package token table in the body; missing from the map means only that
  standard tools get no key for it, not that the value is unpublished.

| DESIGN.md section   | Where it lands in the target |
|---------------------|------------------------------|
| Brand & Style       | the judgement call wherever tokens are silent — tone, density, what to emphasize |
| Colors (OKLCH)      | color tokens / theme palette; keep semantic roles (primary, surface, ink). Dark themes: see "Dark palette" below |
| Typography          | font-family + size/weight/line-height scale. Families and webfont URLs: see "Fonts" below |
| Spacing             | spacing scale — gap & padding steps |
| Rounded (radius)    | border-radius scale |
| Elevation & Depth   | shadow tokens |
| Shapes              | form language — corner style, border weights, iconography rules (stroke, fill variants) |
| Components          | reference patterns for buttons, cards, inputs — match structure & states, don't clone pixel-for-pixel |
| Responsive Behavior | breakpoints, touch-target minimums, how layouts collapse; check whether a breakpoint is the brand's token or the catalog's recommendation |
| Do's and Don'ts     | hard constraints to honor (e.g. "카드와 패널에 그림자를 추가하지 않는다", "한 화면에 강조색을 둘 이상 사용하지 않는다") |
| Known Gaps          | read first — see above |
| References          | where a value or claim comes from; use it to check one, don't carry it into the target |

### Fonts

- `typography:` in the frontmatter is the type scale. `fonts:` is different: font-family
  stacks published without sizes (a display face, a code face, an emoji face). Use them as
  family tokens, not as scale steps. They live only in the DESIGN.md frontmatter, not in the
  JSON token sidecar.
- **Load every address the entry gives, not only the first.** A top-level key named after a
  `fonts:` stack plus `-src` is where that stack's face loads from: `font-sans-src` for
  `font-sans`, `font-display-src` for `font-display`, and the same for any other stack name
  (`font-ios-src` for `font-ios`). An entry can carry several. A `.css` URL is a stylesheet
  to link; a font file (`.woff`, `.woff2`, …) needs your own `@font-face` rule named after
  the face it loads, which for a key's address is the first family in that stack.
- **A face loaded for a place outside the type scale.** When the comment on a stack's
  `fonts:` line opens with `타입 스케일 밖:`, no `typography:` style names that face on
  purpose: the comment says where it goes (emoji glyphs, a marketing headline). Load it and
  use it in that place only, and draw everything else with the styles' own faces.
- **Read the `## Typography` sentence on loading too.** It says where each face with an
  address loads from, and it can give an address no key carries: a second face in the same
  stack (Pretendard behind the brand's own face). Load it as well, copying the address
  exactly.
- **A face with no address.** Decide by what the entry says about it:
  - The entry says to get the files and host them yourself (a download page, a notice
    that must ship with the face): you can't do that step for the user. Tell them where
    the files come from and what must ship with them, and render with the stack's next
    family until they do.
  - Its terms are restricted or unknown (a proprietary face; see Known Gaps, the
    Typography prose, Do's and Don'ts, or the comment on its `fonts:` line): use the
    substitute the entry names, or with none named, the stack's next families. Don't
    look for a copy of the file elsewhere and don't host it. A substitute other than
    Pretendard loads only from an address the entry gives; with none, render the
    stack's next families and tell the user which face the entry suggests.
  - It is Pretendard (the catalog's default when a brand names no Korean face, or a
    substitute the entry chose): load it from its official distribution, picking the build
    by the first Pretendard name in the stack, because the two declare different family
    names, or the Variable build when the stack names neither. `Pretendard Variable` →
    `https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css`
    and `Pretendard` →
    `https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard-dynamic-subset.min.css`.
    Another Pretendard build (Pretendard GOV, Pretendard JP) declares its own name, so
    neither address draws it: use the stack's next family.
  - A face the device already carries (`-apple-system`, `system-ui`, `Apple SD Gothic Neo`,
    `Malgun Gothic`, generic families) needs nothing.
- **Tell the user what a face's terms ask of them.** When the entry says a face's terms ask
  for credit or a copyright notice, or that its address is a third-party copy rather than
  the maker's own, say so in your report. Those are the user's to decide and do. A notice
  the entry says must ship with the face goes with the files when they host them; add a
  credit line only when they ask for it (§6 "Attribution exception").

### Dark palette

- A `dark-` prefix marks a dark-theme value. Its light pair is usually the same key
  without the prefix, or with `light-` in its place: `dark-grey-900` ↔ `grey-900`,
  `dark-gray-00` ↔ `light-gray-00`.
- A `-dark` *suffix* is, in the catalogue today, a shade rather than a theme — a darker
  step used in the light theme (`positive-dark`, `primary-dark`), usually in a `-dark` /
  `-middle` / `-light` ladder under one group label (`  ## …` row). The catalogue's
  dark-theme values carry the `dark-` prefix instead (`primary-dark` ↔ `dark-primary-dark`).
  No check enforces that, so don't decide from the name alone: the token's trailing
  comment, the Colors prose and Known Gaps confirm which it is.
- A quoted `"{colors.x}"` value is a reference row: it resolves to key `x` in the same
  map, and `x` may itself be a reference — follow the chain to a literal value. Role rows
  point at palette steps this way, light and dark alike, and a role may point at another
  role (`primary-bg-normal: "{colors.bg-blue-normal}"`). The JSON token sidecar carries
  each reference row as well: its `value` is the colour the chain ends at, and `ref`
  names the key it points at (the first hop, which may be a role rather than a palette
  step), so role and dark-pair wiring can be read
  from either. `primary: "{colors.x}"` is a reference row too, but it is the brand-colour
  alias, not a role — treat it as the palette's brand colour.
- Wire both values to one token name in the target's dark-mode mechanism (a custom-property
  theme block, `prefers-color-scheme`, Tailwind's `dark:` variant, …), so components switch
  without code changes.
- For a role, read its own `dark-` row; do not derive it from the light step's same-stem
  dark token. `color-background-overlay-100` → `canvas`, but
  `dark-color-background-overlay-100` → `dark-gray-100`, not `dark-canvas`.
- For a palette token, look for its `dark-` same-stem neighbour and read their comments.
  Before deciding it has no dark pair, also check the role rows that point at it.
- No dark pair means one of two things. Some tokens are theme-invariant by design (e.g. a
  `static-*` family). Others simply weren't published — Known Gaps may say so, but not
  every entry does. A dark value you fill in for those is your inference (SKILL.md "Scope
  guardrails").

## 3. OKLCH values

The catalog expresses color in OKLCH. Modern CSS supports `oklch()` directly — prefer
keeping it (wider gamut, perceptually uniform, and it's what the brand actually specified).
Only convert to hex/rgb when the target toolchain genuinely can't consume `oklch()`, and
when you do, note that the converted value is an approximation, not the brand's exact spec.

## 4. Fidelity & attribution

- Pull the real numbers from the md; don't approximate when the value is given.
- When you go beyond what the brand documents, mark it as *your* inference (SKILL.md
  "Scope guardrails") — the user should know which parts are faithful and which are
  filled in.
- A DESIGN.md cites its sources with `[src:N]`; you don't need to carry those into the
  target project, but do preserve the brand's stated intent when it's explicit.

## 5. Verification

Verify visually (preview/screenshot) or via the project's tests before saying it's done.
A brand restyle is a visual claim — back it with a visual check.

For fonts, check that each face you loaded is the one drawing the text: the browser's
network panel shows the font file fetched, and the devtools list of rendered fonts for a
text element names that face. From a script, on a page with text set in that face, wait
for `document.fonts.ready`, then look for that family among the loaded faces:
`[...document.fonts].some((f) => f.family.replace(/"/g, "") === "<family>" && f.status === "loaded")`.
Don't rely on `document.fonts.check()`, which also returns true for a family that was never
declared. A face the device already has installed passes a visual check without loading
anything, so a screenshot alone doesn't show that the address works.

## 6. Brand name vs. visual language — stay vendor-neutral

A DESIGN.md names its source throughout — the brand, and for a design system also its
own name (the title heading, `design_system_name`), package names like `@vapor-ui/*` and
token or class prefixes like `vapor-*`. Those names are part of the *source's* identity,
not visual tokens — do not let them leak into the UI you generate. This applies to every
entry, service brand or named design system.

- **Borrow**: the color palette, type scale, spacing, radius, shadow system, and component
  structure & states — the values, under the target's own token names. A prefixed name
  from the entry or its sidecar (`yds-radius-08`, `ldsg-color-black`) lands on the
  project's existing scale if it has one, and otherwise on an unprefixed name of your
  own (`radius-08`, `color-black`).
- **Don't surface the source's name**: never put the brand's name (토스, 배민, …), a design
  system's name (`Vapor UI`, `SEED Design`, `KRDS`, …), its package names, or its token or
  class prefixes into your generated UI's headers, page titles, button/label copy, class
  names, or token / custom-property names. Use the user's *own* product name and
  nomenclature.
- **Why**: the source's name is its product/brand identity, not a token. A header that
  reads "Vapor UI" when the user asked for "their dashboard styled like Vapor" is a leak,
  not a feature.
- **Attribution exception**: if the user genuinely wants to credit the source, a footer
  line ("Vapor UI 기반" / "Built with SEED Design") is fine — but the name still
  must not appear in primary UI copy.

Many entries also carry a brand-specific Don't for this (every entry with a
`design_system_name` does) — honor it where present.
