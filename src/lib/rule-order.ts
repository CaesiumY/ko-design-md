// Whether a branch changes rule files together with others. A PR whose content
// leans on a rule that is not on main yet is judged by main's rules, so the
// rule goes first in a PR of its own (CLAUDE.md 「기여 관례」). CLI wrapper:
// scripts/check-rule-order.ts.
//
// Only the kinds of file are read, not whether the content leans on the rule.
// That is why this warns and never fails.

const RULE_FILE =
  /^(?:\.claude\/rules\/|docs\/adr\/|CODING_STANDARDS\.md$|CLAUDE\.md$)/

/** A line of a commit message, with a reason after the name. */
const TRAILER = /^Rules-With-Content:[ \t]*\S/m

/** A change that has both kinds of file. */
export interface MixedRuleChange {
  rules: Array<string>
  /** Every changed file that is not a rule file. */
  others: Array<string>
}

/**
 * The two kinds of file among `files`, or null when only one kind changed, or
 * one of the branch's commit `messages` carries the trailer.
 */
export function mixedRuleChange(
  files: ReadonlyArray<string>,
  messages: ReadonlyArray<string>
): MixedRuleChange | null {
  const rules = files.filter((file) => RULE_FILE.test(file))
  const others = files.filter((file) => !RULE_FILE.test(file))
  if (rules.length === 0 || others.length === 0) return null
  return messages.some((message) => TRAILER.test(message))
    ? null
    : { rules, others }
}

/** The warning for `change`, as lines to print. */
export function ruleOrderLines({
  rules,
  others,
}: MixedRuleChange): Array<string> {
  return [
    "[rule-order] 경고(실패 아님): 규칙 파일과 그 밖의 파일을 함께 바꿨다. " +
      "그 밖의 파일이 아직 main 에 없는 규칙에 기대면 규칙만 별도 PR 로 먼저 머지한다" +
      "(CLAUDE.md 「기여 관례」). 함께 바꾸는 것이 맞으면 커밋 메시지에 " +
      "`Rules-With-Content: <이유>` 줄을 단다.",
    "  규칙 파일:",
    ...rules.map((file) => `    ${file}`),
    "  그 밖의 파일:",
    ...others.map((file) => `    ${file}`),
  ]
}
