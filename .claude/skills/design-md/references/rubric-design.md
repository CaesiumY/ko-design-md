# RUBRIC — design.md review (10 points; pass: ≥ 8 and no `block`)

The design-md-reviewer subagent uses this rubric to score `draft.md` against `research.md`. Output is a `review-{N}.json` with per-item scores and issues. The reviewer never edits the draft — only scores and explains.

## Item 1 — Schema validity (3 pts, hard requirement)

Frontmatter must read as YAML and give the site's build values it accepts (`src/lib/site-frontmatter.ts` — the build fails on a key the site reads written with no value, bar the keys in that file's `FALLBACK_KEYS`, which it treats as absent). Concretely:

- All required keys present: `name, slug, category, last_updated, created_at, lang`. There is no `sources` key — `## References` is the only source list.
- `name` is the Korean company/brand display name. If the design system has a distinct public name, `design_system_name` may be present as an optional string and is not a hard-fail requirement.
- `category` ∈ `CATEGORIES` const from `src/lib/content-types.ts` (one of: finance, messenger, commerce, delivery, mobility, content, community, travel, gov, developer, education, career, etc).
- `last_updated` matches `^\d{4}-\d{2}-\d{2}$` and is a real calendar day. The site's build refuses any other value.
- `created_at` is present and matches `^\d{4}-\d{2}-\d{2}$` — for a new entry it equals `last_updated`. This is the catalog's ordering key (the list, llms.txt, sitemap and OG build all sort by it), so omitting it is a block, not a nit: the entry would sink to the bottom of the list regardless of when it was added.
- `## References` lists at least one public URL, **with no ephemeral/private handoff-bundle links** — no `api.anthropic.com/v1/design/h/...` URL, no local `.claude/cache/...` path. **Every entry must be an externally-accessible public URL** — label-only / ephemeral placeholder entries are NOT allowed (a source readers cannot open is not a valid source). If a claim's only basis is an ephemeral/private source, drop the citation rather than keeping a label-only entry. Enforced by `src/lib/source-citations.ts` (`pnpm validate:sources`).
- `slug` matches `^[a-z0-9-]+$` and equals the staging filename stem (e.g. draft.md for slug X has frontmatter `slug: X`).
- `lang` is exactly `ko` — an entry is one Korean design.md.
- `logo` is required — every catalog entry carries a logo (a square symbol preferred; an app-store app icon or a user-confirmed wordmark are the allowed fallbacks per SKILL.md **Logo candidates**, not defects), and `validate:draft` blocks a draft without it (`missing-logo`). When the orchestrator passes an **Expected logo** (`expected_logo_url`), frontmatter `logo` must equal that exact URL string. If `logo` is present without an Expected logo, it must be a fully-qualified URL starting with `https://getdesign.kr/logos/` and ending in `.svg`, `.webp`, or `.avif` — a `.png` blocks (`logo-png`): raster logos are lossless WebP (docs/adr/0020). Bare `/logos/...` site-relative paths are rejected — frontmatter values must stay meaningful when the design.md is copied outside the ko-design-md site.

**Failure modes**: typo'd key (`last-updated` instead of `last_updated`), Date object instead of string (not reachable through the frontmatter reader this item scores — the `yaml` 1.2 parser it uses keeps an unquoted ISO date as a string; the risk is a copy re-parsed outside the ko-design-md site by a YAML 1.1 parser such as js-yaml, which reads an unquoted ISO date as a Date. The template quotes both dates), off-enum category (`fintech`, `media`), an empty `## References`, an `api.anthropic.com/v1/design/h/...` handoff link (or `.claude/cache/...` path) left in `## References`, a leftover frontmatter `sources` list, slug with capitals or underscores, expected logo `https://getdesign.kr/logos/toss.webp` omitted from frontmatter or downgraded to a site-relative `/logos/toss.webp`.

This item is **hard-fail**: if any sub-check fails, deduct the full 3 pts and mark `severity: block` in the issue list. A round with that block does not pass; if the third round still has not passed, the draft goes to the user checkpoint as not passed (`SKILL.md` 6c, Stage 7).

## Item 2 — Stitch section coverage (2 pts)

All 10 standard sections present in order: `## Brand & Style`, `## Colors`, `## Typography`, `## Spacing`, `## Rounded`, `## Elevation & Depth`, `## Shapes`, `## Components`, `## Do's and Don'ts`, `## References`. Each section must contain ≥ 2 sentences of substantive content (or, for genuinely unknown information, one short explanatory line per stitch-format.md).

`## Do's and Don'ts` must carry at least one brand-specific **domain-boundary Don't**. When frontmatter has a `design_system_name` (or `name`/`slug` is itself a design system — e.g. KRDS), it must *also* carry a **vendor-neutrality Don't** forbidding the system's own name / package names / class prefixes in the consumer's generated UI (per stitch-format.md §9). A slug ending in `-design`, `-design-system`, `-ds` is a *secondary hint only* — do not raise this warn for a coincidental slug (`kids-design-studio`) that isn't genuinely a reusable design system. A missing vendor-neutrality Don't on a genuine design-system entry is a `warn` issue.

A `###` under `## Components` that names nothing to draw (shared conventions, a measurement table, the package token table, a coverage list — stitch-format.md, "Component variant decomposition") is a `warn` issue: name the heading and where its content goes, the section's body before the first `###` or the section it belongs to. It deducts no points. A heading that groups several components is not this case.

**Pass criteria**:
- 2 pts: all 10 sections present in order, each ≥ 2 sentences (or a documented gap line).
- 1 pt: 9 of 10 sections, or one section is a 1-sentence stub.
- 0 pts: ≥ 2 sections missing or full of `TODO`/placeholder text.

**Failure modes**: dropping `## Shapes` because "the brand doesn't really have a shape language" (write the gap line instead); writing `TODO: figure this out` in a section; reordering sections.

## Item 3 — Token consistency (2 pts)

Color values are expressed in OKLCH only — declared in the frontmatter `colors:` map, referenced inside backticks in prose. The brand's published hex may appear only as a trailing `#` comment on the token's own line. Typography references match across all mentions of the same role. Radius and spacing values are concrete numbers, not vague descriptors. The frontmatter `components:` map and the body's `## Components` spec are two copies of one spec (stitch-format.md, "Component tokens in the frontmatter `components:` map"): every map row must agree with the `###` entry of the same name (a row keyed by a published package path pairs its colours with the body's package token table rows and its other values with that component's `###` entry instead — stitch-format.md, "Variants are flat names"), and a body component with any value the map admits (its slot's representative part's, below) should have its row (a `###` entry whose admitted values already ride on its component's package-path rows needs no row of its own, and a package component token the rules keep out of the map (an undecided key, or a colour whose last step starts with `border`, `icon`, `accent` or `color`) has none — stitch-format.md, "Variants are flat names"), carrying those of its values the map's rules admit (a colour or type value with no declared token to point at stays in the body; a dimension without one is written as its `px`/`em`/`rem` value) — a mismatch is a contradicting number between sections. Each slot carries the value of its representative part: the main text for `textColor` and `typography`, the colour of the component's surface for `backgroundColor`, the component's own outer box for `rounded`, `padding`, `size`, `height` and `width`. Judge which part that is by stitch-format.md, "Each slot carries the value of one part", and check two things on every row and `###` entry: that the value in a slot is the representative part's and not a supporting part's, and that a representative part's value the body gives is not missing from the map. A supporting part's value that is only in the body, and a slot left out because the body gives its representative part no value, are both correct.

**Pass criteria**:
- 2 pts: all colors OKLCH; typography names consistent (e.g. "Pretendard Variable" not also "Pretendard"); spacing/radius numerical (`16px`, not "약간 둥근"); every body component with a value the map admits (stitch-format.md: a value among the eight that belongs to its slot's representative part and is a quoted reference to a token declared in `colors:`/`typography:`/`rounded:`/`spacing:` or one `px`/`em`/`rem` dimension) — other than one whose values already ride on its component's package-path rows, or a package component token the rules keep out of the map — has a `components:` row that agrees with it.
- 1 pt: one or two minor inconsistencies (e.g. one color in hex, mixed font name spelling); or such components left out of the `components:` map — no machine check catches a missing row or a missing map, so raise it as a `warn` issue naming the components; or a map value its body entry does not give — the draft gate warns on one it cannot find there (`component-value-not-in-body`), so confirm its finding against the body before you mirror it as a `warn` issue, since it also warns on a value the entry writes another way (`1rem` for `16px`) and once on a row it finds no `###` entry for (a row keyed by a package path may pair with its component's entry under another heading), and look yourself for a value the entry gives only to another part, property or theme (the package token table's dark column), in another unit or sense (`100%` or `48ms` for a `px` value), as the last step of another path written without dots (`checkbox/brand`), or to another package path with no row of its own when the row's key drops a step, which the gate passes; or a slot that carries a supporting part's value, or lacks a representative part's value the body gives, raised as a `warn` issue naming the row and the slot.
- A `components:` row whose value is not exactly a quoted reference (`"{colors.x}"`) or one `px`/`em`/`rem` dimension (`48px`) is a `block` issue whatever the score — an unquoted reference (`{colors.x}`), a multi-value shorthand (`12px 16px`), a missing unit (`48`), prose (`28 또는 32`) or anything else. The draft gate blocks every such row (`component-value-form`, #525), as it does a property outside the eight (`unknown-component-property`) and a head row with no property (`empty-component`); mirror its finding as a `block` issue.
- A `components:` row for a package component token whose key the rules leave undecided (a non-colour value the map admits, or a final step that starts with `background` or `text` and carries any suffix other than `Hover`, a colour whose last step starts with none of `background`, `text`, `border`, `icon`, `accent`, `color`, or one whose final key (after any path step the entry drops) would collide with another package path's key or a bundle component's `###` name or map row key — stitch-format.md, "Variants are flat names") is a `block` issue whatever the score: the token stays in the body's package token table and is listed under `## Known Gaps`, until a keying rule for it is added to stitch-format.md.
- Such an undecided-key token in the body's package token table with no `## Known Gaps` bullet starting with the fixed form `` `{package path}` — 키 미정(패키지 컴포넌트 토큰) `` is a `block` issue whatever the score: the Stage 7 checkpoint finds the list by that form.
- When `research.md` shows the brand publishes a role layer on top of its palette, the draft must carry it as stitch-format.md, "Role → palette reference rows", requires — a `## Colors` role table **and** a reference row for each role that section says gets one. Judge "published" and "gets a row" by that section, not by this summary. A layer written only in prose or token-line comments, a role the upstream points at a palette step carried only as that step's literal value, a missing table, or a missing row for a role that gets one is a `block` issue whatever the score. A table whose roles all stay out of the rows for the reasons that section gives (an opacity ramp, nothing upstream to point at) is not a defect. Nothing machine-checks a layer the draft leaves out, so this is yours.
- A top-level font address key (the `fonts:` stack's name with `-src` after it, such as `font-sans-src` or `kr-sans-src`) is only for a brand face whose open license `research.md` cites, or a free-to-download face that meets the three criteria below (stitch-format.md, "Webfont source URLs"). An address for a proprietary face, for a substitute (Pretendard the catalog chose because the sources name no Korean face is one), or for a face with no cited license is a `block` issue whatever the score, and so is a substitute written into a `fonts:` stack as the brand's own face — a stand-in that no cited source shows the brand using; a fallback the brand's own stack lists is not one. A free-to-download face's address is correct only when it meets the three criteria in "Webfont source URLs" (the maker's license text allows embedding or server hosting, the address is a version-pinned public copy, and the entry states the terms and that the address is a third-party copy); otherwise it is a `block`. 11번가 고딕's pinned noonnu copy meets them: its key holds the regular-weight file and `## Typography`'s loading sentence lists the Light and Bold files by full address and weight, which is correct. The one address that does not meet them and is still correct is 여기어때 잘난체's pinned third-party copy, a knowing exception, when the entry states its terms and that the address is a third-party copy, and tells whoever builds a screen from it to load the face and to tell the user it is a third-party copy whose web-font use is not confirmed, dropping it only if the user says so (ADR 0016); no other free-to-download face inherits it. A proprietary face named in a stack with no address is correct. An address for Pretendard the brand uses is correct, not a duplicate of the preview runtime; one that points at the build whose family name differs from the first Pretendard name in the stack (the static build where `Pretendard Variable` comes first, or the reverse) is a `warn`, and a `block` when the address is a jsDelivr one for the orioncactus/pretendard repository (`…jsdelivr.net/gh/orioncactus/pretendard…`). A Pretendard name here is one a Pretendard sheet declares (`Pretendard`, `Pretendard Variable`, and their GOV, JP and Std forms), so `PretendardFallback` is not one. An openly licensed brand face — Pretendard included — that the draft leaves without an address (Pretendard after another face in its stack has one when `## Typography` gives it, stitch-format.md, "Webfont source URLs"), or an unpinned address where `research.md` shows a version or commit to pin, is a `warn`, and so is a face with an address that `## Typography` never says how to load.
- Theme pairs name the dark side with the `dark-` prefix and leave the light side's name bare, with no theme suffix on either (stitch-format.md, "Per-theme palettes need distinct names" — a lightness step such as `primary-dark` is not a theme pair). No machine check holds this (#636 left a guard out because every narrowing still raised false positives), so a theme-suffixed pair is a `block` issue whatever the score. This is about light/dark pairs: a parallel-theme prefix required by stitch-format's parallel-theme rule (`mint-systemMainPrimary`, `dark-mint-systemMainPrimary`) is not a bare-name violation.
- A colour value whose colour has a row in the colour table (`oklch_table_path`, converted before the draft from the value ledger, or from research.md when no ledger was written) carries that row's numbers. Find the row by the colour the value stands for — the hex in the token's trailing comment, or the hex, `rgb()`, `rgba()`, `hsl()`, `hsla()`, `oklab()`, `oklch()` or `color(srgb …)` research.md gives for it — and compare L, C, H and alpha; one number spelled two ways (`0` and `0.000`, `.08` and `8%`) is not a difference. Where research.md states the opacity apart from the colour, L C H come from the row and the alpha from research.md. Hue is not compared when the row's chroma is `0.000`: a grey has none. A different number is a `block` issue whatever the score, with the row's value in `fix`. This bullet checks only that the value was copied; whether an OKLCH agrees with its hex stays with the draft gate, which measures it as one colour distance. Not judged by this bullet: a value research.md itself gives as `oklch(…)`, and a colour with no row when the table does not say a colour it lacks is not used.
- When the table says a colour it lacks is not used (`표에 없는 색은 쓰지 않는다`, as a table built from the value ledger does), a colour value with no row in it — hex, `rgb()`, `rgba()` or `oklch(…)`, trailing-comment hex included — is a `block` issue, with `fix` naming the colour to remove or the row to use instead.
- 0 pts: hex/rgba colors anywhere; contradicting numbers between sections.

**Failure modes**: `## Colors` says primary is `oklch(0.7 0.18 50)` but `## Components` references `#FF8800`; `## Typography` calls it "Pretendard" in one place and "Pretendard Variable" in another.

## Item 4 — Brand fidelity (2 pts)

Every concrete claim in the draft (specific colors, named components, screen descriptions) traces back to a `[src:N]` citation in `research.md`. No invented component names. No facts that contradict research.md.

Inferred-from-screenshots values (when no public design system exists) are acceptable but must be marked with `≈` and a short note:

```markdown
- **primary** ≈ `oklch(0.62 0.18 250)` (값은 공개된 토큰이 없어 캡처에서 추정)
```

The same applies to a value research cites as `[src:board:…]` — taken from the design board the user approved, with no public URL behind it. There `≈` marks "no public source" rather than an estimate, and the note says which (`≈ 보드 판독 · 공개 출처 없음`). Either way the claim is acceptable without a `[src:N]`, and it must not be given one.

When `source_check_path` is not `"none"`, a value it gives is backed by the rule it quotes, whether or not research.md has it, and cites the address it says to cite (the stylesheet, or the page when the sheet has no address of its own). A draft that writes such a value differently is a `block` issue whatever the score; one that still calls it unknown is a `warn`. A decision at `decisions_path` comes first: a draft that follows one instead of the stylesheet is no defect.

When `decisions_path` is not `"none"`, the draft also follows the decisions the user approved with the design board. A draft that goes against one (carries the option the user did not choose, or leaves out what the chosen option carries) is a `block` issue whatever the score, with the decision's block in `fix`. The decision itself is settled; the reviewer does not weigh it again.

**Pass criteria**:
- 2 pts: every claim either cited or marked `≈`; no contradictions with research.md.
- 1 pt: one or two uncited specifics, or one minor contradiction.
- 0 pts: invented components, fabricated brand history, or systematic divergence from research.md.

**Failure modes**: claiming the brand has a "Hero" component that research.md never mentions; inventing OKLCH values to make prose flow without marking them `≈`; citing research.md for one section then ignoring it for another.

## Item 5 — Voice/tone (1 pt)

Body prose is Korean editorial register: ending with ~다, no honorifics, no marketing fluff ("혁신적인", "차세대"), no chatbot tone ("~해보세요!").

**Pass**: voice is consistent throughout, matches that register.
**Fail**: any section reads like marketing copy or chatbot output.

**Tagline line** (한 줄 소개, the line directly under the H1). Its rules are stitch-format.md, "Standard section order" (the opening paragraph and the list under it); judge by them, not by this summary. The draft gate already holds its form: it blocks `tagline-multiple-sentences`, `tagline-too-long`, `tagline-no-citation`, `tagline-colour-value`, `tagline-bold`, `tagline-em-dash` and `tagline-html-comment`, and warns on `tagline-exclusive-word` and `tagline-definition-uncited`. Mirror its blocks and do not re-count. Check the three things it cannot see:

1. **Subject.** The sentence's subject is the frontmatter `name`, even when the H1 names the design system.
2. **Screens.** After what the service does, it says a visual trait of its screens. The service definition uses the cited source's own words: no slogan, campaign line, mission or positioning line, even when the source phrases it that way.
3. **Citations that back.** Every claim carries a `[src:N]` that actually supports it: open the source behind the service definition and the one behind the screen description. On a `tagline-exclusive-word` warning, decide whether the body and the source back "nothing else"; the gate does not search a bare `만` (빨강만), so look for that yourself. On `tagline-definition-uncited`, decide whether one of the citations gathered at the sentence's end backs the definition.

A tagline line that fails any of the three is a `block` issue whatever the score.

## Item 6 — Omitted colours (no points)

`omitted_colours_path` lists the items of research.md's colour and component sections that have a hex colour the draft writes nowhere. The list is a lead, not a defect: some colours were left out on purpose. It is also not whole: a colour the draft has in any one place is not listed, so a common one such as white, left out of one component, does not show, and neither does a missing size.

Give every item one verdict in `omitted_colours`, with the reason:

- **`carry`**: the entry should have the colour. It belongs to a component or a role the draft documents or should document, and nothing says to leave it out. Add a `warn` issue with the section and the colour in `fix`.
- **`leave out`**: a decision at `decisions_path`, a note in research.md (서술만) or the entry's scope keeps it out. Add a `warn` issue whose `fix` asks for a bullet under `## Known Gaps` in the form stitch-format.md gives (`싣지 않은 색:`), so that the entry says so and a later round does not list it.

One issue may hold every colour that shares a reason. When an item's colours part ways, give one verdict for each group. Read the item's `text` first: a number that is no colour there (an issue or a document number such as `#762`, listed as `#776622`) is `leave out` with that reason and no issue. A colour with no row in a colour table that says a colour it lacks is not used is `leave out` without an issue: the draft may not write it, under `## Known Gaps` either, so every round lists it again.

The list skips a colour the draft already gives in a `싣지 않은 색:` bullet. Read those bullets too, and add a `warn` issue for one whose reason neither `decisions_path`, research.md nor the entry's scope supports.

A verdict takes no points and is never a `block` by itself. A colour that also breaks a rule of another item, such as a published role layer the draft lacks (Item 3) or an approved decision it goes against (Item 4), is raised there as that item says.

## Output JSON shape

```json
{
  "score": 8,
  "passed": true,
  "iteration": 1,
  "rubric": [
    {"item": "Schema validity", "earned": 3, "max": 3, "notes": "All keys present and valid."},
    {"item": "Stitch section coverage", "earned": 2, "max": 2, "notes": "All 10 sections present with substantive content."},
    {"item": "Token consistency", "earned": 1, "max": 2, "notes": "## Components mentions 'rounded' without a px value."},
    {"item": "Brand fidelity", "earned": 2, "max": 2, "notes": "All claims cited."},
    {"item": "Voice/tone", "earned": 1, "max": 1, "notes": "Korean editorial register held throughout."}
  ],
  "issues": [
    {"severity": "warn", "section": "Components", "fix": "Replace 'rounded' with a concrete radius value (e.g. `12px`) consistent with `## Rounded`."}
  ],
  "omitted_colours": [
    {"line": 41, "item": "앱 VIP 칩", "colours": ["#884CAD"], "verdict": "leave out", "reason": "승인된 결정이 앱 값은 면 색만 싣는다고 정했다."}
  ],
  "verdict": "Pass with one minor warning. Components section should align radius vocabulary with the Rounded section."
}
```

`passed = score >= 8 && issues.every(i => i.severity !== "block")`. Reviewer must include all 5 scored rubric items even if 0 pts; Item 6 has no row in `rubric`. `omitted_colours` has every item of the list, its `line` and `item` copied from there, and is `[]` when the list is empty. `issues[].severity` is `block` (the round does not pass while one is listed, whatever the score) or `warn` (should fix but not blocking).
