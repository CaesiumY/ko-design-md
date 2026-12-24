// Warns when this branch changes rule files together with content, before a PR
// is open for the CI review to say so. Local only, and never a failure:
//
//   pnpm check:rule-order [--base <ref>]
//
// What counts as a rule file and the message live in src/lib/rule-order.ts.
import { mixedRuleChange, ruleOrderLines } from "../src/lib/rule-order"
import { commitsSince, git, gitOrNull, parseBase } from "./git-range"

const base = parseBase(process.argv.slice(2))
// Null when the base is not in this clone or shares no history with the
// branch. There is nothing to compare then, and nothing to warn about.
const from = gitOrNull("merge-base", base, "HEAD")?.trim() ?? null

if (from !== null) {
  // Commits only, as a PR carries them: in the merge preflight the working tree
  // also holds the base's newer edits. Both names of a moved file count.
  const files = git("diff", "--name-only", "--no-renames", "-z", from, "HEAD")
    .split("\0")
    .filter(Boolean)
  const messages = commitsSince(base).map((commit) => commit.message)
  const mixed = mixedRuleChange(files, messages)
  if (mixed !== null) {
    for (const line of ruleOrderLines(mixed)) console.log(line)
  }
}
