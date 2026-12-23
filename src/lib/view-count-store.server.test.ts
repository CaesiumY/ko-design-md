import { inspect } from "node:util"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { startFakeUpstash } from "../../e2e/support/fake-upstash"
import { readViewCounts } from "./view-count-store.server"
import type { FakeUpstash } from "../../e2e/support/fake-upstash"

let store: FakeUpstash
let logged: Array<string>

beforeEach(async () => {
  store = await startFakeUpstash()
  logged = []
  // `inspect`, because Node prints an error with its stack and cause.
  for (const method of ["log", "warn", "error"] as const) {
    vi.spyOn(console, method).mockImplementation((...args) => {
      logged.push(
        args
          .map((arg) => (typeof arg === "string" ? arg : inspect(arg)))
          .join(" ")
      )
    })
  }
})

afterEach(async () => {
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
  await store.close()
})

async function readWith({ url = store.url, token = store.token } = {}) {
  vi.stubEnv("KV_REST_API_URL", url)
  vi.stubEnv("KV_REST_API_TOKEN", token)
  expect(await readViewCounts()).toBeNull()
  return logged.join("\n")
}

describe("a store that gives no answer", () => {
  it.each([
    ["a line break in the token", { token: "AXsecret\ntoken" }, "TypeError"],
    ["a token no header can hold", { token: "비밀AXsecret" }, "TypeError"],
    ["a token the store refuses", { token: "AXsecret" }, "WRONGPASS"],
    ["an address with no scheme", { url: "secret-host.test" }, "UrlError"],
    ["an address nothing can parse", { url: "https://secret-host:x" }, "Error"],
  ])("logs the kind of failure and no secret: %s", async (_name, env, kind) => {
    const log = await readWith(env)
    expect(log).toContain(kind)
    expect(log).not.toMatch(/secret|비밀|Bearer/)
  })

  it("logs a timeout, an HTTP error and a refused connection apart", async () => {
    store.behave("hang")
    expect(await readWith()).toContain("TimeoutError")
    logged = []
    store.behave("error")
    expect(await readWith()).toContain("UpstashError")
    logged = []
    // A store nobody has talked to yet: there is no open connection to reuse.
    const gone = await startFakeUpstash()
    await gone.close()
    expect(await readWith({ url: gone.url })).toContain("ECONNREFUSED")
    expect(logged.join()).not.toContain(new URL(gone.url).host)
  })
})
