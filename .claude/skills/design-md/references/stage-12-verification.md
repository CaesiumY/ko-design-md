# /design-md — Stage 12 steps

1. **Port preflight**: `Bash`: `lsof -i :3000 -t 2>/dev/null`. If the output is non-empty, port 3000 is already in use (the user has a dev server running). `AskUserQuestion`: "포트 3000이 사용 중입니다 — (a) 기존 서버 종료 후 재시작 / (b) 검증 단계 건너뛰기 / (c) 취소". On "건너뛰기", skip to Stage 13 with a `verification_skipped: port_collision` flag in the report.
2. `Bash` (run_in_background): `cd "${repo_root}" && pnpm dev` — runs on port 3000.
3. **Server readiness poll**: `Bash`: `for i in $(seq 1 30); do curl -sf http://localhost:3000 -o /dev/null && echo READY && break; sleep 0.5; done`. The dev server takes a few seconds to bind; without this poll, `preview_start` may hit a connection refused before Vite is up. If the loop completes without printing `READY`, fall through to the `curl` fallback at the end of this stage.
4. `mcp__Claude_Preview__preview_start` with URL `http://localhost:3000/services/{slug}`.
5. `mcp__Claude_Preview__preview_eval`: `document.title` — should contain `{brand_name}` and `ko/design.md`. Then confirm the token-card section loaded from the Stage 8 sidecar: `preview_eval`: `document.querySelector('[aria-label="Design tokens"]')?.querySelector('p')?.textContent ?? 'MISSING'` — should return the count badge (`{N} Colors · {N} Type · …`). `MISSING` means `services/{slug}.tokens.json` is absent or failed `coerceServiceTokens`; verify it exists and is valid JSON before continuing.
6. `preview_eval` against the iframe: confirm `document.querySelector('iframe')?.src` contains `/preview/{slug}/preview.html`, and that the iframe document's `data-theme` matches the route default (the `useState` initial value of `previewTheme` in `src/routes/services/$slug.tsx`) — one file serves both themes now.
7. `preview_screenshot` once on the default tab.
8. `preview_eval`: navigate to `?tab=md` and confirm DESIGN.md tab renders the syntax-highlighted markdown.
9. `preview_screenshot` once on the `?tab=md` view.
10. **Agent endpoint check** — a request only, with no page in the browser, so it does not wait for steps 4 to 9: start it alongside step 4, in the same message as `preview_start`, and read its output before step 12. `Bash` (run_in_background): `curl -sf -o /dev/null -w "%{http_code} %{content_type}\n" http://localhost:3000/services/{slug}/llms.txt` — expect `200 text/plain; charset=utf-8`. This raw-markdown sibling route reads from `services/{slug}.md` directly, so a failure here means either the file wasn't placed correctly or the project's `/services/$slug/llms.txt` route regressed. Surface non-200 output to the user before stopping the server.
11. **Design-board cross-check (conditional)** — run when `design_board_paths` from Stage 2 is non-empty or board prep built the board Stage 4c approved (`board-prep/approval.json` is in the entry cache); otherwise set `board_result = skipped (no board)` and go to step 12. Stage 4c approved the board *before* anything was generated; this is the other half of that gate — the finished preview measured back against it. The question is not whether the values are right. `pnpm audit:oklch` and the drift gate already answered that. The question is where each value landed, which no gate in this pipeline asks — see **Preview token alias registration** in Stage 10, where that blind spot is stated against `audit:oklch` and the drift gate.

    `Read` the board again from its source: for a board the user brought, the files Stage 4c collected into `board_source_paths` (for an artifact link, the copies it saved in the cache); for a board board prep built, its local artboards under `board-prep/board-src/project/`, not the reading copies in `board_source_paths`, which leave the styles out — frames as images, source files as text. Load the preview top-level, not through the width-constrained detail-page iframe: `preview_eval`: `window.location.href = "http://localhost:3000/preview/{slug}/preview.html"`, then `mcp__Claude_Preview__preview_resize` to `1440 × 900`. Run this probe once per theme, setting the theme before each run with `document.documentElement.setAttribute('data-theme', '{theme}')`:

    ```js
    (() => {
      const seen = new Map();
      for (const el of document.querySelectorAll('body *')) {
        const r = el.getBoundingClientRect();
        if (r.width < 4 || r.height < 4) continue;
        const cs = getComputedStyle(el);
        for (const prop of ['backgroundColor', 'color', 'borderTopColor']) {
          const v = cs[prop];
          if (!v || v === 'transparent' || v === 'rgba(0, 0, 0, 0)') continue;
          const key = prop + ' ' + v;
          const bucket = seen.get(key) ?? [];
          const cls = (el.getAttribute('class') || '').trim();
          bucket.push({
            el: el.tagName.toLowerCase() + (cls ? '.' + cls.split(/\s+/).slice(0, 2).join('.') : ''),
            w: Math.round(r.width),
            h: Math.round(r.height),
            radius: cs.borderRadius,
          });
          seen.set(key, bucket);
        }
      }
      return [...seen]
        .map(([k, v]) => ({ k, count: v.length, sample: v.slice(0, 3) }))
        .sort((a, b) => b.count - a.count);
    })()
    ```

    Buckets are keyed on the serialized computed string, whatever the browser emits for it — Chromium keeps `oklch()` colors in their own space rather than converting to `rgb()`, and that format is not stable across versions. You are matching buckets to board tokens by reading them, not by string-comparing against the md, so the format does not matter.

    For each token the board defines, check three things against the board — its source files and any frames — and `{cache_dir}/research.md`: which element carries it, how many of them, and that element's radius and box size. A discrepancy is a token whose bucket disagrees on any of the three. A color right in value can sit on six cards where the research observed one column, at a radius the observation does not show, while every gate is green.

    **Record, do not auto-fix.** Set `board_result = ok` when no bucket disagrees, or `board_result = discrepancies` carrying one line per finding (`{token} — 보드/관측: {expected}, 프리뷰: {observed}`). Do not route back into the Stage 9 loop: that loop feeds the author defects it can fix blind, whereas this finding is a judgment about a brand publication the author cannot see, and a wrong auto-fix repaints a correct value onto a different wrong element. Stage 13 reports it and the person decides.

12. **Stop the dev server**: `Bash`: `kill $(lsof -t -i:3000) 2>/dev/null || true`. Killing by port is portable across macOS/Linux and avoids accidentally killing other `pnpm` processes the user might be running. The `|| true` keeps the skill from aborting if the process already exited.

If preview MCP tools are unavailable, fall back to `Bash`: `curl -sf http://localhost:3000/services/{slug} | grep -q '<iframe'` — non-zero exit means the page failed to render. The board cross-check (step 11) requires the preview MCP tools; without them, note `board_result = skipped (no preview MCP)` in the report.
