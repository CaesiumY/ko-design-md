import { describe, expect, it } from "vitest"
import {
  DESIGN_MD_BOARD_PREP_KB_LEDGER,
  readRepoFile,
} from "../../../../../src/lib/skill-asset-paths"
import { buildResearchDigest } from "./digest"
import { GRADES } from "./ledger"
import type { LedgerEntry } from "./ledger"

// The research digest spells the value ledger out for the research agent:
// one block per entry, each with its grade and a `Source:` line, the same
// line the crawl corpus labels its pages with.

const kbLedger = () => JSON.parse(readRepoFile(DESIGN_MD_BOARD_PREP_KB_LEDGER))

// A block is everything from one `### ` heading to the next heading.
const blocksOf = (digest: string): Array<string> =>
  digest.split(/^(?=#{2,3} )/m).filter((part) => part.startsWith("### "))

const entry = (over: Partial<LedgerEntry>): LedgerEntry => ({
  key: "web.mobile.color.tab",
  section: "color",
  label: "탭 글자",
  value: "#E2E0DA",
  grade: "관측",
  layer: "web-mobile",
  usage: "하단 탭의 꺼진 글자",
  ids: ["home-375/color"],
  source_url: "https://www.example.co.kr/",
  ...over,
})

describe("research digest", () => {
  it("gives every KB ledger entry one block with its grade and Source line", () => {
    const ledger = kbLedger()
    const blocks = blocksOf(buildResearchDigest(ledger))
    expect(blocks).toHaveLength(8)
    for (const [i, e] of (ledger.entries as Array<LedgerEntry>).entries()) {
      const block = blocks.find((b) => b.includes(`\`${e.key}\``))
      expect(block, `no block for ${e.key} (entry ${i})`).toBeDefined()
      expect(block).toMatch(/^- 등급: (발행|관측|스크린샷 판독|미확인)$/m)
      expect(block).toContain(`\nSource: ${e.source_url}\n`)
    }
  })

  it("writes the older grade name of the reference ledger as one of the four", () => {
    const digest = buildResearchDigest(kbLedger())
    expect(digest).not.toContain("관측(미발행)")
    const grades = [...digest.matchAll(/^- 등급: (.+)$/gm)].map((m) => m[1])
    expect(grades).toEqual([
      "발행",
      "관측",
      "관측",
      "관측",
      "관측",
      "관측",
      "관측",
      "관측",
    ])
    for (const g of grades) expect(GRADES).toContain(g)
  })

  it("carries the value, its props and the evidence ids as written", () => {
    const digest = buildResearchDigest({
      entries: [
        entry({
          section: "component",
          key: "web.mobile.button",
          value: "#FFBC00",
          props: { 반경: "8px", 글자: "#222222" },
          ids: ["home-375/components.button", "home-375/radius"],
        }),
      ],
    })
    expect(digest).toContain("- 값: `#FFBC00`")
    expect(digest).toContain("- 속성: 반경 `8px`, 글자 `#222222`")
    expect(digest).toContain(
      "- 근거 id: `home-375/components.button`, `home-375/radius`"
    )
  })

  // A value with a line break or a backtick would break the block's lines.
  it("keeps a block's lines whole when a value spans lines or has a backtick", () => {
    const digest = buildResearchDigest({
      entries: [entry({ value: "a`b\nc", detail: "둘째\n줄" })],
    })
    expect(digest).toContain("- 값: ``a`b c``")
    expect(digest).toContain("- 설명: 둘째 줄")
  })

  it("groups the blocks under one heading per section, in ledger order", () => {
    const digest = buildResearchDigest({
      entries: [
        entry({ key: "a", section: "color" }),
        entry({ key: "b", section: "type", value: "16px" }),
        entry({ key: "c", section: "color", value: "#F2F2F2" }),
      ],
    })
    const headings = [...digest.matchAll(/^## (.+)$/gm)].map((m) => m[1])
    expect(headings).toEqual(["color", "type"])
    expect(digest.indexOf("`c`")).toBeLessThan(digest.indexOf("## type"))
  })

  it("says it is no brand publication and how to cite a block", () => {
    const head = buildResearchDigest({ entries: [entry({})] }).split("\n## ")[0]
    expect(head).toContain("크롤 코퍼스가 아니다")
    expect(head).toContain("Source:")
  })
})
