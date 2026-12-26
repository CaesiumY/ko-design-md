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
  DESIGN_MD_BOARD_PREP_KB_LEDGER,
  DESIGN_MD_REVISE_BOARD_SCRIPT,
  DESIGN_MD_REVISE_BOARD_TEST_CACHE,
  readRepoFile,
} from "../../../../src/lib/skill-asset-paths"

// One revision round, run as the skill runs it on an entry cache holding a
// built board of two artboards and a review round with a misread finding.

const CLI_TIMEOUT = 60_000
const cache = join(process.cwd(), DESIGN_MD_REVISE_BOARD_TEST_CACHE)
const at = (rel: string) => join(cache, "board-prep", rel)
const review = (rel: string) => at(`board-review/${rel}`)
const json = (file: string) => JSON.parse(readFileSync(file, "utf8"))
const put = (file: string, value: unknown) => {
  mkdirSync(join(file, ".."), { recursive: true })
  writeFileSync(file, typeof value === "string" ? value : JSON.stringify(value))
}

const run = (...args: Array<string>) => {
  const r = spawnSync(
    process.execPath,
    [
      "--import",
      "tsx",
      DESIGN_MD_REVISE_BOARD_SCRIPT,
      ...args,
      "--cache",
      cache,
    ],
    { encoding: "utf8", timeout: CLI_TIMEOUT }
  )
  return { status: r.status, out: `${r.stdout}${r.stderr}` }
}

const finding = (id: string, board: string, where: string, more = {}) => ({
  id,
  axis: 2,
  board,
  severity: "block",
  where,
  problem: "값이 틀리다",
  evidence: "",
  fix: "고친다",
  fix_owner: "board",
  ...more,
})

beforeEach(() => {
  rmSync(cache, { recursive: true, force: true })
  const board = (name: string, n: number, kind: string, tier: string) => ({
    name,
    n,
    title: name,
    kind,
    tier,
  })
  put(at("board-brief/boards.json"), {
    title: "보드",
    intro: "",
    rows: [
      { boards: [board("Main", 1, "main", "read")] },
      { boards: [board("Typography", 2, "typography", "read")] },
      { boards: [board("Open", 3, "decisions", "judge")] },
    ],
  })
  put(at("board-brief/decisions.json"), { decisions: [{ id: "dark" }] })
  put(at("ledger/tokens.json"), readRepoFile(DESIGN_MD_BOARD_PREP_KB_LEDGER))
  put(at("board-src/project/Main.dc.html"), "<p>노랑 #FFBC00</p>")
  put(at("board-src/project/Typography.dc.html"), "<p>web.desktop.font.mix</p>")
  put(at("board-src/project/Open.dc.html"), "<p>결정</p>")
  put(review("board-values.json"), {
    boards: {
      Main: { keys: ["color.group.kb-yellow-positive"] },
      Typography: { keys: ["web.desktop.font.mix"] },
      Open: { keys: [] },
    },
  })
  put(review("board-review-1.json"), {
    round: 1,
    by_board: {
      Main: [
        finding("r1-2-main-01", "Main", "노랑 #FFBC00"),
        finding("r1-2-main-02", "Main", "노랑 #FFBC01"),
      ],
    },
    other_owners: [
      finding("r1-1-type-01", "group-ci", "Pantone 130 C", {
        fix_owner: "tokens",
      }),
    ],
    missing_decisions: [],
  })
})

afterAll(() => rmSync(cache, { recursive: true, force: true }))

describe("revise-board", { timeout: CLI_TIMEOUT * 4 }, () => {
  it("checks, fixes the values, picks the boards and ends the round", () => {
    expect(run("next").out).toContain("NEXT check 1")
    const checked = run("check", "--round", "1")
    expect(checked.status).toBe(0)
    expect(checked.out).toContain("DROPPED r1-2-main-02")
    expect(checked.out).toContain("FIX_LEDGER yes, FIX_DECISIONS no")
    expect(json(review("revise-1-values-args.json"))).toMatchObject({
      round: 1,
      fix_ledger: true,
      fix_decisions: false,
      judge_boards: [],
      read_boards: [],
    })
    expect(run("next").out).toContain("NEXT fix-values 1")

    // What the ledger fix would do: one shown field of one key.
    const ledger = json(at("ledger/tokens.json"))
    ledger.entries[2].detail = "고친 설명"
    put(at("ledger/tokens.json"), ledger)
    expect(run("boards", "--round", "1").status).toBe(2)
    expect(run("values", "--round", "1").status).toBe(0)
    expect(run("next").out).toContain("NEXT pick-boards 1")

    // A check run again after the values fix keeps the copies made before
    // it, so the changed key still picks its board.
    const again = run("check", "--round", "1")
    expect(again.status).toBe(0)
    expect(again.out).toContain("CHECK_SKIPPED")
    expect(run("boards", "--round", "1").status).toBe(0)
    const args = json(review("revise-1-boards-args.json"))
    expect(args.read_boards.map((b: { name: string }) => b.name)).toEqual([
      "Main",
      "Typography",
    ])
    expect(args.judge_boards).toEqual([])
    expect(args.read_boards[1].changed_keys).toEqual(["web.desktop.font.mix"])
    expect(run("next").out).toContain("NEXT fix-boards 1")
    expect(run("done", "--round", "1").status).toBe(0)
    expect(run("next").out).toContain("NEXT review 2")
  })

  it("writes the counts of the round into its file, the user's round too", () => {
    const file = json(review("board-review-1.json"))
    const part = (axis: number, findings: Array<object> = []) => ({
      axis,
      part: axis === 3 ? "policy" : "Main",
      failed: false,
      checked: 3,
      confirmed: 2,
      not_measured: [],
      findings,
    })
    put(review("board-review-1.json"), {
      ...file,
      policy_decisions: [{ id: "dark", same_as_decisions_json: true }],
      parts: [
        part(1, [{ id: "r1-1-type-01", severity: "block" }]),
        part(2, [
          { id: "r1-2-main-01", severity: "block" },
          { id: "r1-2-main-02", severity: "block" },
        ]),
        { ...part(3), rulings: 1 },
        part(4),
      ],
    })
    put(review("review-args.json"), {
      source_parts: [{ k: "Main" }],
      value_groups: [["Main"]],
      visual_groups: [["Main"], ["Typography", "Open"]],
    })
    const checked = run("check", "--round", "1")
    expect(checked.out).toContain("TOTALS 3 (block 3, warn 0, note 0)")
    expect(checked.out).toContain("AXIS 2 값 정본 대조: fail")
    expect(checked.out).toContain("AXIS 3 정책 대조: pass")
    // An agent the work list has and the parts lack.
    expect(checked.out).toContain("AXIS 4 화면 품질: fail")
    const counted = json(review("board-review-1.json"))
    expect(counted).toMatchObject(file)
    expect(counted.totals).toEqual({ findings: 3, block: 3, warn: 0, note: 0 })
    expect(counted.axes.map((a: { blocks: number }) => a.blocks)).toEqual([
      1, 2, 0, 0,
    ])

    run("user", "--boards", "Open", "--say", "더 짧게")
    expect(run("check", "--round", "2").out).not.toContain("AXIS")
    expect(json(review("board-review-2.json"))).toMatchObject({
      totals: { findings: 1, block: 1 },
    })
  })

  // A round file written without its parts still goes on: the loop reads the
  // findings, not the counts.
  it("says when a review round has no parts to count the axes from", () => {
    const file = json(review("board-review-1.json"))
    put(review("board-review-1.json"), { ...file, axes: [{ pass: true }] })
    const checked = run("check", "--round", "1")
    expect(checked.status).toBe(0)
    expect(checked.out).toContain("NO_PARTS")
    expect(json(review("board-review-1.json"))).not.toHaveProperty("axes")
  })

  it("ends the loop on a round that keeps no blocking finding", () => {
    put(review("board-review-1.json"), {
      round: 1,
      by_board: { Main: [finding("r1-2-main-02", "Main", "노랑 #FFBC01")] },
      other_owners: [],
    })
    run("check", "--round", "1")
    expect(run("next").out).toContain("NEXT clean 1")
  })

  it("writes the user's corrections as the next round", () => {
    run("check", "--round", "1")
    run("values", "--round", "1")
    run("boards", "--round", "1")
    run("done", "--round", "1")
    const said = run("user", "--boards", "Open", "--say", "결정 표를 더 짧게")
    expect(said.out).toContain("USER_ROUND 2")
    expect(json(review("board-review-2.json"))).toMatchObject({
      from: "user",
      by_board: { Open: [{ id: "u2-01", problem: "결정 표를 더 짧게" }] },
    })
    expect(run("user", "--boards", "Nope", "--say", "x").status).toBe(2)
    expect(run("next").out).toContain("NEXT check 2")
  })

  it("refuses a user round with no board, nothing said or a board named twice", () => {
    for (const [boards, say] of [
      ["", "x"],
      [" , ", "x"],
      ["Open", ""],
      ["Open", "  "],
      ["Open,Open", "x"],
      ["Open/..", "x"],
    ] as const) {
      const said = run("user", "--boards", boards, "--say", say)
      expect(said.status, `${boards} / ${say}`).toBe(2)
    }
    expect(existsSync(review("board-review-2.json"))).toBe(false)
  })

  it("refuses a step before the one it follows", () => {
    expect(run("values", "--round", "1").status).toBe(2)
    expect(run("boards", "--round", "1").status).toBe(2)
    expect(run("done", "--round", "1").status).toBe(2)
    expect(run("check", "--round", "0").status).toBe(2)
  })
})
