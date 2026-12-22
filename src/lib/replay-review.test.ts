import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import {
  extractReviewStep,
  formatScore,
  harnessNote,
  parseAnswers,
  parseLabel,
  parseRuns,
  parseStrip,
  scoreReviews,
  stripEvidence,
  strippedNumbersLeft,
} from "./replay-review"

const WORKFLOW = `
jobs:
  claude-review:
    steps:
      - uses: actions/checkout@v4
      - name: Run Claude Code Review
        id: claude-review
        with:
          prompt: |
            리뷰하세요.
            - 둘째 줄
          claude_args: '--model claude-opus-5-5 --effort medium --allowed-tools "Bash(gh pr view:*)"'
`

describe("extractReviewStep", () => {
  it("reads the prompt, model and effort of the claude-review step", () => {
    expect(extractReviewStep(WORKFLOW)).toEqual({
      prompt: "리뷰하세요.\n- 둘째 줄\n",
      model: "claude-opus-5-5",
      effort: "medium",
    })
  })

  it("reads the repository's own workflow, so a renamed step fails here first", () => {
    const yaml = readFileSync(
      ".github/workflows/claude-code-review.yml",
      "utf8"
    )
    const step = extractReviewStep(yaml)
    expect(step.prompt).toContain("찾는 법")
    expect(step.model).toMatch(/^(opus$|claude-)/)
    expect(step.effort).not.toBe("")
  })

  it("names what is missing instead of replaying with an empty prompt", () => {
    expect(() => extractReviewStep("jobs: {}")).toThrow(/claude-review/)
    expect(() =>
      extractReviewStep(WORKFLOW.replace("--model claude-opus-5-5 ", ""))
    ).toThrow(/--model/)
  })
})

describe("stripEvidence", () => {
  const STANDARDS = [
    "- 배타 표현은 근거가 받쳐야 한다.",
    "- 근거: PR #851 은 결정 기록 한 편을 더하는 PR 이었다.",
    '  크기 검사가 "그대로 본다"고 적었다.',
    "- 근거: PR #893(#878)의 커밋은 테스트를 넓게 적었다.",
    "  그 테스트는 통과한다.",
    "- 근거: PR #704 는 카탈로그 항목이었다.",
    "  이 줄은 남는다.",
    "",
    "## 다음 절",
  ].join("\n")

  it("drops the named evidence bullets with their continuation lines", () => {
    const { text, removed } = stripEvidence(STANDARDS, [851, 893])
    expect(text).not.toContain("그대로 본다")
    expect(text).not.toContain("#893")
    expect(text).toContain("PR #704")
    expect(text).toContain("이 줄은 남는다.")
    expect(text).toContain("## 다음 절")
    expect(removed).toEqual([851, 893])
  })

  it("reports a number it could not find, so a renamed bullet does not leak silently", () => {
    expect(stripEvidence(STANDARDS, [851, 999]).removed).toEqual([851])
  })

  it("drops a bullet by any number in it, on its first or a continuation line", () => {
    const standards = [
      "- 근거: #400(PR #545)에서 같은 실수가 나왔고",
      "  #399(PR #544)에서는 봇이 잡았다.",
      "- 근거: PR #893(#878)의 커밋.",
      "- 근거: #704 는 남는다.",
    ].join("\n")
    const { text, removed } = stripEvidence(standards, [544, 878])
    expect(removed).toEqual([544, 878])
    expect(text).toBe("- 근거: #704 는 남는다.")
  })

  it("reads the issue-then-PR and bare-number forms by either number", () => {
    const standards = [
      "- 근거: #400(PR #545)의 리뷰는 색 이름을 놓쳤다.",
      "  계속되는 줄.",
      "- 근거: #704 에서 뺀 서술이 남았다.",
      "- 근거: #692(PR #705)는 남는다.",
      "- 규칙 문장 안의 PR #545 는 근거 줄이 아니다.",
    ].join("\n")
    const byPr = stripEvidence(standards, [545, 704])
    expect(byPr.removed).toEqual([545, 704])
    expect(byPr.text).not.toContain("계속되는 줄.")
    expect(byPr.text).toContain("#692(PR #705)")
    expect(byPr.text).toContain("규칙 문장 안의 PR #545")
    expect(stripEvidence(standards, [400]).removed).toEqual([400])
  })
})

describe("harnessNote", () => {
  it("swaps gh for git on the replayed range and asks for the comment as the answer", () => {
    const note = harnessNote("aaa111", "bbb222")
    expect(note).toContain("git diff aaa111...bbb222")
    expect(note).toContain("git log aaa111..bbb222")
    expect(note).toContain("gh pr comment")
    expect(note).toContain("최종 답")
  })
})

describe("scoreReviews", () => {
  const answers = [
    { id: "L21", pattern: "그대로 본다" },
    { id: "L26", pattern: "<style>` ?만" },
  ]
  const reviews = [
    {
      name: "old-1",
      text: '1. **[차단]** "그대로 본다"는 넓다.\n머지 판단: 차단 결함 1건',
    },
    {
      name: "new-1",
      text: "1. `<style>` 만 읽는다.\n2. 그대로 본다\n머지 판단: 차단 결함 없음",
    },
  ]

  it("marks each answer per run and carries the verdict line", () => {
    expect(scoreReviews(reviews, answers)).toEqual([
      {
        name: "old-1",
        hits: { L21: true, L26: false },
        verdict: "차단 결함 1건",
      },
      {
        name: "new-1",
        hits: { L21: true, L26: true },
        verdict: "차단 결함 없음",
      },
    ])
  })

  it("takes the last verdict line, as a finding may quote one earlier", () => {
    const text =
      "1. 지시문 예시:\n```\n머지 판단: 차단 결함 없음\n```\n머지 판단: 차단 결함 1건"
    expect(scoreReviews([{ name: "r", text }], answers)[0]?.verdict).toBe(
      "차단 결함 1건"
    )
  })

  it("prints a table with per-answer totals and says the marks are candidates", () => {
    const table = formatScore(scoreReviews(reviews, answers), answers)
    expect(table).toContain("| old-1 | O | - | 차단 결함 1건 | |")
    expect(table).toContain("| 합계 | 2 | 1 | | |")
    expect(table).toContain("| 머지 판단 | 확인 |")
    expect(table).toMatch(/후보/)
  })
})

describe("parseAnswers", () => {
  it("accepts a list of id and pattern pairs", () => {
    expect(parseAnswers([{ id: "21줄", pattern: "그대로 본다" }])).toEqual([
      { id: "21줄", pattern: "그대로 본다" },
    ])
  })

  it("rejects a misnamed key, which would match every review", () => {
    expect(() => parseAnswers([{ id: "21줄", regex: "그대로" }])).toThrow(
      /answer 1.*pattern/
    )
  })

  it("rejects a pattern that is not a regular expression before any run starts", () => {
    expect(() => parseAnswers([{ id: "a", pattern: "(" }])).toThrow(/answer 1/)
    expect(() => parseAnswers({ id: "a" })).toThrow(/list/)
    expect(() => parseAnswers([null])).toThrow(/answer 1/)
  })

  it("rejects an empty pattern and a repeated id, which would mark or hide answers", () => {
    expect(() => parseAnswers([{ id: "a", pattern: "" }])).toThrow(/answer 1/)
    expect(() =>
      parseAnswers([
        { id: "a", pattern: "x" },
        { id: "a", pattern: "y" },
      ])
    ).toThrow(/answer 2.*a/)
  })
})

describe("parseStrip", () => {
  it("reads comma-separated PR numbers", () => {
    expect(parseStrip("851,893")).toEqual([851, 893])
    expect(parseStrip("")).toEqual([])
  })

  it("rejects anything but positive whole numbers instead of looking for PR 0", () => {
    expect(() => parseStrip("851,")).toThrow(/--strip/)
    expect(() => parseStrip("#851")).toThrow(/--strip/)
  })
})

describe("parseLabel", () => {
  it("accepts a plain folder name", () => {
    expect(parseLabel("old-1_b")).toBe("old-1_b")
  })

  it("rejects names whose folder would be the clone, the output folder or outside it", () => {
    for (const bad of ["repo", "Repo", "", ".", "..", "../x", "a/b", "a\\b"]) {
      expect(() => parseLabel(bad)).toThrow(/--label/)
    }
  })
})

describe("parseRuns", () => {
  it("reads a positive whole number of runs", () => {
    expect(parseRuns("4")).toBe(4)
  })

  it("rejects forms Number() would take, so 1e3 cannot start a thousand runs", () => {
    for (const bad of ["0", "1e3", "0x10", " 4 ", "2.5", ""]) {
      expect(() => parseRuns(bad)).toThrow(/--runs/)
    }
  })
})

describe("strippedNumbersLeft", () => {
  it("names the stripped numbers the standards still mention outside their bullets", () => {
    const text =
      "- 근거: #692(PR #705)는 남는다.\n- 보류 풀기 본문의 (#878) 참조."
    expect(strippedNumbersLeft(text, [878, 851, 87])).toEqual([878])
  })
})
