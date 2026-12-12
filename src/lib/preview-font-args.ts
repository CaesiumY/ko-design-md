// The command line of `scripts/check-preview-fonts.ts`, read apart from the
// script so each way a value can be wrong has a test. The script is run by a
// workflow with a free-text input (`site`) and by people with a comma list, so
// an empty list, a repeated value, two flags that contradict each other and an
// address with a path or a port are all plausible inputs, not hypothetical ones.

export const DEPLOYED_SITE = "https://www.getdesign.kr"
/** The widths the previews are read at: phone, tablet, the detail page's embed, desktop. */
export const DEFAULT_WIDTHS: ReadonlyArray<number> = [375, 768, 976, 1440]

const MIN_WIDTH = 200
const MAX_WIDTH = 4000
const MAX_ATTEMPTS = 10
const MAX_WORKERS = 16
/** Leaves the workflow's 30 minute job limit room for installing and a read in flight. */
const MAX_BUDGET_MINUTES = 20

/** Minutes the run may read for before it stops starting new reads and judges what it has. */
export const DEFAULT_BUDGET_MINUTES = 18

export interface FontCheckArgs {
  /** The origin to open; `null` serves this checkout's `public/` instead. */
  site: string | null
  /** `null` reads every preview. */
  slugs: Array<string> | null
  widths: Array<number>
  attempts: number
  workers: number
  budgetMinutes: number
  verbose: boolean
}

export const FONT_CHECK_USAGE =
  "사용법: check-preview-fonts [--site <주소> | --local] [--slug a,b] [--widths 375,1440] [--attempts N] [--workers N] [--budget 분] [--verbose]"

/**
 * An origin from what a person typed: `https://host`, with a trailing slash
 * allowed, and a port kept only when it is not the scheme's own (`new URL`
 * drops `:443` from `https://`, which is what the browser's request URLs do
 * too, so the two compare equal). Anything with a path, query or credentials is
 * refused, because the check asks for `/preview/<slug>/preview.html` itself.
 */
function bareOriginOf(text: string): string | null {
  // `new URL` turns a backslash into a slash, so `https://a.test\` would pass as
  // a bare origin; nobody means that.
  if (text.includes("\\")) return null
  let url: URL
  try {
    url = new URL(text)
  } catch {
    return null
  }
  const plain =
    (url.protocol === "https:" || url.protocol === "http:") &&
    url.pathname === "/" &&
    url.search === "" &&
    url.hash === "" &&
    url.port !== "0" &&
    url.username === "" &&
    url.password === ""
  return plain ? url.origin : null
}

/**
 * A whole number written in plain digits within `[min, max]`, with no leading
 * zero. `Number()` is not used: it would take `0x3`, `1e0` and `" 3 "` as
 * numbers a person did not mean to type.
 */
function wholeNumber(text: string, min: number, max: number): number | null {
  if (!/^[1-9][0-9]*$/.test(text)) return null
  const n = Number(text)
  return n >= min && n <= max ? n : null
}

/** Whole numbers separated by commas, each once, in the order given; `null` if any is not. */
function wholeNumberList(
  text: string,
  min: number,
  max: number
): Array<number> | null {
  const numbers = text.split(",").map((part) => wholeNumber(part, min, max))
  return numbers.every((n) => n !== null) ? [...new Set(numbers)] : null
}

/** The parsed arguments, or a message saying what to change. */
export function parseFontCheckArgs(
  argv: ReadonlyArray<string>
): FontCheckArgs | string {
  const args: FontCheckArgs = {
    site: DEPLOYED_SITE,
    slugs: null,
    widths: [...DEFAULT_WIDTHS],
    attempts: 3,
    workers: 4,
    budgetMinutes: DEFAULT_BUDGET_MINUTES,
    verbose: false,
  }
  let siteGiven = false
  let local = false
  const given = new Set<string>()
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i]
    if (flag === "--local") local = true
    else if (flag === "--verbose") args.verbose = true
    else if (
      flag === "--site" ||
      flag === "--slug" ||
      flag === "--widths" ||
      flag === "--attempts" ||
      flag === "--workers" ||
      flag === "--budget"
    ) {
      // `argv[i]` is typed as always present, so the end of the list is told by
      // the index.
      if (i + 1 >= argv.length || argv[i + 1].startsWith("--"))
        return `${flag} 뒤에 값이 필요하다`
      // Given twice, one of the two would silently win.
      if (given.has(flag)) return `${flag} 는 한 번만 쓸 수 있다`
      given.add(flag)
      const value = argv[++i]
      if (flag === "--site") {
        const origin = bareOriginOf(value)
        if (origin === null)
          return `--site 는 ${DEPLOYED_SITE} 처럼 경로 없는 주소여야 한다: ${value}`
        args.site = origin
        siteGiven = true
      } else if (flag === "--slug") {
        const slugs = [
          ...new Set(
            value
              .split(",")
              // A preview name has no space in it, so trimming loses nothing.
              .map((s) => s.trim())
              .filter((s) => s !== "")
          ),
        ]
        if (slugs.length === 0) return "--slug 에 프리뷰 이름이 하나도 없다"
        args.slugs = slugs
      } else if (flag === "--widths") {
        const widths = wholeNumberList(value, MIN_WIDTH, MAX_WIDTH)
        if (widths === null)
          return `--widths 는 ${MIN_WIDTH} 이상 ${MAX_WIDTH} 이하의 정수를 쉼표로 이은 것이어야 한다: ${value}`
        args.widths = widths
      } else {
        const max =
          flag === "--attempts"
            ? MAX_ATTEMPTS
            : flag === "--workers"
              ? MAX_WORKERS
              : MAX_BUDGET_MINUTES
        const number = wholeNumber(value, 1, max)
        if (number === null)
          return `${flag} 는 1 이상 ${max} 이하의 정수 하나여야 한다: ${value}`
        if (flag === "--attempts") args.attempts = number
        else if (flag === "--workers") args.workers = number
        else args.budgetMinutes = number
      }
    } else return `알 수 없는 인자: ${flag}`
  }
  if (local && siteGiven)
    return "--local 과 --site 는 함께 쓸 수 없다. 이 저장소의 파일을 열지, 배포된 사이트를 열지 하나만 고른다"
  if (local) args.site = null
  return args
}
