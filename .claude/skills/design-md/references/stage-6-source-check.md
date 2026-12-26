# /design-md — 6d source check

### 6d. Source check

The draft says of some values that they are not known (`가정`, `확인되지 않음`, `관측되지 않음`, `≈`). The screen collection kept the stylesheets those pages were drawn with, so before anyone is asked to approve the draft, look each such line up there. Run it whenever the review loop has ended, passed or not. Do the look-up yourself, in this conversation: the author wrote the marks, and must not be the one who decides they hold.

1. List the lines and the originals:

   ```bash
   cd "${repo_root}" && pnpm board-prep:source-check list --cache "${repo_root}/.claude/cache/design-md/{slug}"
   ```

   It writes `board-prep/source-check.json`: `lines` (each line of the draft with a mark, and each item of `## Known Gaps`), `sheets` (the kept originals under `board-prep/styles/`, with their addresses and pages) and `unread` (the stylesheets that could not be read, and why). Lines answered by an earlier call keep their answer.

2. For each line whose `result` is empty, search the originals for the value the line says is not known, and write the answer into that line with `Edit`:

   - `"result": "찾음"`: an original has it. Put every value of the line into `found` as `{"value": "48px", "rule": ".pager a{width:48px;height:48px}", "file": "board-prep/styles/{hash}.css"}`. Copy `rule` from the file, selector included (and the `@media` condition when the value holds only under it), and copy `value` as the rule writes it. When a rule says `var(--x)`, give the rule that sets `--x` its value, and name the rule that uses it in `note`.
   - `"result": "없음"`: you searched the originals and none has it, or the line is about something a stylesheet cannot say (a published guideline, an app screen, a page that was not collected). Say in `note` what you searched for.
   - `"result": "읽지 못함"`: the stylesheet that would have it is listed under `unread`. Give the reason in `note`.

   How to search: a minified stylesheet is one long line, so print matches, not lines, such as `grep -oE '[^{}]*\.pager[^{}]*\{[^}]*\}' board-prep/styles/*.css` from the entry cache. Do not read a whole stylesheet. Take the selector words from the pages' records (`board-prep/collect/*.json`, `probe.components`). Look for what a computed style does not show: `:hover`, `:focus`, `:active`, `:disabled` and error classes, rules inside `@media`, sizes that a class sets, and custom properties. A rule is the answer only when it styles the part the line speaks of.

3. Hold the answers:

   ```bash
   cd "${repo_root}" && pnpm board-prep:source-check check --cache "${repo_root}/.claude/cache/design-md/{slug}"
   ```

Exit codes:

- **0** — the draft may go to approval. Go to Stage 7, which shows the `FOUND`, `NOT_READ` and `UNREAD` lines this printed.
- **3** — a line has no answer, or its answer does not hold (the rule is not in the file, the value is not in the rule). Mend what each `PROBLEM` line names and run `check` again. Do not go to Stage 7, and do not turn a `찾음` you cannot support into `없음` without searching again.
- **4** — the originals have values the draft says are not known. The draft goes back to its author once, with `review-source.json` (step 4).
- **2** — a bad call, or there is no `draft.md`. Mend the call.
- **1** — the script failed. Show the user what it printed and stop the run, cache kept.

4. On exit 4, `N += 1` (it may pass 3: this round is outside the loop's budget) and:

   1. Build the colour table again, so a colour found in the originals has a row: remove it with `rm -f "${repo_root}/.claude/cache/design-md/{slug}/oklch-table.md"`, then run the command of Stage 5b, which now takes `review-source.json` too.
   2. Dispatch 6a with `prior_review_path` = `review-source.json`, then run 6a2 and its machine retries as written there.
   3. Dispatch 6b once. Do not go back to 6a on its verdict: Stage 7 shows it.
   4. Do steps 1 to 3 of this section again for the new draft. The check sends a draft back only once, so it now ends at 0 once every line is answered, and a value still marked unknown is shown at Stage 7. If it ends at 4 again, the author left the draft as it was: dispatch 6a once more, and if the draft still does not change, go to Stage 7 and show the lines `check` printed.

**Handing over an excerpt.** When you hand an agent a part of an original instead of the original (a file of matching rules, a trimmed copy), say in the prompt that it is an excerpt, what it was cut down by, and the path of the original under `board-prep/styles/`. An agent that takes an excerpt for the whole reports as absent what the cut left out.

The originals stay in the entry cache. Never copy one into `services/`, `public/` or a commit.
