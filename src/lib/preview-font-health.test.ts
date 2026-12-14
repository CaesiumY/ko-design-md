import { describe, expect, it } from "vitest"
import { defined } from "./defined"
import {
  errorAnnotation,
  facesAddedSince,
  fontFamiliesOfCss,
  formatProblem,
  hostSummary,
  isFontLoad,
  judgeFontHealth,
  readUntilClean,
  readingProblems,
} from "./preview-font-health"
import type { PageReading, RequestReading } from "./preview-font-health"

const SITE = "https://www.getdesign.kr"

const ok = (url: string, resourceType: string): RequestReading => ({
  url,
  resourceType,
  status: 200,
  error: null,
})

/** A preview that opens, loads one external sheet, and its one face. */
function reading(over: Partial<PageReading> = {}): PageReading {
  return {
    slug: "toss",
    width: 375,
    theme: "light",
    pageStatus: 200,
    pageError: null,
    requests: [
      ok(`${SITE}/preview/toss/preview.html`, "document"),
      ok("https://static.toss.im/tps/main.css", "stylesheet"),
      ok("https://static.toss.im/fonts/a.woff2", "font"),
    ],
    faces: [{ family: "Toss Product Sans", status: "loaded" }],
    stacks: [],
    sheets: [
      {
        url: "https://static.toss.im/tps/main.css",
        families: ["Toss Product Sans"],
      },
    ],
    ...over,
  }
}

const opts = (over: Partial<Parameters<typeof judgeFontHealth>[1]> = {}) => ({
  siteOrigin: SITE,
  expectedSlugs: ["toss"],
  sharedSheetUrls: [] as Array<string>,
  ...over,
})

describe("fontFamiliesOfCss", () => {
  it("reads the family of every @font-face, quotes and comments aside", () => {
    const css = `
      /* korean */
      @font-face { font-family: 'Noto Sans KR'; src: url(a.woff2); }
      /* latin */
      @font-face {
        font-family: "Roboto";
        src: url(b.woff2);
      }
      @font-face { font-family: Roboto; src: url(c.woff2); }
    `
    expect(fontFamiliesOfCss(css)).toEqual(["Noto Sans KR", "Roboto"])
  })

  it("ignores a font-family that is not inside an @font-face", () => {
    expect(fontFamiliesOfCss("body { font-family: Inter; }")).toEqual([])
  })

  it("finds the rule in any letter case and inside @media", () => {
    const css =
      "@FONT-FACE{font-family:A;src:url(a)} @media (min-width:1px){@font-face{font-family:'B';src:url(b)}}"
    expect(fontFamiliesOfCss(css)).toEqual(["A", "B"])
  })

  it("reads an empty sheet and an empty declaration as no family", () => {
    expect(fontFamiliesOfCss("")).toEqual([])
    expect(
      fontFamiliesOfCss("@font-face { font-family: ; src: url(a) }")
    ).toEqual([])
  })

  it("reads an unquoted name the way CSS does: runs of space, line breaks and comments make one space", () => {
    expect(
      fontFamiliesOfCss(
        "@font-face { font-family: Noto\n   Sans   KR; src: url(a) } @font-face { font-family: Foo/* x */Bar; src: url(b) }"
      )
    ).toEqual(["Noto Sans KR", "Foo Bar"])
  })

  it("keeps a comment-looking text inside a quoted name, as the browser reports it", () => {
    expect(
      fontFamiliesOfCss(
        "@font-face { font-family: 'Foo /* x */ Bar'; src: url(a) }"
      )
    ).toEqual(["Foo /* x */ Bar"])
  })

  it("leaves out a quoted name that a semicolon or brace cuts short", () => {
    expect(
      fontFamiliesOfCss(
        "@font-face { font-family: 'A;B'; src: url(a) } @font-face { font-family: 'C}D'; src: url(b) } @font-face { font-family: 'E'; src: url(c) }"
      )
    ).toEqual(["E"])
  })

  it("is not confused by a brace or a rule inside a comment, or an unclosed comment", () => {
    expect(
      fontFamiliesOfCss(
        "/* } ; @font-face { font-family: Ghost; src: url(g) } */ @font-face { font-family: Real; src: url(r) } /* never closed @font-face { font-family: Late; src: url(l) }"
      )
    ).toEqual(["Real"])
  })

  it("keeps the text of a quoted name as it was written", () => {
    expect(
      fontFamiliesOfCss("@font-face { font-family: 'Noto  Sans'; src: url(a) }")
    ).toEqual(["Noto  Sans"])
  })

  it("leaves out a name it cannot turn into the one the browser reports", () => {
    // A comma list is invalid in @font-face; a CSS escape would never equal
    // the unescaped name in document.fonts. Listing either would make a used
    // family look unused.
    expect(
      fontFamiliesOfCss(
        "@font-face { font-family: Foo, Bar; src: url(a) } @font-face { font-family: 'A\\30 '; src: url(b) }"
      )
    ).toEqual([])
  })
})

describe("isFontLoad", () => {
  it("counts style sheets and fonts, and a prefetched file named like a font", () => {
    expect(isFontLoad("stylesheet", "https://a.test/x.css")).toBe(true)
    expect(isFontLoad("font", "https://a.test/x")).toBe(true)
    expect(isFontLoad("other", "https://a.test/x.woff2?v=1")).toBe(true)
  })

  it("leaves images and scripts to other checks", () => {
    expect(isFontLoad("image", "https://a.test/x.png")).toBe(false)
    expect(isFontLoad("script", "https://a.test/x.js")).toBe(false)
    expect(isFontLoad("document", "https://a.test/")).toBe(false)
  })
})

describe("readingProblems", () => {
  it("passes a preview whose sheet and font both loaded", () => {
    expect(readingProblems(reading(), SITE)).toEqual([])
  })

  it("flags a style sheet at an address that does not exist (404)", () => {
    const r = reading({
      requests: [
        ok(`${SITE}/preview/toss/preview.html`, "document"),
        {
          url: "https://static.toss.im/tps/gone.css",
          resourceType: "stylesheet",
          status: 404,
          error: null,
        },
      ],
      faces: [],
      sheets: [],
    })
    const [problem, ...rest] = readingProblems(r, SITE)
    expect(rest).toEqual([])
    expect(problem).toMatchObject({
      kind: "http-status",
      slug: "toss",
      target: "https://static.toss.im/tps/gone.css",
      detail: "404",
    })
  })

  it("flags a style sheet the browser could not reach at all", () => {
    const r = reading({
      requests: [
        ok(`${SITE}/preview/toss/preview.html`, "document"),
        {
          url: "https://gone.invalid/a.css",
          resourceType: "stylesheet",
          status: null,
          error: "net::ERR_NAME_NOT_RESOLVED",
        },
      ],
      faces: [],
      sheets: [],
    })
    expect(readingProblems(r, SITE)).toMatchObject([
      {
        kind: "request-failed",
        target: "https://gone.invalid/a.css",
        detail: "net::ERR_NAME_NOT_RESOLVED",
      },
    ])
  })

  it("says the server's status when the browser refused what it sent", () => {
    const r = reading({
      requests: [
        ok(`${SITE}/preview/toss/preview.html`, "document"),
        {
          url: "https://static.toss.im/tps/gone.css",
          resourceType: "stylesheet",
          status: 404,
          error: "net::ERR_BLOCKED_BY_ORB",
        },
      ],
    })
    expect(readingProblems(r, SITE)[0]?.detail).toBe(
      "net::ERR_BLOCKED_BY_ORB, 서버 상태 404"
    )
  })

  it("flags a font file that does not exist", () => {
    const r = reading({
      requests: [
        ok(`${SITE}/preview/toss/preview.html`, "document"),
        {
          url: "https://static.toss.im/fonts/gone.woff2",
          resourceType: "font",
          status: 404,
          error: null,
        },
      ],
    })
    expect(readingProblems(r, SITE)).toMatchObject([
      {
        kind: "http-status",
        target: "https://static.toss.im/fonts/gone.woff2",
        detail: "404",
      },
    ])
  })

  it("flags a file that is not a font even when the request succeeded", () => {
    // 200 for the request, `error` for the face: the only trace is in the face.
    const r = reading({
      faces: [{ family: "Toss Product Sans", status: "error" }],
    })
    expect(readingProblems(r, SITE)).toMatchObject([
      { kind: "font-error", slug: "toss", target: "Toss Product Sans" },
    ])
  })

  it("flags a face still loading once the page had time to settle", () => {
    const r = reading({ faces: [{ family: "Slow Sans", status: "loading" }] })
    expect(readingProblems(r, SITE)).toMatchObject([
      {
        kind: "font-loading",
        target: "Slow Sans",
        detail: "face status loading",
      },
    ])
  })

  it("flags a preview that did not open", () => {
    expect(
      readingProblems(reading({ pageStatus: 404, requests: [] }), SITE)
    ).toMatchObject([{ kind: "not-opened", detail: "404" }])
    expect(
      readingProblems(
        reading({ pageStatus: null, pageError: "net::ERR_CONNECTION_REFUSED" }),
        SITE
      )
    ).toMatchObject([
      { kind: "not-opened", detail: "net::ERR_CONNECTION_REFUSED" },
    ])
  })

  it("does not judge images", () => {
    const r = reading({
      requests: [
        ...reading().requests,
        {
          url: "https://img.test/a.png",
          resourceType: "image",
          status: 404,
          error: null,
        },
      ],
    })
    expect(readingProblems(r, SITE)).toEqual([])
  })
})

describe("a request still unanswered when the reading ends", () => {
  const pending = reading({
    requests: [
      {
        url: "https://static.toss.im/fonts/slow.woff2",
        resourceType: "font",
        status: null,
        error: null,
      },
    ],
  })

  it("is its own finding, not a status the server answered with", () => {
    const [problem] = readingProblems(pending, SITE)
    expect(problem).toMatchObject({ kind: "no-response" })
    const line = formatProblem(defined(problem, "a font problem"))
    expect(line).toContain("응답이 오지 않았다")
    expect(line).not.toMatch(/no answer|답했다/)
  })
})

describe("facesAddedSince", () => {
  const face = (family: string, status: string) => ({ family, status })

  it("keeps a face that loaded after a face ahead of it went away", () => {
    const light = [face("A", "loaded"), face("C", "unloaded")]
    expect(facesAddedSince(light, [face("C", "loaded")])).toEqual([
      face("C", "loaded"),
    ])
  })

  it("drops what was already there, wherever it now sits", () => {
    const light = [face("A", "loaded"), face("B", "error")]
    const dark = [face("B", "error"), face("A", "loaded")]
    expect(facesAddedSince(light, dark)).toEqual([])
  })

  it("counts faces of one family and status one by one", () => {
    const light = [face("A", "loaded")]
    const dark = [face("A", "loaded"), face("A", "loaded")]
    expect(facesAddedSince(light, dark)).toEqual([face("A", "loaded")])
  })
})

describe("judgeFontHealth", () => {
  it("passes when every preview is clean and its sheets are used", () => {
    expect(judgeFontHealth([reading()], opts())).toEqual([])
  })

  it("fails a run that read no preview at all", () => {
    expect(judgeFontHealth([], opts())).toMatchObject([
      { kind: "nothing-read" },
    ])
  })

  it("fails a run that made no request to another site", () => {
    const local = reading({
      requests: [ok(`${SITE}/preview/toss/preview.html`, "document")],
      faces: [],
      sheets: [],
    })
    expect(judgeFontHealth([local], opts())).toMatchObject([
      { kind: "no-external-requests" },
    ])
  })

  it("fails a run whose only outside request is an image", () => {
    const imageOnly = reading({
      requests: [
        ok(`${SITE}/preview/toss/preview.html`, "document"),
        ok("https://img.test/a.png", "image"),
      ],
      faces: [],
      sheets: [],
    })
    expect(judgeFontHealth([imageOnly], opts())).toMatchObject([
      { kind: "no-external-requests" },
    ])
  })

  it("fails an expected preview nothing was read from", () => {
    expect(
      judgeFontHealth([reading()], opts({ expectedSlugs: ["toss", "baemin"] }))
    ).toMatchObject([{ kind: "missing-reading", slug: "baemin" }])
  })

  it("flags a family an external sheet declares and no width or theme requested", () => {
    const r = reading({
      faces: [
        { family: "Toss Product Sans", status: "loaded" },
        { family: "Never Used", status: "unloaded" },
      ],
      sheets: [
        {
          url: "https://static.toss.im/tps/main.css",
          families: ["Toss Product Sans", "Never Used"],
        },
      ],
    })
    expect(judgeFontHealth([r], opts())).toMatchObject([
      {
        kind: "unused-family",
        slug: "toss",
        target: "Never Used",
        detail: "https://static.toss.im/tps/main.css",
      },
    ])
  })

  it("counts a family as used when any width or theme requested it", () => {
    const unused = {
      faces: [{ family: "Dark Only", status: "unloaded" }],
      sheets: [{ url: "https://x.test/a.css", families: ["Dark Only"] }],
    }
    const light = reading({ ...unused })
    const dark = reading({
      theme: "dark",
      faces: [{ family: "Dark Only", status: "loaded" }],
      sheets: unused.sheets,
    })
    expect(judgeFontHealth([light, dark], opts())).toEqual([])
  })

  it("counts a family as used when only one of its unicode-range faces loaded", () => {
    const r = reading({
      faces: [
        { family: "Noto Sans KR", status: "unloaded" },
        { family: "Noto Sans KR", status: "loaded" },
        { family: "Noto Sans KR", status: "unloaded" },
      ],
      sheets: [{ url: "https://x.test/a.css", families: ["Noto Sans KR"] }],
    })
    expect(judgeFontHealth([r], opts())).toEqual([])
  })

  it("matches family names the way CSS does, ignoring case and quotes", () => {
    const r = reading({
      faces: [{ family: '"noto sans kr"', status: "loaded" }],
      sheets: [{ url: "https://x.test/a.css", families: ["Noto Sans KR"] }],
    })
    expect(judgeFontHealth([r], opts())).toEqual([])
  })

  it("matches a family across a different run of white space, as CSS does", () => {
    const r = reading({
      faces: [{ family: "Noto Sans KR", status: "loaded" }],
      sheets: [
        { url: "https://x.test/a.css", families: ["Noto\n  Sans   KR"] },
      ],
    })
    expect(judgeFontHealth([r], opts())).toEqual([])
  })

  it("matches a quoted name with a double space against the name the browser reports", () => {
    const r = reading({
      faces: [{ family: "Noto  Sans", status: "loaded" }],
      sheets: [{ url: "https://x.test/a.css", families: ["Noto  Sans"] }],
    })
    expect(judgeFontHealth([r], opts())).toEqual([])
  })

  it("leaves out the fonts of the shared base style sheet", () => {
    const r = reading({
      faces: [{ family: "Pretendard Variable", status: "unloaded" }],
      sheets: [
        {
          url: "https://cdn.test/pretendard.css",
          families: ["Pretendard Variable"],
        },
      ],
    })
    expect(judgeFontHealth([r], opts())).not.toEqual([])
    expect(
      judgeFontHealth(
        [r],
        opts({ sharedSheetUrls: ["https://cdn.test/pretendard.css"] })
      )
    ).toEqual([])
  })

  it("reports one problem for a failure seen at several widths and themes", () => {
    const broken = (width: number, theme: "light" | "dark") =>
      reading({
        width,
        theme,
        requests: [
          ok(`${SITE}/preview/toss/preview.html`, "document"),
          ok("https://static.toss.im/tps/main.css", "stylesheet"),
          {
            url: "https://static.toss.im/fonts/gone.woff2",
            resourceType: "font",
            status: 404,
            error: null,
          },
        ],
      })
    const problems = judgeFontHealth(
      [broken(375, "light"), broken(375, "dark"), broken(1440, "light")],
      opts()
    )
    expect(problems).toHaveLength(1)
    expect(problems[0]?.where).toEqual(["1440 light", "375 dark", "375 light"])
  })
})

describe("a family an external sheet declares as a fallback", () => {
  const sheetUrl = "https://x.test/static.css"
  /** `Base` is drawn by the shared sheet; `Backup` comes from the preview's own sheet. */
  const backup = (stacks: Array<string>, over: Partial<PageReading> = {}) =>
    reading({
      faces: [
        { family: "Base Variable", status: "loaded" },
        { family: "Backup", status: "unloaded" },
      ],
      sheets: [{ url: sheetUrl, families: ["Backup"] }],
      stacks,
      ...over,
    })
  const unused = [{ kind: "unused-family", target: "Backup" }]

  it("passes when a stack names it behind a font the page asked for", () => {
    const r = backup(['"Base Variable", Backup, sans-serif'])
    expect(judgeFontHealth([r], opts())).toEqual([])
  })

  it.each([
    ["a system font stands between", ['"Base Variable", system-ui, Backup']],
    ["it is the second fallback", ['"Base Variable", Other, Backup']],
  ])("passes when %s", (_case, stacks) => {
    expect(judgeFontHealth([backup(stacks)], opts())).toEqual([])
  })

  it("matches the stack's spelling the way CSS matches names", () => {
    const r = backup(["'base variable' , \"BACKUP\", serif"])
    expect(judgeFontHealth([r], opts())).toEqual([])
  })

  it("passes when only the dark reading has that stack", () => {
    const dark = backup(["Base Variable, Backup"], { theme: "dark" })
    expect(judgeFontHealth([backup([]), dark], opts())).toEqual([])
  })

  it.each([
    ["no stack names it", ['"Base Variable", sans-serif']],
    ["it leads its stack", ['Backup, "Base Variable"']],
    ["only a system font is ahead of it", ["system-ui, Arial, Backup"]],
    ["the web font ahead was never asked for", ["Idle Sans, Backup"]],
    ["the comma is inside a quoted name", ['"Base Variable, Backup"']],
  ])("fails when %s", (_case, stacks) => {
    const r = backup(stacks)
    r.faces.push({ family: "Idle Sans", status: "unloaded" })
    expect(judgeFontHealth([r], opts())).toMatchObject(unused)
  })

  it("does not take a stack from another preview", () => {
    const problems = judgeFontHealth(
      [backup([]), backup(["Base Variable, Backup"], { slug: "other" })],
      opts({ expectedSlugs: ["toss", "other"] })
    )
    expect(problems).toMatchObject([{ ...unused[0], slug: "toss" }])
  })
})

describe("formatProblem", () => {
  it("names the preview, the address or font, and what failed", () => {
    const [problem] = readingProblems(
      reading({
        requests: [
          ok(`${SITE}/preview/toss/preview.html`, "document"),
          {
            url: "https://static.toss.im/tps/gone.css",
            resourceType: "stylesheet",
            status: 404,
            error: null,
          },
        ],
        faces: [],
        sheets: [],
      }),
      SITE
    )
    const line = formatProblem(defined(problem, "a font problem"))
    expect(line).toContain("toss")
    expect(line).toContain("https://static.toss.im/tps/gone.css")
    expect(line).toContain("404")
  })
})

describe("a family name from someone else's style sheet in the output", () => {
  const problems = judgeFontHealth(
    [
      reading({
        faces: [],
        sheets: [
          {
            url: "https://x.test/a.css",
            families: ["x\n::stop-commands::tok\r"],
          },
        ],
      }),
    ],
    opts()
  )

  it("stays on one line, so a `::` command cannot start a new one", () => {
    expect(problems).toHaveLength(1)
    const line = formatProblem(defined(problems[0], "a font problem"))
    expect(line).not.toMatch(/[\r\n]/)
    expect(line).toContain("x ::stop-commands::tok")
  })

  it("keeps a literal % from being read as an escape in the annotation", () => {
    expect(errorAnnotation("a 100% %0A b")).toBe(
      "::error title=프리뷰 글꼴::a 100%25 %250A b"
    )
  })
})

describe("hostSummary", () => {
  it("counts answered and unanswered requests per host, other sites only", () => {
    const r = reading({
      requests: [
        ok(`${SITE}/preview/toss/preview.html`, "document"),
        ok("https://static.toss.im/a.css", "stylesheet"),
        ok("https://static.toss.im/b.woff2", "font"),
        {
          url: "https://static.toss.im/c.woff2",
          resourceType: "font",
          status: 404,
          error: null,
        },
        {
          url: "https://gone.invalid/a.css",
          resourceType: "stylesheet",
          status: null,
          error: "net::ERR_NAME_NOT_RESOLVED",
        },
      ],
    })
    expect(hostSummary([r], SITE)).toEqual([
      { host: "gone.invalid", answered: 0, failed: 1 },
      { host: "static.toss.im", answered: 2, failed: 1 },
    ])
  })
})

describe("readUntilClean", () => {
  it("stops at the first clean reading", async () => {
    let calls = 0
    const result = await readUntilClean(
      () => Promise.resolve(++calls),
      (n) => n >= 2,
      { attempts: 5, wait: () => Promise.resolve() }
    )
    expect(result).toEqual({ reading: 2, attempts: 2 })
  })

  it("hands back the last reading when none comes out clean", async () => {
    let calls = 0
    const result = await readUntilClean(
      () => Promise.resolve(++calls),
      () => false,
      { attempts: 3, wait: () => Promise.resolve() }
    )
    expect(result).toEqual({ reading: 3, attempts: 3 })
  })
})
