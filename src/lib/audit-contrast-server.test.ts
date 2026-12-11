import { createServer } from "node:http"
import { join } from "node:path"
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import { serveStatic } from "../../scripts/audit-contrast-sweep"
import { CHROMIUM_RESTRICTED_PORTS } from "./restricted-ports"
import type { StaticServer } from "../../scripts/audit-contrast-sweep"

// The sweep's static server is the one part of `audit-contrast-sweep.ts` that
// runs without a browser. A request it mishandles takes down a run that has no
// other way to report where it died.

describe("serveStatic", () => {
  let server: StaticServer
  let base: string

  beforeAll(async () => {
    server = await serveStatic(join(process.cwd(), "public"))
    base = `http://127.0.0.1:${server.port}`
  })
  afterAll(async () => {
    await server.close()
  })

  it("serves a real file from public/", async () => {
    const res = await fetch(`${base}/preview/_runtime/tokens.css`)
    expect(res.status).toBe(200)
    expect(res.headers.get("content-type")).toContain("text/css")
  })

  it("answers 400 to a malformed percent escape instead of dying", async () => {
    // `decodeURIComponent` throws URIError here; uncaught in the handler, it
    // ends the whole sweep with no report.
    const res = await fetch(`${base}/logos/100%.png`)
    expect(res.status).toBe(400)
  })

  it("is still serving after the malformed request", async () => {
    const res = await fetch(`${base}/preview/_runtime/tokens.css`)
    expect(res.status).toBe(200)
  })

  it("never serves a file from outside public/, however the path is spelled", async () => {
    // This does not reach the `startsWith(root + sep)` guard: `fetch` normalises
    // a literal `..`, and `path.normalize` strips a leading `..` from an
    // absolute path, so every spelling lands back inside `public/` as a 404.
    for (const path of [
      "/../package.json",
      "/%2e%2e/package.json",
      "/preview/%2e%2e/%2e%2e/package.json",
      "/preview/../../package.json",
    ]) {
      const res = await fetch(`${base}${path}`)
      expect(res.status, path).not.toBe(200)
    }
  })

  it("404s the oracle path until a fixture is loaded", async () => {
    expect((await fetch(`${base}/__oracle/preview.html`)).status).toBe(404)
  })

  it("serves the fixture once one is loaded, without touching disk", async () => {
    server.setOracle("<!doctype html><title>fixture</title>")
    const res = await fetch(`${base}/__oracle/preview.html`)
    expect(res.status).toBe(200)
    expect(await res.text()).toContain("fixture")
    server.setOracle(null)
  })
})

// A real draw lands on a restricted port too rarely to wait for, so the list
// claims the first port drawn and answers truly after that.
describe("serveStatic on a port Chromium refuses", () => {
  it("serves on another port, and lets the refused one go", async () => {
    const asked: Array<number> = []
    const spy = vi
      .spyOn(CHROMIUM_RESTRICTED_PORTS, "has")
      .mockImplementation(
        (port) =>
          asked.push(port) === 1 ||
          Set.prototype.has.call(CHROMIUM_RESTRICTED_PORTS, port)
      )
    const server = await serveStatic(join(process.cwd(), "public")).finally(
      () => spy.mockRestore()
    )
    try {
      const [refused] = asked
      expect(asked.at(-1)).toBe(server.port)
      expect(server.port).not.toBe(refused)

      server.setOracle("<!doctype html><title>second draw</title>")
      const res = await fetch(
        `http://127.0.0.1:${server.port}/__oracle/preview.html`
      )
      expect(await res.text()).toContain("second draw")

      // Free again: something else can listen on it.
      const probe = createServer()
      await new Promise<void>((done, fail) => {
        probe.once("error", fail)
        probe.listen(refused, "127.0.0.1", () => done())
      })
      await new Promise<void>((done) => probe.close(() => done()))
    } finally {
      await server.close()
    }
  })
})
