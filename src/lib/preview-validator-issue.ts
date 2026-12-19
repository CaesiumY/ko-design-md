import type { ValidationIssue } from "./draft-validator"

export function block(
  rule: string,
  section: string,
  fix: string
): ValidationIssue {
  return { severity: "block", rule, section, fix }
}

export function warn(
  rule: string,
  section: string,
  fix: string
): ValidationIssue {
  return { severity: "warn", rule, section, fix }
}
