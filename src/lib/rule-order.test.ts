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
  it("splits a change that has both rule files and content", () => {
    for (const rule of RULES) {
      expect(mixedRuleChange([CONTENT[0]!, rule], []), rule).toEqual({
        rules: [rule],
        content: [CONTENT[0]],
      })
    }
    expect(mixedRuleChange([...RULES, ...CONTENT], [])).toEqual({
      rules: RULES,
      content: CONTENT,
    })
  })

  it("is null when only one kind changed, or nothing did", () => {
    expect(mixedRuleChange(RULES, [])).toBeNull()
    expect(mixedRuleChange(CONTENT, [])).toBeNull()
    expect(mixedRuleChange([], [])).toBeNull()
  })

  it("does not count the documents that repeat a rule as content", () => {
    for (const file of [
      "CONTRIBUTING.md",
      "GLOSSARY.md",
      ".github/PULL_REQUEST_TEMPLATE.md",
      "docs/rule-copies.md",
      "docs/preview-standard-example.html",
      ".claude/agents/preview-html-author.md",
      ".claude/skills/design-md/references/rubric-preview.md",
    ]) {
      expect(mixedRuleChange(["CLAUDE.md", file], []), file).toBeNull()
      expect(
        mixedRuleChange(["CLAUDE.md", file, "src/lib/a.ts"], []),
        file
      ).toEqual({ rules: ["CLAUDE.md"], content: ["src/lib/a.ts"] })
    }
  })

  it("counts every other file as content", () => {
    for (const file of [
      "services/toss.md",
      "package.json",
      ".github/workflows/ci.yml",
      ".claude/skills/design-md/scripts/a.mjs",
      ".claude/skills/use-design-md/SKILL.md",
      "src/docs/a.md",
      "src/.claude/a.md",
      "docs-old/a.md",
      ".claude-plugin/README.md",
      ".github/PULL_REQUEST_TEMPLATE.md.bak",
    ]) {
      expect(mixedRuleChange(["CLAUDE.md", file], []), file).toEqual({
        rules: ["CLAUDE.md"],
        content: [file],
      })
    }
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
      content: ["src/lib/a.ts"],
    }).join("\n")
    expect(text).toContain("경고")
    expect(text).not.toContain("FAILED")
    expect(text).toMatch(
      /규칙 파일:\n +CLAUDE\.md\n.*내용 파일:\n +src\/lib\/a\.ts/
    )
    expect(text).toContain("Rules-With-Content: ")
  })
})
