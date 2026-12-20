# /design-md — Stage 4a to 4c: logo, docs crawl, board prep, design board

### Workflow check, before Stage 4a

Board prep's agents will run through saved workflows (`.claude/workflows/`), so check once, right after the cache exists, that this session can run one. Read `.claude/skills/design-md/references/board-prep-research.md` and follow its 「환경 시험」 section: it says when the run stops, and what each result of the check calls for.

### Stage 4a — Logo asset resolution

**Before resolving paths — verify the logo asset is the right form.** Hold it to Stage 2's logo intake rule: a square symbol, not a wordmark and not a framed app icon; when auto-picking from a bundle or zip, use that rule's filename hints. If the brand publishes no symbol, or publishes it only as web icons (see **Logo candidates**), the app-store app icon from **Logo candidates** is the allowed exception and takes priority over any wordmark. Whenever the app icon is used because the symbol exists only as web icons — picked from **Logo candidates** or given as a path at intake — its `NOTICE` row names that reason. Only when no app icon exists either may a wordmark be offered, and then only after the user confirms it. This check applies inside step 1 below.

Resolve two logo values before dispatching author agents — different downstream concerns need different forms:

- **`logo_url`** — fully-qualified URL like `https://getdesign.kr/logos/toss.webp`. Goes into design.md frontmatter, where it must stay meaningful when the file is copied outside the ko-design-md site.
- **`logo_src_path`** — site-relative path like `/logos/toss.webp`. Goes into preview HTML `<img src>`, which is only ever loaded inside the catalog site's iframe. Keeping it relative avoids making dev/staging depend on the production-domain asset.

Both are always set — an entry without a logo does not leave this stage.

The canonical site origin is `https://getdesign.kr`.

0. **Takedown check first.** If `{slug}` is in `LOGO_TAKEDOWNS` (`src/lib/logo-takedowns.ts`), its logo was removed at the rights holder's request (docs/TAKEDOWN.md). Do not search for or place any logo — stop the run and tell the user; restoring that logo is the maintainer's decision, not this pipeline's. A new slug does not lift a takedown: also stop when `brand_name` matches the `name` or `design_system_name` of any entry listed in `LOGO_TAKEDOWNS` (read those `services/*.md` frontmatters), since a different slug for the same brand would otherwise re-fetch the removed logo. A fully removed entry leaves no `LOGO_TAKEDOWNS` row, so also search every `### Removed` section of `CHANGELOG.md` for `brand_name` or `{slug}` on a line saying 권리자 요청 (docs/TAKEDOWN.md §7 writes both) — a hit stops the run the same way. A private takedown (Security Advisory) leaves no public trace at all, so before running **Logo candidates** also ask the user with `AskUserQuestion` whether this brand has a takedown request on record in a private advisory; a yes stops the run. Takedown entries are not updated through this skill at all (Stage 3 stops on them too) — re-audit such an entry by hand, since `validate:draft` exempts its absent `logo` key.
1. If `logo_asset_path` is a file path (never the case when `logo_candidates_requested` is true, until step 3 fills it):
   - Verify it exists and has a supported extension (`svg`, `webp`, `avif`, or `png`).
   - A `.png` is never placed as is: save it as lossless WebP with its pixels, size and transparency unchanged (sharp `.webp({ lossless: true, exact: true })`, or `cwebp -lossless -exact`) and carry on with that `.webp` as the file and `{ext}`. `validate:draft` blocks a `.png` `logo` (`logo-png`) and `validate:catalog` a `.png` under `public/logos/` (`logo-png-file`). The old PNG addresses that redirect (`src/lib/legacy-logo-redirects.ts`) are a fixed list; a new logo never joins it.
   - If it already lives under `${repo_root}/public/logos/`, set `logo_src_path = /logos/{basename}` and `logo_url = https://getdesign.kr/logos/{basename}`.
   - Otherwise copy it to `${repo_root}/public/logos/{slug}.{ext}` and set `logo_src_path = /logos/{slug}.{ext}` and `logo_url = https://getdesign.kr/logos/{slug}.{ext}`. This is allowed only for a user-supplied local file or a **Logo candidates** file the user picked.
2. If `logo_candidates_requested` is true, first auto-detect an asset already placed for this slug. With `mode = update`, look first at the file the existing `services/{slug}.md` frontmatter `logo` points to (entries such as vapor-ui · seed-design · teamsparta use a file not named `{slug}.*`) and keep it — set `logo_url` to that frontmatter value verbatim and `logo_src_path` to it with the `https://getdesign.kr` origin removed; otherwise take the first existing file in `public/logos/{slug}.{svg,webp,avif}` (in that order) and set `logo_src_path = /logos/{slug}.{ext}` and `logo_url = https://getdesign.kr/logos/{slug}.{ext}`.
3. If `logo_candidates_requested` is true and step 2 found nothing, run **Logo candidates** now: Stage 3 has derived `{slug}` and Stage 4 has created the cache, so the candidates land in `.claude/cache/design-md/{slug}/logo/`. Take the user's pick as `logo_asset_path` and run step 1 with it. If no candidate exists, stop the run as **Logo candidates** says. A logo-less entry is not a valid pipeline outcome — the catalog grid card would fall back to a first-letter badge and the OG image to text only, and `validate:draft` blocks the draft (`missing-logo`).
4. **Optional wordmark / logotype for the preview hero.** If a wordmark variant was captured at Stage 2 (a horizontal lockup that contains the brand name as text — e.g. `logo-brand.png`, `*-logotype.svg`), copy it to `${repo_root}/public/logos/{slug}-logotype.{ext}` (a `.png` saved as lossless WebP, as in step 1) and set `logo_wordmark_src_path = /logos/{slug}-logotype.{ext}`. If no wordmark was captured at intake but a file already exists at `public/logos/{slug}-logotype.{svg,webp,avif}`, auto-detect it (same precedence order as the symbol). Otherwise set `logo_wordmark_src_path = ""`. There is NO frontmatter URL for the wordmark — it is a site-internal preview-only asset; the design.md `logo` field always references the grid logo (the symbol, or its **Logo candidates** fallback — when that fallback is itself a confirmed wordmark it goes to `logo`, not to `{slug}-logotype`) so the file remains portable outside ko-design-md.

The auto-detect pattern for the catalog grid logo is exactly `public/logos/{slug}.{svg,webp,avif}`; for the optional wordmark it is `public/logos/{slug}-logotype.{svg,webp,avif}`. Every later stage must preserve the symbol values exactly — design-md-author writes `logo_url` verbatim into frontmatter, preview-html-author embeds `logo_src_path` as `<img src>` (or `logo_wordmark_src_path` in the hero when that is non-empty), and the Stage 10 grep checks match each file against the appropriate form.

### Stage 4b — Docs-site crawl (conditional)

**Browser check first, for this stage and Stage 4b2 both.** Run it once, after Stage 4a's takedown check has finished and before either starts:

```bash
cd "${repo_root}" && pnpm board-prep:check-browser
```

Exit 0 → go on. Exit 3 → no browser is installed, or the installed one will not start: tell the user the install command it prints and the reason beside it in parentheses, and stop the run (cache kept). Start neither the crawl nor the screen collection, and never install the browser yourself. Exit 1 → the check itself failed: show the user what it printed and stop the run the same way, starting neither. The crawl and Stage 4b2's collection then start together in the background, as `references/board-prep-research.md` says, and both must finish before Stage 4c.

If `docs_site_url` is empty or "없음", skip the crawl and set `crawl_corpus_path = "none"`.

Otherwise, crawl the brand's documentation site into the cache directory so research-collector can use it as a primary source. This runs the `docs-crawler` skill's engine — a sitemap-driven crawl with a JS-render fallback that also localizes images (external and inline base64) into `crawl/images/`, so the cached corpus is self-contained:

```bash
cd "${repo_root}" && pnpm crawl:docs "${docs_site_url}" --out "${repo_root}/.claude/cache/design-md/{slug}"
```

The crawl writes `crawl-corpus.md` (the merged corpus) plus `crawl/pages/*.md`, the downloaded `crawl/images/`, and `crawl/manifest.json` into the (gitignored) cache directory. The crawler would install a missing browser by itself (~150MB); the browser check above is what stops it from doing so mid-run.

The crawl runs in the background beside the screen collection. When the crawl's task finishes, verify the corpus landed:

```bash
[ -s "${repo_root}/.claude/cache/design-md/{slug}/crawl-corpus.md" ] && echo CORPUS_OK || echo CORPUS_MISSING
```

- `CORPUS_OK` → set `crawl_corpus_path = ${repo_root}/.claude/cache/design-md/{slug}/crawl-corpus.md`.
- `CORPUS_MISSING`, or the crawl exited non-zero → the crawl failed. It is best-effort: research can still proceed from `source_urls`. `AskUserQuestion`: "문서 사이트 크롤 실패 — (a) 다시 시도 / (b) 크롤 없이 진행 / (c) 취소". The screen collection keeps running while the question is open. On "다시 시도" re-run the crawl; on "크롤 없이 진행" set `crawl_corpus_path = "none"`; on "취소" stop the screen collection if it is still running, then abort with the resume path.

### Stage 4b2 — Board prep (every entry)

Every entry runs board prep; nothing turns it off. Read `.claude/skills/design-md/references/board-prep-research.md` and follow it. So far it holds the **workflow check**, which runs before Stage 4a (above), the **screen collection**, which starts together with the Stage 4b crawl once the browser check has passed, the **deep research** once the collection and the crawl have both finished (a research design, then rounds of fact extraction, clustering, three-lens refutation and absence re-checks, merged by a script into an adoption table; after each round a gap check names the next round's tasks, and a script runs up to two follow-up rounds on the new ones), the **value ledger**, written from the adopted facts only, the **research report**, written from the same facts at the same time, the **research digest** built from it, and the **check after research**, which runs after the ledger and asks the user "계속 / 그만" only when it finds a surprising fact. They leave:

- `board-prep/env-check/probe.png` and `board-prep/env-check/answer.json` — the workflow check's picture and the agent's answer to it;
- `board-prep/collect/{name}-{width}.json` — each public page from `source_urls`, opened at each width, with its computed colours, type, fonts, radii, shadows, transitions and component styles counted;
- `board-prep/collect/done.json` — written last; a call that finds every page in it skips the collection, so a resumed run does not collect again. A page that asks for a security program to be installed is listed apart under `set_aside`, without a record, and is not the brand's;
- `board-prep/inventory.json` — every file in the entry cache with its size and SHA-256, written after the collection and the crawl have both finished;
- `board-prep/research/design.json` — the research design (the angles to read and the claims of absence to re-check), written once its paths are checked; a call that finds it skips the design;
- `board-prep/research/round-{n}/` — one research round: the claim files of its extractors, `bundles.json` (the refute workflow's args, written once every claim file is there), the clusters and verdicts under `verify/`, and `adopted.json`, the adoption table, written last. From the second round on, `angles.json` holds the round's tasks. After adoption the gap check leaves `gaps-draft.json`, and `gaps.json`, the decision on the next round (and the tasks left when the limit stopped it, which also go to `board-prep/research/leftover.json` for the research report), written last. A call that finds a round's `bundles.json`, `adopted.json` or `gaps.json` skips that step of the round;
- `board-prep/ledger/tokens.json` — the value ledger: each value with its grade, layer, evidence ids and public address, copied from the adopted facts, checked against the facts it cites, and written last; a call that finds it skips the step.
- `board-prep/report/research-report.md` — the research report: the adopted facts written up for a person to read before approval, with a 남은 것 section for any task the follow-up rounds left at their limit, kept once its format and its values pass the check; a call that finds it skips the step. The board brief reads it, and Stage 13 names its path;
- `research-digest.md` at the cache root — the research digest: the ledger spelled out for the research agent, one block per value with its grade and a `Source:` line, rebuilt on every call once the ledger is written. Stage 5 hands it over as `research_digest_path`.
- `board-prep/after-research.json` — the facts the check after research found and the user's answer; on 그만 the run stops with the cache kept, and the next call asks the same question.

These files live under `.claude/cache/design-md/{slug}/board-prep/`, except the research digest, which sits at the cache root as a handoff file, and the workflow check's answer key, which sits in the OS temp folder. Board prep writes nothing to `services/` or `public/` before approval. When `source_urls` holds no public page the collection is not called and leaves no record, as the reference says. When the reference says stop (a page forbids automated access, or robots.txt disallows it), stop the run there, and the crawl that started with it, cache kept. The crawl is stopped the same way whenever the collection ends the run: the browser would not start (exit 3), or the user gives up after a failure (exit 1). Stage 5 researches from the board, the research digest, the crawl corpus and `source_urls`, not from the other files here.

**The design board.** Once the check after research has let the run go on, board prep builds the design board, unless the user brought one. Read `.claude/skills/design-md/references/board-prep-board.md` and follow its 「보드 만들기」 order: the brief and decision candidates, the board list, the artboards, the format check, the local render, the canvas, and the publish. It leaves `board-prep/board-brief/`, `board-prep/board-src/project/` (the artboards and `canvas.json`) and `board-prep/board-render/`, and nothing outside the cache; the local files are the board, and Stage 4c approves them. When `design_board_paths` from Stage 2 is non-empty, board prep builds no board: what the user brought is what Stage 4c approves. Without a value ledger (no screen was collected) there is nothing to draw from, so no board is built either and Stage 4c runs only for a brought board.

### Stage 4c — Design board checkpoint (conditional)

Run this stage when Stage 4b2 built a board (`board-prep/board-src/project/` holds its artboards) or `design_board_paths` from Stage 2 is non-empty; otherwise skip it and go to Stage 5. Those two are the trigger — the condition is not a judgment call. A built board goes through 「A board board prep built」, a brought one through 「A board the user brought」.

#### A board board prep built

The local files are the board. Do not fetch it back from the artifact it was published to: the publish is checked against the local files, and those are what research reads.

1. Show the board: the link of the private artifact Stage 4b2 published, or, when it was shown as images, the images.
2. Print the decision table: `pnpm board-prep:approve ask --cache "${repo_root}/.claude/cache/design-md/{slug}"`, as the 「보드 승인」 section of `.claude/skills/design-md/references/board-prep-board.md` says. When it says `APPROVED` the board is the one approved on an earlier call: go to the handover below without asking. When it prints `STALE` the board changed after its approval, so ask again.
3. Show one table: a row for each decision with its question, every option, the recommendation marked, and each option's policy verdict. An option marked `고를 수 없음` breaks catalog policy: show it, and never offer it. Then ask once with `AskUserQuestion`: "보드와 결정을 확인해 주세요 — 추천대로 / 몇 개만 바꾸기 / 취소". On 몇 개만 바꾸기, ask which decisions to change, then ask each of those alone, offering only its options that can be picked. On 취소, stop the run with the cache kept.
4. Keep the answer: `pnpm board-prep:approve answer --cache "${repo_root}/.claude/cache/design-md/{slug}"`, with `--change <id>=<key>,…` for the decisions the user changed. It writes `board-prep/approval.json` (the board's hash) and `approved-decisions.md` at the cache root. When it prints `PROBLEM` lines nothing was approved: ask the decision it names again.

**Carry the built board forward.** Set `board_source_paths` to every file under `board-prep/board-src/project/`, listed one by one (the artboards and `canvas.json`), and `decisions_path` to the `approved-decisions.md` it printed. Stage 6 hands `decisions_path` to the draft author and reviewer, who follow those decisions without asking again.

#### A board the user brought

`decisions_path` stays "none" here: a brought board has no decision table.

**Preflight**: fetch the board's source first, then read it. For an artifact link, use the `Artifact` tool — list its published files (`action: "list"`, `scope: "files"`), read every artboard and data file into the cache (`action: "read"` with `paths` and `out_dir` set to `.claude/cache/design-md/{slug}/board/`), and put the saved files in place of the link. If the session has no `Artifact` tool, ask the user to save the board's source files locally instead. For each local path, `Bash`: `[ -e "$path" ]`. Surface any missing path and re-prompt, the same as the screenshot preflight. If every entry is a frame image, ask once with `AskUserQuestion` whether the board's source exists (its artifact link or source files) before going on with the frames alone — keep the frames either way, as what the user looked at. Then `Read` the board (image paths read as images, source files read as text; a directory is expanded recursively, subdirectories included, and every file in it read). A file research cannot read — neither text nor an image `Read` opens (a font, an archive, an `.avif`) — is named to the user here, before approval, so the board they approve is exactly the set of files that will reach research.

**Compare the brought board with the value ledger**, before the question below. Run `pnpm board-prep:compare-imported --cache "${repo_root}/.claude/cache/design-md/{slug}"` with every path the preflight listed, as the 「가져온 보드와 값 정본의 차이」 section of `.claude/skills/design-md/references/board-prep-research.md` says. When it prints `IMPORTED_DIFF`, show its tables after the board's summary, so the user sees where research disagrees with what they brought; when it prints `IMPORTED_SAME` or finds no ledger, add nothing. The approval is still of the brought board.

Show what the board settled and what it left open: the palette in both themes, the type scale, the components it laid out, and anything it declined to define. Then `AskUserQuestion`: "디자인 보드를 확인해 주세요 — (a) 승인하고 리서치로 / (b) 보드를 고치고 다시 / (c) 취소". On (b), the user's corrections go back to the board; nothing downstream is generated until it is approved.

**On approval, carry the board forward — the gate is worthless if the values stop here.** Before Stage 5 dispatches, collect the approved board into `board_source_paths`, reusing the listing the preflight already produced: a path that was a directory is expanded recursively to the files inside it and its subdirectories (a bundle keeps component source under `components/`), and the directory string itself is never handed over. Every file research-collector can read goes in — source files it reads as text (`.dc.html`, `.html`, `.css`, `.md`, `.json`, component source such as `.jsx`·`.tsx`·`.js`, `.svg`, `.txt`) and frame images it reads as images (whatever `Read` opens as one; extensions are matched case-insensitively, so an exported `FRAME.PNG` counts). Decide by "can it be read", never by a list of extensions: a handoff bundle also carries component source (`Drawer.jsx`), and an allow-list drops whatever it did not name. A file it cannot read goes nowhere, and the preflight has already named it. Board frames do not go into `screenshot_paths`. That list holds captures of the live service, and a board frame in it reads as one more capture: research would cite it as `[src:screenshot:…]`, estimate from it, and could overrule the board where a public source disagrees — the board rule would cover only the board's text half. research-collector's tools are `WebFetch, WebSearch, Read, Write` — it has no `Bash` to list a directory, and `Read` cannot open one, so a directory handed over here is a source that silently never gets read. The source matters most: a handoff bundle's canonical tokens live in `colors_and_type.css`, and a Design artifact's values live in its `.dc.html` source, so handing over only images drops the board's exact values and leaves research to re-read them from pictures. Without this step Stage 5 receives only `source_urls` and the crawl corpus, and the run rebuilds from public research alone while the approval implies otherwise.

This is what puts the board upstream of `research.md`, and through it upstream of the draft, the preview, the sidecar and the OG image.

An entry with neither a built nor a brought board has nothing to approve and goes straight to Stage 5.
