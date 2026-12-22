import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { DESIGN_MD_BOARD_PREP_KB_ADOPTED } from "../../../../../src/lib/skill-asset-paths"
import { adoptedEvidence } from "./ledger"
import { checkReportFormat, checkReportValues } from "./report"

const clean = `# 조사 리포트

## 요약

대표색은 #FFBC00 이다(published-c001).
`

describe("checkReportFormat", () => {
  it("passes a report with no placeholder and no forbidden character", () => {
    expect(checkReportFormat(clean, [])).toEqual([])
  })

  it("names each placeholder phrase with its line", () => {
    const text = `${clean}\n글자 크기는 TODO\n\n말투는 (작성 예정)\n`
    expect(checkReportFormat(text, [])).toEqual([
      "line 7: placeholder TODO",
      "line 9: placeholder 작성 예정",
    ])
  })

  it("names a middle dot, the list mark the catalog does not use", () => {
    const text = `${clean}\n글꼴은 KB금융체\u00B7KB Text 를 쓴다\n`
    expect(checkReportFormat(text, [])).toEqual([
      "line 7: forbidden character \u00B7 (U+00B7); list with commas",
    ])
  })

  it("asks for a 남은 것 section naming every task the rounds left", () => {
    expect(checkReportFormat(clean, ["logo-files", "voice-guide"])).toEqual([
      "no 남은 것 section, but the follow-up rounds left 2 tasks",
    ])
    const left = `${clean}\n## 남은 것\n\n- logo-files: 로고 파일의 색\n`
    expect(checkReportFormat(left, ["logo-files", "voice-guide"])).toEqual([
      "the 남은 것 section does not name voice-guide",
    ])
  })

  it("does not count a task named outside the 남은 것 section", () => {
    const text = `## 남은 것\n\n- logo-files\n\n## 요약\n\nvoice-guide 는 보았다\n`
    expect(checkReportFormat(text, ["logo-files", "voice-guide"])).toEqual([
      "the 남은 것 section does not name voice-guide",
    ])
  })
})

describe("checkReportValues", () => {
  const evidence = adoptedEvidence(
    JSON.parse(
      readFileSync(join(process.cwd(), DESIGN_MD_BOARD_PREP_KB_ADOPTED), "utf8")
    )
  )

  it("passes colours and sizes the adopted facts carry, in any case", () => {
    const text = "발행 노랑 #F8A70C, 관측 바탕 #f2f2f2, 제목 18px/27px."
    expect(checkReportValues(text, evidence)).toEqual({ blocks: [], warns: [] })
  })

  it("blocks a colour no adopted fact carries", () => {
    const text = "강조색은 #F46600 과 #3366CC 다."
    expect(checkReportValues(text, evidence).blocks).toEqual([
      "#3366CC is in no adopted fact",
    ])
  })

  it("reads a short hex and a colour function as colours too", () => {
    const text = "보조색은 #36c 이고, 글자는 rgb(1, 2, 3) 다."
    expect(checkReportValues(text, evidence).blocks).toEqual([
      "#3366CC is in no adopted fact",
      "rgb(1, 2, 3) is in no adopted fact",
    ])
  })

  it("warns on a size no adopted fact carries", () => {
    const text = "본문은 14px, 제목은 31px 이다."
    expect(checkReportValues(text, evidence)).toEqual({
      blocks: [],
      warns: ["31px is in no adopted fact"],
    })
  })

  it("warns on a size that stands in a fact only as part of a longer one", () => {
    const fact = [
      { id: "c1", kinds: ["관측"], text: "gap 14px, 0.5rem", urls: [] },
    ]
    expect(checkReportValues("간격 4px, 5rem, 14px.", fact).warns).toEqual([
      "4px is in no adopted fact",
      "5rem is in no adopted fact",
    ])
  })
})
