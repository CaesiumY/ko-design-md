# /design-md — 9a3 render observation and 9b preview review

### 9a3. Render observation

Every check so far read source text; nothing in the loop has rendered the preview yet. Before each 9b dispatch, render the staged file and measure its contrast and its page and cell overflow with the same observation harness the CI contrast job uses — same widths (375/768/976/1440), both themes, hover at 976. Run **Stage 11** before measuring.

```bash
cd "${repo_root}" && pnpm audit:contrast:staged \
  --staged .claude/cache/design-md/{slug}/preview.html \
  --design-md "${repo_root}/services/{slug}.md" \
  --iteration {M} --json-out "${repo_root}/.claude/cache/design-md/{slug}/preview-review-machine-{M}.json" \
  --pictures "${repo_root}/.claude/cache/design-md/{slug}/pictures"
```

It writes into the same machine report 9a2 just wrote, so the reviewer and the retrying author keep their one path each. It adds a `render` object and, for each contrast shortfall, a `warn` item in `issues` (dark-theme text first — the only contrast kind the rubric scores — then light-theme text, then non-text, each lowest ratio first, capped; the rest are counted in `render.observed.omitted`). It also counts each theme's text elements the way the CI contrast job does, in `render.observed.textElements`, and when a theme falls under that job's floor (`MIN_TEXT_ELEMENTS`) it puts one thin-preview `warn` ahead of the contrast items, outside the cap and not counted in `omitted` — the item whose `section` starts with `text elements —`, which the rubric's Item 4 scores. When the preview declares a font in its own `@font-face` that no text asks the browser for, it adds one more `warn` after the thin-preview item, the item whose section is headed `unused font declaration —` (the names are also in `render.observed.unusedFonts`); the CI contrast job blocks such a declaration unless the name is on its register of fonts allowed to stay unused. Nothing in the rubric or the loop decision scores that item. It reaches the author because the reviewer copies it into its `issues` (9b), and the person because Stage 13 lists every `warn` of the final review; the author either uses the font or deletes the declaration, except that a font used only in a state the sweep does not force (a `:focus` rule, a `:hover` descendant rule) is kept and the operator records it on the register. Last, at each width and theme it reads whether the page is wider than the viewport, before hover is forced. Web fonts are blocked during the measurement, so text is measured in a fallback font and a page that only just fits, or only just overflows, can read the other way with its own fonts. Each place that overflows goes into `render.observed.overflow` (theme, width, overflow in px, the first few elements whose right edge passes the viewport, which can include boxes that only wrap the cause) and gets one `warn` of its own, the item whose `section` starts with `responsive —`, ahead of the contrast items and outside their cap. At the same moment it reads whether a part leaves its cell (`div.pv-cell`): an element whose box passes the cell's left or right border by more than a rounding difference (`readCellOverflow` holds the tolerance), unless the cell or something between the two cuts it off or scrolls it (`overflow-x`, paint containment, a mask, or a `clip-path` that does not reach past its box). The page need not be any wider for that. Each cell, side, width and theme goes into `render.observed.cellOverflow` with the cell's label, the element that goes furthest and by how many px, and gets one `warn`, the item whose `section` starts with `cell overflow —`, after the page-overflow items and outside the cap as well. A preview with no cell has a `skipped` reason there instead. It never adds a `block` and never changes `passed`.

The same render also yields what each component was drawn with. The author marks the element that draws a component with `data-component` and the component's `###` heading (ADR 0025), and `render.observed.componentValues` lists, at rest, the computed width, height, padding, radius, border, type and colours of each marked element (`outer`) and of the elements inside it: `rows` with the values at 1440px in `wide` and what 375px changes in `narrow`, alike elements folded into one row with their `count`, the deepest inner rows dropped past a cap and counted in `omitted`. `marks` holds the marks against the components of the file `--design-md` names. When a component has no mark on an element drawn at either width, or a mark names no component, one `warn` is added outside the cap, the item whose `section` is `render values — component marks`. Whether a value is the document's is not judged here: the reviewer does that (9b).

Last, it photographs the page for the reviewer, who cannot render: the whole page at rest, in both themes, at 375 and 1440px, cut top to bottom into pieces small enough to read. `render.observed.pictures.files` lists them in reading order. Unlike the measurement, this loads the web fonts; `notLoaded` beside it names the hosts a file did not come from, and then text may be drawn in a fallback font. Each run deletes the pictures of the run before it. When no picture could be taken, `render.observed.pictures` holds a `skipped` reason instead and everything measured stands.

- **Page overflow goes back to the author before the reviewer runs.** When `render.observed.overflow` is not empty and K (9a2's retry counter for this M) is below 2, do not dispatch 9b: add 1 to K, re-dispatch 9a with `prior_review_path` = this `preview-review-machine-{M}.json`, and run the rewritten file through 9a2 and 9a3 again. M stays as it is. Count these returns in `overflow_returns` for Stage 13: it is 0 when Stage 9 starts and is not reset for a new M. When K is already 2, leave the overflow as a `warn` and go on to 9b. Overflow is the one thing 9a3 measures that is sent back this way, because unlike a contrast shortfall it is never the limit of two published brand values: the author can fix the layout without giving up a value.
- **Otherwise proceed to 9b**, whatever else it found. 9a3 is an observation, not a gate: a staged preview has no baseline row, so a shortfall cannot be told apart from two published brand values that simply fall short, and blocking would push the author to discard a published value to get through. Convergence stays with the review and the gate's blocks (9c's pass rule), plus three things 9c checks besides them — a thin preview, a cell overflow or a drawn value that is not the document's gets another author pass (see `size_result` and `cell_result` below, and the reviewer's `render values —` items); drift stays with the CI contrast job.
- **`render.skipped`** (the browser could not start, or the measurement broke) → note it for Stage 13 as `render_result = skipped` with the `reason`, and proceed. Do not install a browser inside the session. A skipped report carries no `observed` key at all, so it can never be read as a clean run. Overflow was not measured either: record `responsive_result = skipped` with the same `reason`. No later stage measures it instead.
- Otherwise, when `render.observed.measured` is 0, record `render_result = empty` — the page rendered but nothing was collected, which is no more a pass than a skip. When `render.observed.fail` is 0, record `render_result = ok` with `render.observed.held` (rows the judge could not decide — a gradient, an overlay); else `render_result = warn` with the fail count.
- Separately, for the preview's size: when `issues` carries the item whose `section` starts with `text elements —`, record `size_result = thin` with `render.observed.textElements`; otherwise, under `render.observed`, `size_result = ok` with the same counts; under `render.skipped`, `size_result = skipped` with the same `reason`. Size is not contrast — a preview with no shortfall can still be too thin for the CI contrast job — so the two results are kept apart.
- For the layout, under `render.observed`: `responsive_result = ok` when `render.observed.overflow` is empty, else `responsive_result = warn` with its entries. The last 9a3 that ran decides what Stage 13 reports, one Stage 10 asked for included.
- For the cells: when `issues` carries an item whose `section` starts with `cell overflow —`, record `cell_result = warn` with the places in `render.observed.cellOverflow`; otherwise, under `render.observed`, `cell_result = ok`, or `cell_result = skipped` with the `reason` when that field holds one; under `render.skipped`, `cell_result = skipped` with the same `reason`. Unlike a page overflow this is not sent back before the review: 9c gives it another pass.
- For the drawn values: under `render.observed`, `values_result = compared` when `render.observed.componentValues.marks.marked` is above 0, else `values_result = unmatched` (no element drawn at the widest or the narrowest width carries a mark whose name the document has); under `render.skipped`, `values_result = skipped` with the same `reason`. How many differ is the reviewer's to say, so nothing here reads as "no difference".
- For the pictures: under `render.observed`, `pictures_result = taken` with how many `files` there are and `notLoaded`, or `pictures_result = skipped` with the `reason` when `render.observed.pictures` holds one; under `render.skipped`, `pictures_result = skipped` with the same `reason`. In a run Stage 10 asked for, record `pictures_result = unread` whatever was taken: no review follows it, so nobody looks at the page that ships.
- **Exit 2** means the command or a file it names was wrong — an unknown flag, a staged path or a design.md path that is not a readable file, a report path that cannot be written, a picture folder that cannot be made or emptied, an existing report from a different iteration than `--iteration`, or an existing report file that is not a machine report (not JSON, or not the 9a2 envelope — a reviewer's `preview-review-{M}.json` named by mistake is refused rather than overwritten). Fix that and rerun; it is not a measurement result. The command has no other failure exit: anything that goes wrong while measuring is the `render.skipped` outcome above.

### 9b. Dispatch preview-html-reviewer

```
Score the preview HTML files at {cache_dir} against the rubric.

cache_dir: {abs path}/.claude/cache/design-md/{slug}/
preview_path: {cache_dir}/preview.html
design_md_path: {abs path}/services/{slug}.md
usage_terms_path: {cache_dir}/usage-terms.json
art_dir: {{cache_dir}/art/ when 9a0 gathered files, or "none"}
rubric_path: {abs path}/.claude/skills/design-md/references/rubric-preview.md
expected_logo_src_path: {logo_src_path}
machine_report_path: {cache_dir}/preview-review-machine-{M}.json
iteration_n: {M}
output_path: {cache_dir}/preview-review-{M}.json

Follow your agent definition. Write exactly one file at output_path.

The machine report has already verified the structural Item 1 checks
(data-theme, absolute runtime paths, foreign scripts, transfer size, hero
logo src, catalog disclosure strip, the preview standard's frame and zone
order). Do not re-verify those — adopt the
report's result for Item 1. It also carries two content blocks: a swatch
catalog forces Item 2 to 0 and a type-scale showcase forces Item 3 to 0,
adopted wholesale on the same rule and mirrored into `issues` as `block`.
Spend the rest of your review on judgment: Color fidelity semantics (use the
report's oklch coverage metric as the Item 2 input), Component coverage
(with the zones the gate cannot judge: a made-up zone, a component in the
wrong zone, the hover, press and focus responses the design.md defines),
Typography hierarchy, and dark-mode appropriateness.

The report's `render` object is the one rendered observation in the loop.
Under `render.observed`, its contrast `warn` items are measured shortfalls:
score them as the rubric's Item 5 says and mirror each into your `issues`
as `warn`, so the next author pass sees them. If it carries the item
whose `section` starts with `text elements —`, the preview is under the CI
contrast job's text-element floor: score Item 4 as the rubric's Render size
(9a3) paragraph says and mirror that item too. If it carries the item whose
`section` starts with `unused font declaration —`, copy it into `issues` as
`warn` with its `section` and `fix` and score nothing for it: it is not a
contrast shortfall. If it carries items whose `section` starts with `responsive —`,
the page is wider than its viewport at that width and theme: copy each into
`issues` as `warn` with its `section` and `fix` and score nothing for it. Do
the same with each item whose `section` starts with `cell overflow —`: a part
leaves its cell there.
Then hold every row of `render.observed.componentValues` against the
design.md as the rubric's Drawn values section says. Write each difference as a
`warn` whose `section` is `render values — {component name}`, copy the item
whose `section` starts with `render values —` if the report carries one, and
score nothing for either.
`Read` every picture in `render.observed.pictures.files` before you score, and
judge the rubric's Recurring faults from them and the code together. When there
is no picture to read — `render.observed.pictures` holds a `skipped` reason, or
the whole `render` was skipped — say "화면 사진을 보지 못함" in your verdict and
judge those faults from the code alone.
Under `render.skipped`, nothing was rendered — say "렌더 관측 없음, 그려진 값은
맞대지 못함" in your verdict, judge Item 5 from the CSS alone, and write no
`render values —` item from the CSS.
```
