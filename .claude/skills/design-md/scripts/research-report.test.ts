import { spawnSync } from "node:child_process"
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { join } from "node:path"
import { afterAll, beforeEach, describe, expect, it } from "vitest"
import {
  DESIGN_MD_BOARD_PREP_KB_ADOPTED,
  DESIGN_MD_RESEARCH_REPORT_SCRIPT,
  DESIGN_MD_RESEARCH_REPORT_TEST_CACHE,
} from "../../../../src/lib/skill-asset-paths"
import { adoptedEvidence } from "./board-prep/ledger"

// The report check as the skill runs it on an entry cache, after the report
// workflow: it reads the draft, the reading agent's value check and the
// follow-up rounds' leftover tasks, and keeps the report only when nothing
// blocks. The kept report is the step's marker, so a call that finds it skips.

const CLI_TIMEOUT = 60_000
const cache = join(process.cwd(), DESIGN_MD_RESEARCH_REPORT_TEST_CACHE)
const reportDir = join(cache, "board-prep/report")
const draftPath = join(reportDir, "draft.md")
const valueCheckPath = join(reportDir, "value-check.json")
const reportPath = join(reportDir, "research-report.md")

const run = () => {
  const r = spawnSync(
    process.execPath,
    [
      "--import",
      "tsx",
      DESIGN_MD_RESEARCH_REPORT_SCRIPT,
      "check",
      "--cache",
      cache,
    ],
    { encoding: "utf8", timeout: CLI_TIMEOUT }
  )
  return { status: r.status, out: `${r.stdout}${r.stderr}` }
}
const put = (path: string, text: string) => {
  mkdirSync(join(path, ".."), { recursive: true })
  writeFileSync(path, text)
}
const putSources = () =>
  put(
    join(cache, "board-prep/ledger/sources.json"),
    JSON.stringify({
      evidence: adoptedEvidence(
        JSON.parse(
          readFileSync(
            join(process.cwd(), DESIGN_MD_BOARD_PREP_KB_ADOPTED),
            "utf8"
          )
        )
      ),
      layers: [],
    })
  )
const clean = "# 조사 리포트\n\n## 요약\n\n발행 노랑은 #F8A70C 다.\n"

beforeEach(() => rmSync(cache, { recursive: true, force: true }))
afterAll(() => rmSync(cache, { recursive: true, force: true }))

describe("pnpm board-prep:report check", () => {
  it("asks for the ledger's sources first", () => {
    const r = run()
    expect(r.status).toBe(3)
    expect(r.out).toContain("NO_SOURCES")
  })

  it("asks for the report workflow while there is no draft or value check", () => {
    putSources()
    expect(run()).toMatchObject({
      status: 3,
      out: expect.stringContaining("NO_DRAFT"),
    })
    put(draftPath, clean)
    expect(run()).toMatchObject({
      status: 3,
      out: expect.stringContaining("NO_VALUE_CHECK"),
    })
  })

  it("blocks on a made-up colour, a placeholder and the agent's findings", () => {
    putSources()
    put(draftPath, `${clean}\n강조색은 #3366CC 다.\n\n말투는 TODO\n`)
    put(
      valueCheckPath,
      JSON.stringify({
        findings: [
          {
            value: "#F8A70C",
            problem: "채택 표는 이 색을 발행으로 적지 않았다",
          },
        ],
      })
    )
    const r = run()
    expect(r.status).toBe(3)
    expect(r.out).toContain("BLOCK #3366CC is in no adopted fact")
    expect(r.out).toContain("BLOCK line 9: placeholder TODO")
    expect(r.out).toContain(
      "BLOCK value check: #F8A70C: 채택 표는 이 색을 발행으로 적지 않았다"
    )
    expect(r.out).toContain("REPORT_BLOCKED: 3")
    expect(existsSync(reportPath)).toBe(false)
  })

  it("asks the report to list the tasks the follow-up rounds left", () => {
    putSources()
    put(draftPath, clean)
    put(valueCheckPath, JSON.stringify({ findings: [] }))
    put(
      join(cache, "board-prep/research/leftover.json"),
      JSON.stringify({
        angles: [{ id: "logo-files", focus: "로고 파일의 색" }],
      })
    )
    const blocked = run()
    expect(blocked.status).toBe(3)
    expect(blocked.out).toContain(
      "BLOCK no 남은 것 section, but the follow-up rounds left 1 tasks"
    )
    put(draftPath, `${clean}\n## 남은 것\n\n- logo-files: 로고 파일의 색\n`)
    expect(run().status).toBe(0)
  })

  it("keeps a clean report, then skips on the next call", () => {
    putSources()
    put(draftPath, `${clean}\n제목은 31px 이다.\n`)
    put(valueCheckPath, JSON.stringify({ findings: [] }))
    const r = run()
    expect(r.status).toBe(0)
    expect(r.out).toContain("WARN 31px is in no adopted fact")
    expect(r.out).toContain("REPORT_DONE")
    expect(readFileSync(reportPath, "utf8")).toBe(
      readFileSync(draftPath, "utf8")
    )

    rmSync(draftPath)
    const again = run()
    expect(again.status).toBe(0)
    expect(again.out).toContain("REPORT_SKIPPED")
  })

  it("blocks a value check it cannot read", () => {
    putSources()
    put(draftPath, clean)
    put(valueCheckPath, '{"findings": "none"}')
    const r = run()
    expect(r.status).toBe(3)
    expect(r.out).toContain("BLOCK value check: findings is not a list")
  })
})
