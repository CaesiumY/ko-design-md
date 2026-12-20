import { describe, expect, it } from "vitest"
import {
  approvalRecord,
  approvalStatus,
  boardHash,
  decisionRows,
  decisionsDocument,
  parseChanges,
  publishedMismatch,
  resolveChoices,
  touchedBeforeApproval,
} from "./approval"

const bytes = (text: string) => new TextEncoder().encode(text)

const DECISIONS = JSON.stringify({
  decisions: [
    {
      id: "대표색",
      question: "버튼과 강조에 어느 노랑을 쓸까요",
      options: [
        {
          key: "A",
          label: "발행한 노랑",
          what: "가이드의 #FFBC00 을 쓴다",
          evidence_ids: [],
          policy: "허용",
          policy_basis: "catalog.md",
        },
        {
          key: "B",
          label: "화면에서 센 노랑",
          what: "화면의 #FFCC00 을 쓴다",
          evidence_ids: [],
          policy: "정책이 말하지 않음",
          policy_basis: "catalog.md",
        },
      ],
      recommendation: "A",
      why: "발행값이 있다",
      board_assumption: "보드는 A 로 그렸다",
    },
    {
      id: "다크",
      question: "어두운 화면을 실을까요",
      options: [
        {
          key: "A",
          label: "보이지 않은 다크를 지어 싣는다",
          what: "관측하지 않은 값",
          evidence_ids: [],
          policy: "정책 위반",
          policy_basis: "catalog.md 출처 없는 주장",
        },
        {
          key: "B",
          label: "밝은 화면만",
          what: "다크 절을 비운다",
          evidence_ids: [],
          policy: "허용",
          policy_basis: "catalog.md",
        },
      ],
      recommendation: "B",
      why: "다크를 관측하지 못했다",
      board_assumption: "보드는 밝은 화면만 그렸다",
    },
  ],
  stop_conditions: [],
})

describe("boardHash", () => {
  it("is the same for the same files in any order", () => {
    const a = boardHash([
      { path: "x/Main.dc.html", bytes: bytes("main") },
      { path: "x/canvas.json", bytes: bytes("{}") },
    ])
    const b = boardHash([
      { path: "x/canvas.json", bytes: bytes("{}") },
      { path: "x/Main.dc.html", bytes: bytes("main") },
    ])
    expect(a.hash).toBe(b.hash)
    expect(a.hash).toMatch(/^[0-9a-f]{64}$/)
    expect(Object.keys(a.files)).toEqual(["x/Main.dc.html", "x/canvas.json"])
  })

  it("changes when a file's bytes change, or a file is renamed", () => {
    const base = boardHash([{ path: "Main.dc.html", bytes: bytes("main") }])
    const edited = boardHash([{ path: "Main.dc.html", bytes: bytes("main!") }])
    const renamed = boardHash([{ path: "Other.dc.html", bytes: bytes("main") }])
    expect(edited.hash).not.toBe(base.hash)
    expect(renamed.hash).not.toBe(base.hash)
  })
})

describe("approvalStatus", () => {
  const board = boardHash([{ path: "Main.dc.html", bytes: bytes("main") }])
  const kept = approvalRecord({
    board,
    choices: [],
    at: "2026-12-20T00:00:00Z",
  })

  it("is none before any approval", () => {
    expect(approvalStatus(null, board.hash)).toBe("none")
  })

  it("is approved while the board is the one approved", () => {
    expect(approvalStatus(kept, board.hash)).toBe("approved")
  })

  it("is stale once the board changed after approval, so the user is asked again", () => {
    const changed = boardHash([{ path: "Main.dc.html", bytes: bytes("main2") }])
    expect(approvalStatus(kept, changed.hash)).toBe("stale")
  })
})

describe("decisionRows", () => {
  it("lists every option with its policy and marks a breach unselectable", () => {
    const rows = decisionRows(DECISIONS)
    expect(rows.map((r) => [r.id, r.recommendation])).toEqual([
      ["대표색", "A"],
      ["다크", "B"],
    ])
    const dark = rows[1]?.options ?? []
    expect(dark.map((o) => [o.key, o.policy, o.selectable])).toEqual([
      ["A", "정책 위반", false],
      ["B", "허용", true],
    ])
  })

  it("refuses candidates that do not read", () => {
    expect(() => decisionRows("{")).toThrow(/decisions\.json/)
  })
})

describe("resolveChoices", () => {
  it("takes the recommendation wherever the user changed nothing", () => {
    const { choices, problems } = resolveChoices(DECISIONS, {})
    expect(problems).toEqual([])
    expect(choices).toEqual([
      { id: "대표색", key: "A", recommended: true },
      { id: "다크", key: "B", recommended: true },
    ])
  })

  it("takes the user's option for a decision they changed", () => {
    const { choices } = resolveChoices(DECISIONS, { 대표색: "B" })
    expect(choices[0]).toEqual({ id: "대표색", key: "B", recommended: false })
  })

  it("refuses an option that breaks policy, an unknown option and an unknown decision", () => {
    expect(resolveChoices(DECISIONS, { 다크: "A" }).problems).toEqual([
      expect.stringMatching(/다크.*A.*정책 위반/),
    ])
    expect(resolveChoices(DECISIONS, { 다크: "C" }).problems).toEqual([
      expect.stringMatching(/다크.*C/),
    ])
    expect(resolveChoices(DECISIONS, { 로고: "A" }).problems).toEqual([
      expect.stringMatching(/로고/),
    ])
  })

  it("asks for a change when the recommendation itself breaks policy", () => {
    const bad = JSON.parse(DECISIONS)
    bad.decisions[1].recommendation = "A"
    const text = JSON.stringify(bad)
    expect(resolveChoices(text, {}).problems).toEqual([
      expect.stringMatching(/다크.*정책 위반/),
    ])
    expect(resolveChoices(text, { 다크: "B" }).problems).toEqual([])
  })
})

describe("parseChanges", () => {
  it("reads each <id>=<key> pair, splitting at the last =", () => {
    expect(parseChanges("대표색=B, 다크=B")).toEqual({ 대표색: "B", 다크: "B" })
    expect(parseChanges("a=b=C")).toEqual({ "a=b": "C" })
    expect(parseChanges(undefined)).toEqual({})
  })

  it("refuses a pair with an empty id or key, even after trimming", () => {
    for (const given of ["=B", "대표색=", " =B", "대표색= ", "대표색=B,", ""])
      expect(() => parseChanges(given)).toThrow(/<id>=<key>/)
  })

  it("refuses the same decision named twice instead of keeping the last", () => {
    expect(() => parseChanges("대표색=A,대표색=B")).toThrow(/대표색.*twice/)
  })

  // A comma always separates pairs, so a decision id holding one cannot be
  // named here; the call fails on the piece before the comma.
  it("refuses an id with a comma, since the comma splits the pair", () => {
    expect(() => parseChanges("대표,색=B")).toThrow(/"대표"/)
  })
})

describe("decisionsDocument", () => {
  it("states each approved decision with the chosen option and whether it was the recommendation", () => {
    const { choices } = resolveChoices(DECISIONS, { 대표색: "B" })
    const doc = decisionsDocument(DECISIONS, choices)
    const block = (id: string) =>
      doc.slice(doc.indexOf(`## ${id}`)).split(/\n## /)[0] ?? ""
    expect(block("대표색")).toContain("화면에서 센 노랑")
    expect(block("대표색")).toContain("화면의 #FFCC00 을 쓴다")
    expect(block("대표색")).toContain("사용자가 바꿈")
    expect(block("다크")).toContain("밝은 화면만")
    expect(block("다크")).toContain("추천대로")
    // The breach the user never saw as a choice does not read as approved.
    expect(block("다크")).not.toContain("보이지 않은 다크를 지어 싣는다")
  })
})

describe("publishedMismatch", () => {
  const local = boardHash([
    { path: "Main.dc.html", bytes: bytes("main") },
    { path: "canvas.json", bytes: bytes("{}") },
  ]).files

  it("finds nothing when every published file has the local bytes", () => {
    expect(publishedMismatch(local, { ...local })).toEqual([])
  })

  it("names a file that differs, is missing, or is extra", () => {
    const published = boardHash([
      { path: "Main.dc.html", bytes: bytes("other") },
      { path: "Extra.dc.html", bytes: bytes("x") },
    ]).files
    const problems = publishedMismatch(local, published)
    expect(problems).toHaveLength(3)
    expect(problems.join("\n")).toMatch(/Main\.dc\.html/)
    expect(problems.join("\n")).toMatch(/canvas\.json/)
    expect(problems.join("\n")).toMatch(/Extra\.dc\.html/)
  })
})

describe("touchedBeforeApproval", () => {
  it("names the entry's files under services/ and public/ that changed, the logo aside", () => {
    const status = [
      " M services/kbstar.md",
      "?? public/preview/kbstar/preview.html",
      "?? public/logos/kbstar.webp",
      " M services/toss.md",
      " M src/lib/x.ts",
      "?? services/kbstar.tokens.json",
    ]
    expect(touchedBeforeApproval(status, "kbstar")).toEqual([
      "services/kbstar.md",
      "public/preview/kbstar/preview.html",
      "services/kbstar.tokens.json",
    ])
  })

  it("counts the logo too when its pick waits for approval", () => {
    const status = ["?? public/logos/kbstar.webp", " M public/logos/toss.webp"]
    expect(
      touchedBeforeApproval(status, "kbstar", { logoDeferred: true })
    ).toEqual(["public/logos/kbstar.webp"])
  })
})
