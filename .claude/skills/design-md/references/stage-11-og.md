# /design-md — Stage 11: reading the OG build

Wait for the exit status, then read it:

```bash
f="${repo_root}/.claude/cache/design-md/{slug}/og-build.exit"; for i in $(seq 1 90); do [ -s "$f" ] && break; sleep 1; done; if [ -s "$f" ]; then cat "$f"; else echo OG_NO_STATUS; fi
```

An empty file counts as not yet written, so it reads as `OG_NO_STATUS` too: the shell creates the file before the build's exit code lands in it. `OG_NO_STATUS` with the Stage 8 background task still running means the build is slow: wait for its completion notice and read the file again. `OG_NO_STATUS` with no such task means no build ran for this run (a resumed session does not carry the background task over): run Stage 8 step 3 again first, since the placed md may be one that step 3 sent back to Stage 6; if it routes back to Stage 6 again, follow that route and build nothing. Once it passes, run the Stage 8 step 4 command in the foreground now, so its exit code lands in the same file, and judge it the same way. Never judge from the PNG alone: an image from an earlier run passes the checks below without this run having built anything.

**If the status is non-zero**: read `.claude/cache/design-md/{slug}/og-build.log` (it holds stderr). Likely cause is frontmatter that the site's reading (`buildDoc` in `src/lib/site-frontmatter.ts`) rejects after slipping past the 6a2 gate (e.g. a hand edit at the Stage 7 checkpoint): a `last_updated` / `created_at` that is not a real `YYYY-MM-DD` date, or an `estimated_tokens` that is not a number. An off-enum category does not fail `build:og` (the site's reading does not judge the enum); once the draft is past 6a2, only `pnpm validate:catalog` catches it, so run it before finishing. Surface stderr via text. Offer via `AskUserQuestion`: "frontmatter 직접 수정 후 재시도" or "취소 (파일 유지)".

- **"frontmatter 직접 수정 후 재시도"**: have the person edit the cache draft `${repo_root}/.claude/cache/design-md/{slug}/draft.md`, the copy Stage 8 places, not `services/{slug}.md`. Any later pass through Stage 8 (Stage 10's `LOGO_MISSING_MD` re-running Stage 6a, or step 3 sending the run back to Stage 6) copies that draft over the placed md, so an edit made only to the placed md would be lost. On their confirmation that they have edited it, rerun Stage 8 steps 1 to 3: place the draft, read it back, then the token check, since an edit to the frontmatter can empty a token map. A route back to Stage 6 builds nothing and ends this retry loop. Once step 3 passes, run the Stage 8 step 4 command in the foreground and re-validate; it overwrites `og-build.exit`, so the file holds the latest result. Loop up to 3 retries.
- **"취소 (파일 유지)"**: stop the run here. Do NOT auto-rollback the placed .md. After 3 failed retries, fall through to "취소" with a diagnostic message.

"취소" stops the run wherever this stage ran (before a 9a3 measurement or at the head of Stage 10). Whatever was already placed stays as it is, the cache keeps the rest of the work for a resume, and the registration does not continue. That state is not one to commit, so tell the person what it is:

- After a non-zero status, `pnpm build` runs the same `build:og` before the site build (`package.json`), so the site build fails the same way until the cause in the log is fixed. After `OG_EMPTY` or `OG_NOT_PNG` only the image is missing, and `public/og/` is a build output the repository does not commit.
- Stage 10's registrations have not all run, with or without a preview placed; Stage 10 says which checks fail on a missing row.
- When no preview has been placed yet, `services/{slug}.md` and its token file sit without `public/preview/{slug}/preview.html`. `pnpm validate:catalog` and `pnpm validate:previews` still pass (the preview validator walks only the directories under `public/preview/`), and the detail page shows its no-preview notice, but `pnpm test` fails: `src/lib/design-md-skill-logo-policy.test.ts` reads that preview for every `services/*.md`, and flags a wordmark Stage 4a placed that only the preview references.

Before committing, the person either resumes the run from the cache, or undoes what this run placed, as `git status` lists it: delete the new files (`services/{slug}.md`, `services/{slug}.tokens.json`, any preview under `public/preview/{slug}/`, and what Stage 4a placed under `public/logos/`, which the same test flags once nothing references it), and with `mode = update` bring back the existing entry's files with `git restore` instead of deleting them.

**If the status is zero**: validate the OG output (catches the corrupt-PNG silent failure mode that happens on satori panic):

```bash
[ -s "${repo_root}/public/og/{slug}.png" ] || echo "OG_EMPTY"
file "${repo_root}/public/og/{slug}.png" | grep -q PNG || echo "OG_NOT_PNG"
```

If either check prints its sentinel, treat as the same error path as a non-zero exit (surface, ask the user, do not auto-rollback).
