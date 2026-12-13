// What the font health check (`scripts/check-preview-fonts.ts`) decides from
// what a browser saw, kept apart from the browser so every rule can be tested
// with a handwritten reading instead of a network.
//
// Three signals are read for each page, and none of them can stand in for the
// others:
//
//   - a style sheet or font REQUEST that failed or came back 400 or higher.
//     A style sheet that does not open leaves no trace in `document.fonts`:
//     its faces were never declared.
//   - a face whose status is `error`. A font address that answers 200 with a
//     page that is not a font passes the request check; only the face knows.
//   - a family an external style sheet declares that no width or theme asked
//     for. That is a sheet loaded for nothing, and it is read from the faces'
//     statuses: a face nobody needed stays `unloaded`. A family that a font
//     stack on the page names behind a font that was asked for is not counted:
//     it is a fallback, fetched only when the one ahead cannot draw.
//
// The reason fonts are fetched from other servers at all is ADR 0016.

import { defined } from "./defined"
import { blankCssComments, splitSelectorList } from "./selector-text"

export type PreviewTheme = "light" | "dark"

/** One request the page made, as the browser reported it. */
export interface RequestReading {
  url: string
  /** Playwright's `request.resourceType()`: `stylesheet`, `font`, `image`, … */
  resourceType: string
  /** The status the server answered with; `null` when no answer came. */
  status: number | null
  /** The browser's failure text (`net::ERR_…`) when the request did not finish. */
  error: string | null
}

/** One `FontFace` in `document.fonts`. */
export interface FaceReading {
  family: string
  /** `unloaded`, `loading`, `loaded` or `error`. */
  status: string
}

/** A style sheet from another site and the families its `@font-face`s declare. */
export interface SheetReading {
  url: string
  families: Array<string>
}

/** One preview, at one width, in one theme, after its fonts settled. */
export interface PageReading {
  slug: string
  width: number
  theme: PreviewTheme
  /** The status of the preview document itself; `null` when it never answered. */
  pageStatus: number | null
  pageError: string | null
  requests: Array<RequestReading>
  faces: Array<FaceReading>
  /** The computed `font-family` of the page's elements, each list once. */
  stacks: Array<string>
  sheets: Array<SheetReading>
}

export type ProblemKind =
  | "nothing-read"
  | "no-external-requests"
  | "missing-reading"
  | "not-opened"
  | "request-failed"
  | "http-status"
  | "no-response"
  | "font-error"
  | "font-loading"
  | "unused-family"

export interface FontProblem {
  kind: ProblemKind
  slug: string
  /** The address, or the font family, the problem is about. */
  target: string
  /** The status, the browser's error text, or the sheet that declares the family. */
  detail: string
  /** `"<width> <theme>"` for each place it was seen; empty when it is a whole-run finding. */
  where: Array<string>
}

const FONT_FILE = /\.(?:woff2?|ttf|otf|eot)(?:[?#]|$)/i

/**
 * Whether a request belongs to this check. Style sheets and fonts always do. A
 * `<link rel="prefetch">` for a font reports as `other`, and ADR 0016 counts
 * those loads too, so a font-looking file name is enough.
 */
export function isFontLoad(resourceType: string, url: string): boolean {
  if (resourceType === "stylesheet" || resourceType === "font") return true
  return resourceType === "other" && FONT_FILE.test(url)
}

/**
 * CSS compares family names without case or quotes, and reads the words of an
 * unquoted name as joined by one space however much white space was written.
 * Collapsing runs of white space on both sides of the comparison is harmless:
 * two names that differ only in it are the same family to a reader.
 */
function normalizeFamily(name: string): string {
  return name
    .trim()
    .replace(/^["']|["']$/g, "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase()
}

/**
 * The family of every `@font-face` in a style sheet's text, in order, once each.
 * Found wherever the rule sits (inside `@media` too), `@FONT-FACE` included.
 * An unquoted name is returned as CSS reads it, its words joined by one space
 * (line breaks, runs of space and comments between them included); a quoted
 * name keeps the text as written, `/*` inside the quotes included.
 *
 * Read by pattern, not by a CSS parser, so four spellings are outside it and
 * a family written that way is simply not listed: a CSS escape in the name
 * (`\\30 `), a `}` inside the block before `font-family` (a `data:` URI in an
 * earlier descriptor; Google Fonts and the font CDNs here write `font-family`
 * first), a quoted name holding `;` or `}`, and a family list with commas, which
 * `@font-face` does not allow.
 * A family not listed cannot be reported unused, so each of these errs towards
 * silence, never towards a false failure.
 */
export function fontFamiliesOfCss(css: string): Array<string> {
  // A comment between the words of an unquoted name is white space to CSS; the
  // same characters inside quotes are part of the name and stay.
  const text = blankCssComments(css)
  const found: Array<string> = []
  const seen = new Set<string>()
  for (const block of text.matchAll(/@font-face\s*\{([^}]*)\}/gi)) {
    const family = /font-family\s*:\s*([^;}]+)/i.exec(
      defined(block[1], "the body of an @font-face block")
    )
    if (!family) continue
    const written = defined(family[1], "a font-family value").trim()
    const unquoted = !/^["']/.test(written)
    // A quoted name holding `;` or `}` is cut short by the pattern above, and
    // the cut name is not the one `document.fonts` reports.
    if (
      !unquoted &&
      !(written.length > 1 && written.endsWith(written.charAt(0)))
    )
      continue
    const stripped = written.replace(/^["']|["']$/g, "")
    // Only an unquoted name is read as words joined by one space.
    const name = unquoted ? stripped.replace(/\s+/g, " ") : stripped
    const key = normalizeFamily(name)
    // A comma list or a CSS escape is a spelling this reading cannot turn into
    // the name `document.fonts` reports; listing it would claim a family unused
    // that is in use under its real name.
    if (key === "" || /[,\\]/.test(name) || seen.has(key)) continue
    seen.add(key)
    found.push(name)
  }
  return found
}

function originOf(url: string): string | null {
  try {
    const parsed = new URL(url)
    return parsed.protocol === "http:" || parsed.protocol === "https:"
      ? parsed.origin
      : null
  } catch {
    return null
  }
}

/**
 * The families a font stack names behind one the page asked for. A system font
 * ahead does not count: it has no face, so it is never among the asked-for.
 */
function fallbacksOf(
  readings: ReadonlyArray<PageReading>,
  requested: ReadonlySet<string>
): Set<string> {
  const behind = new Set<string>()
  for (const r of readings)
    for (const stack of r.stacks) {
      // A font stack is cut at the same commas a selector list is: those
      // outside quotes.
      let covered = false
      for (const family of splitSelectorList(stack).map(normalizeFamily)) {
        if (covered) behind.add(family)
        else covered = requested.has(family)
      }
    }
  return behind
}

/**
 * The faces of `after` that `before` does not account for. Matched by family and
 * status, not by position: markup that brings or takes a `@font-face` moves
 * every face behind it in `document.fonts`.
 */
export function facesAddedSince(
  before: ReadonlyArray<FaceReading>,
  after: ReadonlyArray<FaceReading>
): Array<FaceReading> {
  const key = (f: FaceReading) => `${f.status}\n${f.family}`
  const left = new Map<string, number>()
  for (const f of before) left.set(key(f), (left.get(key(f)) ?? 0) + 1)
  return after.filter((f) => {
    const count = left.get(key(f)) ?? 0
    left.set(key(f), count - 1)
    return count <= 0
  })
}

/** Whether a request went to a site other than the one serving the previews. */
function isOtherSite(url: string, siteOrigin: string): boolean {
  const origin = originOf(url)
  return origin !== null && origin !== siteOrigin
}

const place = (r: PageReading) => `${r.width} ${r.theme}`

/** What one reading shows wrong by itself, before the run's other readings are weighed. */
export function readingProblems(
  r: PageReading,
  siteOrigin: string
): Array<FontProblem> {
  const found: Array<FontProblem> = []
  const add = (kind: ProblemKind, target: string, detail: string) =>
    found.push({ kind, slug: r.slug, target, detail, where: [place(r)] })

  if (r.pageStatus === null || r.pageStatus >= 400) {
    add(
      "not-opened",
      `${siteOrigin}/preview/${r.slug}/preview.html`,
      r.pageStatus === null
        ? (r.pageError ?? "응답 없음")
        : String(r.pageStatus)
    )
  }
  for (const request of r.requests) {
    if (!isFontLoad(request.resourceType, request.url)) continue
    if (request.error !== null) {
      // A 404 the browser refuses to use (a style sheet that is not CSS) is
      // reported as a blocked request; the status says which it really was.
      add(
        "request-failed",
        request.url,
        request.status === null
          ? request.error
          : `${request.error}, 서버 상태 ${request.status}`
      )
    } else if (request.status === null) {
      add("no-response", request.url, "pending")
    } else if (request.status >= 400) {
      add("http-status", request.url, String(request.status))
    }
  }
  for (const face of r.faces) {
    if (face.status === "error")
      add("font-error", face.family, "face status error")
    // Still loading after the page was given time to settle: the server never
    // answered, which neither a failure event nor a status code reports.
    else if (face.status === "loading")
      add("font-loading", face.family, "face status loading")
  }
  return found
}

export interface JudgeOptions {
  /** The origin the previews are served from; requests to it are not "external". */
  siteOrigin: string
  /** The previews the run was meant to read. */
  expectedSlugs: ReadonlyArray<string>
  /**
   * Style sheets the shared base sheet loads for every preview. Their families
   * are the base's, so a preview not using them is not its fault.
   */
  sharedSheetUrls: ReadonlyArray<string>
}

/**
 * Every problem a run's readings show. An empty list is a pass, and only a run
 * that read something can pass: nothing read, or nothing fetched from another
 * site, is a failure, because a check that saw nothing proves nothing.
 */
export function judgeFontHealth(
  readings: ReadonlyArray<PageReading>,
  opts: JudgeOptions
): Array<FontProblem> {
  if (readings.length === 0) {
    return [
      {
        kind: "nothing-read",
        slug: "(run)",
        target: "-",
        detail: "no preview was opened",
        where: [],
      },
    ]
  }

  const problems: Array<FontProblem> = []
  const bySlug = new Map<string, Array<PageReading>>()
  for (const r of readings) {
    const list = bySlug.get(r.slug) ?? []
    list.push(r)
    bySlug.set(r.slug, list)
  }

  for (const slug of opts.expectedSlugs) {
    if (!bySlug.has(slug))
      problems.push({
        kind: "missing-reading",
        slug,
        target: `${opts.siteOrigin}/preview/${slug}/preview.html`,
        detail: "nothing was read from this preview",
        where: [],
      })
  }

  // Style sheets and fonts only. A run that fetched one outside image and no
  // font from anywhere has not looked at what this check is for.
  const externalRequests = readings.reduce(
    (sum, r) =>
      sum +
      r.requests.filter(
        (q) =>
          isFontLoad(q.resourceType, q.url) &&
          isOtherSite(q.url, opts.siteOrigin)
      ).length,
    0
  )
  if (externalRequests === 0) {
    problems.push({
      kind: "no-external-requests",
      slug: "(run)",
      target: "-",
      detail: "no request left for another site",
      where: [],
    })
  }

  // The same failure at four widths and two themes is one finding.
  const merged = new Map<string, FontProblem>()
  for (const r of readings) {
    for (const p of readingProblems(r, opts.siteOrigin)) {
      const key = [p.kind, p.slug, p.target, p.detail].join("\n")
      const seen = merged.get(key)
      if (seen) seen.where.push(...p.where)
      else merged.set(key, { ...p })
    }
  }
  for (const p of merged.values()) {
    p.where = [...new Set(p.where)].sort()
    problems.push(p)
  }

  const shared = new Set(opts.sharedSheetUrls)
  for (const [slug, own] of bySlug) {
    // A family counts as asked for once any of its faces left `unloaded` at any
    // width or theme. That is the face's own state, so a font fetched only by a
    // `<link rel="preload">` (yeogi has one) does not count by itself; it is
    // not a family an external style sheet declares today, which is the only
    // thing this rule judges, and a sheet's family kept alive by a preload alone
    // would be reported here and need a decision from the maintainer.
    const requested = new Set<string>()
    for (const r of own)
      for (const face of r.faces)
        if (face.status !== "unloaded")
          requested.add(normalizeFamily(face.family))
    const fallbacks = fallbacksOf(own, requested)

    const reported = new Set<string>()
    for (const r of own) {
      for (const sheet of r.sheets) {
        if (shared.has(sheet.url)) continue
        for (const family of sheet.families) {
          const name = normalizeFamily(family)
          const key = `${sheet.url}\n${name}`
          if (requested.has(name) || fallbacks.has(name) || reported.has(key))
            continue
          reported.add(key)
          problems.push({
            kind: "unused-family",
            slug,
            target: family,
            detail: sheet.url,
            where: [],
          })
        }
      }
    }
  }
  return problems
}

const REASON: Record<ProblemKind, (p: FontProblem) => string> = {
  "nothing-read": () =>
    "프리뷰를 한 장도 읽지 못했다. 아무것도 보지 않은 실행은 통과가 아니다",
  "no-external-requests": () =>
    "다른 사이트로 나간 요청이 한 건도 없다. 외부 글꼴을 보지 않은 실행은 통과가 아니다",
  "missing-reading": () => "이 프리뷰에서 읽은 것이 없다",
  "not-opened": (p) => `프리뷰가 열리지 않았다 (${p.detail})`,
  "request-failed": (p) => `요청이 실패했다 (${p.detail})`,
  "http-status": (p) => `서버가 ${p.detail} 로 답했다`,
  "no-response": () => "시간 안에 응답이 오지 않았다",
  "font-error": () =>
    "글꼴 상태가 error 다. 받은 파일이 글꼴이 아니거나 읽을 수 없다",
  "font-loading": () => "글꼴이 끝내 불러와지지 않았다 (서버가 답하지 않았다)",
  "unused-family": (p) =>
    `외부 스타일시트(${p.detail})가 선언한 글꼴인데 어느 폭과 테마에서도 요청되지 않았고, 요청된 글꼴 뒤의 예비로도 적혀 있지 않다`,
}

/** One line a person can act on: which preview, which address or font, what failed. */
export function formatProblem(p: FontProblem): string {
  const where = p.where.length > 0 ? ` [${p.where.join(", ")}]` : ""
  // A family name comes from a stylesheet on someone else's server and can hold
  // a line break; a new line starting `::` would be read as a workflow command.
  return `${p.slug}  ${p.target}  ${REASON[p.kind](p)}${where}`.replace(
    /[\r\n\u2028\u2029]+/g,
    " "
  )
}

/**
 * The line GitHub shows on the run's summary page. In a workflow command
 * `%` starts an escape, so a literal one (a `%0A` inside an address) is
 * written `%25` to stay what it was.
 */
export function errorAnnotation(line: string): string {
  return `::error title=프리뷰 글꼴::${line.replace(/%/g, "%25")}`
}

export interface HostLine {
  host: string
  /** Requests the server answered below 400. */
  answered: number
  /** Requests that got no answer or an answer of 400 or higher. */
  failed: number
}

/** The stylesheet and font requests to other sites, counted per host. */
export function hostSummary(
  readings: ReadonlyArray<PageReading>,
  siteOrigin: string
): Array<HostLine> {
  const hosts = new Map<string, HostLine>()
  for (const r of readings) {
    for (const q of r.requests) {
      if (!isFontLoad(q.resourceType, q.url) || !isOtherSite(q.url, siteOrigin))
        continue
      const host = new URL(q.url).host
      const line = hosts.get(host) ?? { host, answered: 0, failed: 0 }
      if (q.error === null && q.status !== null && q.status < 400)
        line.answered += 1
      else line.failed += 1
      hosts.set(host, line)
    }
  }
  return [...hosts.values()].sort((a, b) => a.host.localeCompare(b.host))
}

/**
 * Read until a reading comes out clean, up to `attempts` times, and hand back
 * the last one. A failure counts only when it stays through every try, so one
 * slow or dropped request on a busy CDN does not fail the week.
 */
export async function readUntilClean<T>(
  read: () => Promise<T>,
  isClean: (reading: T) => boolean,
  opts: { attempts: number; wait: (attempt: number) => Promise<void> }
): Promise<{ reading: T; attempts: number }> {
  let reading = await read()
  let attempts = 1
  while (!isClean(reading) && attempts < opts.attempts) {
    await opts.wait(attempts)
    reading = await read()
    attempts += 1
  }
  return { reading, attempts }
}
