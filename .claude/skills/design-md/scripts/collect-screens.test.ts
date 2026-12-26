import { spawnSync } from "node:child_process"
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { BROWSER_INSTALL_COMMAND } from "../../docs-crawler/scripts/crawl/fetch-page"
import {
  DESIGN_MD_CHECK_BROWSER_SCRIPT,
  DESIGN_MD_COLLECT_SCREENS_SCRIPT,
  DESIGN_MD_COLLECT_TEST_CACHE,
} from "../../../../src/lib/skill-asset-paths"
import {
  DONE_FILE,
  collectDir,
  doneMarker,
  parseCollectArgs,
  pendingTargets,
} from "./board-prep/plan"
import {
  TERMS_FILE,
  TERMS_PLACES,
  TERMS_SUBJECTS,
  termsWithAnswer,
} from "./board-prep/usage-terms"

// The collector and the browser check, run as the skill runs them, on a
// machine with no browser. Pointing PLAYWRIGHT_BROWSERS_PATH at an empty
// directory makes `chromium.launch()` fail exactly as it does where Chromium
// was never installed (the precedent is observe-staged-contrast-cli.test.ts),
// so no browser starts and no site is reached: the address is a closed local
// port, and the run must stop before it would be fetched.
//
// The collector writes only directly under this repository's
// `.claude/cache/design-md`, so the entry cache is a test-only slug there,
// removed before and after the run (the cache folder is gitignored).

const CLI_TIMEOUT = 60_000
const root = process.cwd()
const scratch = mkdtempSync(join(tmpdir(), "board-prep-collect-"))
const noBrowsers = mkdtempSync(join(tmpdir(), "board-prep-no-browser-"))
const cache = join(root, DESIGN_MD_COLLECT_TEST_CACHE)
const URL_ = "http://127.0.0.1:9/"

const termsText = (verdict?: "금지" | "조건부") => {
  const read_on = "2026-12-26"
  const rows: Array<object> = TERMS_PLACES.map((place) => ({
    place,
    about: TERMS_SUBJECTS,
    read_on,
    verdict: "찾지 못함",
    note: "바닥글을 봤으나 없음",
  }))
  if (verdict !== undefined)
    rows.push({
      place: "상표와 CI 규정",
      about: ["로고"],
      url: "https://brand.example/ci",
      read_on,
      verdict,
      quote: "승인 없이 사용할 수 없습니다.",
    })
  return JSON.stringify({ public_institution: false, rows })
}
const writeTerms = (text: string) => {
  mkdirSync(cache, { recursive: true })
  writeFileSync(join(cache, TERMS_FILE), text)
}

beforeEach(() => {
  rmSync(cache, { recursive: true, force: true })
})

afterAll(() => {
  try {
    rmSync(cache, { recursive: true, force: true })
  } finally {
    rmSync(scratch, { recursive: true, force: true })
    rmSync(noBrowsers, { recursive: true, force: true })
  }
})

function run(script: string, args: Array<string>) {
  const r = spawnSync(process.execPath, ["--import", "tsx", script, ...args], {
    cwd: process.cwd(),
    encoding: "utf8",
    timeout: CLI_TIMEOUT,
    env: { ...process.env, PLAYWRIGHT_BROWSERS_PATH: noBrowsers },
  })
  return { status: r.status, out: `${r.stdout}${r.stderr}` }
}

describe("board-prep without a browser", () => {
  it(
    "names the install command and installs nothing",
    { timeout: CLI_TIMEOUT },
    () => {
      const r = run(DESIGN_MD_CHECK_BROWSER_SCRIPT, [])
      expect(r.status, r.out).toBe(3)
      expect(r.out).toContain(BROWSER_INSTALL_COMMAND)
      expect(readdirSync(noBrowsers)).toEqual([])
    }
  )

  it("collects nothing and writes nothing", { timeout: CLI_TIMEOUT }, () => {
    writeTerms(termsText())
    const r = run(DESIGN_MD_COLLECT_SCREENS_SCRIPT, [
      "--cache",
      cache,
      "--urls",
      URL_,
    ])
    expect(r.status, r.out).toBe(3)
    expect(r.out).toContain(BROWSER_INSTALL_COMMAND)
    expect(readdirSync(noBrowsers)).toEqual([])
    expect(readdirSync(cache)).toEqual([TERMS_FILE])
  })

  // With no browser a run the terms let through ends at 3, so 5 can only come
  // from the terms, before any page is opened.
  it.each([
    ["there is no usage terms record", null, 5],
    ["a term forbids a use and nobody answered", termsText("금지"), 5],
    ["a term sets a condition and nobody answered", termsText("조건부"), 5],
    [
      "the user answered for the terms",
      termsWithAnswer(
        termsText("금지"),
        "이어 가기",
        [],
        "2026-12-26T02:00:00Z"
      ),
      3,
    ],
  ])(
    "decides whether to open a page when %s",
    { timeout: CLI_TIMEOUT },
    (_when, record, status) => {
      if (record !== null) writeTerms(record)
      const r = run(DESIGN_MD_COLLECT_SCREENS_SCRIPT, [
        "--cache",
        cache,
        "--urls",
        URL_,
      ])
      expect(r.status, r.out).toBe(status)
      if (status === 5) expect(r.out).toContain("TERMS_NOT_SETTLED")
      expect(existsSync(collectDir(cache, root))).toBe(false)
    }
  )

  it(
    "still skips a collection its marker says is finished",
    { timeout: CLI_TIMEOUT },
    () => {
      const { plan } = parseCollectArgs(
        ["--cache", cache, "--urls", URL_],
        root
      )
      const dir = collectDir(cache, root)
      mkdirSync(dir, { recursive: true })
      writeFileSync(
        join(dir, DONE_FILE),
        JSON.stringify(
          doneMarker(pendingTargets(null, plan), [], "2026-11-30T00:00:00Z")
        )
      )
      const r = run(DESIGN_MD_COLLECT_SCREENS_SCRIPT, [
        "--cache",
        cache,
        "--urls",
        URL_,
      ])
      expect(r.status, r.out).toBe(0)
      expect(r.out).toContain("COLLECT_SKIPPED")
      expect(readdirSync(dir)).toEqual([DONE_FILE])
    }
  )

  it(
    "refuses a folder that is not an entry cache",
    { timeout: CLI_TIMEOUT },
    () => {
      const r = run(DESIGN_MD_COLLECT_SCREENS_SCRIPT, [
        "--cache",
        join(scratch, "public", "preview", "demo"),
        "--urls",
        URL_,
      ])
      expect(r.status, r.out).toBe(2)
      expect(existsSync(join(scratch, "public"))).toBe(false)
    }
  )

  it(
    "refuses a path that climbs out of the entry cache",
    { timeout: CLI_TIMEOUT },
    () => {
      for (const climb of [
        `${cache}/../../../../public/.claude/cache/design-md/x`,
        `${cache}/..`,
      ]) {
        const r = run(DESIGN_MD_COLLECT_SCREENS_SCRIPT, [
          "--cache",
          climb,
          "--urls",
          URL_,
        ])
        expect(r.status, r.out).toBe(2)
      }
      expect(existsSync(join(root, "public", ".claude"))).toBe(false)
    }
  )

  it(
    "refuses a page whose name an earlier call already finished",
    { timeout: CLI_TIMEOUT },
    () => {
      const { plan } = parseCollectArgs(
        ["--cache", cache, "--urls", URL_],
        root
      )
      const dir = collectDir(cache, root)
      mkdirSync(dir, { recursive: true })
      writeFileSync(
        join(dir, DONE_FILE),
        JSON.stringify(
          doneMarker(pendingTargets(null, plan), [], "2026-11-30T00:00:00Z")
        )
      )
      // Another address with the same file name as the finished one.
      const clash = run(DESIGN_MD_COLLECT_SCREENS_SCRIPT, [
        "--cache",
        cache,
        "--urls",
        "http://127.0.0.1:9/?",
      ])
      expect(clash.status, clash.out).toBe(2)
      expect(clash.out).toContain(URL_)
    }
  )
})
