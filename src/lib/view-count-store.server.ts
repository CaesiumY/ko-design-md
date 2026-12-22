import { Redis } from "@upstash/redis"
import { storeErrorKind } from "./store-error"

// The only site code that knows view counts live in Redis (docs/adr/0026), so
// moving to another store changes this file alone. It exports one write and one
// read. Preview deployments share the production store, so nothing here may
// delete or bulk-change counts.
//
// Both operations answer null when there is no number to show: no connection
// configured, a failure, or no reply in time. They never throw.

// One hash: field = slug, value = total. scripts/carry-over-view-counts.ts adds
// to the same key.
const VIEWS = "views"

const TIMEOUT_MS = 1_000

async function ask<T>(
  command: (redis: Redis) => Promise<T>
): Promise<T | null> {
  const url = process.env.KV_REST_API_URL
  const token = process.env.KV_REST_API_TOKEN
  if (!url || !token) return null
  try {
    return await command(
      new Redis({
        url,
        token,
        // A resent increment could count one view twice, and a retry would
        // outlast the time limit anyway.
        retry: false,
        // A function, not a signal: given a plain signal, the client turns a
        // timeout into a successful empty reply instead of an error.
        signal: () => AbortSignal.timeout(TIMEOUT_MS),
        enableAutoPipelining: false,
      })
    )
  } catch (error) {
    console.warn(
      `[view-counts] no answer from the store: ${storeErrorKind(error)}`
    )
    return null
  }
}

/** Adds one view to an entry and returns its new total. */
export function addView(slug: string): Promise<number | null> {
  return ask((redis) => redis.hincrby(VIEWS, slug, 1))
}

/** Every entry's total by slug. An entry never opened has no key. */
export function readViewCounts(): Promise<Record<string, number> | null> {
  return ask(
    async (redis) => (await redis.hgetall<Record<string, number>>(VIEWS)) ?? {}
  )
}
