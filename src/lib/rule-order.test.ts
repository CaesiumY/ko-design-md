import { describe, expect, it } from "vitest"
import { mixedRuleChange, ruleOrderLines } from "./rule-order"

const RULES = [
  ".claude/rules/preview.md",
  "docs/adr/0015-preview.md",
  "CODING_STANDARDS.md",
  "CLAUDE.md",
]
const CONTENT = ["src/lib/a.ts", "public/preview/toss/preview.html"]

describe("mixedRuleChange", () => {
  it("splits a change that has both rule files and others", () => {
    for (const rule of RULES) {
      expect(mixedRuleChange([CONTENT[0]!, rule], []), rule).toEqual({
        rules: [rule],
        others: [CONTENT[0]],
      })
    }
    expect(mixedRuleChange([...RULES, ...CONTENT], [])).toEqual({
      rules: RULES,
      others: CONTENT,
    })
  })

  it("is null when only one kind changed, or nothing did", () => {
    expect(mixedRuleChange(RULES, [])).toBeNull()
    expect(mixedRuleChange(CONTENT, [])).toBeNull()
    expect(mixedRuleChange([], [])).toBeNull()
  })

  it("does not take a neighbouring name for a rule file", () => {
    for (const file of [
      ".claude/rules-old/a.md",
      ".claude/skills/x/SKILL.md",
      "docs/adr.md",
      "docs/agents/domain.md",
      "docs/CLAUDE.md",
      "CLAUDE.md.bak",
      "src/docs/adr/x.md",
    ]) {
      expect(mixedRuleChange([file, "src/lib/a.ts"], []), file).toBeNull()
      expect(mixedRuleChange([file, "CLAUDE.md"], []), file).not.toBeNull()
    }
  })

  it("is null when a commit of the branch says why they go together", () => {
    const mixed = ["CLAUDE.md", "src/lib/a.ts"]
    for (const message of [
      "feat: x\n\nRules-With-Content: 새 명령의 설명이다\n",
      "feat: x\r\n\r\nRules-With-Content: 이유\r\nCo-Authored-By: a <a@b>\r\n",
    ]) {
      expect(mixedRuleChange(mixed, ["fix: y", message]), message).toBeNull()
    }
    for (const message of [
      "feat: x\n\nRules-With-Content:\n",
      "feat: x\n\nRules-With-Content:  \nCo-Authored-By: a <a@b>",
      "feat: x\n\n  Rules-With-Content: 띄운 줄",
      "feat: x\n\n메시지에 Rules-With-Content: 이유 를 단다",
    ]) {
      expect(mixedRuleChange(mixed, [message]), message).not.toBeNull()
    }
  })
})

describe("ruleOrderLines", () => {
  it("calls itself a warning, lists the two kinds apart, and names the trailer", () => {
    const text = ruleOrderLines({
      rules: ["CLAUDE.md"],
      others: ["src/lib/a.ts"],
    }).join("\n")
    expect(text).toContain("경고")
    expect(text).not.toContain("FAILED")
    expect(text).toMatch(
      /규칙 파일:\n +CLAUDE\.md\n.*그 밖의 파일:\n +src\/lib\/a\.ts/
    )
    expect(text).toContain("Rules-With-Content: ")
  })
})
