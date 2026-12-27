# /design-md — 6d source check

### 6d. Source check

The draft says of some values that they are not known (`가정`, `확인되지 않음`, `관측되지 않음`, `≈`). The screen collection kept the stylesheets those pages were drawn with, so before anyone is asked to approve the draft, look each such line up there. Run it whenever the review loop has ended, passed or not. Do the look-up yourself, in this conversation: the author wrote the marks, and must not be the one who decides they hold.

On a resumed run, first see that the newest review is of this draft: `ls -t draft.md review-[0-9]*.json | head -1` in the entry cache. If it prints `draft.md`, the run stopped between the author and the reviewer, so run 6a2 and 6b for it before the steps below.

1. List the lines and the originals:

   ```bash
   cd "${repo_root}" && pnpm board-prep:source-check list --cache "${repo_root}/.claude/cache/design-md/{slug}"
   ```

   It writes `board-prep/source-check.json`: `lines` (each line of the draft with a mark, and each item of `## Known Gaps` but the `키 미정(패키지 컴포넌트 토큰)` ones and the `싣지 않은 색:` ones without a mark, whose value is known), `sheets` (the kept originals under `board-prep/styles/`, with their addresses and pages) and `unread` (the stylesheets that could not be read, and why). Each line names its `section` and `part` (the component, or the frontmatter map it stands in). A line answered at an earlier call keeps its answer while its place and words are the same and the same words stand there as many times as then. When the originals are other ones now, only a `찾음` is kept.

2. For each line whose `result` is empty, and each line whose value the user has since chosen, search the originals for the value the line says is not known, and write the answer into that line with `Edit`:

   - `"result": "찾음"`: an original has it. Put every value of the line into `found` as `{"value": "48px", "rule": ".pager a{width:48px;height:48px}", "media": "@media (max-width:768px)", "file": "board-prep/styles/{hash}.css"}`.
     - Copy `rule` from the file, one rule with its selector (a nested rule by itself, its parent named in `note`), and copy `value` as the rule writes it. In a long rule, write `…` for the declarations you leave out: `:root{…--zone:#00508f…}`.
     - `media` is the `@media`, `@container` or `@supports` line the rule stands under, and the `media` the sheet itself has in `sheets`, when there is one. Leave it out when there is none; `check` tells you when one is missing.
     - When a rule says `var(--x)`, give the rule that sets `--x` its value, and name the rule that uses it in `note`.
   - `"result": "없음"`: you searched the originals and none has it, or the line is about something a stylesheet cannot say (a published guideline, an app screen, a page that was not collected). A value the user chose, by an approved decision or at the Stage 7 checkpoint, is `없음` too, whatever the site has: begin `note` with `chosen:`, as Stage 7 counts these apart. When the line holds another value too and an original has that one, the line is `찾음` for it, and `note` names the chosen one. A line that calls nothing unknown (its words only read like a mark, or its value already has a source) is `없음` as well: begin `note` with `not unknown:`. Otherwise say in `note` what you searched for: `check` holds a `없음` with an empty `note`.
   - `"result": "읽지 못함"`: the stylesheet that would have it is listed under `unread`. Give its address and the reason in `note`. One sheet that could not be read does not excuse the other lines: search the originals first.

   How to search: a minified stylesheet is one long line, so print matches, not lines, such as `grep -oE '[^{}]*\.pager[^{}]*\{[^}]*\}' board-prep/styles/*.css` from the entry cache. Do not read a whole stylesheet. Take the selector words from the pages' records (`board-prep/collect/*.json`, `probe.components`). Look for what a computed style does not show: `:hover`, `:focus`, `:active`, `:disabled` and error classes, rules inside `@media`, sizes that a class sets, and custom properties. A rule is the answer only when it styles the part the line speaks of.

3. Hold the answers:

   ```bash
   cd "${repo_root}" && pnpm board-prep:source-check check --cache "${repo_root}/.claude/cache/design-md/{slug}"
   ```

Exit codes:

- **0** — the draft may go to approval. Go to Stage 7, which shows the `FOUND`, `NOT_READ` and `UNREAD` lines this printed.
- **3** — a line has no answer, or its answer does not hold (the rule is not in the file, the value is not in the rule, the condition it stands under is not said). Mend what each `PROBLEM` line names and run `check` again. Do not go to Stage 7, and do not turn a `찾음` you cannot support into `없음` without searching again.
- **4** — the originals have values the draft says are not known. The draft goes back to its author once, with `review-source.json` (step 4).
- **2** — a bad call, or there is no `draft.md`. Mend the call.
- **1** — the script failed. Show the user what it printed and stop the run, cache kept.

4. On exit 4, `N += 1` (it may pass 3: this round is outside the loop's budget) and:

   1. Build the colour table again, so a colour found in the originals has a row: remove it with `rm -f "${repo_root}/.claude/cache/design-md/{slug}/oklch-table.md"`, then run the command of Stage 5b, which now takes `review-source.json` too.
   2. Dispatch 6a as written there: `source_check_path` is now `review-source.json`, and `prior_review_path` is the last review as always, so what that review left open is not lost. Then run 6a2 and its machine retries.
   3. Dispatch 6b once. Do not go back to 6a on its verdict: Stage 7 shows it.
   4. Do steps 1 to 3 of this section again for the new draft. The check does not send back a draft that was reviewed after `review-source.json` was written, so it now ends at 0 once every line is answered, and a value still marked unknown is shown at Stage 7.

What an original is, what it lacks, and how to hand a part of one to an agent (say it is an excerpt, and name the original): 「스타일시트 원본」 in `.claude/skills/design-md/references/board-prep-research.md`.
