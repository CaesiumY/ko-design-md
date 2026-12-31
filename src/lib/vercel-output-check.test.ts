import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { dirname, extname, join } from "node:path"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { CACHE_SAMPLES, vercelOutputProblems } from "./vercel-output-check"

const RULES = {
  cache: { "/logos/**": { headers: { "cache-control": "max-age=60" } } },
  redirects: {
    "/logos/old.png": { redirect: { to: "/logos/old.webp", status: 301 } },
  },
  regions: ["icn1"],
}

const REDIRECT = {
  src: "/logos/old.png",
  status: 301,
  headers: { Location: "/logos/old.webp" },
}
const CACHE = {
  src: "/logos/(.*)",
  headers: { "cache-control": "max-age=60" },
}
const CACHE_ON = { ...CACHE, continue: true }
const FILESYSTEM = { handle: "filesystem" }
const FALLBACK = { src: "/(.*)", dest: "/__server" }

let dir: string
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "vercel-output-"))
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

function writeFunction(name: string, config: object) {
  const folder = join(dir, "functions", name)
  mkdirSync(folder, { recursive: true })
  writeFileSync(join(folder, ".vc-config.json"), JSON.stringify(config))
}

function writeOutput(routes: Array<object>) {
  writeFileSync(join(dir, "config.json"), JSON.stringify({ routes }))
  writeFunction("__server.func", { regions: ["icn1"] })
}

describe("vercelOutputProblems", () => {
  it("names the old address that has no redirect", () => {
    writeOutput([CACHE, FILESYSTEM, FALLBACK])
    expect(vercelOutputProblems(dir, RULES)).toEqual([
      expect.stringMatching(/^\/logos\/old\.png: .*301.*\/logos\/old\.webp/),
    ])
  })

  it("finds nothing wrong when every rule stands before the file lookup", () => {
    writeOutput([REDIRECT, CACHE, FILESYSTEM, FALLBACK])
    expect(vercelOutputProblems(dir, RULES)).toEqual([])
  })

  it("names an address whose cache-control is missing", () => {
    writeOutput([REDIRECT, FILESYSTEM, FALLBACK])
    const problems = vercelOutputProblems(dir, RULES)
    expect(problems).not.toEqual([])
    for (const problem of problems) {
      expect(problem).toMatch(/^\/logos\/.*cache-control.*max-age=60.*없습니다/)
    }
  })

  it("names the value it found where the redirect or the cache-control differs", () => {
    writeOutput([
      { ...REDIRECT, status: 307 },
      { ...CACHE, headers: { "Cache-Control": "max-age=5" } },
      FILESYSTEM,
    ])
    const [redirect, ...cache] = vercelOutputProblems(dir, RULES)
    expect(redirect).toMatch(/^\/logos\/old\.png: .*301.*307/)
    expect(cache.length).toBeGreaterThan(0)
    for (const problem of cache) {
      expect(problem).toMatch(/^\/logos\/.*max-age=60.*max-age=5/)
    }
  })

  it("names the target it found where a redirect leads elsewhere", () => {
    const headers = { Location: "/logos/other.webp" }
    writeOutput([{ ...REDIRECT, headers }, CACHE, FILESYSTEM])
    expect(vercelOutputProblems(dir, RULES)).toEqual([
      expect.stringMatching(/old\.webp.*other\.webp/),
    ])
  })

  it("says so when the rules stand after the file lookup", () => {
    writeOutput([FILESYSTEM, REDIRECT, CACHE])
    const problems = vercelOutputProblems(dir, RULES)
    expect(problems.some((p) => p.startsWith("/logos/old.png: "))).toBe(true)
    expect(problems.some((p) => p.includes("cache-control"))).toBe(true)
    for (const problem of problems) {
      expect(problem).toContain("정적 파일을 찾는 단계 뒤")
    }
  })

  it("fails a redirect that an earlier rule keeps requests from reaching", () => {
    writeOutput([CACHE, REDIRECT, FILESYSTEM])
    expect(vercelOutputProblems(dir, RULES)).toEqual([
      expect.stringMatching(/^\/logos\/old\.png: /),
    ])
  })

  it.each(["/logos", "/logos/old", "/ogos/old.png", "old.png"])(
    "does not take a pattern that covers part of the address for the rule: %s",
    (src) => {
      writeOutput([CACHE_ON, { ...REDIRECT, src }, FILESYSTEM])
      expect(vercelOutputProblems(dir, RULES)).toEqual([
        expect.stringMatching(/^\/logos\/old\.png: /),
      ])
    }
  )

  // Vercel adds `^` and `$` without a group around the pattern, so an
  // alternative before the last is held at its start alone.
  it.each(["/LOGOS/(.*)", "logos/(.*)", "/logos/old|/x"])(
    "sees an earlier rule take the address where Vercel's matching does: %s",
    (src) => {
      writeOutput([{ src, status: 404 }, REDIRECT, CACHE, FILESYSTEM])
      expect(vercelOutputProblems(dir, RULES)).toContainEqual(
        expect.stringMatching(/^\/logos\/old\.png: .*404/)
      )
    }
  )

  it.each([
    { name: "only the top folder", src: "/logos/([^/]*)" },
    { name: "only names without an extension", src: "/logos/([^.]+)" },
    { name: "only one kind of file", src: String.raw`/logos/(.*)\.webp` },
  ])("names an address left out by a cache rule for $name", ({ src }) => {
    writeOutput([REDIRECT, { ...CACHE, src }, FILESYSTEM])
    const problems = vercelOutputProblems(dir, RULES)
    expect(problems).not.toEqual([])
    for (const problem of problems) expect(problem).toContain("cache-control")
  })

  it("matches header names in any letter case on both sides", () => {
    const cache = {
      "/logos/**": { headers: { "Cache-Control": "max-age=60" } },
    }
    writeOutput([REDIRECT, CACHE, FILESYSTEM])
    expect(vercelOutputProblems(dir, { ...RULES, cache })).toEqual([])
    const headers = { "CACHE-CONTROL": "max-age=60" }
    writeOutput([REDIRECT, { ...CACHE, headers }, FILESYSTEM])
    expect(vercelOutputProblems(dir, RULES)).toEqual([])
  })

  it("reads the last of two rules that set the same header", () => {
    const other = { ...CACHE_ON, headers: { "cache-control": "no-store" } }
    writeOutput([REDIRECT, other, CACHE, FILESYSTEM])
    expect(vercelOutputProblems(dir, RULES)).toEqual([])
    writeOutput([REDIRECT, CACHE_ON, other, FILESYSTEM])
    expect(vercelOutputProblems(dir, RULES)).toContainEqual(
      expect.stringContaining("no-store")
    )
  })

  it("fails an address that gets its cache-control on an error or a redirect", () => {
    writeOutput([REDIRECT, { ...CACHE, status: 404 }, FILESYSTEM])
    expect(vercelOutputProblems(dir, RULES)).toContainEqual(
      expect.stringMatching(/cache-control.*404/)
    )
  })

  it("keeps the status of a rule that lets the request go on, until a later one sets it", () => {
    const gone = { src: "/logos/(.*)", status: 404, continue: true }
    writeOutput([gone, REDIRECT, CACHE, FILESYSTEM])
    const problems = vercelOutputProblems(dir, RULES)
    expect(problems).not.toEqual([])
    for (const problem of problems) {
      expect(problem).toMatch(/cache-control.*404/)
    }
  })

  it("does not follow a request that a rule sends on under another path", () => {
    writeOutput([
      { src: "/logos/(.*)", dest: "/other/$1", continue: true },
      REDIRECT,
      CACHE,
      FILESYSTEM,
    ])
    const problems = vercelOutputProblems(dir, RULES)
    expect(problems.some((p) => p.startsWith("/logos/old.png: "))).toBe(true)
    expect(problems.some((p) => p.includes("cache-control"))).toBe(true)
  })

  // The routes nitro 3.0.26122300 writes: patterns as anchored expressions, and
  // the headers first, each letting the request on to the redirects.
  it("accepts patterns written as expressions and headers that go on to the redirects", () => {
    writeOutput([
      {
        src: String.raw`^\/logos(?:\/(?<_0>(?:[\s\S]*[^/])?\/*?))??\/?$`,
        headers: CACHE.headers,
        continue: true,
      },
      { ...REDIRECT, src: String.raw`^\/logos\/old\.png\/?$` },
      FILESYSTEM,
      FALLBACK,
    ])
    expect(vercelOutputProblems(dir, RULES)).toEqual([])
  })

  it.each([
    { has: [{ type: "header", key: "accept" }] },
    { missing: [{ type: "cookie", key: "seen" }] },
    { methods: ["POST"] },
  ])("does not count a rule that only some requests get: %j", (condition) => {
    writeOutput([{ ...REDIRECT, ...condition }, CACHE, FILESYSTEM])
    expect(vercelOutputProblems(dir, RULES)).toEqual([
      expect.stringMatching(/^\/logos\/old\.png: /),
    ])
  })

  it.each([
    { name: "another region", regions: ["iad1"] },
    { name: "one region more", regions: ["icn1", "hnd1"] },
    { name: "no region", regions: undefined },
  ])("names a function set to $name", ({ regions }) => {
    writeOutput([REDIRECT, CACHE, FILESYSTEM])
    writeFunction("api/extra.func", { regions })
    expect(vercelOutputProblems(dir, RULES)).toEqual([
      expect.stringMatching(/extra\.func.*icn1/),
    ])
  })
})

describe("vercelOutputProblems on output it cannot read", () => {
  const good = [REDIRECT, CACHE, FILESYSTEM]

  it("throws without a build output", () => {
    expect(() => vercelOutputProblems(join(dir, "none"), RULES)).toThrow(
      "config.json"
    )
  })

  it.each([
    { name: "broken JSON", text: "{" },
    { name: "null", text: "null" },
    { name: "no routes", text: "{}" },
    { name: "routes that are no list", text: '{"routes":{}}' },
    { name: "an entry that is no route", text: '{"routes":[null]}' },
    { name: "no file lookup", text: '{"routes":[]}' },
    { name: "another phase first", text: '{"routes":[{"handle":"miss"}]}' },
  ])("throws on a config.json with $name", ({ text }) => {
    writeOutput(good)
    writeFileSync(join(dir, "config.json"), text)
    expect(() => vercelOutputProblems(dir, RULES)).toThrow("config.json")
  })

  it("throws on a pattern it cannot compile, naming it", () => {
    writeOutput([{ src: "/(?>a)" }, ...good])
    expect(() => vercelOutputProblems(dir, RULES)).toThrow("/(?>a)")
  })

  it("throws when the output holds no function", () => {
    writeOutput(good)
    rmSync(join(dir, "functions"), { recursive: true })
    expect(() => vercelOutputProblems(dir, RULES)).toThrow("functions")
    mkdirSync(join(dir, "functions"))
    expect(() => vercelOutputProblems(dir, RULES)).toThrow("functions")
  })

  it("throws on a function without its settings file", () => {
    writeOutput(good)
    mkdirSync(join(dir, "functions", "bare.func"))
    expect(() => vercelOutputProblems(dir, RULES)).toThrow("bare.func")
  })
})

describe("CACHE_SAMPLES", () => {
  it.each(["public/logos", "public/preview"])(
    "holds every kind of file in %s, at the top and in a folder",
    (folder) => {
      const kinds = readdirSync(folder, { recursive: true, encoding: "utf8" })
        .filter((file) => extname(file) !== "")
        .map((file) => {
          const place = dirname(file) === "." ? "" : "folder/"
          return `${place}sample${extname(file)}`
        })
      expect(kinds.length).toBeGreaterThan(0)
      expect(CACHE_SAMPLES).toEqual(expect.arrayContaining(kinds))
    }
  )
})
