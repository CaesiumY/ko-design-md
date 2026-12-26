import { describe, expect, it } from "vitest"
import {
  DESIGN_MD_BOARD_PREP_KB_LEDGER,
  DESIGN_MD_BOARD_PREP_KB_REVIEW,
  DESIGN_MD_BOARD_PREP_SAMPLE_BOARD,
  readRepoFile,
} from "../../../../../src/lib/skill-asset-paths"
import {
  boardValues,
  countRound,
  decorationColours,
  reviewShards,
} from "./review"
import type { BoardList } from "./board-list"
import type { ReviewPart, ReviewScope } from "./review"

// The board review splits its work by the board, not by a list written into
// the workflow: one source agent per layer of the value ledger, the value and
// screen axes a few boards per agent, the policy axis one agent.

const kbLedger = () => JSON.parse(readRepoFile(DESIGN_MD_BOARD_PREP_KB_LEDGER))

const board = (
  name: string,
  n: number,
  kind: string,
  more: { is_interactive?: boolean; screen?: string } = {}
) => ({
  name,
  n,
  title: `${n}. ${name}`,
  kind,
  tier:
    kind === "components" || kind === "decisions" || kind === "screen"
      ? "judge"
      : "read",
  ...more,
})

// The thirteen boards the earlier onboarding drew, as a board list. The
// note board (멈춤 조건, 반증, 미확인, 가정) was the brand's own extra board.
const KB_BOARDS: BoardList = {
  title: "보드",
  intro: "",
  rows: [
    { boards: [board("Main", 1, "main")] },
    {
      boards: [
        board("Published", 2, "published"),
        board("Logos", 3, "logo"),
        board("Voice", 10, "voice"),
      ],
    },
    {
      boards: [
        board("ObservedColors", 4, "observed-colors"),
        board("Typography", 5, "typography"),
        board("Shape", 6, "shape"),
        board("Components", 7, "components", { is_interactive: true }),
      ],
    },
    {
      boards: [
        board("ScreenDesktop", 8, "screen", { screen: "obank-main" }),
        board("ScreenMobile", 9, "screen", {
          screen: "branch",
          is_interactive: true,
        }),
        board("Captures", 11, "captures"),
      ],
    },
    {
      boards: [board("Open", 12, "decisions"), board("OpenNotes", 13, "extra")],
    },
  ],
}

describe("reviewShards", () => {
  it("gives the source axis one part per ledger layer with its keys and addresses", () => {
    const { source_parts } = reviewShards(KB_BOARDS, kbLedger(), null)
    expect(source_parts.map((p) => p.k)).toEqual([
      "group-ci",
      "bank-web",
      "bank-mobile-web",
    ])
    expect(source_parts[0]?.keys).toEqual(["color.group.kb-yellow-positive"])
    expect(source_parts[0]?.sources).toEqual([
      "https://www.kbfg.com/kor/images/about/pc/img_colorsystem_main.jpg",
    ])
    expect(source_parts[1]?.keys).toHaveLength(6)
    expect(source_parts[2]?.keys).toEqual(["web.mobile.color.tab-off"])
  })

  it("splits the value and screen axes two boards per agent in board order", () => {
    const shards = reviewShards(KB_BOARDS, kbLedger(), null)
    const groups = [
      ["Main", "Published"],
      ["Logos", "ObservedColors"],
      ["Typography", "Shape"],
      ["Components", "ScreenDesktop"],
      ["ScreenMobile", "Voice"],
      ["Captures", "Open"],
      ["OpenNotes"],
    ]
    expect(shards.value_groups).toEqual(groups)
    expect(shards.visual_groups).toEqual(groups)
  })

  it("names the boards each axis looks at by their kind", () => {
    const shards = reviewShards(KB_BOARDS, kbLedger(), null)
    expect(shards.policy_boards).toEqual(["Logos", "Open"])
    expect(shards.summary_boards).toEqual(["Main", "Open"])
    expect(shards.screen_boards).toEqual(["ScreenDesktop", "ScreenMobile"])
    expect(shards.interactive_boards).toEqual(["Components", "ScreenMobile"])
  })

  it("names the captures each screen board is held against", () => {
    const names = ["obank-main-1440.png", "branch-375.png"]
    const marker = JSON.stringify({
      done: [
        { name: "obank-main", url: "https://a.test/", width: 1440 },
        { name: "branch", url: "https://a.test/b", width: 375 },
      ],
      files: names.map((path) => ({ path, bytes: 1, sha256: "0" })),
    })
    expect(reviewShards(KB_BOARDS, kbLedger(), marker).screen_captures).toEqual(
      {
        ScreenDesktop: ["board-prep/collect/obank-main-1440.png"],
        ScreenMobile: ["board-prep/collect/branch-375.png"],
      }
    )
  })

  // From the second round on, a review looks at what the last fixes touched.
  describe("of the boards just fixed", () => {
    const narrowed = (scope: ReviewScope) =>
      reviewShards(KB_BOARDS, kbLedger(), null, scope)

    it("splits only those boards and the values in hand", () => {
      const shards = narrowed({
        boards: ["Open", "Main", "Shape"],
        keys: ["web.mobile.color.tab-off"],
        policy: false,
      })
      const groups = [["Main", "Shape"], ["Open"]]
      expect(shards.value_groups).toEqual(groups)
      expect(shards.visual_groups).toEqual(groups)
      expect(shards.source_parts.map((p) => [p.k, p.keys])).toEqual([
        ["bank-mobile-web", ["web.mobile.color.tab-off"]],
      ])
      expect(shards.screen_boards).toEqual([])
      expect(shards.policy).toBe(false)
      expect(shards.agents).toBe(1 + 2 + 2)
    })

    it("runs the policy agent when the decisions changed", () => {
      const shards = narrowed({ boards: ["Open"], keys: [], policy: true })
      expect(shards.policy).toBe(true)
      expect(shards.policy_boards).toEqual(["Logos", "Open"])
      expect(shards.agents).toBe(0 + 1 + 1 + 1)
    })
  })

  // Nineteen, seventeen and sixteen agents ran per round by hand; the split
  // lands near that for the same board.
  it("counts the agents a round runs", () => {
    expect(reviewShards(KB_BOARDS, kbLedger(), null).agents).toBe(3 + 7 + 7 + 1)
  })
})

// The sample artboard's planted cards (board-prep README, 견본 아트보드에 심은 것):
// a marked assumption, an unmarked colour, and a swatch painted with a colour
// other than the value written on it. The board's own decoration is left out.
const SAMPLE_DECORATION = [
  "#FFFFFF",
  "#F6F7F8",
  "#E3E5E8",
  "#222222",
  "#5B6168",
  "#1B6DA6",
  "#06809B",
]

describe("boardValues", () => {
  const sample = () =>
    boardValues(
      readRepoFile(DESIGN_MD_BOARD_PREP_SAMPLE_BOARD),
      kbLedger(),
      SAMPLE_DECORATION
    )

  it("finds the ledger keys the board names, in board order", () => {
    expect(sample().keys).toEqual([
      "color.group.kb-yellow-positive",
      "web.desktop.color.surface.f2",
      "web.desktop.type.body.obank",
      "web.desktop.color.branch.hours",
    ])
  })

  it("pulls the colours that are on the board but not in the ledger, by card", () => {
    expect(sample().not_in_ledger).toEqual([
      { value: "#FFE9A6", where: "누른 상태의 바탕", marked: true },
      { value: "#3366CC", where: "링크 글자", marked: false },
      { value: "#F46611", where: "지점 결과 영업시간 숫자", marked: false },
    ])
  })

  it("reads a short hex and a lower-case hex as the ledger colour they are", () => {
    const html = `<x-dc><article><h2>a</h2><div style="background: #ffbc00"></div>
<p>#fff</p></article></x-dc>`
    expect(boardValues(html, kbLedger(), ["#FFFFFF"]).not_in_ledger).toEqual([])
  })

  it("leaves out colours in the helmet styles and in comments", () => {
    const html = `<x-dc><helmet><style>a{color:#123456}</style></helmet>
<!-- #654321 --><article><h2>a</h2></article></x-dc>`
    expect(boardValues(html, kbLedger(), []).not_in_ledger).toEqual([])
  })

  describe("a ledger key with Korean in it", () => {
    const ledger = {
      entries: [{ key: "color.강조", value: "#0054A6" }],
    }
    const keysOn = (text: string) =>
      boardValues(`<x-dc><p>${text}</p></x-dc>`, ledger, []).keys

    it("is found", () => {
      expect(keysOn("color.강조 #0054A6")).toEqual(["color.강조"])
    })

    it("is found at the end of a sentence", () => {
      expect(keysOn("버튼 색은 color.강조.")).toEqual(["color.강조"])
    })

    // The particle reads as part of the name, which no ledger key has. Board
    // cards print a key on its own, so this is a limit, not a goal.
    it("is not found with a particle joined to it", () => {
      expect(keysOn("color.강조는 버튼 색")).toEqual([])
    })
  })

  it.each([
    "web.desktop.color.surface.f2는 바탕",
    "web.desktop.color.surface.f2.",
  ])("finds a ledger key with no Korean in it in %s", (text) => {
    const html = `<x-dc><p>${text}</p></x-dc>`
    expect(boardValues(html, kbLedger(), []).keys).toEqual([
      "web.desktop.color.surface.f2",
    ])
  })

  it.each(["--brand", "grade.a-"])(
    "finds the ledger key %s, which starts or ends with a mark",
    (key) => {
      const ledger = { entries: [{ key, value: "#0054A6" }] }
      const html = `<x-dc><p>${key}</p></x-dc>`
      expect(boardValues(html, ledger, []).keys).toEqual([key])
    }
  )

  it("does not find a ledger key in a longer name that goes on in Korean", () => {
    const ledger = { entries: [{ key: "color.brand", value: "#0054A6" }] }
    const html = "<x-dc><p>color.brand.강조</p></x-dc>"
    expect(boardValues(html, ledger, []).keys).toEqual([])
  })

  // Limits, not goals: neither text names the key itself. Reading one key too
  // many only hands one more board to the reviser.
  it.each(["color.brand.* 묶음", "color.brand강조"])(
    "counts %s as naming color.brand",
    (text) => {
      const ledger = { entries: [{ key: "color.brand", value: "#0054A6" }] }
      const html = `<x-dc><p>${text}</p></x-dc>`
      expect(boardValues(html, ledger, []).keys).toEqual(["color.brand"])
    }
  )

  it("finds a ledger key the board's script carries in its data", () => {
    const html = `<x-dc><p>{{ item.key }}</p></x-dc><script type="text/x-dc">
class Component extends DCLogic { renderVals() { return { items: [{ key: "web.desktop.color.surface.f2" }] } } }
</script>`
    expect(boardValues(html, kbLedger(), []).keys).toEqual([
      "web.desktop.color.surface.f2",
    ])
  })

  it("reads a colour the board's script computes, with no card", () => {
    const html = `<x-dc><p>a</p></x-dc><script type="text/x-dc">
class Component extends DCLogic { renderVals() { return { bg: "#ABCDEF" } } }
</script>`
    expect(boardValues(html, kbLedger(), []).not_in_ledger).toEqual([
      { value: "#ABCDEF", where: "renderVals", marked: false },
    ])
  })
})

describe("decorationColours", () => {
  const brief = `# 보드 명세

## (2) 표지 어휘

발행 알약 테두리 #111111.

## (3) 보드 꾸밈

- 바탕 #FFFFFF, 카드 #f6f7f8
- 구분선 #E3E5E8

### 공통 머리

<p style="color: #5B6168">머리</p>

## (4) 대체 서체

Noto Sans KR. #999999
`

  it("reads the decoration colours from the brief's section (3), sub-headings included", () => {
    expect(decorationColours(brief)).toEqual([
      "#FFFFFF",
      "#F6F7F8",
      "#E3E5E8",
      "#5B6168",
    ])
  })

  it("is null when the brief has no section (3)", () => {
    expect(decorationColours("# 보드 명세\n\n## (4) 대체 서체\n")).toBeNull()
  })
})

// The merging agent only groups; the numbers people read are counted here.
// An axis is counted from what its agents found, the totals after grouping.
describe("countRound", () => {
  type Severity = "block" | "warn" | "note"
  const found = (id: string, severity: Severity) => ({ id, severity })
  const part = (axis: number, more: Partial<ReviewPart> = {}): ReviewPart => ({
    axis,
    part: "Main",
    failed: false,
    checked: 10,
    confirmed: 9,
    not_measured: [],
    findings: [],
    ...(axis === 3 ? { rulings: 1 } : {}),
    ...more,
  })
  const clean = [part(1), part(2), part(3), part(4)]
  const round = (more: object = {}) => ({
    round: 1,
    by_board: {},
    other_owners: [],
    policy_decisions: [{ same_as_decisions_json: true }],
    parts: clean,
    ...more,
  })
  const passes = (counted: ReturnType<typeof countRound>) =>
    counted.axes?.map((a) => a.pass)

  it("passes every axis of a round with no finding", () => {
    const counted = countRound(round())
    expect(counted.totals).toEqual({ findings: 0, block: 0, warn: 0, note: 0 })
    expect(passes(counted)).toEqual([true, true, true, true])
    expect(counted.axes?.[0]).toEqual({
      axis: 1,
      name: "원자료 대조",
      pass: true,
      checked: 10,
      confirmed: 9,
      blocks: 0,
      warns: 0,
      notes: 0,
      not_measured: [],
    })
  })

  it("fails only the axis that blocks, over all its agents", () => {
    const counted = countRound(
      round({
        by_board: { Main: [found("a", "block"), found("b", "warn")] },
        parts: [
          part(1),
          part(2, { findings: [found("b", "warn")] }),
          part(2, { part: "Open", findings: [found("a", "block")] }),
          part(3),
          part(4),
        ],
      })
    )
    expect(passes(counted)).toEqual([true, false, true, true])
    expect(counted.axes?.[1]).toMatchObject({
      checked: 20,
      confirmed: 18,
      blocks: 1,
      warns: 1,
      notes: 0,
    })
    expect(counted.totals).toEqual({ findings: 2, block: 1, warn: 1, note: 0 })
  })

  it("counts a finding two axes made once in the totals and once an axis", () => {
    const counted = countRound(
      round({
        by_board: { Main: [found("a+b", "block")] },
        parts: [
          part(1),
          part(2, { findings: [found("a", "warn")] }),
          part(3),
          part(4, { findings: [found("b", "block")] }),
        ],
      })
    )
    expect(counted.totals).toEqual({ findings: 1, block: 1, warn: 0, note: 0 })
    expect(counted.axes?.map((a) => [a.blocks, a.warns])).toEqual([
      [0, 0],
      [0, 1],
      [0, 0],
      [1, 0],
    ])
  })

  it("fails an axis with an agent that did not answer and names that part", () => {
    const counted = countRound(
      round({
        parts: [
          part(1, { not_measured: ["그림 색"] }),
          { axis: 1, part: "group-ci", failed: true },
          part(2),
          part(3),
          part(4),
        ],
      })
    )
    expect(counted.axes?.[0]).toMatchObject({
      pass: false,
      checked: 10,
      not_measured: ["그림 색", "group-ci: 갈래 실패"],
    })
    expect(passes(counted)).toEqual([false, true, true, true])
  })

  it.each([
    ["a ruling differs", [true, false], false],
    ["every ruling agrees", [true, true], true],
  ])("rules the policy axis when %s", (_, same, pass) => {
    const policy_decisions = same.map((same_as_decisions_json) => ({
      same_as_decisions_json,
    }))
    const parts = [...clean.slice(0, 2), part(3, { rulings: 2 }), part(4)]
    const counted = countRound(round({ policy_decisions, parts }))
    expect(passes(counted)).toEqual([true, true, pass, true])
  })

  it.each([
    ["the list", undefined],
    ["every ruling", []],
    ["one ruling", [{ same_as_decisions_json: true }]],
  ])("does not pass the policy axis when the file lost %s", (_, kept) => {
    const parts = [...clean.slice(0, 2), part(3, { rulings: 2 }), part(4)]
    const counted = countRound(round({ policy_decisions: kept, parts }))
    expect(passes(counted)).toEqual([true, true, false, true])
  })

  it("passes the policy axis when there was nothing to rule on", () => {
    const parts = [...clean.slice(0, 2), part(3, { rulings: 0 }), part(4)]
    const counted = countRound(round({ policy_decisions: [], parts }))
    expect(passes(counted)).toEqual([true, true, true, true])
  })

  // The merging agent copies the parts, so one can be left out or cut short.
  it("counts a listed part the file lacks as a failed one", () => {
    const listed = [
      { axis: 2, part: "Main" },
      { axis: 2, part: "Open" },
    ]
    const counted = countRound(round(), listed)
    expect(passes(counted)).toEqual([true, false, true, true])
    expect(counted.axes?.[1]?.not_measured).toEqual(["Open: 갈래 실패"])
  })

  it("leaves out an axis the round did not run", () => {
    const listed = [{ axis: 2, part: "Main" }]
    const counted = countRound(round({ parts: [part(2)] }), listed)
    expect(counted.axes?.map((a) => a.axis)).toEqual([2])
  })

  it.each([undefined, null])("fails a part whose findings are %s", (lost) => {
    const parts = [{ ...part(1), findings: lost }, ...clean.slice(1)]
    const counted = countRound(round({ parts }))
    expect(passes(counted)).toEqual([false, true, true, true])
    expect(counted.axes?.[0]?.not_measured).toEqual(["Main: 갈래 실패"])
  })

  it("counts no axis when the parts are no list", () => {
    expect(countRound(round({ parts: null })).axes).toBeUndefined()
  })

  it("does not pass an axis no agent answered for", () => {
    const counted = countRound(round({ parts: clean.slice(1) }))
    expect(passes(counted)).toEqual([false, true, true, true])
    expect(counted.axes?.[0]?.not_measured).toEqual(["갈래 결과 없음"])
  })

  it("counts only the totals of a round the user's corrections made", () => {
    const counted = countRound({
      by_board: { Main: [found("u2-01", "block")] },
      other_owners: [],
    })
    expect(counted).toEqual({
      totals: { findings: 1, block: 1, warn: 0, note: 0 },
    })
  })

  it("counts the earlier onboarding's round as its file does", () => {
    const kb = JSON.parse(readRepoFile(DESIGN_MD_BOARD_PREP_KB_REVIEW))
    expect(countRound(kb).totals).toEqual(kb.totals)
    const all = [...Object.values(kb.by_board).flat(), ...kb.other_owners]
    const parts = [1, 2, 3, 4].map((axis) =>
      part(axis, {
        findings: all.filter((f) => [f.axis].flat().includes(axis)),
        ...(axis === 3 ? { rulings: kb.policy_decisions.length } : {}),
      })
    )
    const counts = (list: Array<Record<string, unknown>> = []) =>
      list.map(({ axis, pass, blocks, warns, notes }) => ({
        axis,
        pass,
        blocks,
        warns,
        notes,
      }))
    expect(counts(countRound({ ...kb, parts }).axes as never)).toEqual(
      counts(kb.axes)
    )
  })
})
