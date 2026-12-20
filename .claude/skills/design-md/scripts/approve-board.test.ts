import { spawnSync } from "node:child_process"
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { join } from "node:path"
import { afterAll, beforeEach, describe, expect, it } from "vitest"
import {
  DESIGN_MD_APPROVE_BOARD_SCRIPT,
  DESIGN_MD_APPROVE_BOARD_TEST_CACHE,
} from "../../../../src/lib/skill-asset-paths"

// The board approval, run as the skill runs it on an entry cache holding a
// built board of one artboard and two decisions.

const CLI_TIMEOUT = 60_000
const cache = join(process.cwd(), DESIGN_MD_APPROVE_BOARD_TEST_CACHE)
const project = join(cache, "board-prep/board-src/project")
const doc = join(cache, "approved-decisions.md")

const run = (...args: Array<string>) => {
  const r = spawnSync(
    process.execPath,
    ["--import", "tsx", DESIGN_MD_APPROVE_BOARD_SCRIPT, ...args],
    { encoding: "utf8", timeout: CLI_TIMEOUT }
  )
  return { status: r.status, out: `${r.stdout}${r.stderr}` }
}

const option = (key: string, label: string, policy: string) => ({
  key,
  label,
  what: `${label} 을 쓴다`,
  evidence_ids: [],
  policy,
  policy_basis: "catalog.md",
})

beforeEach(() => {
  rmSync(cache, { recursive: true, force: true })
  mkdirSync(project, { recursive: true })
  mkdirSync(join(cache, "board-prep/board-brief"), { recursive: true })
  writeFileSync(join(project, "Main.dc.html"), "<main>보드</main>\n")
  writeFileSync(join(project, "canvas.json"), "{}\n")
  writeFileSync(
    join(cache, "board-prep/board-brief/decisions.json"),
    JSON.stringify({
      decisions: [
        {
          id: "대표색",
          question: "어느 노랑을 쓸까요",
          options: [
            option("A", "발행한 노랑", "허용"),
            option("B", "화면의 노랑", "허용"),
          ],
          recommendation: "A",
          why: "발행값이 있다",
          board_assumption: "A 로 그렸다",
        },
        {
          id: "다크",
          question: "어두운 화면을 실을까요",
          options: [
            option("A", "지어 싣기", "정책 위반"),
            option("B", "밝은 화면만", "허용"),
          ],
          recommendation: "B",
          why: "다크를 보지 못했다",
          board_assumption: "밝은 화면만 그렸다",
        },
      ],
      stop_conditions: [],
    })
  )
})
afterAll(() => rmSync(cache, { recursive: true, force: true }))

describe("approve-board.ts", () => {
  it(
    "asks with the table, approves, and asks again once the board changes",
    () => {
      const first = run("ask", "--cache", cache)
      expect(first.status).toBe(4)
      expect(first.out).toMatch(/OPTION 다크 A \[정책 위반, 고를 수 없음\]/)
      expect(existsSync(doc)).toBe(false)

      const approved = run("answer", "--cache", cache, "--change", "대표색=B")
      expect(approved.status).toBe(0)
      expect(readFileSync(doc, "utf8")).toContain("화면의 노랑")
      expect(run("ask", "--cache", cache).status).toBe(0)

      writeFileSync(join(project, "Main.dc.html"), "<main>고친 보드</main>\n")
      const again = run("ask", "--cache", cache)
      expect(again.status).toBe(4)
      expect(again.out).toContain("STALE")
    },
    CLI_TIMEOUT
  )

  it(
    "approves nothing when the user picks an option that breaks policy",
    () => {
      const refused = run("answer", "--cache", cache, "--change", "다크=A")
      expect(refused.status).toBe(4)
      expect(existsSync(doc)).toBe(false)
      expect(existsSync(join(cache, "board-prep/approval.json"))).toBe(false)
    },
    CLI_TIMEOUT
  )

  it(
    "says whether the published files are the local board byte for byte",
    () => {
      const copy = join(cache, "published")
      cpSync(project, copy, { recursive: true })
      expect(run("published", "--cache", cache, "--from", copy).status).toBe(0)
      writeFileSync(join(copy, "canvas.json"), "{ }\n")
      const differs = run("published", "--cache", cache, "--from", copy)
      expect(differs.status).toBe(4)
      expect(differs.out).toMatch(/DIFFERS canvas\.json/)
    },
    CLI_TIMEOUT
  )

  // When the review rounds end with blocking findings left, the approval
  // screen names them at the top before the decision table.
  it(
    "names the blocking findings the last review round left",
    () => {
      const review = join(cache, "board-prep/board-review")
      mkdirSync(review, { recursive: true })
      const block = {
        id: "r3-1-app-01",
        axis: 1,
        board: "Main",
        severity: "block",
        where: "보드",
        problem: "막대 끝 색이 다르다",
        evidence: "",
        fix: "",
        fix_owner: "tokens",
      }
      writeFileSync(
        join(review, "board-review-3.json"),
        JSON.stringify({
          round: 3,
          by_board: { Main: [block] },
          other_owners: [],
        })
      )
      writeFileSync(
        join(review, "revise-3.json"),
        JSON.stringify({ round: 3, kept: [block], dropped: [], blocks: 1 })
      )
      const asked = run("ask", "--cache", cache)
      expect(asked.status).toBe(4)
      expect(asked.out).toContain(
        "BLOCKING r3-1-app-01 Main: 막대 끝 색이 다르다"
      )
      expect(asked.out.indexOf("BLOCKING")).toBeLessThan(
        asked.out.indexOf("DECISION")
      )
      expect(asked.out).toContain("한 바퀴 더 / 이대로 승인 / 취소")
    },
    CLI_TIMEOUT
  )
})
