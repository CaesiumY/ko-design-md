import { spawnSync } from "node:child_process"
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { join } from "node:path"
import { format } from "node:util"
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest"
import {
  DESIGN_MD_BOARD_PREP_KB_LEDGER,
  DESIGN_MD_REVIEW_PREP_SCRIPT,
  DESIGN_MD_REVISE_SCRIPT,
  DESIGN_MD_REVISE_TEST_CACHE,
  readRepoFile,
} from "../../../../src/lib/skill-asset-paths"
import { listedParts } from "./board-prep/review"
import type { PartName } from "./board-prep/review"

// Revision rounds on an entry cache holding a built board of two artboards and
// a review round with a misread finding.

const CLI_TIMEOUT = 60_000
const cache = join(process.cwd(), DESIGN_MD_REVISE_TEST_CACHE)
const at = (rel: string) => join(cache, "board-prep", rel)
const review = (rel: string) => at(`board-review/${rel}`)
const json = (file: string) => JSON.parse(readFileSync(file, "utf8"))
const put = (file: string, value: unknown) => {
  mkdirSync(join(file, ".."), { recursive: true })
  writeFileSync(file, typeof value === "string" ? value : JSON.stringify(value))
}

// A process of its own, as the skill starts it. Each takes about a second, so
// only the tests of the real exit code and output use it.
const spawnScript = (script: string, ...args: Array<string>) => {
  const r = spawnSync(
    process.execPath,
    ["--import", "tsx", script, ...args, "--cache", cache],
    { encoding: "utf8", timeout: CLI_TIMEOUT }
  )
  return { status: r.status, out: `${r.stdout}${r.stderr}` }
}

// The same file, loaded afresh in this process. Its first `process.exit` ends
// the call: the stub throws there, and what the script's own catch then says
// or exits with is not the command's.
const loadScript = async (
  load: () => Promise<unknown>,
  ...args: Array<string>
) => {
  const exited = new Error("process.exit")
  const lines: Array<string> = []
  let status: number | undefined
  const say = (...said: Array<unknown>) => {
    if (status === undefined) lines.push(format(...said))
  }
  const argv = process.argv
  const spies = [
    vi.spyOn(console, "log").mockImplementation(say),
    vi.spyOn(console, "error").mockImplementation(say),
    vi.spyOn(process, "exit").mockImplementation((code) => {
      status ??= Number(code ?? 0)
      throw exited
    }),
  ]
  process.argv = [...argv.slice(0, 2), ...args, "--cache", cache]
  vi.resetModules()
  try {
    await load()
  } catch (error) {
    if (error !== exited) throw error
  } finally {
    process.argv = argv
    for (const spy of spies) spy.mockRestore()
  }
  if (status === undefined) throw new Error("the script never exited")
  return { status, out: lines.join("\n") }
}
const run = (...args: Array<string>) =>
  loadScript(() => import("./revise"), ...args)
const prepReview = () => loadScript(() => import("./review-prep"))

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

describe("revise.ts", { timeout: CLI_TIMEOUT * 4 }, () => {
  it("checks, fixes the values, picks the boards and ends the round", async () => {
    expect((await run("next")).out).toContain("NEXT check 1")
    const checked = await run("check", "--round", "1")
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
    expect((await run("next")).out).toContain("NEXT fix-values 1")

    // What the ledger fix would do: one shown field of one key.
    const ledger = json(at("ledger/tokens.json"))
    ledger.entries[2].detail = "고친 설명"
    put(at("ledger/tokens.json"), ledger)
    expect((await run("boards", "--round", "1")).status).toBe(2)
    expect((await run("values", "--round", "1")).status).toBe(0)
    expect((await run("next")).out).toContain("NEXT pick-boards 1")

    // A check run again after the values fix keeps the copies made before
    // it, so the changed key still picks its board.
    const again = await run("check", "--round", "1")
    expect(again.status).toBe(0)
    expect(again.out).toContain("CHECK_SKIPPED")
    expect((await run("boards", "--round", "1")).status).toBe(0)
    const args = json(review("revise-1-boards-args.json"))
    expect(args.read_boards.map((b: { name: string }) => b.name)).toEqual([
      "Main",
      "Typography",
    ])
    expect(args.judge_boards).toEqual([])
    expect(args.read_boards[1].changed_keys).toEqual(["web.desktop.font.mix"])
    expect((await run("next")).out).toContain("NEXT fix-boards 1")
    expect((await run("done", "--round", "1")).status).toBe(0)
    expect((await run("next")).out).toContain("NEXT review 2")
  })

  it("writes the counts of the round into its file, the user's round too", async () => {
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
      policy: true,
    })
    const checked = await run("check", "--round", "1")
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

    await run("user", "--boards", "Open", "--say", "더 짧게")
    expect((await run("check", "--round", "2")).out).not.toContain("AXIS")
    expect(json(review("board-review-2.json"))).toMatchObject({
      totals: { findings: 1, block: 1 },
    })
  })

  // A round file written without its parts still goes on: the loop reads the
  // findings, not the counts.
  it("says when a review round has no parts to count the axes from", async () => {
    const file = json(review("board-review-1.json"))
    put(review("board-review-1.json"), { ...file, axes: [{ pass: true }] })
    const checked = await run("check", "--round", "1")
    expect(checked.status).toBe(0)
    expect(checked.out).toContain("NO_PARTS")
    expect(json(review("board-review-1.json"))).not.toHaveProperty("axes")
  })

  it("ends the loop on a round that keeps no blocking finding", async () => {
    put(review("board-review-1.json"), {
      round: 1,
      by_board: { Main: [finding("r1-2-main-02", "Main", "노랑 #FFBC01")] },
      other_owners: [],
    })
    await run("check", "--round", "1")
    expect((await run("next")).out).toContain("NEXT clean 1")
  })

  // Round 1 fixes Main; round 2 looks at Main alone, so what round 1 left on
  // the other boards goes on to the approval.
  const throughRoundOne = async (
    more: (listed: Array<PartName>) => object = () => ({})
  ) => {
    put(at("board-brief/brief.md"), "## (3) 보드 꾸밈\n\n#FFFFFF\n\n## (4)\n")
    const prepared = await prepReview()
    expect(prepared.out).toContain("review agents")
    put(review("board-review-1.json"), {
      round: 1,
      by_board: { Main: [finding("r1-2-main-01", "Main", "노랑 #FFBC00")] },
      other_owners: [
        finding("r1-1-type-01", "group-ci", "Pantone 130 C", {
          axis: 1,
          severity: "warn",
          fix_owner: "main",
        }),
      ],
      ...more(listedParts(json(review("review-args.json")))),
    })
    expect(json(review("review-args.json"))).toMatchObject({
      value_groups: [["Main", "Typography"], ["Open"]],
      policy: true,
    })
    for (const step of ["check", "values", "boards", "done"])
      expect((await run(step, "--round", "1")).status, step).toBe(0)
    expect((await run("next")).out).toContain("NEXT review 2")
    expect((await prepReview()).status).toBe(0)
  }

  const settling = (...settled: Array<string>) => [
    { axis: 2, part: "Main", failed: false, findings: [], settled },
  ]

  it("narrows the second review to what the first round fixed", async () => {
    await throughRoundOne()
    expect(json(review("review-args.json"))).toMatchObject({
      source_parts: [],
      value_groups: [["Main"]],
      visual_groups: [["Main"]],
      policy: false,
      agents: 2,
      recheck: { value: { Main: ["r1-2-main-01"] }, source: {}, policy: [] },
    })
    put(review("board-review-2.json"), {
      round: 2,
      by_board: {
        Main: [finding("r2-2-main-01", "Main", "노랑", { severity: "warn" })],
      },
      other_owners: [],
      parts: settling("r1-2-main-01"),
    })
    await run("check", "--round", "2")
    expect(json(review("revise-2.json"))).toMatchObject({
      kept: [{ id: "r2-2-main-01" }],
      carried: [{ id: "r1-1-type-01" }],
      blocks: 0,
    })
    expect((await run("next")).out).toContain("NEXT clean 2")
  })

  it("asks when a review leaves no fewer blocks, with the agents one more costs", async () => {
    await throughRoundOne()
    put(review("board-review-2.json"), {
      round: 2,
      by_board: { Main: [finding("r2-2-main-01", "Main", "노랑")] },
      other_owners: [],
      parts: settling("r1-2-main-01"),
    })
    await run("check", "--round", "2")
    const asked = await run("next")
    expect(asked.out).toContain("NEXT ask 2")
    // Two reviewers and the merging agent; one board fixed.
    expect(asked.out).toContain("AGENTS 4 (review 3, fix 1)")
    await run("more", "--round", "2")
    expect((await run("next")).out).toContain("NEXT fix-values 2")
  })

  it("keeps a block no later review looked at, so the loop is not clean", async () => {
    await throughRoundOne()
    const checked = json(review("revise-1.json"))
    const left = { ...checked.kept[1], severity: "block" }
    put(review("revise-1.json"), { ...checked, kept: [checked.kept[0], left] })
    expect((await prepReview()).status).toBe(0)
    // Main's two reviewers, and one for the block on no artboard.
    expect(json(review("review-args.json"))).toMatchObject({
      agents: 3,
      recheck: { rest: ["r1-1-type-01"] },
    })
    put(review("board-review-2.json"), {
      round: 2,
      by_board: {},
      other_owners: [],
      parts: settling("r1-2-main-01"),
    })
    await run("check", "--round", "2")
    expect(json(review("revise-2.json")).blocks).toBe(1)
    const asked = (await run("next")).out
    expect(asked).toContain("BLOCKING r1-1-type-01 group-ci")
    expect(asked).toContain("NEXT ask 2")
  })

  it("carries nothing after a review whose work list has no recheck lists", async () => {
    await throughRoundOne()
    const args = json(review("review-args.json"))
    put(review("review-args.json"), { ...args, recheck: undefined })
    const nothing = { round: 2, by_board: {}, other_owners: [] }
    put(review("board-review-2.json"), nothing)
    await run("check", "--round", "2")
    expect(json(review("revise-2.json")).carried).toEqual([])
  })

  it("keeps a finding on a fixed board until a review sees it fixed", async () => {
    await throughRoundOne()
    const nothingNew = { round: 2, by_board: {}, other_owners: [] }
    put(review("board-review-2.json"), { ...nothingNew, parts: settling() })
    await run("check", "--round", "2")
    expect((await run("next")).out).toContain("BLOCKING r1-2-main-01 Main")
    await run("more", "--round", "2")
    await run("values", "--round", "2")
    await run("boards", "--round", "2")
    expect(json(review("revise-2-boards.json")).boards).toMatchObject([
      { name: "Main", findings: ["r1-2-main-01"] },
    ])
  })

  const missingAfter = (n: number) =>
    json(review(`revise-${n}.json`)).missing_decisions
  const policyAnswer = { axis: 3, part: "policy", findings: [], rulings: 0 }

  // The merging agent can copy one finding to each board it is on.
  it("settles one of two findings with the same id without the other", async () => {
    await throughRoundOne(() => ({
      by_board: {
        Main: [finding("r1-2-main-01", "Main", "")],
        Open: [finding("r1-2-main-01", "Open", "")],
      },
    }))
    expect(json(review("review-args.json")).recheck.value).toEqual({
      Main: ["r1-2-main-01"],
      Open: ["r1-2-main-01#2"],
    })
    put(review("board-review-2.json"), {
      round: 2,
      by_board: { Main: [finding("r1-2-main-01", "Main", "")] },
      other_owners: [],
      parts: [
        {
          axis: 2,
          part: "Main+Open",
          failed: false,
          findings: [],
          settled: ["r1-2-main-01"],
        },
      ],
    })
    await run("check", "--round", "2")
    const { carried, kept } = json(review("revise-2.json"))
    expect(carried).toMatchObject([
      { id: "r1-2-main-01#2", board: "Open" },
      { id: "r1-1-type-01" },
    ])
    expect(kept).toMatchObject([{ id: "r1-2-main-01#3", board: "Main" }])
  })

  it("looks for a missing decision again until the policy agent finds none", async () => {
    await throughRoundOne(() => ({ missing_decisions: ["category"] }))
    expect(json(review("revise-1-boards.json")).decisions_changed).toEqual([])
    expect(json(review("review-args.json"))).toMatchObject({
      policy: true,
      agents: 3,
    })
    const nothingNew = { round: 2, by_board: {}, other_owners: [] }
    put(review("board-review-2.json"), {
      ...nothingNew,
      missing_decisions: [],
      parts: [{ ...policyAnswer, failed: false }],
    })
    await run("check", "--round", "2")
    expect(missingAfter(2)).toEqual([])
  })

  it("gives a policy block to the policy agent though no decision changed", async () => {
    const policyBlock = finding("r1-3-open-01", "Open", "", { axis: 3 })
    await throughRoundOne(() => ({ by_board: { Open: [policyBlock] } }))
    expect(json(review("revise-1-boards.json")).decisions_changed).toEqual([])
    expect(json(review("review-args.json"))).toMatchObject({
      policy: true,
      recheck: { policy: ["r1-3-open-01"], value: {} },
    })
  })

  it("looks again at what an agent of the round before failed on", async () => {
    const failed = ["1 group-ci", "2 Main+Typography", "3 policy", "4 Open"]
    await throughRoundOne((listed) => ({
      parts: listed.map(({ axis, part }) => ({
        axis,
        part,
        failed: failed.includes(`${axis} ${part}`),
        findings: [],
      })),
    }))
    const args = json(review("review-args.json"))
    expect(args).toMatchObject({
      value_groups: [["Main", "Typography"], ["Open"]],
      policy: true,
    })
    expect(args.source_parts.map((p: { k: string }) => p.k)).toEqual([
      "group-ci",
    ])
    // The user's round runs no agent, so the next review still looks.
    await run("user", "--boards", "Main", "--say", "더 짧게")
    for (const step of ["check", "values", "boards", "done"])
      expect((await run(step, "--round", "2")).status, step).toBe(0)
    await prepReview()
    expect(json(review("review-args.json"))).toEqual({
      ...args,
      recheck: expect.anything(),
    })
  })

  it.each([
    [
      "failed",
      { parts: [{ axis: 3, part: "policy", failed: true, findings: [] }] },
    ],
    ["lost its findings", { parts: [{ axis: 3, part: "policy" }] }],
    ["is not in the file", {}],
  ])("keeps a missing decision when the policy agent %s", async (_, answer) => {
    await throughRoundOne(() => ({ missing_decisions: ["category"] }))
    put(review("board-review-2.json"), {
      round: 2,
      by_board: {},
      other_owners: [],
      missing_decisions: [],
      ...answer,
    })
    await run("check", "--round", "2")
    expect(missingAfter(2)).toEqual(["category"])
    expect(json(review("revise-2-values-args.json")).fix_decisions).toBe(true)
  })

  it("keeps a missing decision through the user's round and does not fix it there", async () => {
    await throughRoundOne(() => ({ missing_decisions: ["category"] }))
    await run("user", "--boards", "Open", "--say", "더 짧게")
    for (const step of ["check", "values", "boards", "done"])
      expect((await run(step, "--round", "2")).status, step).toBe(0)
    expect(missingAfter(2)).toEqual(["category"])
    expect(json(review("revise-2-values-args.json")).fix_decisions).toBe(false)
    expect((await prepReview()).status).toBe(0)
    expect(json(review("review-args.json")).policy).toBe(true)
  })

  it("fixes only the boards the user named, whatever is left elsewhere", async () => {
    await throughRoundOne()
    put(review("board-review-2.json"), {
      round: 2,
      by_board: { Main: [finding("r2-2-main-01", "Main", "노랑")] },
      other_owners: [],
      parts: settling("r1-2-main-01"),
    })
    await run("check", "--round", "2")
    await run("user", "--boards", "Open", "--say", "더 짧게")
    for (const step of ["check", "values", "boards"])
      expect((await run(step, "--round", "3")).status, step).toBe(0)
    const { boards } = json(review("revise-3-boards.json"))
    expect(boards.map((b: { name: string }) => b.name)).toEqual(["Open"])
    expect(
      json(review("revise-3.json")).carried.map((f: { id: string }) => f.id)
    ).toEqual(["r2-2-main-01", "r1-1-type-01"])
  })

  it("takes what the user said as done once its round fixed it", async () => {
    await throughRoundOne()
    await run("user", "--boards", "Main", "--say", "더 짧게")
    for (const step of ["check", "values", "boards", "done"])
      expect((await run(step, "--round", "2")).status, step).toBe(0)
    expect(json(review("revise-2-boards.json")).boards).toMatchObject([
      { name: "Main", findings: ["u2-01"] },
    ])
    await prepReview()
    expect(json(review("review-args.json")).recheck.value).toEqual({
      Main: ["r1-2-main-01"],
    })
    put(review("board-review-3.json"), {
      round: 3,
      by_board: {},
      other_owners: [],
      parts: settling("r1-2-main-01"),
    })
    await run("check", "--round", "3")
    expect((await run("next")).out).toContain("NEXT clean 3")
    expect(
      json(review("revise-3.json")).carried.map((f: { id: string }) => f.id)
    ).toEqual(["r1-1-type-01"])
  })

  it("writes the user's corrections as the next round", async () => {
    await run("check", "--round", "1")
    await run("values", "--round", "1")
    await run("boards", "--round", "1")
    await run("done", "--round", "1")
    const said = await run(
      "user",
      "--boards",
      "Open",
      "--say",
      "결정 표를 더 짧게"
    )
    expect(said.out).toContain("USER_ROUND 2")
    expect(json(review("board-review-2.json"))).toMatchObject({
      from: "user",
      by_board: { Open: [{ id: "u2-01", problem: "결정 표를 더 짧게" }] },
    })
    expect((await run("user", "--boards", "Nope", "--say", "x")).status).toBe(2)
    expect((await run("next")).out).toContain("NEXT check 2")
  })

  it("refuses a user round with no board, nothing said or a board named twice", async () => {
    for (const [boards, say] of [
      ["", "x"],
      [" , ", "x"],
      ["Open", ""],
      ["Open", "  "],
      ["Open,Open", "x"],
      ["Open/..", "x"],
    ] as const) {
      const said = await run("user", "--boards", boards, "--say", say)
      expect(said.status, `${boards} / ${say}`).toBe(2)
    }
    expect(existsSync(review("board-review-2.json"))).toBe(false)
  })

  // The commands as processes: the exit codes and the output the skill reads.
  it("runs a round's first steps as processes of their own", () => {
    put(at("board-brief/brief.md"), "## (3) 보드 꾸밈\n\n#FFFFFF\n\n## (4)\n")
    const prepared = spawnScript(DESIGN_MD_REVIEW_PREP_SCRIPT)
    expect(prepared.status).toBe(0)
    expect(prepared.out).toContain("review agents")
    const checked = spawnScript(
      DESIGN_MD_REVISE_SCRIPT,
      "check",
      "--round",
      "1"
    )
    expect(checked.status).toBe(0)
    expect(checked.out).toContain("DROPPED r1-2-main-02")
    const next = spawnScript(DESIGN_MD_REVISE_SCRIPT, "next")
    expect(next.status).toBe(0)
    expect(next.out).toContain("NEXT fix-values 1")
  })

  it("refuses a step before the one it follows", () => {
    for (const [step, round] of [
      ["values", "1"],
      ["boards", "1"],
      ["done", "1"],
      ["check", "0"],
    ] as const) {
      const refused = spawnScript(
        DESIGN_MD_REVISE_SCRIPT,
        step,
        "--round",
        round
      )
      expect(refused.status, `${step} ${round}`).toBe(2)
    }
  })
})
