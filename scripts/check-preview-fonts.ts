// Opens every preview with the network left on and says which external style
// sheets and fonts did not load, and which declared fonts nobody asked for.
//
// Why a script of its own: the contrast job blocks every outside request
// (ADR 0007), and the static check in `license-notice-consistency.test.ts`
// only compares addresses with NOTICE. Nothing else has ever fetched a font
// from a brand's server, so a moved address or a server that began refusing
// other sites (ADR 0016 expects both) would stay invisible until someone saw a
// preview in the wrong typeface. Spec: issue #876. The judging is in
// `src/lib/preview-font-health.ts`; this file only drives the browser.
//
//   pnpm check:preview-fonts                  the deployed site (www.getdesign.kr)
//   pnpm check:preview-fonts --site <origin>  another deployment
//   pnpm check:preview-fonts --local          this checkout's public/, served here
//
// Exit codes: 0 clean, 1 problems found or nothing read, 2 bad arguments.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import { externalFontUrls } from "../src/lib/preview-external-fonts"
import {
  fontFamiliesOfCss,
  formatProblem,
  hostSummary,
  judgeFontHealth,
  readUntilClean,
  readingProblems,
} from "../src/lib/preview-font-health"
import { readPreviewSlugs } from "./audit-contrast-slugs"
import { serveStatic } from "./audit-contrast-sweep"
import type {
  FaceReading,
  PageReading,
  PreviewTheme,
  RequestReading,
  SheetReading,
} from "../src/lib/preview-font-health"
import type { Browser, Page } from "playwright"

const DEPLOYED_SITE = "https://www.getdesign.kr"
const DEFAULT_WIDTHS = [375, 768, 976, 1440]
const VIEWPORT_HEIGHT = 900
/** Reading again waits this long first, so a dropped request is not retried into the same hiccup. */
const RETRY_WAIT_MS = 2000
/** How long one page may take to settle before a still-loading face counts. */
const SETTLE_MS = 20_000

interface Args {
  /** `null` serves this checkout's `public/` instead. */
  site: string | null
  slugs: Array<string> | null
  widths: Array<number>
  attempts: number
  workers: number
  verbose: boolean
}

const USAGE =
  "usage: check-preview-fonts [--site <origin> | --local] [--slug <a,b>] [--widths 375,768] [--attempts N] [--workers N] [--verbose]"

function parseArgs(argv: Array<string>): Args | string {
  const args: Args = {
    site: DEPLOYED_SITE,
    slugs: null,
    widths: DEFAULT_WIDTHS,
    attempts: 3,
    workers: 4,
    verbose: false,
  }
  const value = (i: number): string | undefined => argv[i + 1]
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i]
    if (flag === "--local") args.site = null
    else if (flag === "--verbose") args.verbose = true
    else if (flag === "--site") {
      const v = value(i++)
      if (!v || !/^https?:\/\/[^/\s]+\/?$/.test(v))
        return `--site needs an origin such as ${DEPLOYED_SITE}, got ${v ?? "nothing"}`
      args.site = v.replace(/\/$/, "")
    } else if (flag === "--slug") {
      const v = value(i++)
      if (!v) return "--slug needs a name"
      args.slugs = v.split(",").filter(Boolean)
    } else if (flag === "--widths") {
      const v = value(i++)
      const widths = (v ?? "").split(",").map(Number)
      if (!v || widths.some((w) => !Number.isInteger(w) || w < 200))
        return `--widths needs whole pixel widths such as 375,1440, got ${v ?? "nothing"}`
      args.widths = widths
    } else if (flag === "--attempts" || flag === "--workers") {
      const v = Number(value(i++))
      if (!Number.isInteger(v) || v < 1) return `${flag} needs a whole number`
      if (flag === "--attempts") args.attempts = v
      else args.workers = v
    } else return `unknown argument ${flag}`
  }
  return args
}

const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms))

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

/**
 * One cold browser context, one preview, both themes. Returns a reading for
 * each theme; the dark one holds only what the switch added, so a failure from
 * the first load is not blamed on the dark theme as well.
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
          await page.evaluate(() => {
            document.documentElement.setAttribute("data-theme", "dark")
          })
          await page.evaluate(
            () => new Promise((done) => requestAnimationFrame(done))
          )
        }
        await settle(page)
        await Promise.all(reading)
      }
      const faces =
        pageStatus !== null && pageStatus < 400 ? await readFaces(page) : []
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

async function main(): Promise<number> {
  const parsed = parseArgs(process.argv.slice(2))
  if (typeof parsed === "string") {
    console.error(`${parsed}\n${USAGE}`)
    return 2
  }
  const args = parsed
  const root = process.cwd()
  const previewDir = join(root, "public", "preview")

  const all = readPreviewSlugs(previewDir)
  for (const slug of [...all.split, ...all.unusable])
    console.log(`  (건너뜀) ${slug} — 병합된 프리뷰 파일이 없다`)
  const slugs = args.slugs ?? all.slugs
  const unknown = slugs.filter((s) => !all.slugs.includes(s))
  if (unknown.length > 0) {
    console.error(`unknown preview: ${unknown.join(", ")}`)
    return 2
  }

  // The base sheet's own fonts are left out of the "nobody asked for it" rule.
  const runtimeCss = readFileSync(
    join(previewDir, "_runtime", "tokens.css"),
    "utf8"
  )
  const sharedSheetUrls = externalFontUrls(runtimeCss, "css")

  const local =
    args.site === null ? await serveStatic(join(root, "public")) : null
  const siteOrigin = local
    ? `http://127.0.0.1:${local.port}`
    : (args.site as string)
  const { chromium } = await import("playwright")
  const browser = await chromium.launch()

  console.log(
    `${siteOrigin} 의 프리뷰 ${slugs.length}장을 폭 ${args.widths.join(", ")} 로 읽는다 (다시 읽기 최대 ${args.attempts}번)`
  )
  const readings: Array<PageReading> = []
  try {
    const tasks = slugs.flatMap((slug) =>
      args.widths.map((width) => ({ slug, width }))
    )
    const done = await pool(tasks, args.workers, async ({ slug, width }) => {
      const { reading, attempts } = await readUntilClean(
        () => observe(browser, siteOrigin, slug, width),
        (pair) =>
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

  const problems = judgeFontHealth(readings, {
    siteOrigin,
    expectedSlugs: slugs,
    sharedSheetUrls,
  })
  if (problems.length === 0) {
    console.log(
      `\n통과 — 프리뷰 ${slugs.length}장, 읽기 ${readings.length}번, 문제 없음`
    )
    return 0
  }
  console.log(`\n실패 ${problems.length}건:`)
  for (const problem of problems) {
    const line = formatProblem(problem)
    console.log(`  ${line}`)
    // A line GitHub shows on the run's summary page, not only in its log.
    if (process.env.GITHUB_ACTIONS === "true")
      console.log(`::error title=프리뷰 글꼴::${line}`)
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
