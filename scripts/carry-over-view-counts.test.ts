import { createServer } from "node:http"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { startFakeUpstash } from "../e2e/support/fake-upstash"
import { addView, readViewCounts } from "../src/lib/view-count-store.server"
import { carryOver } from "./carry-over-view-counts"
import type { FakeUpstash } from "../e2e/support/fake-upstash"
import type { AddressInfo } from "node:net"

// Real clients and real HTTP on both sides: a fake Upstash for the store, and a
// server answering as hits.sh does (a JSON object with `total`, or a bare 404
// for a page it never counted).

let store: FakeUpstash
let hits: Partial<Record<string, string>>
let hitsOrigin: string
let closeHits: () => void

beforeEach(async () => {
  store = await startFakeUpstash()
  hits = {}
  const server = createServer((request, response) => {
    const slug = request.url?.replace("/api/urns/www.getdesign.kr/", "") ?? ""
    const body = hits[slug]
    response.writeHead(body === undefined ? 404 : 200).end(body)
  })
  await new Promise<void>((resolve) =>
    server.listen(0, "127.0.0.1", () => resolve())
  )
  hitsOrigin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  closeHits = () => server.close()
})

afterEach(async () => {
  vi.unstubAllEnvs()
  closeHits()
  await store.close()
})

const total = (count: number) => JSON.stringify({ total: count, monthly: 1 })

async function run({
  apply = true,
  slugs = ["toss", "krds"],
  connected = true,
} = {}) {
  const lines: Array<string> = []
  const ok = await carryOver({
    slugs,
    apply,
    hitsOrigin,
    store: connected ? { url: store.url, token: store.token } : null,
    log: (line) => lines.push(line),
  })
  return { ok, output: lines.join("\n") }
}

describe("carryOver", () => {
  it("adds hits.sh totals to the counts the site has made since, in the hash the site reads", async () => {
    hits = { toss: total(12_000), krds: total(5_000) }
    vi.stubEnv("KV_REST_API_URL", store.url)
    vi.stubEnv("KV_REST_API_TOKEN", store.token)
    await addView("toss")
    await addView("toss")

    expect((await run()).ok).toBe(true)
    expect(await readViewCounts()).toEqual({ toss: 12_002, krds: 5_000 })
  })

  it("adds nothing on a second run, even if hits.sh has grown", async () => {
    hits = { toss: total(100), krds: total(50) }
    await run()
    hits.toss = total(130)
    const { ok, output } = await run()
    expect(ok).toBe(true)
    expect(output).toMatch(/toss.*이미/)
    expect(store.counts("views")).toEqual({ toss: 100, krds: 50 })
  })

  it("adds each total once when the connection drops after the write", async () => {
    hits = { toss: total(100), krds: total(50) }
    // The plan's two reads come first; the drop hits the first write.
    store.behaveAfter(2, "drop", 1)
    expect((await run()).ok).toBe(true)
    expect(store.counts("views")).toEqual({ toss: 100, krds: 50 })
  })

  it("finishes the rest on a rerun after failing midway", async () => {
    hits = { toss: total(100), krds: total(50) }
    store.behaveAfter(3, "error")
    const failed = await run()
    expect(failed.ok).toBe(false)
    expect(store.counts("views")).toEqual({ toss: 100 })

    store.behave("answer")
    expect((await run()).ok).toBe(true)
    expect(store.counts("views")).toEqual({ toss: 100, krds: 50 })
  })

  it("does not record an entry whose addition failed", async () => {
    hits = { toss: total(100) }
    store.seed("views", { toss: 1.5 })
    expect((await run({ slugs: ["toss"] })).ok).toBe(false)
    store.seed("views", { toss: 1 })
    expect((await run({ slugs: ["toss"] })).ok).toBe(true)
    expect(store.counts("views")).toEqual({ toss: 101 })
  })

  it("shows what it would add and writes nothing without --apply", async () => {
    hits = { toss: total(12_000), krds: total(5_000) }
    store.seed("views", { toss: 3 })
    const { ok, output } = await run({ apply: false })
    expect(ok).toBe(true)
    expect(output).toMatch(/toss.*12,000/)
    expect(output).toMatch(/krds.*5,000/)
    expect(store.counts("views")).toEqual({ toss: 3 })
  })

  it("can preview without a store, but not apply", async () => {
    hits = { toss: total(12_000), krds: total(5_000) }
    const preview = await run({ apply: false, connected: false })
    expect(preview.ok).toBe(true)
    expect(preview.output).toMatch(/toss.*12,000/)
    expect((await run({ connected: false })).ok).toBe(false)
  })

  it("names an entry hits.sh never counted and carries the others", async () => {
    hits = { toss: total(100) }
    const { ok, output } = await run()
    expect(ok).toBe(true)
    expect(output).toMatch(/krds.*기록 없음/)
    expect(store.counts("views")).toEqual({ toss: 100 })

    hits.krds = total(50)
    await run()
    expect(store.counts("views")).toEqual({ toss: 100, krds: 50 })
  })

  it.each([
    ["no total", JSON.stringify({ monthly: 3 })],
    ["a total that is not a count", JSON.stringify({ total: "12" })],
    ["a negative total", JSON.stringify({ total: -1 })],
    ["a fractional total", JSON.stringify({ total: 1.5 })],
    ["null", "null"],
    ["a page instead of JSON", "<!DOCTYPE html>"],
  ])("writes nothing at all when one reply has %s", async (_name, body) => {
    hits = { toss: total(100), krds: body }
    const { ok, output } = await run()
    expect(ok).toBe(false)
    expect(output).toContain("krds")
    expect(store.counts("views")).toEqual({})
  })

  it("fails when hits.sh knows no entry at all, as when its address changed", async () => {
    expect((await run()).ok).toBe(false)
    expect((await run({ slugs: [] })).ok).toBe(false)
  })
})
