---
name: design-md
metadata:
  internal: true
description: Add a new design.md catalog entry to ko-design-md. Use this skill IMMEDIATELY when the user wants to onboard a new brand into THIS project's catalog — produce services/{slug}.md (Stitch v0.1 format) plus services/{slug}.tokens.json (token-card sidecar) plus public/preview/{slug}/preview.html (one file carrying both themes) plus the OG image. Trigger phrases include "add to design.md catalog", "new design.md entry for X", "onboard X to ko-design-md", "X를 ko-design-md에 추가", "X의 design.md 만들어줘", "/design-md", "X 카탈로그 항목 만들기", or any variant where the user is asking to populate this catalog with a new brand entry. Do NOT use for editing prose in an existing entry, fixing one frontmatter field, generating non-catalog design docs, or working in any other repository. The skill operates only inside the ko-design-md repo and verifies this via `package.json` name.
---

# /design-md skill — orchestration body

This skill builds a complete catalog entry through a pipeline of specialized subagents with one user checkpoint every entry hits (Stage 7), plus a conditional one ahead of it when a design board is the upstream (Stage 4c). The pipeline is heavy (research, drafting, two review loops) so resumability matters: each stage's artifact lives on disk in `.claude/cache/design-md/{slug}/` and the next stage reads from there. State is encoded by file presence — no separate state.json needed for v1.

## Pipeline shape

```
[INTAKE] → research-collector → [OKLCH_TABLE]
                                      ↓
                                design-md-author ⇄ design-md-reviewer (loop ≤3)
                                                          ↓ pass or N=3
                                                    [USER CHECKPOINT]
                                                          ↓ approve
                                                [WRITE_MD] → [TOKENS] → [BUILD_OG] (background)
                                                          ↓
                                  preview-html-author ⇄ preview-html-reviewer (loop ≤3, non-blocking;
                                                          machine gate + render contrast before each review;
                                                          BUILD_OG confirmed before the first render contrast;
                                                          a rerun of Stage 8 rebuilds it and confirms it again)
                                                          ↓
                                                   [WRITE_PREVIEW]
                                                          ↓
                                                       [VERIFY]
                                                          ↓
                                                         END
```

**Loop termination**: design loop is blocking — a review must pass (8/10 or more and no `block` issue, 6c) within 3 iterations or the user decides at the checkpoint. Preview loop is non-blocking — proceed with warning if, at iteration 3, the review still has not passed (9c) or the preview is still under the CI contrast job's text-element floor.

**Key reference files** (read these before dispatching subagents that need them):
- `.claude/skills/design-md/references/stitch-format.md`
- `.claude/skills/design-md/references/design-md-template.md`
- `.claude/skills/design-md/references/rubric-design.md`
- `.claude/skills/design-md/references/rubric-preview.md`

## Stage 1 — Preflight

Verify the working environment before doing anything user-visible.

1. `Bash`: `pwd` to capture the absolute repo root. Hold this value as `${repo_root}` in your reasoning and substitute it literally into every later Bash command and dispatch prompt that touches a repo path. The shell preserves cwd across calls, but pinning the absolute path makes Stage 8/10/11 robust to any inadvertent `cd`.
2. `Bash`: `date +%Y-%m-%d` to capture today's date. Hold this value as `${today}` in your reasoning. Stage 6a passes this to the author for **both** the `last_updated` and `created_at` frontmatter fields — a brand-new entry is added and last-updated on the same day. The site's build (`src/lib/site-frontmatter.ts`) rejects any other format, and `missing-created-at` in `src/lib/draft-validator.ts` blocks a draft that omits `created_at`.
3. `Read` `${repo_root}/package.json`. If `"name"` is not exactly `"ko-design-md"`, abort with: "이 스킬은 ko-design-md 레포 안에서만 동작합니다. 현재 디렉터리: ${repo_root}". Do not proceed.
4. Verify `${repo_root}/src/lib/content-types.ts` is readable. If not, abort.
5. `Read` `${repo_root}/src/lib/content-types.ts` and extract the live `CATEGORIES` const. Use this as the source of truth for the intake category picker (do NOT hardcode the enum from memory — it can drift).

## Stage 2 — Conversational intake

Use a single `AskUserQuestion` form with these 3 questions (multi-select where indicated):

1. **브랜드명** (text via "Other" → custom input): e.g. "토스", "당근", "구름". Use the Korean company/brand display name as it should appear in the `name` frontmatter, not the design system product name. If research later surfaces a distinct design system name (e.g. "SEED Design", "Vapor UI"), the author stores that in optional `design_system_name`.
2. **참고 URL** (text via "Other"): comma-separated URLs. **2개 이상 권장** — 1개만 입력 시 research-collector가 INSUFFICIENT_SOURCES로 중단할 수 있고, 그 경우 스크린샷 보강 필요. Brand homepage, design system page, blog post about their UI, etc.
3. **카테고리** (single-select): all values from `CATEGORIES` const, in order. Last option is `etc`.

Do not ask for a language. An entry is one Korean design.md — `lang` is always `ko` (`docs/adr/0001-korean-design-md-only.md`), and every dispatch below passes it as a literal.

Say in one line, with the form, that every onboarding runs board prep's deep research (Stage 4b2) — it is not a question and there is no way to skip it.

Then ask four follow-up text inputs:
- **스크린샷 경로** (optional) — comma-separated absolute paths to screenshot files. The user can type "없음" to skip.
- **로고 자산 경로** (**required**) — an existing local file path for a brand logo. Accept only `.svg`, `.webp`, `.avif`, or `.png` — a `.png` is saved as lossless WebP at Stage 4a step 1, since the catalog keeps raster logos as WebP (docs/adr/0020). There is no "없음" answer: every catalog entry carries a logo, and `validate:draft` blocks a draft without one (`missing-logo`). If the user has no file at hand, they answer `후보 찾기`, which sets `logo_candidates_requested = true` and leaves `logo_asset_path` empty — the candidates are gathered at Stage 4a, once Stage 3 has derived the slug and Stage 4 has created the cache (see **Logo candidates** below).

  **Pick a small square symbol mark, not a wordmark.** Two square slots in the site consume this asset: the catalog grid card (~48–96 px on screen) AND the OG social card's top-left brand mark (`src/og/template.tsx`, whose `logoSize` sets that square box from the title's font size). Both fit the asset into the square with `object-fit: contain`, so a non-square asset is letterboxed, not stretched — a horizontal wordmark shrinks to a thin strip inside the box. Choose accordingly:
  - ✅ Pick the brand's standalone **symbol / mark / favicon shape** with a transparent background — e.g. SOCAR's angular blue mark, Toss's curved oval lens, Gmarket's circular G, Baemin's symbol. Match the style of existing `public/logos/{toss.webp,socar.webp,baemin.svg,…}` (square, no text, no baked-in frame).
  - ❌ Avoid the **horizontal wordmark / lockup** (the brand name written out, e.g. "Gmarket", "toss", "쏘카") — wordmarks render too small in the grid card and the OG card.
  - ❌ Avoid **iOS-squircle / framed app icons** with a rounded gradient background baked in — that frame conflicts with the catalog card's own background. Prefer the unframed symbol form. **One exception:** a brand that publishes no symbol at all (wordmark only), or publishes its symbol only as web icons, may use its app-store app icon as the fallback — see **Logo candidates** below.
  - When a bundle provides multiple variants (e.g. `logo-brand.png` wordmark vs `logo-circular-g.png` symbol vs `logo-app-icon.png` framed), the **unframed symbol** is correct for the catalog grid. Filename hints for the GRID-WRONG forms: `*wordmark*`, `*logotype*`, `*-brand*`, `*-horizontal*`, `*-app-icon*` (framed). Filename hints for the GRID-RIGHT form: `*-symbol*`, `*-mark*`, `*-circular*`, `*-icon*` (when unframed), or a generic `{slug}.png` that is already a symbol.

  **Optional second asset — wordmark/logotype for the preview hero.** The catalog grid uses the symbol, but the preview HTML hero (`public/preview/{slug}/preview.html`) has room for a richer brand lockup with the brand name visible. If the source provides BOTH a symbol AND a horizontal wordmark/logotype, capture both paths. Stage 4a will place the wordmark at `public/logos/{slug}-logotype.{ext}` (matching the existing `toss-logotype.webp` convention), and the preview-html-author renders the wordmark in the hero where there is space. The grid card always uses the symbol; the **wordmark has no frontmatter field** — it stays a site-internal preview-only asset (the design.md's `logo` frontmatter URL still points to the grid logo (the symbol, or its **Logo candidates** fallback) so the file remains portable outside ko-design-md).
- **디자인 시스템 문서 사이트 URL** (optional) — if the brand publishes its design system as a documentation website (not only Figma), the root URL of that site (e.g. `https://socarframe.socar.kr/`). Stage 4b crawls it into a research corpus. The user can type "없음" to skip.

- **디자인 보드 / 핸드오프 번들 경로** (optional) — comma-separated entries for the board the user wants approved: a published Claude Design artifact link (`claude.ai/artifact/…` or `claude.ai/code/artifact/…`), the board's own source files (`.dc.html` artboards and `canvas.json` from a Design artifact, a handoff bundle's `colors_and_type.css`, `*.md` and component source), a directory a handoff bundle was already extracted into, or exported frame images. Ask for the source before the frames: source files carry the board's values as exact text, while a frame is a picture research can only estimate from, so frames alone are the last resort. The user can type "없음" to skip. This is what makes **Stage 4c** fire; without it there is nothing to approve and the run goes straight from Stage 4b2 to Stage 5. Ask for it even when the brand has a docs site — the two are different upstreams and an entry can have both. **A handoff link expires; an artifact link does not.** A Claude Design handoff URL 404s in roughly fifteen minutes, so the user must have already saved that bundle locally — do not accept a handoff URL here. A published artifact link stays readable, and Stage 4c fetches its source files.

Capture the answers as: `brand_name`, `source_urls` (parsed array), `category`, `screenshot_paths` (parsed array, may be empty), `logo_asset_path` (a file path, or empty when `후보 찾기` was answered), `logo_candidates_requested` (true only for `후보 찾기`), `docs_site_url` (string or empty), `design_board_paths` (parsed array, may be empty).

**Screenshot path preflight**: for each path in `screenshot_paths`, run `Bash`: `[ -f "$path" ]`. If any path is missing, surface the missing list to the user and re-prompt the screenshot question. This avoids research-collector failing silently mid-read.

**Logo path preflight**: unless `logo_candidates_requested` is true, run `Bash`: `[ -f "$logo_asset_path" ]` and verify the extension matches `svg|webp|avif|png` (a `png` is converted at Stage 4a step 1). If missing or unsupported, surface the problem and re-prompt the logo question.

**Logo candidates** (runs at Stage 4a step 3 — never during intake, because `{slug}` and its cache directory do not exist yet): look on the brand's own domains first — a standalone symbol or the favicon (save the `.ico`'s largest frame as lossless WebP) — and, when the brand publishes only a wordmark, fall back to its app-store app icon. A brand that publishes its symbol **only as web icons** may use the app icon too: its own domains serve the unframed symbol only as a favicon, web app manifest `icons` or `apple-touch-icon`, never as an SVG or a separately published logo file (a lockup that puts the symbol and the wordmark in one file does not count as a standalone symbol). Decide this by where the files are served, not by how sharp they look — web icon sets are often a small original scaled up, which renders blurry in the card. A brand with only a favicon falls under this rule too, by design. Offer both candidates; when the user picks the app icon, record that reason in the `NOTICE` row. This rule does not trigger a bulk change of existing entries; each one is decided when it is re-audited. The app icon is the one allowed exception to the no-framed-icon rule (Stage 2 and Stage 4a): prefer an official variant without the baked-in background, and otherwise use the icon framed as the brand published it. Never crop, recolor or otherwise derive a new image from it — a self-made derivative is not an asset the catalog is entitled to use (NOTICE covers official assets for identification and reference only). A pure container conversion is not a derivation: taking the largest frame out of an `.ico`, or re-encoding a received `.png`, and saving it as lossless WebP with its pixels, size and transparency unchanged is allowed, since the catalog accepts only `.svg`/`.webp`/`.avif` (docs/adr/0020). One exception, a maintainer decision (#895): the reduced lossless WebP display copies that `pnpm build` makes under `public/logos/w72/` and `public/logos/w240/` (git-ignored, never committed, never written by hand or by this skill) are not a derivative in this sense. The catalog logo stays the catalogued asset — the `logo` field, the OG image and `NOTICE` all keep pointing at it — and a copy exists only while its catalog logo does. Only when no app icon exists either, a wordmark may be offered with a warning that it is a known catalog-grid mismatch. If no candidate exists even then, **stop the run** (`취소`, cache kept) — do not continue without a logo and do not loop back to intake. Download candidates into `.claude/cache/design-md/{slug}/logo/` only, show them to the user, and take the one they pick as `logo_asset_path`. Never place a downloaded logo under `public/logos/` without that pick.

## Stage 3 — Slug derivation + conflict resolution

Derive `slug` from `brand_name`:
1. NFD-normalize and strip diacritics/non-ASCII.
2. Lowercase, replace `[^a-z0-9]+` with `-`, trim leading/trailing `-`.
3. If the result is empty (Korean-only brand with no Latin form), prompt the user via `AskUserQuestion` for an explicit slug. Question wording: **"slug은 영문 소문자/숫자/하이픈만 가능합니다 (예: `toss`, `karrot-market`)."** Validate the user's input matches `^[a-z0-9-]+$`; on mismatch, re-prompt.

Check for conflicts via `Bash` (`ls services/{slug}.md 2>/dev/null`):

- No conflict → proceed.
- Conflict, and the existing slug is in `LOGO_TAKEDOWNS` (`src/lib/logo-takedowns.ts`) → stop and tell the user: this brand's logo was removed at the rights holder's request, and onboarding it again under another slug would re-fetch that logo through **Logo candidates**. Do not offer "다른 slug 사용".
- Conflict otherwise → `AskUserQuestion`:
  - "다른 slug 사용" → user provides a new slug, recheck.
  - "기존 항목 업데이트" → set `mode = update`. The pipeline still runs but final write overwrites.
  - "취소" → abort.

## Stage 4 — Cache setup

Create the staging directory:

```bash
mkdir -p .claude/cache/design-md/{slug}
```

This directory holds all intermediate artifacts. It's gitignored (`.claude/cache/` was added to `.gitignore` when the skill was installed) so partial work won't leak into PRs.

Read `references/stage-4-inputs.md` now and follow it: it holds Stages 4a to 4c: the logo, the docs-site crawl, board prep and the design board checkpoint.

## Stage 5 — Research (research-collector)

Before **every** dispatch of research-collector — the first one and each re-dispatch below — remove the colour table Stage 5b builds, so it cannot outlive the research it was built from:

```bash
rm -f "${repo_root}/.claude/cache/design-md/{slug}/oklch-table.md"
```

Dispatch via `Agent` tool with `subagent_type: "research-collector"`. Pass this prompt:

```
Research the brand "{brand_name}" (slug: {slug}) for ko-design-md catalog onboarding.

source_urls: {comma-separated URLs}
screenshot_paths: {comma-separated paths or "none"}
board_source_paths: {comma-separated files of the approved board collected at Stage 4c — source files and frame images — or "none"}
crawl_corpus_path: {crawl_corpus_path from Stage 4b — absolute path to crawl-corpus.md, or "none"}
category: {category}
lang: ko
cache_dir: {absolute path to .claude/cache/design-md/{slug}/}

Follow your agent definition. If board_source_paths is not "none", read it first: it is the board the user approved at Stage 4c. If crawl_corpus_path is not "none", read that corpus next as your primary public source. Write exactly one file at {cache_dir}/research.md with the cited-claims structure. Halt with INSUFFICIENT_SOURCES only if crawl_corpus_path is "none" AND fewer than 2 URLs return 2xx.
```

After the agent returns, `Read` `{cache_dir}/research.md`.
- If the first line of `## Sources` is `INSUFFICIENT_SOURCES`, surface this to the user via `AskUserQuestion` with options: "URL 추가 입력" / "스크린샷 경로 추가" / "취소". On URL/screenshot addition, re-dispatch research-collector with the augmented inputs.
- **Section sanity check**: `Bash`: `grep -c '^## ' {cache_dir}/research.md`. Expected output is `10` — the nine content sections plus `## Sources`, one per H2 section research-collector documents. If less than 10, the agent silently produced a malformed file — re-dispatch with an instruction prefixed: "Your previous research.md was malformed (only N sections found). Produce ALL 10 H2 sections in the documented order, including `## Sources`, even if some are `(no public evidence found)`."
- Otherwise, proceed.

### Stage 5b — Colour table

The draft author cannot compute OKLCH by hand. Once research.md has passed the checks above — and again before the first Stage 6 dispatch of a resumed run — convert its colours with the repository's converter:

```bash
cd "${repo_root}" && pnpm build:oklch-table \
  "${repo_root}/.claude/cache/design-md/{slug}/research.md" \
  "${repo_root}/.claude/cache/design-md/{slug}/oklch-table.md"
```

The table has a row for each hex, `rgb()` or `rgba()` colour research.md writes, and Stage 6 hands it to the author and the reviewer. A table that is already there is kept (`oklch table kept`), so a resumed run does not rebuild it. A non-zero exit means there is no table: fix what the message names and run the command again before Stage 6.

## Stage 6 — Draft + design.md review loop

Iteration counter `N = 1`. Loop:

### 6a. Dispatch design-md-author

Via `Agent` with `subagent_type: "design-md-author"`. Pass:

```
Author a Stitch v0.1-format design.md draft for "{brand_name}".

cache_dir: ${repo_root}/.claude/cache/design-md/{slug}/
slug: {slug}
name: {brand_name}
category: {category}
lang: ko
today: {today as YYYY-MM-DD}
logo_url: {logo_url}
research_path: ${repo_root}/.claude/cache/design-md/{slug}/research.md
oklch_table_path: ${repo_root}/.claude/cache/design-md/{slug}/oklch-table.md
prior_review_path: ${repo_root}/.claude/cache/design-md/{slug}/review-{N-1}.json or "none" on first pass
format_reference_path: ${repo_root}/.claude/skills/design-md/references/stitch-format.md
template_path: ${repo_root}/.claude/skills/design-md/references/design-md-template.md
demo_paths: (none — leave empty by default; pass an existing ${repo_root}/services/*.md only if a stylistic peer genuinely fits the new brand. The early _demo-*.md fixtures have been removed.)

Follow your agent definition. Write {cache_dir}/draft.md.
```

After return, verify `{cache_dir}/draft.md` exists and is non-empty. If missing, the author failed — log the issue, retry once with the same prompt; if still missing, abort with a diagnostic message.

### 6a2. Deterministic draft gate (machine validation)

Before spending a reviewer dispatch, run the draft validator — it covers every mechanically checkable rubric item (frontmatter read and field values, section presence/order, OKLCH-only token values, `[src:N]`/References integrity, expected logo, the tagline line's form) so the reviewer model never has to "grep mentally":

```bash
cd "${repo_root}" && pnpm validate:draft .claude/cache/design-md/{slug}/draft.md \
  --slug {slug} --expected-logo {logo_url} --lang ko \
  --iteration {N} --json-out "${repo_root}/.claude/cache/design-md/{slug}/review-machine-{N}.json"
```

- **Exit 0** → proceed to 6b, passing the machine report path (see the 6b prompt).
- **Exit 1** (block issues) → do NOT dispatch the reviewer. Re-dispatch 6a with `prior_review_path` = the `review-machine-{N}.json` above (its `issues[]` uses the same `severity`/`section`/`fix` shape the author already consumes). Machine retries use a sub-counter **K (max 2) and do not increment N** — machine fixes are cheap and must not consume the semantic-review budget.
- **K exhausted with blocks remaining** → dispatch 6b anyway; the reviewer receives the failing machine report and the normal loop/checkpoint rules take over (no new termination path).

### 6b. Dispatch design-md-reviewer

Via `Agent` with `subagent_type: "design-md-reviewer"`. Pass:

```
Score the draft.md at {cache_dir}/draft.md against the rubric.

cache_dir: {abs path}/.claude/cache/design-md/{slug}/
draft_path: {cache_dir}/draft.md
research_path: {cache_dir}/research.md
oklch_table_path: {cache_dir}/oklch-table.md
content_types_path: {abs path}/src/lib/content-types.ts
rubric_path: {abs path}/.claude/skills/design-md/references/rubric-design.md
expected_logo_url: {logo_url}
machine_report_path: {cache_dir}/review-machine-{N}.json
iteration_n: {N}
output_path: {cache_dir}/review-{N}.json

Follow your agent definition. Write exactly one file at output_path.

The machine report has already verified the deterministically checkable items
(frontmatter read and field values, section presence/order, OKLCH-only token scan,
[src:N]/References integrity, expected logo, the tagline line's form). Do not
re-verify those — spend your review on judgment items: Brand fidelity semantics
against research.md, Voice/tone with the tagline line's three checks,
cross-section token contradictions, and the colour values against
oklch_table_path (rubric Item 3).
```

After return, `Read` `{cache_dir}/review-{N}.json`.

### 6c. Loop decision

- If `review.passed && review.score >= 8 && review.issues.every(i => i.severity !== "block")` and this round's `review-machine-{N}.json` lists no `block` → exit loop, go to Stage 7.
- Else if `N < 3` → `N += 1`, go back to 6a (the author will read review-{N-1}.json and revise).
- Else (`N == 3`) → exit loop with a `warn` flag; go to Stage 7. The user will see the failed verdict at the checkpoint and decide.

Read both files yourself instead of trusting `passed` alone: a round with a `block` in either one has not passed, even when the review says `passed: true`. `design-md-skill-machine-gate.test.ts` holds this condition and 9c's to the pass rule the reviewers and rubrics state.

## Stage 7 — User checkpoint

This is the gate **every** entry passes through — Stage 4c precedes it only when a design board is upstream. Show the user:

1. The tagline line (한 줄 소개; rules: `references/stitch-format.md`, "Standard section order"), on its own and before the draft, because it is the one sentence readers meet outside the entry. `design-md-skill-tagline.test.ts` holds this item ahead of the draft. Run `pnpm validate:draft .claude/cache/design-md/{slug}/draft.md` and show the `tagline:` line it prints: the character count over the limit, then the sentence as the reader sees it. Take the count from that line; do not count by eye. Say where the sentence is shown: the home list, the detail page header, the share card (its first sentence), the search description, the catalog index (`llms.txt`) and the RSS item. If the run reports a `tagline-*` block or warning, list it under the sentence.
2. The current `draft.md` content (read it and display the full file inline, formatted as markdown — paste in code fences).
3. The latest `review-{final}.json` verdict — extract `score`, `passed`, `verdict`, and bullet the issues array. When 6c's condition did not hold, say first that the draft did not pass, whatever `passed` says, and add any `block` the machine report lists that the review left out.
4. If `## Known Gaps` lists package component tokens whose key is undecided (`references/stitch-format.md`, "Variants are flat names" — no keying rule covers them yet, so the author leaves them out of the map; find them by the fixed bullet form `` `{package path}` — 키 미정(패키지 컴포넌트 토큰) ``), list them here and tell the user they stay out of the map in this entry, with their values in the body's package token table. Keying one needs a rule added to `references/stitch-format.md` first (a maintainer decision, made outside this run), so the reviewer blocks a map row for them until then; approving keeps them as they are.
5. If iteration > 1, show a brief diff highlight: `"Iter 1 score: X → Iter {final} score: Y"` plus the top 1–2 issues that improved between iterations (compare `review-1.json.issues` and `review-{final}.json.issues`).

Then `AskUserQuestion`:

| Option | Effect |
|---|---|
| "승인하고 계속" | Approve as-is. Proceed to Stage 8. |
| "수정 사항 알려주고 한 번 더" | User provides feedback in the "Other" custom input. First take out any part asking to give a map key to a package component token that `references/stitch-format.md` "Variants are flat names" keeps out of the map, whether its key is undecided or the rule keeps it in the body's package token table only (one outside the eight properties, such as a shadow, or a colour whose final step starts with `border`, `icon`, `accent` or `color`), and whether or not the draft's `## Known Gaps` already lists it (only that part, when the note mixes it with other requests): the author and reviewer cannot act on it until that rule changes, so tell the user so and suggest recording it as an issue. If the token's key is undecided and the draft has no `## Known Gaps` bullet in the fixed form for it, put a note to add that bullet in its place; that note counts as a remaining note. If no note is left, do not re-dispatch the author: return to this checkpoint's `AskUserQuestion` with the same draft. Otherwise append the remaining notes to the prior review-N.json's issues array (with `severity: block`) and re-dispatch the author for one more revision. After this extra revision, run the reviewer once more, then return to checkpoint with the new draft. |
| "취소" | Abort. Cache dir is left intact. Print: "취소되었습니다. 재개하려면 cache 디렉터리에서 작업을 이어가세요: `.claude/cache/design-md/{slug}/`" |


## Stage 8 — Write design.md to services/

After approval, first clear the exit status an earlier OG build left, so a pass of this stage that goes back to Stage 6 (step 3) leaves no stale status beside the new md — `Bash`: `rm -f ${repo_root}/.claude/cache/design-md/{slug}/og-build.exit`. Then:

1. `Bash`: `cp ${repo_root}/.claude/cache/design-md/{slug}/draft.md ${repo_root}/services/{slug}.md`
2. `Read` the placed file to confirm content arrived intact.
3. **Generate the token sidecar** — `Bash`: `pnpm tokens:build {slug}` extracts `services/{slug}.tokens.json` from the design.md you just placed. This is the visual design-token data (colors / typography / spacing / radius / elevation) that drives the detail page's **Tokens** tab (`TokenCardSection`, `src/routes/services/-components/token-card-section.tsx`). The detail page gets it from the entry's own module (`src/lib/entry-modules-plugin.ts`, read through `loadEntry` in `src/lib/entry-catalog.ts`); `src/lib/content-collection.ts`, which the server-only routes use, attaches it as `doc.tokens` too. Both run it through `coerceServiceTokens`; neither parses markdown. Inspect the printed `Nc Nt Ns Nr` line (a trailing `Ne` appears when the frontmatter `elevation:` map holds shadow values). The extractor reads only the frontmatter token maps (`colors:` / `typography:` / `spacing:` / `rounded:`) — nothing in the body — and reads them as YAML does, so how a flat map is indented or broken across lines changes nothing (a token indented under another token is a nested map, which the Stage 6a2 machine gate blocks): a token is one `name: value` entry — `name: oklch(...)` (colors), `name: 16px` (spacing/rounded). **Typography is the exception: it nests.** A style name, then `fontSize` / `fontWeight` / `lineHeight` / `letterSpacing` under it (the inline `name: { fontSize: 24px }` reads the same). A style that sets none of those four — `name: { size, weight, line-height }`, `name: 16 / 24 / 700`, a whole-style alias — yields **zero** type tokens, so the Stage 6a2 machine gate blocks it. **Reference rows** (alias tokens such as `fill-brand: "{colors.blue-500}"` — always quoted; a bare `fill-brand: blue-500` is blocked) are carried too, as the colour they resolve to with `ref` naming the key they point at — the Tokens tab shows them as role cards, except the `primary` brand-colour alias, which sits with the palette. If **any** of the four counts is unexpectedly `0`, that frontmatter map isn't in a codegen-readable form. (`Nc` and `Nt` are already guarded by now: the Stage 6a2 machine gate blocks a draft whose `typography:` holds any style the extractor cannot read, and one whose `colors:` it reads nothing from — it keeps a lower-case colour function or a hex, not a named colour (`white`) or an upper-case function (`OKLCH(…)`), which the linter still counts. `Nc` counts those reference rows as well as the palette; a named colour or an upper-case function beside `oklch(…)` ones is blocked row by row (`non-oklch-token-value`), so write every colour as `oklch(…)`. Those two maps are required; `spacing:` and `rounded:` are not, since a brand may publish neither. So this check mostly guards `Ns` / `Nr`; a `0` there is only a signal when the research shows the brand publishes that scale.) **`Ne` is exempt from that rule** — it is absent whenever the entry publishes no shadow values (bezier and class101 carry usage labels and z-indices in a `text` fence instead, and are legitimately shadow-less), so a missing `Ne` is only a signal when you authored real `box-shadow` values in `elevation:`. The deterministic path is to **route back to a Stage 6 draft revision** with a blocking prior-review issue naming the unreadable section (a human operator running the skill by hand may instead fix the section in the cache `draft.md` and re-run Stage 8 from step 1, since step 1 copies that file over the placed one), then re-run `pnpm tokens:build {slug}` so the entry ships with full token cards.
4. **Start the OG image in the background** — only once step 3 has passed; a route back to Stage 6 starts nothing. `Bash` (run_in_background):

   ```bash
   cd "${repo_root}" && { pnpm build:og > .claude/cache/design-md/{slug}/og-build.log 2>&1; echo $? > .claude/cache/design-md/{slug}/og-build.exit; }
   ```

   The build reads `services/*.md`, the logo Stage 4a placed and fonts from `node_modules`, none of which Stage 9 writes, so it runs beside the start of Stage 9: the preview author's passes and the 9a2 machine gate (with any machine retries it sends back to the author) up to the first 9a3, which waits for the build before it measures. The reviewer (9b) runs only after that measurement, so it never overlaps the build. Do not wait for it here. Stage 11 confirms it, at the points that stage names.

If the `cp` itself fails (filesystem error), surface the error and route back to the checkpoint.

## Stage 9 — Preview HTML author + review loop

Iteration counter `M = 1`. Same shape as Stage 6, dispatching `preview-html-author` and `preview-html-reviewer`.

### 9a. Dispatch preview-html-author

```
Build preview.html for "{brand_name}".

cache_dir: {abs path}/.claude/cache/design-md/{slug}/
slug: {slug}
name: {brand_name}
lang: ko
design_md_path: {abs path}/services/{slug}.md
runtime_tokens_path: {abs path}/public/preview/_runtime/tokens.css
runtime_iframe_path: {abs path}/public/preview/_runtime/iframe.js
runtime_frame_path: {abs path}/public/preview/_runtime/frame.css
standard_example_path: {abs path}/docs/preview-standard-example.html
logo_src_path: {logo_src_path}
logo_wordmark_src_path: {logo_wordmark_src_path or "none"}
prior_review_path: {cache_dir}/preview-review-{M-1}.json or "none"

Follow your agent definition. Write {cache_dir}/preview.html in the preview standard's frame and zones, copying the frame from standard_example_path. If `logo_wordmark_src_path` is not "none", render that wordmark `<img>` in the hero brand lockup (the hero has room for the brand name) and reserve `logo_src_path` (the small symbol) for compact references inside the zones' cells, favicons, or chip-sized contexts. If `logo_wordmark_src_path` is "none", use `logo_src_path` in the hero too. Size hero `<img>` by `height` + `width: auto` so either aspect ratio (square symbol or horizontal wordmark) renders correctly.
```

### 9a2. Deterministic preview gate (machine validation)

Same shape as 6a2 — run the preview validator before spending a reviewer dispatch:

```bash
cd "${repo_root}" && pnpm validate:previews \
  --preview .claude/cache/design-md/{slug}/preview.html \
  --design-md "${repo_root}/services/{slug}.md" \
  --expected-logo-src {logo_src_path} \
  --expected-wordmark-src {logo_wordmark_src_path or none} \
  --iteration {M} --json-out "${repo_root}/.claude/cache/design-md/{slug}/preview-review-machine-{M}.json"
```

It hard-checks the structural rubric items (data-theme/lang, absolute runtime paths, foreign scripts, transfer size, hero logo src, catalog disclosure strip) **plus two content rules that used to be reviewer judgment** — a swatch catalog (fill-only elements per theme, Item 2) and a type-scale showcase (design.md typography token names printed as visible text labels, Item 3) — and the preview standard (ADR 0015): the frame's link and markup, the zones in their order under their titles with the screens zone right after the hero, each cell's label and stage, no script of the preview's own, no selector naming the frame and no style rule that selects nothing. A staged preview is a new entry, so the standard blocks here exactly as it will once the file is placed under `public/preview/`. Size is weighed in **brotli** bytes, the form Vercel actually serves, with a raw cap kept only as a safety net against runaway generated markup. It also emits warn-level responsive heuristics plus an `oklch coverage` metric (`matched/total` per theme) in `metrics`.

- **Exit 0** → proceed to 9a3, then 9b with the machine report path.
- **Exit 1** → do NOT dispatch the reviewer. Re-dispatch 9a with `prior_review_path` = the `preview-review-machine-{M}.json`. Machine retries use a sub-counter **K (max 2) and do not increment M**.
- **K exhausted with blocks remaining** → run 9a3 and dispatch 9b anyway; the normal non-blocking loop rules take over.

Read `references/stage-9-observe-and-review.md` now and follow it: it holds 9a3 (the render contrast observation) and 9b (the preview reviewer dispatch).

### 9c. Loop decision (non-blocking)

- If `passed && score >= 8 && issues.every(i => i.severity !== "block")`, this pass's `preview-review-machine-{M}.json` lists no `block`, and its 9a3 did not record `size_result = thin` → exit loop, go to Stage 10.
- Else if `M < 3` → `M += 1`, go back to 9a. A thin preview gets this pass whatever its score: the rubric caps Item 4 at 1 point for it, which leaves a preview good everywhere else at 9, and without another pass the author would never see the warning the reviewer mirrored.
- Else (`M == 3`) → log the warning, exit loop, go to Stage 10 anyway, even with a `block` still listed. Preview review is non-blocking because visual previews iterate naturally during real use; the user already approved the design.md the preview is built from.

## Stage 10 — Write previews to public/

**Stage 11** has to have passed, for the build Stage 8 last started, before this stage runs any test. It normally has, at the first 9a3 after that build started; a run that reaches this stage without that pass, by any path (resumed past that point, or sent back through Stage 8 without a 9a3 since), runs it now.

```bash
mkdir -p ${repo_root}/public/preview/{slug}
cp ${repo_root}/.claude/cache/design-md/{slug}/preview.html ${repo_root}/public/preview/{slug}/preview.html
```

Read `references/stage-10-registrations.md` now and follow it: it holds the logo and disclosure checks on the placed files and the registrations the drift and token-coverage tests ask for.

### The rest of the per-slug rows

Nine more registries remain — `BASELINE_TABLE` always, the rest only under the condition each names —
and none is reachable from this stage: each fails in CI on
someone who never saw it. `.claude/rules/catalog.md` carries the full list; the ones not already
covered above are:

- **`BASELINE_TABLE`** (`src/lib/contrast-baseline.ts`) — four rows per slug, mirrored byte for byte
  into `docs/preview-contrast-baseline.md`. `pnpm gate:contrast` prints the rows on failure, and it
  drives a browser, so CI is the authority on the numbers.
- **The `NOTICE` asset inventory** — any file Stage 4a placed under `public/logos/` owes a row, and an app icon used under the web-icons exception names that reason in it (Stage 4a).
  `license-notice-consistency.test.ts` compares both directions.
- **The `NOTICE` external font list** — only when `preview.html` loads a font from another server (a stylesheet `<link>`, an `@import`, a `@font-face` `src`, or a `preload`, `modulepreload` or `prefetch` link): one row for each address under "External preview fonts", which `license-notice-consistency.test.ts` compares in both directions; its failure prints the row to paste.
- **`UNLISTED_FONT_LOADS`** (`src/lib/unlisted-font-loads.ts`) — only when `preview.html` loads a font address that `services/{slug}.md` records neither under a `-src` key nor in its `## Typography` section: a face the entry names but records no address for (a proprietary face from the brand's own server, or a substitute for it, as the preview author's font step allows). Add one line under the slug for each such address; `validate:previews` blocks the placed file without it and its failure names the address. A face the entry does not say the brand uses gets no line: take the load out of the preview. The draft gate at 9a2 only warns, since the author cannot edit this file.
- **The missing-primary list** (`src/lib/google-designmd-corpus.test.ts`) — only when the entry has
  no token literally named `primary`. Do not invent one to avoid the row.
- **`KNOWN_SPEC_LIMITATIONS`** (`src/lib/spec-limitations.ts`) — only when the entry publishes a `%` radius, which the
  published spec cannot express (a multi-stop gradient goes in the `gradients:` map instead, where it raises nothing). It is
  a **two-way ratchet** on the slug's error count, so a later silent fix fails it too. Record the
  count; do not flatten the value to satisfy the linter. `validate:draft` warns
  `spec-unrecorded-limitation` with the exact findings, so the count to record is in its output.
- **`COMPONENT_COUNTS`** (`src/lib/google-designmd-corpus.test.ts`) — whenever the frontmatter
  carries a `components:` map, which a new entry does as soon as one component has a value the map
  admits (among the spec's eight properties, a quoted reference or one `px`/`em`/`rem` dimension —
  `stitch-format.md`, "Component tokens in the frontmatter `components:` map").
  Exact count of its components.
- **`DARK_OVERRIDE_RULES`** (`src/lib/dark-sheet-backlog.ts`) — only when the preview's dark writes
  something outside tokens that light does not: a rule that sets a property other than a custom
  property to a value light does not give it (a logo inverted with `filter`), or a dark-only
  `@keyframes` or `@font-face` block. A dark written in token redefinitions alone has no line. The
  count is exact in both directions, and the failure of `pnpm test`
  (`src/lib/preview-dark-copy-corpus.test.ts`) prints the line to add, so do not count by hand.
  Before recording it, check that the rules are not light rules written again: the preview gate
  blocks a dark rule that restates light, but a copy it cannot pair with its light rule arrives as
  this number instead. It is a copy all the same and is not recorded; the failure message says how
  to rewrite it. Where a token can carry the change, redefine the token under `[data-theme="dark"]`
  instead; the pull request says what each recorded rule is for. What is counted is defined at
  `darkSheetReport` (`src/lib/preview-validator-dark-sheet.ts`).
- **`CASES`** (`src/lib/role-reference-rows.test.ts`) — when roles from the body's `## Colors` role
  table are also carried as frontmatter reference rows, which is always so when the brand publishes
  a role layer with a role the upstream points at a single palette token or at another role. Not a row but a comparison function written for
  the slug; the shape that triggers it is in `stitch-format.md` → "Role → palette reference rows".

All are outside this skill's write scope: the operator edits them by hand, the same as the two above.

`UNUSED_FONT_DECLARATIONS` is in the full list but not here on purpose: a new entry starts without a line. A font the preview declares and never uses is a defect Stage 9a3 warns about, so it is fixed in the preview, not recorded. The exception is a font the preview does use, only in a state the sweep does not force (a `:focus` rule, a `:hover` descendant rule): keep it and leave the register line to the operator.

## Stage 11 — Confirm OG image

Stage 8 started the build in the background. This stage waits for it and judges it, and it runs where it is first needed rather than at this position: before the first Stage 9a3 measurement, and in any case before Stage 10 runs its first test. Both of those load the CPU as the build does (a registration test has timed out under that load), and a failed build has to surface before Stage 10, not after it. Once it has passed for the build Stage 8 last started, later points have nothing to wait for. When a later check sends the run back and Stage 8 runs again (Stage 10's `LOGO_MISSING_MD` re-runs Stage 6a, for one), step 4 starts a fresh build, and this stage has to pass again for that build before the next Stage 9a3 measurement and before Stage 10 runs a test.

Read `references/stage-11-og.md` now and follow it: it holds how to read the build status, the error path and what a cancel leaves behind.

## Stage 12 — Verification (preview MCP)

Start the dev server and confirm the new entry renders correctly. This is the strongest end-to-end check.

Read `references/stage-12-verification.md` now and follow it: it holds the thirteen steps: the dev server, the page checks, the responsive sweep and the design-board cross-check.

## Stage 13 — Final report and cleanup

Print a summary message containing:

- Files written (with absolute paths):
  - `services/{slug}.md`
  - `services/{slug}.tokens.json` (visual design-token sidecar → detail-page card view)
  - `public/preview/{slug}/preview.html`
  - `public/og/{slug}.png` (from `pnpm build:og`)
- Surfaced URLs (paths only — host depends on env):
  - `/services/{slug}` — HTML detail page (Live Preview · Tokens · DESIGN.md tabs; the Tokens tab appears only when the sidecar carries tokens).
  - `/services/{slug}/llms.txt` — raw `text/plain` design.md (frontmatter + body) for LLMs / agents to fetch directly. Discoverable via `<link rel="alternate" type="text/plain">` on the HTML page.
- Final review scores: design `{score}/10`, preview `{score}/10`.
- External font hosts: every host the placed preview loads a font from — the jsDelivr Pretendard that tokens.css imports, each font address key's CDN (`<stack>-src`), a brand's own server (Edge cases, **External font dependencies**).
- Screenshots taken during verification (paths or inline).
Read `references/stage-13-report.md` now and follow it: it holds the report lines for render contrast, render size, the responsive sweep and the board cross-check, and the leftover TODOs.

`AskUserQuestion`: "캐시 정리할까요?"
- "지금 삭제" → `rm -rf .claude/cache/design-md/{slug}/`
- "보관 (디버깅용)" → leave intact.

## Edge cases

- **WebFetch blocked / paywalled** — research-collector halts with INSUFFICIENT_SOURCES, skill body re-prompts user (Stage 5).
- **No Chromium at Stage 4b** — the browser check exits 3 (none installed, or the installed one will not start): tell the user the install command it prints and the reason beside it, and stop the run (cache kept). Neither the crawl nor the screen collection starts. Never install a browser mid-session. When the check itself fails (exit 1), stop the same way with what it printed.
- **Docs-site crawl yields 0 pages / fails** — Stage 4b surfaces the failure via `AskUserQuestion`; research proceeds from `source_urls` alone with `crawl_corpus_path = "none"`.
- **Design review never passes in 3 iterations** (score under 8, or a `block` still listed) — checkpoint shows the failing draft and verdict; user decides via AskUserQuestion.
- **Render observation skipped (Stage 9a3)** — a run that reaches 9a3 has passed the Stage 4b browser check, so Chromium is normally there; if the browser still cannot start or the measurement breaks, the report says `render.skipped` with a reason; continue to 9b and carry the skip into the Stage 13 line. Never install a browser mid-session to make it run.
- **Responsive overflow persists after 2 auto-fix attempts (Stage 12 step 11)** — surface it as a ⚠️ in the Stage 13 report (residual `breaks` + screenshot) and finish anyway. Non-blocking, consistent with the preview loop; the placed design.md and OG image are unaffected.
- **Board cross-check finds a discrepancy (Stage 12, after the responsive sweep)** — surface it as a ⚠️ in the Stage 13 report, one line per finding, and finish anyway. Non-blocking like the responsive residue, but unlike it this one does **not** route back into the Stage 9a loop: the author cannot see the board, so an auto-fix moves a correct value onto a different wrong element instead of repairing anything. The placed design.md, sidecar and OG image are unaffected.
- **User aborts at checkpoint** — leave cache intact, print resume path. Do not delete partial work.
- **`pnpm build:og` fails** — Stage 11's error path. Do not auto-rollback the placed .md.
- **Subagent missing expected output file** — retry once. Second failure aborts with diagnostic.
- **External font dependencies** — tokens.css imports Pretendard from jsDelivr, and the placed preview may load further faces from other hosts (a font address key's CDN (`<stack>-src`), a brand's own server). Online-only assumption; flag it in the final report and name every external font host the preview loads.
- **Preview HTML / logo cache policy** — `/preview/*` and `/logos/*` are served with `Cache-Control: no-cache` by `previewCacheHeadersPlugin` in `vite.config.ts` (both `vite dev` and `vite preview`). This prevents browsers heuristic-caching iframe HTML and logo files after entry edits — the cache trap that previously required users to hard-refresh after every preview/logo change. Per-entry HTML does NOT need its own `<meta http-equiv="Cache-Control">` (unreliable across browsers anyway); the server-level header is the source of truth. Production is different on purpose: nitro `routeRules` (`productionCacheRouteRules` in `src/lib/cache-headers.ts`) give `/logos/**` `public, max-age=604800, stale-while-revalidate=2592000` and `/preview/**` `public, max-age=3600, stale-while-revalidate=86400`, so a changed logo reaches returning visitors within at most 7 days + 30 days stale-while-revalidate (a first revisit inside the stale window still shows the old file once), and a changed preview within 1 hour + 1 day (no hard refresh needed locally; none can force one in production).

## Concurrent places

Pairs that read each other's results run in order. The places in this table run at the same time.

| Place | What runs at the same time | Condition |
| --- | --- | --- |
| Stage 4b and Stage 4b2 | The docs-site crawl and the screen collection | Stage 4a's takedown check and the browser check finish first. Both finish before Stage 4c. |
| Stage 8 to Stage 9a3 | The OG image build (Stage 8 step 4) beside the preview author and the Stage 9a2 machine gate, up to the first Stage 9a3 | It starts only after `pnpm tokens:build` has passed; a sidecar with zero tokens goes back to Stage 6 and starts nothing. Stage 11 confirms it before the first Stage 9a3 measurement and before Stage 10 runs a test, so the reviewer (Stage 9b), which runs after that measurement, never overlaps it. A rerun of Stage 8 starts a fresh build, which Stage 11 confirms again at the same points. |
| Stage 12 | The `llms.txt` request (step 10) beside the browser steps 4 to 9 | The request needs only the server. Its output is read before step 13 stops the server. |

These stay in order, each for the reason given:

- **Each author and its reviewer** (Stages 6 and 9): the reviewer reads what the author wrote.
- **The preview gate, then the render observation** (9a2, then 9a3): both write the same machine report, one after the other, and the contract test holds that order.
- **The browser steps of Stage 12**: one server and one page; each resize or theme change sets the page the next probe reads.
- **Research** (Stage 5): research-collector numbers the sources once, in one file.
- **Each reviewer's scoring**: one file sums the score, and the reviewer looks for contradictions across the whole document.
- **The takedown check (Stage 4a) and the token sidecar (Stage 8)**: either can stop the run or send it back, so what follows waits for them.

## What this skill must NOT do

- Edit any file outside of `services/`, `public/preview/`, `public/logos/{slug}.{svg,webp,avif}` for a user-supplied local logo file or a **Logo candidates** file the user picked (Stage 4a), and `.claude/cache/design-md/{slug}/`. The one exception is board prep's environment check answer key (the code its picture shows), kept under the OS temp folder (`ko-design-md-env-check/`) so the agent cannot find it in the cache; write nothing else there. The agent's own answer stays in the cache.
- Skip the user checkpoint. Even if the design review passes 10/10 on iteration 1, show the draft to the user before writing to `services/`.
- Run two steps at the same time when one reads the other's result. Pairs that read each other's results run in order; the places in **Concurrent places** run at the same time.
- Use `npm` instead of `pnpm` for any script invocation. The project uses `pnpm` (memorized preference).
- Write outside `cache_dir` from any subagent. Subagents have constrained tool access for this reason; respect that.

## Why this design

- **Specialized subagents per role (vs. one general agent looping)**: author and reviewer are intentionally separated to avoid self-grading bias; a separate prompt produces noticeably stricter reviews even on the same model.
- **Each stage uses a fixed model and effort**: every pipeline agent definition pins its model and effort by the nature of the work, and the table of which agent sits on which model and effort lives in one place, `DESIGN_MD_AGENT_TIERS`, which the contract test holds every definition to. Switching the session model or effort does not change any stage's tier. Following the session model meant raising it dragged cheap stages up with it, and every onboarding had to attach models to dispatches by hand. The preview reviewer can sit a tier lower because it scores from the machine-gate report (next bullet) rather than finding the mechanical issues itself.
- **Machine gates before reviewer dispatches (6a2/9a2)**: every mechanically checkable rule lives in `pnpm validate:draft` / `pnpm validate:previews`, so reviewer quality degrades gracefully with model capability — a weaker reviewer model still receives deterministic findings instead of being trusted to "grep mentally".
- **Colour conversion is a script (5b)**: the author agent has no way to run code and cannot compute OKLCH by hand, so the conversion happens once, with the converter the validators use, and the author and the reviewer read the same table.
- **One rendered observation inside the loop (9a3)**: no subagent can render, so before 9a3 the first render happened at Stage 12, after the loop had closed. 9a3 runs the CI contrast harness on the staged file and writes into the same machine report, so the reviewer gains a measured input without a second channel. It reports and never blocks — see ADR 0009.
- **Single mandatory checkpoint at design.md (plus a conditional one upstream of it)**: in this pipeline the preview is built *from* the approved design.md, so the design.md is upstream of everything after the checkpoint. Locking it after one approval gate gives the user maximum control with minimum interruption. This ordering describes what this pipeline produces, not every entry: when an entry's design.md and preview were both transcribed from a Claude Design handoff bundle, the bundle is upstream of both, and the design.md's silence is not evidence against the preview (`.claude/skills/preview-prose-audit/SKILL.md`). **The gate follows the upstream**, which is why Stage 4c exists and why it is conditional: when a board sits above the design.md, approving only the design.md approves a transcription of something the user never saw, and a faithful transcription of a wrong board passes Stage 7 looking entirely consistent.
- **Stitch v0.1 standard sections**: every catalog entry follows the Stitch v0.1 structure (English headings, OKLCH tokens, citation hygiene). The early `_demo-*.md` fixtures that used Korean editorial headings have been removed; if older entries surface in git history they are superseded.
- **OKLCH everywhere, never hex**: downstream LLMs (which are the primary audience for design.md) reason about lightness/chroma/hue components more reliably than hex codes.
- **File-presence state encoding**: simpler than a state.json for v1; resumable because the cache dir's contents fully describe pipeline progress.
- **Steps that do not read each other run at the same time (Concurrent places)**: the order that matters is the one where a step reads another's result, author before reviewer above all, so that is the only order the skill keeps. The OG image reads nothing Stage 9 writes (`services/*.md`, the placed logo, its own fonts), so it no longer waits for the preview loop and the placed preview. It still has to finish before the render measurement and the registration tests: both load the CPU, and a registration test has timed out with the build beside it. Waiting there also brings a failed build to the person before Stage 10, instead of after the entry is registered. The `llms.txt` request of Stage 12 needs only the server, not the page the browser steps hold, so it runs beside them.
