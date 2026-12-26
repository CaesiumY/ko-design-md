import { spawnSync } from "node:child_process"
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { afterAll, beforeEach, describe, expect, it } from "vitest"
import {
  DESIGN_MD_USAGE_TERMS_SCRIPT,
  DESIGN_MD_USAGE_TERMS_TEST_CACHE,
} from "../../../../src/lib/skill-asset-paths"
import { TERMS_FILE, TERMS_SUBJECTS } from "./board-prep/usage-terms"
import { termsRecord, termsRow } from "./board-prep/usage-terms-fixture"

// The usage terms command, run as the skill runs it on an entry cache.

const CLI_TIMEOUT = 60_000
const cache = join(process.cwd(), DESIGN_MD_USAGE_TERMS_TEST_CACHE)
const file = join(cache, TERMS_FILE)

const run = (...args: Array<string>) => {
  const r = spawnSync(
    process.execPath,
    ["--import", "tsx", DESIGN_MD_USAGE_TERMS_SCRIPT, ...args],
    { encoding: "utf8", timeout: CLI_TIMEOUT }
  )
  return { status: r.status, out: `${r.stdout}${r.stderr}` }
}

const write = (...more: Array<object>) =>
  writeFileSync(file, termsRecord(...more))
const forbidden = termsRow(["로고", "그림"])

beforeEach(() => {
  rmSync(cache, { recursive: true, force: true })
  mkdirSync(cache, { recursive: true })
})
afterAll(() => rmSync(cache, { recursive: true, force: true }))

describe("usage-terms.ts", { timeout: CLI_TIMEOUT }, () => {
  it("says there is no record, or what is wrong with it", () => {
    expect(run("check", "--cache", cache)).toMatchObject({ status: 3 })
    writeFileSync(file, "{}")
    const r = run("check", "--cache", cache)
    expect(r.status).toBe(3)
    expect(r.out).toContain("PROBLEM")
  })

  it("shows the term with its page and words, asks, and then keeps the answer", () => {
    write(forbidden)
    const asked = run("check", "--cache", cache)
    expect(asked.status).toBe(4)
    expect(asked.out).toContain("ASK")
    expect(asked.out).toContain(forbidden.url)
    expect(asked.out).toContain("승인 없는 복제와 배포를 금합니다.")

    const said = "식별용으로만 쓰니 이어 가 주세요"
    expect(run("answer", "--cache", cache, "--said", said).status).toBe(0)
    expect(readFileSync(file, "utf8")).toContain(said)

    const again = run("check", "--cache", cache)
    expect(again.status).toBe(0)
    expect(again.out).toContain(said)
  })

  it("stops at terms that forbid automated collection, and takes no answer", () => {
    write({ ...forbidden, place: "이용약관", about: ["자동 수집"] })
    const r = run("check", "--cache", cache)
    expect(r.status).toBe(5)
    expect(r.out).toContain("STOP")
    expect(r.out).not.toContain("ASK")
    expect(run("answer", "--cache", cache, "--said", "네").status).toBe(5)
    expect(readFileSync(file, "utf8")).not.toContain('"answer"')
  })

  it("keeps and shows the uses the user left out", () => {
    write(forbidden)
    const answer = ["answer", "--cache", cache, "--said", "그림은 빼고"]
    // An empty list would read as allowing every blocked use.
    for (const wrong of ["그림, 로고", "그림,그림", "", ","])
      expect(run(...answer, "--without", wrong).status, wrong).toBe(2)
    expect(run("check", "--cache", cache).status).toBe(4)
    expect(run(...answer, "--without", "그림").status).toBe(0)
    const r = run("check", "--cache", cache)
    expect(r.status).toBe(0)
    expect(r.out).toContain("WITHOUT 그림")
  })

  it("passes a record that found nothing, and says what it did not find", () => {
    write()
    const r = run("check", "--cache", cache)
    expect(r.status).toBe(0)
    expect(r.out).toContain(`NOT_FOUND ${TERMS_SUBJECTS.join(", ")}`)
  })

  it("keeps no answer where nothing was asked", () => {
    write()
    const before = readFileSync(file, "utf8")
    expect(run("answer", "--cache", cache, "--said", "네").status).toBe(3)
    expect(readFileSync(file, "utf8")).toBe(before)
  })

  it.each([
    ["no mode", ["--cache", cache]],
    ["no cache", ["check"]],
    ["an answer without the words", ["answer", "--cache", cache]],
    ["blank words", ["answer", "--cache", cache, "--said", " "]],
    ["words on a check", ["check", "--cache", cache, "--said", "네"]],
    [
      "uses left out on a check",
      ["check", "--cache", cache, "--without", "그림"],
    ],
    ["a flag twice", ["check", "--cache", cache, "--cache", cache]],
    ["a folder that is no entry cache", ["check", "--cache", "public"]],
  ])("refuses a call with %s", (_what, args) => {
    write(forbidden)
    expect(run(...args).status).toBe(2)
  })
})
