// A built site of its own for one test, wired to its own fake Upstash. View
// counts are shared state: on the common server (playwright.config.ts), tests
// running in parallel would open the same entries and break the store for each
// other, and what a server remembers between requests would leak across tests.
import { spawn } from "node:child_process"
import { createServer } from "node:net"
import { fileURLToPath } from "node:url"
import { test as base, expect } from "../fixtures"
import { startFakeUpstash } from "./fake-upstash"
import type { AddressInfo } from "node:net"
import type { FakeUpstash } from "./fake-upstash"

/** The Redis hash the site keeps its counts in. */
export const VIEWS = "views"

const HOST = "127.0.0.1"
const SERVER_ENTRY = fileURLToPath(
  new URL("../../.output/server/index.mjs", import.meta.url)
)

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer()
    server.once("error", reject)
    server.listen(0, HOST, () => {
      const { port } = server.address() as AddressInfo
      server.close(() => resolve(port))
    })
  })
}

async function startSite(store: FakeUpstash) {
  const url = `http://${HOST}:${await freePort()}`
  const child = spawn(process.execPath, [SERVER_ENTRY], {
    env: {
      ...process.env,
      NITRO_HOST: HOST,
      NITRO_PORT: new URL(url).port,
      KV_REST_API_URL: store.url,
      KV_REST_API_TOKEN: store.token,
    },
    stdio: ["ignore", "ignore", "pipe"],
    windowsHide: true,
  })
  let errors = ""
  child.stderr.on("data", (chunk) => (errors += String(chunk)))
  await expect
    .poll(
      async () => {
        if (child.exitCode !== null) {
          throw new Error(`the site server exited: ${errors}`)
        }
        // Not the home: it would read the store, and the site would remember
        // that answer for the test's first visit.
        return fetch(`${url}/privacy`).then(
          (response) => response.status,
          () => null
        )
      },
      { timeout: 20_000 }
    )
    .toBe(200)
  return { url, stop: () => child.kill() }
}

/** `test` on a site whose view counts live in `store`; `/` opens that site. */
export const test = base.extend<{ store: FakeUpstash }>({
  // eslint-disable-next-line no-empty-pattern -- Playwright requires a destructured first argument.
  store: async ({}, use) => {
    const store = await startFakeUpstash()
    await use(store)
    await store.close()
  },
  baseURL: async ({ store }, use) => {
    const site = await startSite(store)
    await use(site.url)
    site.stop()
  },
})

export { expect }
