// Whether a branch changes rule files together with content, for the rule-first
// order in CLAUDE.md 「기여 관례」. CLI wrapper: scripts/check-rule-order.ts.
//
// Only the kinds of file are read, not whether the content leans on the rule.
// That is why this warns and never fails.

const RULE_FILE =
  /^(?:\.claude\/rules\/|docs\/adr\/|CODING_STANDARDS\.md$|CLAUDE\.md$)/

/**
 * Documents a rule change rewrites with it, since they repeat the rule: root
 * `.md` files, `docs/`, the PR template, `.md` under `.claude/`. One that leans
 * on a rule not yet on main goes unwarned. The use-design-md skill is content,
 * since it ships to other repositories.
 */
const RULE_COPY =
  /^(?:[^/]+\.md$|docs\/|\.github\/PULL_REQUEST_TEMPLATE\.md$|\.claude\/(?!skills\/use-design-md\/).*\.md$)/

/** A line of a commit message, with a reason after the name. */
const TRAILER = /^Rules-With-Content:[ \t]*\S/m

/** A change that has both kinds of file. */
export interface MixedRuleChange {
  rules: Array<string>
  /** Every changed file that is neither a rule file nor a copy of one. */
  content: Array<string>
}

/**
 * The rule files and the content among `files`, or null when either is missing
 * or one of the branch's commit `messages` carries the trailer.
 */
export function mixedRuleChange(
  files: ReadonlyArray<string>,
  messages: ReadonlyArray<string>
): MixedRuleChange | null {
  const rules = files.filter((file) => RULE_FILE.test(file))
  const content = files.filter(
    (file) => !RULE_FILE.test(file) && !RULE_COPY.test(file)
  )
  if (rules.length === 0 || content.length === 0) return null
  return messages.some((message) => TRAILER.test(message))
    ? null
    : { rules, content }
}

/** The warning for `change`, as lines to print. */
export function ruleOrderLines({
  rules,
  content,
}: MixedRuleChange): Array<string> {
  return [
    "[rule-order] 경고(실패 아님): 규칙 파일과 내용 파일을 함께 바꿨다. " +
      "내용 파일이 아직 main 에 없는 규칙에 기대면 규칙만 별도 PR 로 먼저 머지한다" +
      "(CLAUDE.md 「기여 관례」). 함께 바꾸는 것이 맞으면 커밋 메시지에 " +
      "`Rules-With-Content: <이유>` 줄을 단다.",
    "  규칙 파일:",
    ...rules.map((file) => `    ${file}`),
    "  내용 파일:",
    ...content.map((file) => `    ${file}`),
  ]
}
