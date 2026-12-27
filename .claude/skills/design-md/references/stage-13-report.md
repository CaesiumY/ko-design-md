# /design-md — Stage 13 report lines

- Render contrast (Stage 9a3, from the last iteration's machine report) — pick the line by state:
  - `render_result = ok` → `렌더 대비: ✅ 미달 없음 — 라이트·다크 × 375/768/976/1440 실측 (판정 보류 {held}건)`
  - `render_result = warn` → `렌더 대비: ⚠️ 미달 {fail}건 (리뷰어에 warn 으로 전달, 목록 밖 {omitted}건)`
  - `render_result = empty` → `렌더 대비: ⏭ 잰 행 없음 — 렌더는 됐지만 수집된 텍스트·비텍스트가 0개`
  - `render_result = skipped` → `렌더 대비: ⏭ 관측 건너뜀 — {reason}`

  Neither the skipped line nor the empty line may read like the ok line: a browser that could not start, or a run that collected nothing, means nothing was measured, which is not the same fact as nothing falling short. The ok line carries the held count for the same reason — rows on a gradient or under an overlay were measured but not judged.
- Render size (Stage 9a3, the same machine report) — pick the line by state:
  - `size_result = ok` → `렌더 분량: ✅ 텍스트 요소 라이트 {light}, 다크 {dark} — CI 하한 이상`
  - `size_result = thin` → `렌더 분량: ⚠️ 텍스트 요소 라이트 {light}, 다크 {dark} — CI 하한 아래({short})라 PR 의 contrast 잡이 막는다`
  - `size_result = skipped` → `렌더 분량: ⏭ 분량을 재지 않음 — {reason}`

  The floor is `MIN_TEXT_ELEMENTS`; the line names it as "CI 하한" rather than copying its number. `{short}` is each theme the thin item's `fix` names with how many it is short, in Korean (`라이트 10개 모자람`). Put that item's `fix` on the next line, indented, instead of in the warn list below. With `render_result = empty` the counts are 0 because nothing was collected, so add `(수집된 글자 0개 — 수집기가 프리뷰에 닿지 못했을 수 있음)`: CI may read the same preview differently. The skipped line must not read like the ok line, for the reason given for the contrast lines above.
- Responsive verification (Stage 9a3, the same machine report) — pick the line by state:
  - `responsive_result = ok` → `반응형: ✅ 라이트·다크 × 375/768/976/1440 페이지 넘침 없음 (저자에게 되돌린 횟수 {overflow_returns})`
  - `responsive_result = warn` → `반응형: ⚠️ 남은 페이지 넘침 — {theme} @{width}px 에서 {overflowPx}px, 요소 {culprits} — PR 의 contrast 잡이 막는다 (저자에게 되돌린 횟수 {overflow_returns})`, one per entry of `render.observed.overflow`. When `culprits` is empty, write `요소는 짚지 못함(줄바꿈 못 하는 글자, 잘린 상자 안의 위치 지정 요소, 의사 요소를 살펴볼 것)` in place of `요소 {culprits}`
  - `responsive_result = skipped` → `반응형: ⏭ 페이지 넘침을 재지 않음 — {reason}`

  The result comes from Stage 9a3, so it stands even when Stage 12 returned early on a port collision. `overflow_returns` is counted in the session and no file holds it, so a run resumed after Stage 9 began writes `(저자에게 되돌린 횟수 알 수 없음)` instead of a guess. The skipped line must not read like the ok line, for the reason given for the contrast lines above.
- Cell overflow (Stage 9a3, the same machine report) — pick the line by state:
  - `cell_result = ok` → `칸 넘침: ✅ 칸 밖으로 나간 요소 없음`
  - `cell_result = warn` → `칸 넘침: ⚠️ {theme} @{width}px 「{label}」 칸의 {element} 가 {side} 으로 {px}px`, one per place in `render.observed.cellOverflow`, with `{side}` as `왼쪽` or `오른쪽`. CI does not look at this, so nothing stops the PR on it
  - `cell_result = skipped` → `칸 넘침: ⏭ 재지 않음 — {reason}`
- Drawn values (Stage 9a3's table, compared in the final review) — pick the line by state:
  - `values_result = compared` → `그려진 값 대조: {mark} 문서의 컴포넌트 {documented}개 가운데 {marked}개를 맞대 봄, 남은 지적 {n}건`, with the counts from `render.observed.componentValues.marks`, `{n}` the final review's items whose `section` starts with `render values —`, and `{mark}` `✅` only when `{n}` is 0, else `⚠️`. When `omitted` in the same field is above 0, add `(표에서 뺀 안쪽 줄 {omitted}개)`
  - `values_result = unmatched` → `그려진 값 대조: ⚠️ 그려진 요소 가운데 문서의 컴포넌트 {documented}개와 이름이 맞는 표시가 없어 맞대지 못함`. When `unknown` in `marks` is not empty, add `(문서에 없는 이름의 표시: {unknown})`
  - `values_result = skipped` → `그려진 값 대조: ⏭ 재지 않음 — {reason}`

  Neither of the last two may read as "no difference": nothing was compared. The items themselves go in the warn list below, with their `fix`.
- Pictures of the page (Stage 9a3, read in the final review) — pick the line by state:
  - `pictures_result = taken` → `화면 사진: ✅ 검토자에게 {n}장을 넘김 (라이트·다크 × 375/1440)`. When `notLoaded` is not empty, add `— {notLoaded} 에서 파일을 받지 못해 글자가 대체 글꼴일 수 있음`. When the final review's `verdict` says `화면 사진을 보지 못함` all the same, print `화면 사진: ⚠️ 찍었지만 검토자가 보지 못함` instead
  - `pictures_result = skipped` → `화면 사진: ⏭ 검토자가 화면을 보지 못하고 코드만 읽음 — {reason}`
  - `pictures_result = unread` → `화면 사진: ⏭ 마지막 검토 뒤에 고친 프리뷰라 검토자가 지금 화면을 보지 못함`
- Design-board cross-check (Stage 12) — pick the line by state:
  - `board_result = ok` → `보드 대조: ✅ 보드 토큰의 적용 위치·개수·형상이 관측과 일치`
  - `board_result = discrepancies` → `보드 대조: ⚠️ 적용 위치 불일치 {N}건 — {finding 한 줄씩}`
  - `board_result = skipped (no board)` → `보드 대조: ⏭ 보드 없음 — 공개 자료만으로 만든 항목이라 대조할 상류가 없습니다`
  - `board_result = skipped (no preview MCP)`, or step 1 returned early on `verification_skipped: port_collision` so `board_result` was never assigned → `보드 대조: ⏭ 검증 건너뜀 (포트 충돌 / preview MCP 없음)`

  **No two of the four may print the same line** — that is what the contract test pins. Three of them are where it actually happens: `discrepancies` carries a ⚠️ and is never mistaken for silence, while the other three all look like nothing-to-see. "No board", "compared and nothing disagreed" and "the comparison never ran" are different facts, and a `skipped` left silent reads as green.
- Leftover TODOs:
  - **The `NOTICE` lines for stand-in art**, when the preview uses files from `{cache_dir}/art/` or carries the stand-in label: print one line per set, ready to paste, with the slug, the set and its address, the licence and the copyright lines from `art/index.md`, `modified` when the preview author's replies say a file of the set was changed (write `modified` too when no reply says either way), in that order. Write each line in the shape the section of `NOTICE` gives. When the preview carries the stand-in label and copies from no set, print `{slug}: drawn for this preview` instead. For each set that is not CC0, also say whether the `<head>` comment of `preview.html` holds the whole of `{cache_dir}/art/licenses/{set}.txt`; when it does not, say what is missing.
  - **A final preview round that did not pass** — `passed` false, a score under 8, or a `block` in the review or its machine report. 9c goes on after the third pass whatever is outstanding: say the preview did not pass, and list each `block`'s `section` and `fix` verbatim.
  - **Every `warn` in the final preview review, whatever the score.** The rubric's seven advisory sections — `Mobile overflow`, `Recurring faults`, `Drawn values`, `Dummy-data labelling`, `Stand-in art`, `Explanatory prose`, `Reduced motion` — and the `Token gap` warn under Item 5 add no points by design, so a preview can carry all of them and still pass 9c on the first iteration and exit without the author ever seeing the review. Reporting them only when iteration 3 fell short would drop them from a preview that passed with them. The `unused font declaration —` warn the reviewer mirrored from 9a3 belongs to this list too. List each one's `section` and `fix` verbatim. If the list is empty, say so — an absent line reads as "none found" whether or not the check ran. There are four exceptions. One is the render contrast warns the reviewer mirrored from 9a3 (their `section` starts with `contrast —`): the Render contrast line above already reports them, and each carries the same guidance sentence, so list only their element paths under that line instead of repeating every `fix` — twenty copies of one sentence bury the advisory warns this list exists for. The thin-preview warn the reviewer mirrored (its `section` starts with `text elements —`) is another: the Render size line above already carries its `fix`. The third is the measured page overflow (its `section` starts with `responsive —`), which the Responsive verification line above already reports, and the last the cell overflow (its `section` starts with `cell overflow —`), which the Cell overflow line reports; the static `Mobile overflow` warns stay in this list.
- **What is left for the person to look at.** Close the report by saying the loops are already done — the draft gate and review (6a2/6b), the preview gate, render observation and review (9a2/9a3/9b) have all run — and then name what they do not cover, so the user spends their pass on the residue instead of re-checking what a machine just checked. Taste, proportion and redundancy are that residue: text that restates the design.md, sizes that disagree between sections (and, unless `values_result` is `compared`, sizes that disagree with the design.md), a mock that repeats what the responsive rules already produce, an animation nobody asked for. When `board_result` is `ok` or `discrepancies`, say so and drop application site from that list — the board cross-check just looked at it. When it is either of the `skipped` states, application site is still residue and the closing line must name it, because no gate looks at it. Do not present the preview as unverified, and do not present it as finished either.
