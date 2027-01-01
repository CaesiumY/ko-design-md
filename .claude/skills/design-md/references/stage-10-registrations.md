# /design-md — Stage 10 checks and registrations

### Logo deterministic check

Verify the placed main markdown contains the absolute URL form and the preview HTML contains the site-relative form:

```bash
# Markdown: frontmatter `logo` is the symbol's absolute URL (portable across copies of the file).
rg -q -F "logo: {logo_url}" "${repo_root}/services/{slug}.md" || echo "LOGO_MISSING_MD"

# Preview HTML hero src: when the wordmark exists, the hero uses the wordmark; otherwise the symbol.
# `{logo_wordmark_src_path}` is the literal string "none" when no wordmark was captured —
# `${var:-fallback}` would treat "none" as a non-empty value and skip the fallback, so use an
# explicit conditional that handles both "none" and the empty case.
HERO_SRC="{logo_wordmark_src_path}"
if [ "$HERO_SRC" = "none" ] || [ -z "$HERO_SRC" ]; then
  HERO_SRC="{logo_src_path}"
fi
rg -q -F "src=\"${HERO_SRC}\"" "${repo_root}/public/preview/{slug}/preview.html" || echo "LOGO_MISSING"
```

If any sentinel prints, do not proceed to Stage 12. If the markdown is missing the logo, re-run Stage 6a with a blocking prior-review issue that says `logo_url` must appear as frontmatter `logo` (the exact fully-qualified URL — not a site-relative shortcut). If the preview is missing the hero logo, re-run Stage 9a with a blocking prior-preview issue that says the exact `HERO_SRC` (site-relative form — wordmark when defined, else symbol) must render as an `<img src>` in the shared markup — not inside a theme variant. The rewritten file goes through 9a2 and 9a3 again, with the last M and K starting at 0. Where they say to go on to 9b, return here and copy the file instead; the review is not run again. Stage 13 reports the last 9a3, which has to be of the file that ships.

### Catalog disclosure deterministic check

`validate:previews` already blocks on this at 9a2, so reaching here with a missing strip means the file changed after the gate. Re-check the placed file:

```bash
F="${repo_root}/public/preview/{slug}/preview.html"
rg -q -F 'class="catalog-disclaimer"' "$F" || echo "DISCLAIMER_MISSING"
rg -q -F '제휴·후원 관계가 없습니다' "$F" || echo "DISCLAIMER_NO_NONAFFILIATION"
rg -q -F '더미 데이터' "$F" || echo "DISCLAIMER_NO_DUMMYDATA"
rg -qU '<body>(\s|<!--[\s\S]*?-->)*<div class="catalog-disclaimer"' "$F" || echo "DISCLAIMER_MISPLACED"
```

`-U` (multiline) is required for the placement check — the strip sits on the line *after* `<body>`, so a line-scoped match never sees both. The comment alternation matches `DISCLAIMER_FIRST_CHILD` in `src/lib/preview-validator-legal-marks.ts`: a comment between `<body>` and the strip is still a strip-first document, and flagging it here would send Stage 9a back to fix markup that 9a2 already passed.

**These sentinels are deliberately stricter than the validator on one axis: quoting.** `preview-validator-legal-marks.ts` accepts `class='catalog-disclaimer'` because it also validates hand-edited and pre-existing files. Stage 10 re-checks *pipeline output*, where `.claude/agents/preview-html-author.md` prescribes the strip byte for byte with double quotes — so `-F` on the verbatim form is the point, not an oversight. A single-quoted strip reaching here means the author deviated from a verbatim instruction, which is worth a Stage 9a round. Do not "fix" this by loosening it to match the validator.

The two phrase sentinels are literal (`-F`) for the same reason: the non-affiliation sentence is shared verbatim with `src/components/site/footer.tsx` and pinned by `src/lib/license-notice-consistency.test.ts`.

If any `DISCLAIMER_*` sentinel prints, do not proceed to Stage 12. Re-run Stage 9a with a blocking prior-preview issue quoting the verbatim strip from `.claude/agents/preview-html-author.md`, saying to keep the stand-in sentence at its end when the preview holds stand-in art, and stating the strip must be the first child of `<body>` — in the shared markup, not inside a theme variant. The rewritten file comes back here through 9a2 and 9a3, as for the hero logo above.

### Preview token alias registration

The moment the previews land in `public/`, the OKLCH drift gate starts expecting this slug to be accounted for. Run it:

```bash
cd "${repo_root}" && pnpm test src/lib/oklch-drift-corpus.test.ts
```

That gate compares each preview's `--custom-property: oklch(…)` declarations against the `name: oklch(…)` definitions in `services/{slug}.md`, by exact name. Previews almost always namespace their variables (`--tds-blue-500` for md `blue-500`), so each slug declares a rewrite rule in `PREVIEW_TOKEN_ALIASES` (`src/lib/oklch-drift.ts`). Without one, every declaration in this preview is unreachable and the gate silently checks nothing for the new entry — which is what the corpus test refuses to let happen.

The same rules carry a second comparison: when the entry publishes its role layer as reference rows (`text-primary: "{colors.gray-800}"`) and the preview wires a role as `--x-text-primary: var(--x-gray-800)`, the gate checks that the `var()` points at the step the row names — the light scope against the row, the `[data-theme="dark"]` scope against its `dark-` twin (or, with no twin, against the same row). A role wired to another step fails `pnpm audit:oklch`. A role written as a literal is not compared, and neither is one redeclared outside a theme root (`:root`, `html`, `[data-theme="dark"]`, with no `@media` around it; the exact list is `THEME_ROOTS` in `src/lib/oklch-drift.ts`). Declare each role at one root form per theme: the same role under two forms, or at `:root` after the dark block, fails as ambiguous.

`ROLE_CHAINS` in `src/lib/oklch-drift-corpus.test.ts` pins, per entry, how many roles the preview wires by `var()` (`chained`), declares as a value (`literal`) or redeclares outside a theme root (`scoped`). If the new preview declares a role a reference row names, that test fails and prints the row to paste; read why the numbers are what they are before pasting it.

Stage 9a2's `oklch coverage` metric does not cover this. It searches the HTML for the design.md's OKLCH *values* as substrings, leaving out the custom properties nothing reads and the sheets' comments; it never compares a custom property's *name* with the design.md's, and `src/lib/preview-validator.ts` does not consult the drift gate at all. A fully namespaced preview can score 100% coverage at 9a2 and still match zero declarations here.

No gate here looks at where a value is painted. The drift gate compares a preview's
`--custom-property: oklch(…)` *declaration* against the md's definition of the same name.
`pnpm audit:oklch` compares an OKLCH literal against the hex annotated beside it. Both answer
*"is this value right?"*; neither answers *"is it on the right element?"* — `var(--x)` usage sites
are not scanned by either, so every value can be right and still be painted on the wrong
element, in the wrong number or at the wrong size. Checking the application site means opening the research cache or the brand
publication and comparing element by element — the Stage 12 board cross-check's work and a
human's, not a gate's. Do not read a clean `audit:oklch` as "the preview is faithful".

Three rule shapes are in use, all measured against real entries:

| md name | preview name | rule |
|---|---|---|
| `blue-500` | `--tds-blue-500` | `["", "tds-"]` — prepend |
| `ldsg-color-linegreen` | `--ldsg-linegreen` | `["ldsg-color-", "ldsg-"]` — replace |
| `gray0` | `--g-gray-0` | `[["gray", "g-gray-"], ["", "g-"]]` — one family differs from the rest |

Rules are tried in order, first match wins, and an empty `from` matches anything so it belongs last.

If the test fails with `these slugs have no entry in MATCH_FLOOR`, add the rule, then record the count the failure message prints into `MATCH_FLOOR` (`src/lib/oklch-drift-corpus.test.ts`) — that table is a per-slug floor, so it also has to be raised deliberately rather than guessed. Recording a bare `0` is refused. The count includes the role chains above, which is how `bezier` — whose preview is hex rather than OKLCH — has a floor above zero.

Both files are outside this skill's write scope, so this does not route back to Stage 9a — a human operator running the skill by hand makes these edits (the rule, the `MATCH_FLOOR` row and, when roles are wired, the `ROLE_CHAINS` row) directly. Skipping them does not corrupt the entry; it leaves the drift gate blind to it, and CI fails on the pull request rather than here.

### Token coverage row

The same moment creates a row this entry owes to `src/lib/token-coverage.test.ts`. Run it:

```bash
cd "${repo_root}" && pnpm test src/lib/token-coverage.test.ts
```

That file pins, per entry, how many `name: oklch(…)` definitions each token gate can see — exact in both directions, because a count that rises can mean a reader widened, not that tokens were added. A new entry fails it with `these entries have no row in TOKEN_COVERAGE`, and the message prints the row itself: paste that line into `TOKEN_COVERAGE` at its sorted position, then read it. `drift: 0` is refused (the drift gate would have no md-side name to compare for the whole entry — fix the frontmatter token map instead), while `annotated: 0` can be right (an entry whose token lines carry no hex annotation). Nothing else in the repo prints these numbers, so do not guess them. A row per entry is what lets two catalogue pull requests be open at once without the second one failing on the first one's merge (#324).

This file is outside the skill's write scope too: the operator makes the edit by hand, next to the `MATCH_FLOOR` row above.
