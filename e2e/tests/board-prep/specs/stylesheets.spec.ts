import { createServer } from "node:http"
import { test as base, expect } from "@playwright/test"
import { collectTarget } from "../../../../.claude/skills/design-md/scripts/board-prep/page"
import type { AddressInfo } from "node:net"
import type { Browser } from "@playwright/test"

// Which stylesheets the screen collector keeps, asked of a real browser: what
// a page receives and which rules a script adds are known only there.

const SITE_CSS = `/* site */
.pager a { width: 48px }
.pager a:hover { background: #00508f }
@media (max-width: 768px) { .crumb { background: var(--zone) } }
`
const OTHER_CSS = ".other { height: 31px }\n"
const IMPORTED_CSS = ".imported { gap: 7px }\n"
const INLINE_CSS = ".inline { border-radius: 3px }"
// A legacy page's bytes: 0xB0 0xA1 is 가 in EUC-KR and is not UTF-8.
const LEGACY_CSS = Buffer.concat([
  Buffer.from("/* "),
  Buffer.from([0xb0, 0xa1]),
  Buffer.from(" */ .legacy { width: 9px }"),
])

const link = (href: string) => `<link rel=stylesheet href="${href}">`
const page = (head: string, body = "<p>본문</p>") =>
  `<!doctype html><meta charset=utf-8>${head}<body>${body}`

type Answer = {
  body?: string | Buffer
  type?: string
  status?: number
  to?: string
  /** Lets the browser keep the answer, which it may not otherwise. */
  cached?: boolean
}

// Two origins, so one page can link to a sheet its scripts may not read.
// `asked` holds every address requested, to show nothing is fetched twice.
interface Site {
  origin: string
  other: string
  asked: Array<string>
  answers: Record<string, Answer | "hang">
}

const test = base.extend<{ site: Site }>({
  // eslint-disable-next-line no-empty-pattern -- Playwright reads fixture names off it
  site: async ({}, use) => {
    const asked: Array<string> = []
    const answers: Site["answers"] = {}
    const serve = () =>
      createServer((req, res) => {
        const path = req.url ?? "/"
        asked.push(path)
        const answer = answers[path]
        if (answer === "hang") return
        if (answer?.to !== undefined) {
          res.writeHead(302, { location: answer.to }).end()
          return
        }
        res
          .writeHead(answer?.status ?? (answer ? 200 : 404), {
            "content-type":
              answer?.type ??
              (path.endsWith(".css") ? "text/css" : "text/html"),
            "cache-control": answer?.cached ? "max-age=600" : "no-store",
          })
          .end(answer?.body ?? "")
      })
    const servers = [serve(), serve()]
    for (const s of servers)
      await new Promise<void>((done) => s.listen(0, "127.0.0.1", done))
    const [origin, other] = servers.map(
      (s) => `http://127.0.0.1:${(s.address() as AddressInfo).port}`
    )
    await use({ origin: origin!, other: other!, asked, answers })
    for (const s of servers) {
      s.closeAllConnections()
      s.close()
    }
  },
})

const collect = (
  browser: Browser,
  site: Site,
  cacheDir: string,
  mayKeep = true
) =>
  collectTarget(
    browser,
    { name: "a", url: `${site.origin}/`, width: 375 },
    { userAgent: "test", cacheDir, mayKeep: () => Promise.resolve(mayKeep) }
  )

const texts = (collected: Awaited<ReturnType<typeof collect>>) =>
  collected.sheets.map((s) => s.text)

test("keeps every sheet as received, of either origin, and asks for none again", async ({
  browser,
  site,
}, info) => {
  site.answers["/"] = {
    body: page(
      `${link("/site.css")}${link(`${site.other}/other.css`)}<style>${INLINE_CSS}</style>`
    ),
  }
  site.answers["/site.css"] = { body: `@import "/more.css";\n${SITE_CSS}` }
  site.answers["/more.css"] = { body: IMPORTED_CSS }
  site.answers["/other.css"] = { body: OTHER_CSS }

  const got = await collect(browser, site, info.outputPath("cache"))

  expect(got.record.ok).toBe(true)
  expect(texts(got).sort()).toEqual(
    [
      `@import "/more.css";\n${SITE_CSS}`,
      IMPORTED_CSS,
      OTHER_CSS,
      INLINE_CSS,
    ].sort()
  )
  const rows = got.record.stylesheets ?? []
  expect(rows.map((r) => r.url).sort()).toEqual(
    [
      `${site.origin}/`,
      `${site.origin}/more.css`,
      `${site.origin}/site.css`,
      `${site.other}/other.css`,
    ].sort()
  )
  expect(rows.every((r) => "file" in r)).toBe(true)
  expect(site.asked.filter((p) => p.endsWith(".css")).sort()).toEqual([
    "/more.css",
    "/other.css",
    "/site.css",
  ])
})

test("keeps equal sheets as one file", async ({ browser, site }, info) => {
  site.answers["/"] = { body: page(link("/a.css") + link("/b.css")) }
  site.answers["/a.css"] = site.answers["/b.css"] = { body: SITE_CSS }
  const got = await collect(browser, site, info.outputPath("cache"))
  expect(texts(got)).toEqual([SITE_CSS])
  expect(got.record.stylesheets).toHaveLength(2)
})

test("keeps the rules a script added, which no text of the page holds", async ({
  browser,
  site,
}, info) => {
  site.answers["/"] = {
    body: page(
      "<style id=empty></style><style id=both>.typed { width: 5px }</style>",
      `<p>본문</p><script>
        document.querySelector("#empty").sheet.insertRule(".made:hover { width: 11px }")
        document.querySelector("#both").sheet.insertRule(".added { width: 13px }")
        const own = new CSSStyleSheet()
        own.replaceSync(".adopted { width: 17px }")
        document.adoptedStyleSheets = [own]
      </script>`
    ),
  }
  const all = texts(await collect(browser, site, info.outputPath("cache")))
  for (const width of ["5px", "11px", "13px", "17px"])
    expect(all.join("\n")).toContain(`width: ${width}`)
  // The typed rule stands once as the page's text and once among the rules of
  // the sheet the script changed; the untouched sheets add nothing.
  expect(all).toHaveLength(4)
})

test("names the address and the reason of a sheet it could not read", async ({
  browser,
  site,
}, info) => {
  site.answers["/"] = {
    body: page(
      `${link("/gone.css")}${link("/page.css")}${link("/moved.css")}${link("http://127.0.0.1:9/closed.css")}<link rel=stylesheet disabled href="/off.css">`,
      // Added after the load event, or the page would wait for it.
      `<p>본문</p><script>addEventListener("load", () => {
        document.head.insertAdjacentHTML("beforeend", '${link("/slow.css")}')
      })</script>`
    ),
  }
  site.answers["/page.css"] = { body: "<h1>오류</h1>", type: "text/html" }
  site.answers["/moved.css"] = { to: "/site.css" }
  site.answers["/site.css"] = { body: SITE_CSS }
  site.answers["/slow.css"] = "hang"

  const got = await collect(browser, site, info.outputPath("cache"))

  expect(got.record.ok).toBe(true)
  expect(texts(got)).toEqual([SITE_CSS])
  const failed = Object.fromEntries(
    (got.record.stylesheets ?? []).flatMap((r) =>
      "error" in r ? [[r.url.replace(site.origin, ""), r.error]] : []
    )
  )
  expect(failed).toEqual({
    "/gone.css": "HTTP 404",
    "/page.css": "answered with text/html",
    "/off.css": "the page did not load it",
    "/slow.css": "the answer did not finish",
    "http://127.0.0.1:9/closed.css": expect.stringContaining("net::ERR_"),
  })
})

test("keeps a sheet that was preloaded, written in its address, or empty", async ({
  browser,
  site,
}, info) => {
  site.answers["/"] = {
    body: page(
      `<link rel=preload as=style href="/site.css">${link("/site.css")}${link("/empty.css")}${link("data:text/css,.data{width:19px}")}`
    ),
  }
  site.answers["/site.css"] = { body: SITE_CSS }
  site.answers["/empty.css"] = { body: "" }
  const got = await collect(browser, site, info.outputPath("cache"))
  expect(texts(got).sort()).toEqual(["", ".data{width:19px}", SITE_CSS].sort())
  expect(site.asked.filter((p) => p === "/site.css")).toHaveLength(1)
})

test("reads a sheet in the encoding it was served in", async ({
  browser,
  site,
}, info) => {
  site.answers["/"] = { body: page(link("/legacy.css")) }
  site.answers["/legacy.css"] = {
    body: LEGACY_CSS,
    type: "text/css; charset=euc-kr",
  }
  const got = await collect(browser, site, info.outputPath("cache"))
  expect(texts(got)).toEqual(["/* 가 */ .legacy { width: 9px }"])
})

test("leaves out the sheets of a frame and of the page a script left", async ({
  browser,
  site,
}, info) => {
  site.answers["/"] = {
    body: page(
      link("/first.css"),
      `<script>location.replace("/next")</script>`
    ),
  }
  site.answers["/first.css"] = { body: ".first { width: 1px }" }
  site.answers["/next"] = {
    body: page(link("/site.css"), `<p>본문</p><iframe src="/frame"></iframe>`),
  }
  site.answers["/site.css"] = { body: SITE_CSS }
  site.answers["/frame"] = { body: page(link("/framed.css")) }
  site.answers["/framed.css"] = { body: ".framed { width: 2px }" }
  const got = await collect(browser, site, info.outputPath("cache"))
  expect(texts(got)).toEqual([SITE_CSS])
})

test("keeps a sheet the browser had from the page a script left", async ({
  browser,
  site,
}, info) => {
  site.answers["/"] = {
    body: page(
      link("/site.css"),
      `<script>addEventListener("load", () => location.replace("/next"))</script>`
    ),
  }
  site.answers["/next"] = { body: page(link("/site.css")) }
  site.answers["/site.css"] = { body: SITE_CSS, cached: true }
  const got = await collect(browser, site, info.outputPath("cache"))
  expect(got.landed).toBe(`${site.origin}/next`)
  expect(texts(got)).toEqual([SITE_CSS])
  expect(site.asked.filter((p) => p === "/site.css")).toHaveLength(1)
})

test("records the media a sheet's element narrows it to", async ({
  browser,
  site,
}, info) => {
  site.answers["/"] = {
    body: page(
      `<link rel=stylesheet media="(max-width: 768px)" href="/moved.css"><link rel=stylesheet media=all href="/other.css"><style media=print>@import "/more.css" (min-width: 9px); ${INLINE_CSS}</style>`
    ),
  }
  site.answers["/moved.css"] = { to: "/site.css" }
  site.answers["/site.css"] = { body: SITE_CSS }
  site.answers["/other.css"] = { body: OTHER_CSS }
  site.answers["/more.css"] = { body: IMPORTED_CSS }
  const got = await collect(browser, site, info.outputPath("cache"))
  const media = (got.record.stylesheets ?? []).map((r) => [
    r.url.replace(site.origin, ""),
    r.media,
  ])
  expect(Object.fromEntries(media)).toEqual({
    "/site.css": "(max-width: 768px)",
    "/other.css": undefined,
    "/more.css": "print and (min-width: 9px)",
    "/": "print",
  })
})

const NOT_KEPT: Record<string, { body: string; mayKeep?: boolean }> = {
  "forbids automated access": {
    body: "<p>자동화된 수단으로 접근하는 것을 금지합니다.</p>",
  },
  "asks for a security program": {
    body: "<p>보안 프로그램을 설치해 주십시오.</p>",
  },
  "ended where robots.txt says no": { body: "<p>본문</p>", mayKeep: false },
  "is blank": { body: "" },
}
for (const [what, { body, mayKeep }] of Object.entries(NOT_KEPT))
  test(`hands over no sheet of a page that ${what}`, async ({
    browser,
    site,
  }, info) => {
    site.answers["/"] = { body: page(link("/site.css"), body) }
    site.answers["/site.css"] = { body: SITE_CSS }
    const got = await collect(
      browser,
      site,
      info.outputPath("cache"),
      mayKeep ?? true
    )
    expect(got.sheets).toEqual([])
    expect(got.record.stylesheets).toBeUndefined()
  })
