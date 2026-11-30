# Board prep — research side

Board prep is the part of onboarding between the docs-site crawl (Stage 4b) and the board checkpoint (Stage 4c): it researches the brand deeply and builds the design board the user approves. Every entry runs it; there is no question that turns it off. This file holds the research side's procedure. Stage 4b2 of `SKILL.md` says what it leaves behind and sends you here.

So far the research side has one step, the **screen collection**: open the brand's public pages at each width and count, by machine, the colours, type, fonts, radii, shadows, transitions and component styles the browser computed. Later steps (research design, fact extraction and refutation, the report, the value ledger) are added here as their tickets land.

## Where files go

Every file board prep writes lives under `.claude/cache/design-md/{slug}/board-prep/`. Nothing goes to `services/` or `public/` before the user approves (the collector refuses any `--cache` that is not an entry cache, so it cannot write there). The cache root keeps only the names the skill already reads.

| File | Written by | What |
| --- | --- | --- |
| `board-prep/collect/{name}-{width}.json` | `pnpm board-prep:collect` | One page at one width: the counted record |
| `board-prep/collect/done.json` | `pnpm board-prep:collect`, last | The marker: which pages at which widths are finished, and the collection's files with size and SHA-256 |
| `board-prep/inventory.json` | `pnpm board-prep:list-files` | Every file in the entry cache with size and SHA-256 |

## Order

1. **The takedown check has finished.** Stage 4a step 0 runs first; a brand with a rights holder's takedown request never reaches this step.
2. **The browser check has passed** (Stage 4b runs `pnpm board-prep:check-browser` once, for the crawl and the collection both). Without a browser neither starts and the run has stopped.
3. **Start the collection and the docs-site crawl together**, each with `Bash` `run_in_background`. Neither reads the other's output, so neither waits. When there is no docs site, the collection runs alone.
4. **Wait for both**, then list the files (below), then go on to Stage 4c or Stage 5.

## Screen collection

Collect the brand's public pages from `source_urls` — the homepage and the service pages the user gave. Leave out the docs site (the crawl covers it), sign-in pages, and anything behind a login.

```bash
cd "${repo_root}" && pnpm board-prep:collect --cache "${repo_root}/.claude/cache/design-md/{slug}" --urls "<url1>,<url2>"
```

`--widths` takes a comma-separated list; without it the collector opens each page at 375 and 1440. Pass more widths only when a page's layout is known to change between them.

What the exit code means:

- **0** — collected, or nothing was owed. A page that did not open is written with `"ok": false` and is not marked finished; read its `error`, and if the address was wrong, call again with the right one.
- **2** — a bad call. The message names the argument; fix it and call again.
- **3** — no browser. Stage 4b's check should have caught this: stop the run the same way and tell the user the install command the message prints. Never install it yourself.
- **4** — **stopped**: robots.txt disallows a page, or a page says automated access is forbidden. Stop the run where it stands and tell the user the line the message prints. Do not retry, do not collect the other pages, and do not reach the page another way. `done.json` is not written for that call.
- **1** — the collector failed. Ask the user with `AskUserQuestion`: "화면 수집 실패 — (a) 다시 시도 / (b) 그만". On (b) stop the run, cache kept.

**Access rules.** The collector never signs in, never clicks or types, and never accepts a download. It dismisses dialogs and closes windows a page opens. A page that asks for a security program to be installed is measured as it stands and left; when a record's `final_url` is such an install page or a sign-in page, leave that record out of later steps — do not sign in or install anything to get past it. The collector stops on the notices it recognizes (exit 4); a notice it missed is still a stop when you see it, and so is a rights holder's takedown request that surfaces at any point.

**Resuming.** Call the same command again. The collector reads `done.json` first and skips every page at every width it lists, before it even looks for a browser. A later call that adds an address or a width collects only what was added, which is how a follow-up round reaches a page it needs.

**The record.** One file per page per width, in the shape of `board-prep/fixtures/kbstar/collect/` (the reference inputs the collector's unit test reads):

- the request and its outcome: `name`, `requested_url`, `viewport`, `scheme` (always `light`), `ok`, `status`, `final_url`;
- `collected` — the counted lines. Each of `color`, `bg`, `border`, `type`, `font`, `radius`, `shadow` and `trans` is a list of `count<TAB>value<TAB>[example element]`, most frequent first. Colours are `#RRGGBB`, with `@alpha` when not opaque. A type line is `size / line-height / weight / letter-spacing`. Beside them are the page's root font size, body font and colours, and the custom properties declared on its root. The `board-prep/fixtures/nol/collect/` files are this block on its own;
- `probe` — the page's scroll size, body `min-width`, viewport meta, the fonts it loaded, and `components`: for each role (button, input, heading, tab, nav, table, link) the like-styled groups, each with a count, a style line (height, padding, radius, background, text colour, border, type), an example and a width. Spacing is read from these padding values.

## Listing the files

After the collection and the crawl have both finished:

```bash
cd "${repo_root}" && pnpm board-prep:list-files --cache "${repo_root}/.claude/cache/design-md/{slug}"
```

It writes `board-prep/inventory.json`.
