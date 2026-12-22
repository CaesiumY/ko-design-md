import { spawnSync } from "node:child_process"
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { afterAll, beforeEach, describe, expect, it } from "vitest"
import {
  DESIGN_MD_LOGO_CANDIDATES_SCRIPT,
  DESIGN_MD_LOGO_CANDIDATES_TEST_CACHE,
} from "../../../../src/lib/skill-asset-paths"

// The logo candidates command, run as the skill runs it on an entry cache.

const CLI_TIMEOUT = 60_000
const cache = join(process.cwd(), DESIGN_MD_LOGO_CANDIDATES_TEST_CACHE)
const logoDir = join(cache, "board-prep/logo")

const run = (...args: Array<string>) => {
  const r = spawnSync(
    process.execPath,
    ["--import", "tsx", DESIGN_MD_LOGO_CANDIDATES_SCRIPT, ...args],
    { encoding: "utf8", timeout: CLI_TIMEOUT }
  )
  return { status: r.status, out: `${r.stdout}${r.stderr}` }
}

const collect = () => {
  mkdirSync(logoDir, { recursive: true })
  writeFileSync(join(logoDir, "icon-aaaa.svg"), "<svg/>\n")
  writeFileSync(
    join(logoDir, "index.json"),
    JSON.stringify({
      candidates: [
        {
          file: "board-prep/logo/icon-aaaa.svg",
          kind: "icon",
          url: "https://a.test/icon.svg",
          page: "https://a.test/",
        },
      ],
    })
  )
}

beforeEach(() => {
  rmSync(cache, { recursive: true, force: true })
  mkdirSync(cache, { recursive: true })
})
afterAll(() => rmSync(cache, { recursive: true, force: true }))

describe("logo-candidates.ts", () => {
  it(
    "marks the pick as waiting for approval",
    () => {
      const r = run("defer", "--cache", cache)
      expect(r.status).toBe(0)
      expect(existsSync(join(logoDir, "deferred.json"))).toBe(true)
    },
    CLI_TIMEOUT
  )

  it(
    "stops the run when the collection saved no candidate",
    () => {
      const r = run("list", "--cache", cache)
      expect(r.status).toBe(3)
      expect(r.out).toContain("NO_CANDIDATE")
    },
    CLI_TIMEOUT
  )

  it(
    "lists the saved candidates and takes only one of them as the pick",
    () => {
      collect()
      const listed = run("list", "--cache", cache)
      expect(listed.status).toBe(0)
      expect(listed.out).toContain(
        "CANDIDATE board-prep/logo/icon-aaaa.svg icon https://a.test/icon.svg"
      )
      const picked = run(
        "pick",
        "--cache",
        cache,
        "--file",
        "board-prep/logo/icon-aaaa.svg"
      )
      expect(picked.status).toBe(0)
      expect(picked.out).toContain(
        `LOGO_PICKED ${join(cache, "board-prep/logo/icon-aaaa.svg")}`
      )
      const other = run(
        "pick",
        "--cache",
        cache,
        "--file",
        "public/logos/x.svg"
      )
      expect(other.status).toBe(4)
    },
    CLI_TIMEOUT
  )

  it(
    "refuses a flag given twice",
    () => {
      collect()
      const file = "board-prep/logo/icon-aaaa.svg"
      expect(run("list", "--cache", cache, "--cache", cache).status).toBe(2)
      const twice = run(
        "pick",
        "--cache",
        cache,
        "--file",
        file,
        "--file",
        file
      )
      expect(twice.status, twice.out).toBe(2)
    },
    CLI_TIMEOUT
  )
})
