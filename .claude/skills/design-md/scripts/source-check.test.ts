import { spawnSync } from "node:child_process"
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from "node:fs"
import { join } from "node:path"
import { afterAll, beforeEach, describe, expect, it } from "vitest"
import {
  DESIGN_MD_SOURCE_CHECK_SCRIPT,
  DESIGN_MD_SOURCE_CHECK_TEST_CACHE,
} from "../../../../src/lib/skill-asset-paths"
import { keepSheets, saveSheets } from "./board-prep/sheets"
import { CHECK_FILE, RETURN_FILE } from "./board-prep/source-check"
import type { CheckFile, CheckLine } from "./board-prep/source-check"

// The check before approval, run as the skill runs it: a draft that says two
// values are not known, one of which the collected page's stylesheet has.

const CLI_TIMEOUT = 60_000
const cache = join(process.cwd(), DESIGN_MD_SOURCE_CHECK_TEST_CACHE)
const PAGE = "https://a.test/"
const CSS = `.pager a{width:48px;height:48px}
@media (max-width:768px){.crumb{background:#00508f}}`
const KNOWN = "- 쪽 번호의 크기: 확인되지 않음"
const UNKNOWN = "- 입력 오류 모습: 관측되지 않음"
const draftOf = (...items: Array<string>) =>
  `---\nname: 가\n---\n\n# 가\n\n## Components\n\n${items.join("\n")}\n`
const FOUND: Partial<CheckLine> = {
  result: "찾음",
  found: [
    { value: "48px", rule: ".pager a{width:48px;height:48px}", file: "" },
  ],
}
const NONE: Partial<CheckLine> = { result: "없음", note: "pager 로 찾음" }

const run = (mode: string, dir = cache) => {
  const r = spawnSync(
    process.execPath,
    ["--import", "tsx", DESIGN_MD_SOURCE_CHECK_SCRIPT, mode, "--cache", dir],
    { encoding: "utf8", timeout: CLI_TIMEOUT }
  )
  return { status: r.status, out: `${r.stdout}${r.stderr}` }
}
const read = <T>(file: string) =>
  JSON.parse(readFileSync(join(cache, file), "utf8")) as T
const writeDraft = (...items: Array<string>) =>
  writeFileSync(join(cache, "draft.md"), draftOf(...items))
const fill = (answers: Record<string, Partial<CheckLine>>) => {
  const file = read<CheckFile>(CHECK_FILE)
  const lines = file.lines.map((line) => {
    const answer = { ...line, ...answers[line.text] }
    return {
      ...answer,
      found: answer.found.map((f) => ({
        ...f,
        file: file.sheets[0]?.file ?? "",
      })),
    }
  })
  writeFileSync(join(cache, CHECK_FILE), JSON.stringify({ ...file, lines }))
}

beforeEach(() => {
  rmSync(cache, { recursive: true, force: true })
  const collect = join(cache, "board-prep/collect")
  mkdirSync(collect, { recursive: true })
  const { rows, files } = keepSheets([
    { kind: "file", url: `${PAGE}a.css`, text: CSS },
    { kind: "file", url: `${PAGE}gone.css`, error: "HTTP 404" },
  ])
  saveSheets(cache, files)
  writeFileSync(
    join(collect, "a-test-375.json"),
    JSON.stringify({ requested_url: PAGE, stylesheets: rows })
  )
  writeFileSync(
    join(collect, "done.json"),
    JSON.stringify({ done: [{ name: "a-test", url: PAGE, width: 375 }] })
  )
  writeDraft(KNOWN, UNKNOWN)
})
afterAll(() => rmSync(cache, { recursive: true, force: true }))

describe("source-check.ts", () => {
  it(
    "holds a draft until every line is answered, sends it back once, and then lets it go",
    () => {
      expect(run("check").status, "no list yet").toBe(3)
      const listed = run("list")
      expect(listed.status, listed.out).toBe(0)
      expect(listed.out).toContain("UNREAD https://a.test/gone.css")

      const open = run("check")
      expect(open.status).toBe(3)
      expect(open.out.match(/PROBLEM/g)).toHaveLength(2)

      fill({ [KNOWN]: FOUND, [UNKNOWN]: NONE })
      const back = run("check")
      expect(back.status, back.out).toBe(4)
      expect(
        read<{ issues: Array<{ fix: string }> }>(RETURN_FILE).issues[0]?.fix
      ).toContain("48px")
      // The same draft, asked again by a resumed run.
      expect(run("check").status).toBe(4)
      // The author left it as it was, and the reviewer has scored it.
      const review = join(cache, "review-2.json")
      writeFileSync(review, "{}")
      const later = new Date(Date.now() + 60_000)
      utimesSync(review, later, later)
      expect(run("check").status).toBe(0)
      rmSync(review)

      writeDraft("- 쪽 번호의 크기: 48px", UNKNOWN)
      expect(run("list").out).toContain("1 lines, 0 to answer")
      const after = run("check")
      expect(after.status, after.out).toBe(0)
      expect(after.out).toContain("0 lines still found")
    },
    CLI_TIMEOUT
  )

  it(
    "shows a value the author left in, without sending the draft back again",
    () => {
      run("list")
      fill({ [KNOWN]: FOUND, [UNKNOWN]: NONE })
      expect(run("check").status).toBe(4)
      writeDraft(KNOWN, UNKNOWN, "- 다른 줄")
      run("list")
      const after = run("check")
      expect(after.status, after.out).toBe(0)
      expect(after.out).toContain(`FOUND line 9 "${KNOWN}": 48px`)
    },
    CLI_TIMEOUT
  )

  it(
    "goes on without any original, saying the lines were not read",
    () => {
      rmSync(join(cache, "board-prep"), { recursive: true })
      expect(run("list").status).toBe(0)
      const r = run("check")
      expect(r.status, r.out).toBe(0)
      expect(r.out.match(/NOT_READ/g)).toHaveLength(2)
    },
    CLI_TIMEOUT
  )

  it(
    "keeps a file it cannot read, and refuses a bad call",
    () => {
      writeFileSync(join(cache, CHECK_FILE), "{")
      expect(run("list").status).toBe(3)
      expect(readFileSync(join(cache, CHECK_FILE), "utf8")).toBe("{")
      expect(run("check").status).toBe(3)
      expect(run("show").status).toBe(2)
      expect(run("list", "services").status).toBe(2)
      rmSync(join(cache, "draft.md"))
      expect(run("list").status).toBe(2)
      expect(existsSync(join(cache, RETURN_FILE))).toBe(false)
    },
    CLI_TIMEOUT
  )
})
