// Adds the view counts hits.sh gathered to the site's own store, once per entry:
//
//   pnpm views:carry-over            # shows what would be added, writes nothing
//   pnpm views:carry-over --apply    # adds it
//
// Run by hand, right after the first production deployment that counts in our
// store: from then on production pages ask hits.sh for nothing. Previews of
// branches that still have the badge can add to it. Once an entry is added here,
// what hits.sh counts for it afterwards is not carried over. Never call it from a
// build, a deployment or CI. It needs KV_REST_API_URL and KV_REST_API_TOKEN of the
// store in the shell (it reads no .env file); a run without --apply works without
// both, but then cannot tell what was added before.
//
// Running it again is safe, whatever happened to the last run: each entry's
// addition and the record of it are one atomic step in the store
// (`ADD_ONCE`), and an entry with a record is left alone. hits.sh is read in
// full before the first write; one unreadable reply stops the run with nothing
// written. An entry hits.sh has no page for (404) is named and gets no record.
import { readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import { Redis } from "@upstash/redis"
import { formatViewCount } from "../src/lib/format-view-count"
import { buildDoc } from "../src/lib/site-frontmatter"
import { errorKind } from "../src/lib/error-kind"

// The hash the site counts in (src/lib/view-count-store.server.ts), and the
// record of what this command added to it, by slug.
const VIEWS = "views"
const CARRIED = "views:carried-over"

// The name the badge counted under, whatever host the site has now.
const HITS_NAMESPACE = "www.getdesign.kr"

// The addition comes before the record: Redis does not undo a script's earlier
// commands when a later one fails, and a record without its addition would lose
// the entry's count for good.
const ADD_ONCE = `
local carried = redis.call('HGET', KEYS[2], ARGV[1])
if carried then return {0, carried} end
local total = redis.call('HINCRBY', KEYS[1], ARGV[1], ARGV[2])
redis.call('HSET', KEYS[2], ARGV[1], ARGV[2])
return {1, total}
`

type Counts = Partial<Record<string, number>>

interface CarryOverOptions {
  slugs: ReadonlyArray<string>
  apply: boolean
  /** Null previews without the store. */
  store: { url: string; token: string } | null
  hitsOrigin?: string
  log: (line: string) => void
}

/** One entry's total on hits.sh, or null when it has no page there. */
async function hitsTotal(origin: string, slug: string): Promise<number | null> {
  const response = await fetch(
    `${origin}/api/urns/${HITS_NAMESPACE}/${encodeURIComponent(slug)}`,
    { redirect: "error", signal: AbortSignal.timeout(15_000) }
  )
  if (response.status === 404) return null
  if (!response.ok) throw new Error(`status ${response.status}`)
  const body = (await response.json()) as { total?: unknown } | null
  const total = body?.total
  if (typeof total !== "number" || !Number.isSafeInteger(total) || total < 0) {
    throw new Error(`no usable total in the reply: ${JSON.stringify(total)}`)
  }
  return total
}

function reason(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/** Runs the command and returns whether it did all it was asked to. */
export async function carryOver({
  slugs,
  apply,
  store,
  hitsOrigin = "https://hits.sh",
  log,
}: CarryOverOptions): Promise<boolean> {
  if (apply && store === null) {
    log("KV_REST_API_URL 과 KV_REST_API_TOKEN 이 있어야 더할 수 있습니다.")
    return false
  }

  if (slugs.length === 0) {
    log("더할 항목이 없어 아무것도 쓰지 않았습니다.")
    return false
  }

  const totals = new Map<string, number>()
  let unreadable = 0
  for (const slug of slugs) {
    try {
      const total = await hitsTotal(hitsOrigin, slug)
      if (total === null) log(`${slug}: hits.sh 에 기록 없음, 건너뜀`)
      else totals.set(slug, total)
    } catch (error) {
      unreadable += 1
      log(`${slug}: hits.sh 를 읽지 못함 (${reason(error)})`)
    }
  }
  if (unreadable > 0) {
    log("hits.sh 의 숫자를 다 읽지 못해 아무것도 쓰지 않았습니다.")
    return false
  }
  if (totals.size === 0) {
    log(
      "hits.sh 에 기록이 있는 항목이 하나도 없어 아무것도 쓰지 않았습니다. 숫자를 읽는 주소가 바뀌었는지 확인하세요."
    )
    return false
  }

  try {
    // The client's own retries stay on: a resent ADD_ONCE finds its record.
    const redis =
      store &&
      new Redis({
        ...store,
        signal: () => AbortSignal.timeout(30_000),
        enableAutoPipelining: false,
      })
    const read = async (key: string): Promise<Counts> =>
      (await redis?.hgetall<Record<string, number>>(key)) ?? {}

    const [views, carried] = [await read(VIEWS), await read(CARRIED)]
    if (!redis) log("저장소에 연결하지 않아, 이미 더했는지는 알 수 없습니다.")
    for (const [slug, total] of totals) {
      const before = carried[slug]
      const now = `지금 ${redis ? formatViewCount(views[slug] ?? 0) : "?"}`
      log(
        before === undefined
          ? `${slug}: ${now}, 더할 값 ${formatViewCount(total)}`
          : `${slug}: ${now}, 이미 ${formatViewCount(before)} 을 더함 (hits.sh 는 ${formatViewCount(total)})`
      )
    }
    if (!apply || !redis) {
      log("미리 보기라 아무것도 쓰지 않았습니다. 더하려면 --apply 를 붙입니다.")
      return true
    }

    log("")
    for (const [slug, total] of totals) {
      const [added, value] = await redis.eval<
        [string, number],
        [number, number]
      >(ADD_ONCE, [VIEWS, CARRIED], [slug, total])
      log(
        added === 1
          ? `${slug}: ${formatViewCount(total)} 을 더해 ${formatViewCount(value)}`
          : `${slug}: 이미 ${formatViewCount(value)} 을 더했음`
      )
    }
    log("모두 더했습니다.")
    return true
  } catch (error) {
    log(`저장소에서 멈췄습니다: ${errorKind(error)}`)
    log("다시 돌리면 남은 항목만 더합니다.")
    return false
  }
}

function catalogSlugs(): Array<string> {
  const dir = fileURLToPath(new URL("../services", import.meta.url))
  return readdirSync(dir)
    .filter((file) => file.endsWith(".md"))
    .map(
      (file) =>
        buildDoc(`/services/${file}`, readFileSync(join(dir, file), "utf8"))
          .frontmatter.slug
    )
}

/** The command line: its arguments, the shell and the catalog. */
export async function main(args: ReadonlyArray<string>): Promise<boolean> {
  const unknown = args.filter((arg) => arg !== "--apply")
  if (unknown.length > 0) {
    console.error(`모르는 인자: ${unknown.join(" ")} (쓸 수 있는 것은 --apply)`)
    return false
  }
  const { KV_REST_API_URL: url, KV_REST_API_TOKEN: token } = process.env
  if (!url !== !token) {
    const missing = url ? "KV_REST_API_TOKEN" : "KV_REST_API_URL"
    console.error(`${missing} 이 없습니다. 둘 다 넣거나 둘 다 빼야 합니다.`)
    return false
  }
  return carryOver({
    slugs: catalogSlugs(),
    apply: args.includes("--apply"),
    store: url && token ? { url, token } : null,
    log: console.log,
  })
}

const entry = process.argv[1]
if (entry && import.meta.url === pathToFileURL(entry).href) {
  process.exitCode = (await main(process.argv.slice(2))) ? 0 : 1
}
