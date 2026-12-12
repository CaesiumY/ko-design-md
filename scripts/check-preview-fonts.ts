// Opens every preview with the network left on and says which external style
// sheets and fonts did not load, and which declared fonts nobody asked for
// (fallbacks behind a font that was asked for excepted).
//
// Why a script of its own: the contrast job blocks every outside request
// (ADR 0007), and the static check in `license-notice-consistency.test.ts`
// only compares addresses with NOTICE. Nothing else has ever fetched a font
// from a brand's server, so a moved address or a server that began refusing
// other sites (ADR 0016 expects both) would stay invisible until someone saw a
// preview in the wrong typeface. The judging is in
// `src/lib/preview-font-health.ts`; this file only drives the browser.
//
//   pnpm check:preview-fonts                  the deployed site (www.getdesign.kr)
//   pnpm check:preview-fonts --site <origin>  another deployment
//   pnpm check:preview-fonts --local          this checkout's public/, served here
//
// A limit of --local: the previews are served from 127.0.0.1, so the font
// requests carry that origin and not https://www.getdesign.kr. A font server
// that allows only some origins can answer a PR run and a weekly run
// differently (ADR 0016 names one that refuses other sites).
//
// Exit codes: 0 clean, 1 problems found or nothing read, 2 bad arguments.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import { externalFontUrls } from "../src/lib/preview-external-fonts"
import {
  FONT_CHECK_USAGE,
  parseFontCheckArgs,
} from "../src/lib/preview-font-args"
import {
  errorAnnotation,
  fontFamiliesOfCss,
  formatProblem,
  hostSummary,
  judgeFontHealth,
  readUntilClean,
  readingProblems,
} from "../src/lib/preview-font-health"
import { readPreviewSlugs } from "./audit-contrast-slugs"
import { applyTheme, serveStatic } from "./audit-contrast-sweep"
import type {
  FaceReading,
  PageReading,
  PreviewTheme,
  RequestReading,
  SheetReading,
} from "../src/lib/preview-font-health"
import type { Browser, Page } from "playwright"

const VIEWPORT_HEIGHT = 900
/** Reading again waits this long first, so a dropped request is not retried into a hiccup. */
const RETRY_WAIT_MS = 2000
/** How long one page may take to settle before a still-loading face counts. */
const SETTLE_MS = 20_000

const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms))

/**
 * The origin a site's front page ends up on. An address that redirects
 * (`getdesign.kr` to `www.getdesign.kr`) serves its previews from the target,
 * and every request the page makes would otherwise read as going to "another
 * site": the check for outside requests would pass on the site's own files, and
 * the site's own style sheets would be judged as external ones.
 *
 * Only the front page is followed. A site whose front page stays put and whose
 * `/preview/*` alone is sent elsewhere would still be misread; a domain
 * redirect covers every path, which is the case this is for.
 */
async function originAfterRedirects(site: string): Promise<string> {
  const response = await fetch(`${site}/`, {
    redirect: "follow",
    signal: AbortSignal.timeout(30_000),
  })
  const origin = new URL(response.url).origin
  if (origin !== site) console.log(`${site} 는 ${origin} 로 넘어간다`)
  return origin
}

/** Wait for the page's fonts to stop loading, bounded so a hung server cannot hold the run. */
async function settle(page: Page): Promise<void> {
  const deadline = Date.now() + SETTLE_MS
  await page
    .waitForLoadState("networkidle", { timeout: SETTLE_MS })
    .catch(() => {})
  // A face is only requested once text that needs it is laid out, and a
  // request can start while an earlier one is finishing, so look again until
  // nothing is loading.
  for (let round = 0; round < 4 && Date.now() < deadline; round++) {
    const loading = await page.evaluate(
      async (ms) => {
        await Promise.race([
          document.fonts.ready,
          new Promise((done) => setTimeout(done, ms)),
        ])
        return Array.from(document.fonts).some((f) => f.status === "loading")
      },
      Math.max(1000, deadline - Date.now())
    )
    if (!loading) break
  }
}

const readFaces = (page: Page): Promise<Array<FaceReading>> =>
  page.evaluate(() =>
    Array.from(document.fonts, (f) => ({ family: f.family, status: f.status }))
  )

const readStacks = (page: Page): Promise<Array<string>> =>
  page.evaluate(() => [
    ...new Set(
      Array.from(
        document.querySelectorAll("*"),
        (el) => getComputedStyle(el).fontFamily
      )
    ),
  ])

/**
 * One cold browser context, one preview, both themes. Returns a reading for
 * each theme; the dark one holds only what the switch added, so a failure from
 * the first load is not blamed on the dark theme as well. The font stacks are
 * the exception: each reading holds all the ones on the page at that time.
 */
async function observe(
  browser: Browser,
  siteOrigin: string,
  slug: string,
  width: number
): Promise<Array<PageReading>> {
  // A fresh context each time: nothing cached, so a retry fetches again.
  const context = await browser.newContext({
    viewport: { width, height: VIEWPORT_HEIGHT },
  })
  try {
    const page = await context.newPage()
    const records = new Map<object, RequestReading>()
    const sheets: Array<SheetReading> = []
    const reading: Array<Promise<void>> = []

    page.on("request", (req) => {
      if (!req.url().startsWith("http")) return
      records.set(req, {
        url: req.url(),
        resourceType: req.resourceType(),
        status: null,
        error: null,
      })
    })
    page.on("response", (res) => {
      const record = records.get(res.request())
      if (!record) return
      record.status = res.status()
      if (
        record.resourceType === "stylesheet" &&
        new URL(record.url).origin !== siteOrigin &&
        res.status() < 400
      ) {
        // The families the sheet declares come from the text the server sent,
        // not from `cssRules`, which a cross-origin sheet refuses to show.
        reading.push(
          res
            .text()
            .then((css) => {
              sheets.push({ url: record.url, families: fontFamiliesOfCss(css) })
            })
            .catch(() => {})
        )
      }
    })
    page.on("requestfailed", (req) => {
      const record = records.get(req)
      if (record) record.error = req.failure()?.errorText ?? "request failed"
    })

    let pageStatus: number | null = null
    let pageError: string | null = null
    try {
      const response = await page.goto(
        `${siteOrigin}/preview/${slug}/preview.html`,
        { waitUntil: "load", timeout: SETTLE_MS }
      )
      pageStatus = response?.status() ?? null
    } catch (error) {
      pageError =
        error instanceof Error ? error.message.split("\n")[0] : "error"
    }

    const readings: Array<PageReading> = []
    let seenRequests = 0
    let seenSheets = 0
    let lightFaces: Array<FaceReading> = []
    for (const theme of ["light", "dark"] as Array<PreviewTheme>) {
      if (pageStatus !== null && pageStatus < 400) {
        if (theme === "dark") {
          // The same switch the contrast sweep makes: the runtime swaps the
          // dark markup in when `data-theme` changes, one microtask later.
          await applyTheme(page, "dark")
        }
        await settle(page)
        // A server that sends the headers and stalls the body would hold the
        // read past the budget; the sheet is then simply not listed.
        await Promise.race([Promise.all(reading), sleep(SETTLE_MS)])
      }
      const opened = pageStatus !== null && pageStatus < 400
      const faces = opened ? await readFaces(page) : []
      const stacks = opened ? await readStacks(page) : []
      const allRequests = [...records.values()]
      readings.push({
        slug,
        width,
        theme,
        pageStatus,
        pageError,
        requests: allRequests.slice(seenRequests),
        // Dark carries the faces that appeared or changed since light.
        faces:
          theme === "light"
            ? faces
            : faces.filter(
                (f, i) =>
                  i >= lightFaces.length || lightFaces[i].status !== f.status
              ),
        stacks,
        sheets: sheets.slice(seenSheets),
      })
      seenRequests = allRequests.length
      seenSheets = sheets.length
      if (theme === "light") lightFaces = faces
    }
    return readings
  } finally {
    await context.close()
  }
}

/** Run `task` over `items`, at most `limit` at a time, keeping the results in order. */
async function pool<T, TResult>(
  items: Array<T>,
  limit: number,
  task: (item: T) => Promise<TResult>
): Promise<Array<TResult>> {
  const results = new Array<TResult>(items.length)
  let next = 0
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const at = next++
        results[at] = await task(items[at])
      }
    })
  )
  return results
}

/** `slug(375, 768), other(375)`: one entry per preview, not one per width. */
function unreadBySlug(unread: Array<{ slug: string; width: number }>): string {
  const widths = new Map<string, Array<number>>()
  for (const t of unread)
    widths.set(t.slug, [...(widths.get(t.slug) ?? []), t.width])
  return [...widths].map(([slug, ws]) => `${slug}(${ws.join(", ")})`).join(", ")
}

async function main(): Promise<number> {
  const parsed = parseFontCheckArgs(process.argv.slice(2))
  if (typeof parsed === "string") {
    console.error(`${parsed}\n${FONT_CHECK_USAGE}`)
    return 2
  }
  const args = parsed
  const root = process.cwd()
  const previewDir = join(root, "public", "preview")

  const all = readPreviewSlugs(previewDir)
  // Said, not hidden. Unlike the contrast sweep this does not stop on them:
  // `pnpm validate:previews` and `pnpm test` already block a preview shipped
  // without its merged file, so here it is a note. The sweep's own notices are
  // written for the sweep, so these are not reused.
  const skipped = [...all.split, ...all.unusable]
  if (skipped.length > 0)
    console.error(
      `참고: 병합된 프리뷰 파일(preview.html)이 없어 건너뛴다: ${skipped.join(", ")}`
    )
  const slugs = args.slugs ?? all.slugs
  const unknown = slugs.filter((s) => !all.slugs.includes(s))
  if (unknown.length > 0) {
    console.error(`알 수 없는 프리뷰: ${unknown.join(", ")}`)
    return 2
  }

  // The base sheet's own fonts are left out of the "nobody asked for it" rule.
  // Its address is read from this checkout, also when the deployed site is the
  // target: a scheduled run checks out main, which is what is deployed, and a
  // deployment a step behind would at worst show those fonts as unused until
  // it catches up.
  const runtimeCss = readFileSync(
    join(previewDir, "_runtime", "tokens.css"),
    "utf8"
  )
  const sharedSheetUrls = externalFontUrls(runtimeCss, "css")

  const local =
    args.site === null ? await serveStatic(join(root, "public")) : null
  let siteOrigin: string
  try {
    siteOrigin = local
      ? `http://127.0.0.1:${local.port}`
      : await originAfterRedirects(args.site as string)
  } catch (error) {
    console.error(
      `${args.site} 에 닿지 못했다: ${error instanceof Error ? error.message : String(error)}`
    )
    return 1
  }
  const { chromium } = await import("playwright")
  const browser = await chromium.launch()

  console.log(
    `${siteOrigin} 의 프리뷰 ${slugs.length}장을 폭 ${args.widths.join(", ")} 로 읽는다 (다시 읽기 최대 ${args.attempts}번)`
  )
  const readings: Array<PageReading> = []
  // A server every preview shares (the base style sheet's font CDN) that holds
  // its answers makes each read cost its full wait and each retry too, which
  // would run past the job's time limit before a failure line is printed. Past
  // the budget no new read starts and no read is repeated, so what was read is
  // still judged and printed.
  const deadline = Date.now() + args.budgetMinutes * 60_000
  const overBudget = () => Date.now() >= deadline
  const unread: Array<{ slug: string; width: number }> = []
  try {
    const tasks = slugs.flatMap((slug) =>
      args.widths.map((width) => ({ slug, width }))
    )
    const done = await pool(tasks, args.workers, async ({ slug, width }) => {
      if (overBudget()) {
        unread.push({ slug, width })
        return []
      }
      const { reading, attempts } = await readUntilClean(
        () => observe(browser, siteOrigin, slug, width),
        (pair) =>
          overBudget() ||
          pair.every((r) => readingProblems(r, siteOrigin).length === 0),
        { attempts: args.attempts, wait: () => sleep(RETRY_WAIT_MS) }
      )
      if (args.verbose || attempts > 1)
        console.log(`  ${slug} @${width} — ${attempts}번째 읽기로 확정`)
      return reading
    })
    for (const pair of done) readings.push(...pair)
  } finally {
    await browser.close()
    await local?.close()
  }

  console.log("\n다른 사이트로 나간 스타일시트와 글꼴 요청(호스트별):")
  for (const line of hostSummary(readings, siteOrigin))
    console.log(
      `  ${line.host}  응답 ${line.answered}건, 실패 ${line.failed}건`
    )

  // Which families were requested is only known from every read, so with reads
  // missing an unused-family finding could be false.
  const problems = judgeFontHealth(readings, {
    siteOrigin,
    expectedSlugs: slugs,
    sharedSheetUrls,
  }).filter((p) => unread.length === 0 || p.kind !== "unused-family")
  if (problems.length === 0 && unread.length === 0) {
    console.log(
      `\n통과 — 프리뷰 ${slugs.length}장, 읽기 ${readings.length}번, 문제 없음`
    )
    return 0
  }
  const lines = problems.map(formatProblem)
  if (unread.length > 0)
    lines.push(
      `시간 한도(${args.budgetMinutes}분)에 닿아 읽지 못한 것 ${unread.length}건: ` +
        `${unreadBySlug(unread)}. ` +
        "쓰이지 않는 글꼴 판정은 이 실행에서 건너뛴다. 위의 실패가 시간을 잡아먹었는지 먼저 본다"
    )
  console.log(`\n실패 ${lines.length}건:`)
  for (const line of lines) {
    console.log(`  ${line}`)
    // A line GitHub shows on the run's summary page, not only in its log.
    if (process.env.GITHUB_ACTIONS === "true")
      console.log(errorAnnotation(line))
  }
  return 1
}

main().then(
  (code) => {
    process.exit(code)
  },
  (error: unknown) => {
    console.error(error)
    process.exit(1)
  }
)
