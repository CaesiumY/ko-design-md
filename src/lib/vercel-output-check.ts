// What the site's Vercel build hands Vercel: `.vercel/output`, read against the
// rules vite.config.ts gives nitro. `pnpm test:http` sees the same rules answered
// by the local Nitro server, which Vercel does not run: there the `routes` of
// `config.json` answer. CLI: scripts/check-vercel-output.ts.
import { existsSync, readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"

/** The rules the output must carry, in the shapes vite.config.ts passes to nitro. */
export interface VercelRules {
  cache: Record<string, { headers: Record<string, string> }>
  redirects: Record<string, { redirect: { to: string; status: number } }>
  regions: ReadonlyArray<string>
}

// The fields of a Build Output API route read here.
interface Route {
  src?: string
  dest?: string
  status?: number
  headers?: Record<string, string>
  continue?: boolean
  handle?: string
  has?: object
  missing?: object
  methods?: object
}

interface Answer {
  status: number | undefined
  /** Keyed by lower-case name. */
  headers: Map<string, string>
}

// `@vercel/routing-utils` adds the anchors, and the CLI's router reads the
// pattern in any letter case and tries the path without its first slash too.
function matches(src: string, path: string): boolean {
  const start = src.startsWith("^") ? "" : "^"
  const end = src.endsWith("$") ? "" : "$"
  const pattern = new RegExp(`${start}${src}${end}`, "i")
  return pattern.test(path) || pattern.test(path.slice(1))
}

/**
 * What `routes` answer a request for `path` with, read as the router in the
 * Vercel CLI (`devRouter`) reads them: in order, the last value of a header or
 * status winning, up to the first match without `continue`. Where the output
 * uses what this does not follow, the check can miss a broken rule or fail one
 * that holds:
 *
 * - `has`, `missing`, `methods`: the route is passed over, since only some
 *   requests get it.
 * - `dest` with `continue` or `check`: the walk ends, since the request goes on
 *   under another path.
 * - A `status` on a cached address: any counts as wrong, even a `200` that would
 *   still serve the file.
 * - `$1` in a header value, and every field `Route` leaves out (`transforms`,
 *   `middlewarePath`, `caseSensitive`, the older names `source` and
 *   `statusCode`): not read.
 */
function answer(routes: ReadonlyArray<Route>, path: string): Answer {
  const headers: Answer["headers"] = new Map()
  let status: number | undefined
  for (const route of routes) {
    if (route.src === undefined) continue
    if (route.has || route.missing || route.methods) continue
    if (!matches(route.src, path)) continue
    for (const [name, value] of Object.entries(route.headers ?? {})) {
      headers.set(name.toLowerCase(), value)
    }
    status = route.status ?? status
    if (route.continue !== true || route.dest !== undefined) break
  }
  return { status, headers }
}

function readJson(path: string): object {
  try {
    // `Object` keeps `null` and bare values readable as "no such field".
    return Object(JSON.parse(readFileSync(path, "utf8"))) as object
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    throw new Error(`${path} 를 읽지 못했습니다: ${reason}`)
  }
}

/** The routes a request meets before Vercel looks for a static file, and the rest. */
function readRoutes(dir: string): {
  before: Array<Route>
  after: Array<Route>
} {
  const file = join(dir, "config.json")
  const { routes } = readJson(file) as { routes?: Array<Route | null> }
  if (!Array.isArray(routes) || !routes.every((route) => route !== null)) {
    throw new Error(`${file} 에 읽을 수 있는 routes 목록이 없습니다`)
  }
  // Every `handle` starts a new phase, and the first one ends the phase that
  // runs before the file lookup.
  const lookup = routes.findIndex((route) => route.handle !== undefined)
  if (routes[lookup]?.handle !== "filesystem") {
    throw new Error(
      `${file} 의 routes 에서 정적 파일을 찾는 단계(handle: filesystem)를 찾지 못했습니다`
    )
  }
  return { before: routes.slice(0, lookup), after: routes.slice(lookup + 1) }
}

/**
 * Addresses put in place of a cache rule's `**`, one for each kind of file
 * `public/logos` and `public/preview` hold, at the top or in a folder. All are
 * tried under both rules.
 */
export const CACHE_SAMPLES = [
  "sample.webp",
  "sample.svg",
  "folder/sample.webp",
  "folder/sample.html",
  "folder/sample.css",
  "folder/sample.js",
]

function routeProblems(dir: string, rules: VercelRules): Array<string> {
  const { before, after } = readRoutes(dir)
  const problems: Array<string> = []
  const check = (
    path: string,
    wanted: string,
    holds: (got: Answer) => boolean,
    found: (got: Answer) => string
  ) => {
    const got = answer(before, path)
    if (holds(got)) return
    const reason = holds(answer(after, path))
      ? "그 규칙이 정적 파일을 찾는 단계 뒤에 있습니다"
      : found(got)
    problems.push(`${path}: ${wanted}, ${reason}`)
  }

  for (const [path, { redirect }] of Object.entries(rules.redirects)) {
    check(
      path,
      `${redirect.status} 로 ${redirect.to} 에 보내야 하는데`,
      ({ status, headers }) =>
        status === redirect.status && headers.get("location") === redirect.to,
      ({ status, headers }) =>
        status === undefined
          ? "요청이 닿는 이동 규칙이 없습니다"
          : `${status} 로 ${headers.get("location") ?? "(주소 없음)"} 에 보냅니다`
    )
  }
  for (const [pattern, { headers }] of Object.entries(rules.cache)) {
    for (const file of CACHE_SAMPLES) {
      for (const [name, value] of Object.entries(headers)) {
        const key = name.toLowerCase()
        check(
          pattern.replace("**", file),
          `${name} 이 "${value}" 여야 하는데`,
          (got) => got.status === undefined && got.headers.get(key) === value,
          (got) => {
            if (got.status !== undefined) return `${got.status} 로 답합니다`
            const actual = got.headers.get(key)
            return actual === undefined
              ? "요청이 닿는 헤더 규칙이 없습니다"
              : `"${actual}" 입니다`
          }
        )
      }
    }
  }
  return problems
}

function regionProblems(
  dir: string,
  regions: VercelRules["regions"]
): Array<string> {
  const root = join(dir, "functions")
  const functions = existsSync(root)
    ? readdirSync(root, { recursive: true, encoding: "utf8" })
        .filter((name) => name.endsWith(".func"))
        .sort()
    : []
  if (functions.length === 0) {
    throw new Error(`${root} 에 함수(.func)가 없습니다`)
  }
  const wanted = JSON.stringify(regions)
  return functions.flatMap((name) => {
    const config = readJson(join(root, name, ".vc-config.json")) as {
      regions?: Array<string>
    }
    const actual = config.regions && JSON.stringify(config.regions)
    return actual === wanted
      ? []
      : [
          `functions/${name}: 함수 지역이 ${wanted} 여야 하는데, ` +
            (actual === undefined ? "적혀 있지 않습니다" : `${actual} 입니다`),
        ]
  })
}

/**
 * One line for each rule the build output at `dir` (`.vercel/output`) does not
 * carry. Throws when the output is missing or not in a shape this can read.
 */
export function vercelOutputProblems(
  dir: string,
  rules: VercelRules
): Array<string> {
  return [...routeProblems(dir, rules), ...regionProblems(dir, rules.regions)]
}
