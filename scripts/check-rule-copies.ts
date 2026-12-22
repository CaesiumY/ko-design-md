// Holds the copies of one rule to each other — CI and local:
//
//   pnpm check:rule-copies [--base <ref>]
//
// Fails when this branch changed some copies of a group in docs/rule-copies.md
// against `--base` (default `origin/main`) and left others, or when that table
// and the markers in the documents do not match.
//
// The judgment lives in src/lib/rule-copies.ts; this file is the git plumbing
// around it.
import { existsSync, readFileSync } from "node:fs"
import { githubReads } from "../src/lib/github-pull-reads"
import { checkRuleCopies, settleCheckedCopies } from "../src/lib/rule-copies"
import {
  baseCommit,
  commitsSince,
  git,
  gitOrNull,
  lines,
  mergeHead,
  parseBase,
} from "./git-range"
import type { PartialChange } from "../src/lib/rule-copies"

const TABLE = "docs/rule-copies.md"

async function main(): Promise<void> {
  const base = parseBase(process.argv.slice(2))
  const commit = baseCommit(base)
  // Compared with where the branch left the base, so main's newer edits do not
  // read as this branch's. In the merge preflight the working tree already
  // holds those edits, so there the base itself is what it is compared with.
  const from =
    mergeHead() === commit
      ? commit
      : (gitOrNull("merge-base", commit, "HEAD")?.trim() ?? commit)

  // `-z`: git quotes a non-ASCII path otherwise, and it would not open.
  const files = new Map(
    git("ls-files", "-z", "-co", "--exclude-standard", "--", "*.md")
      .split("\0")
      .filter((file) => file !== "" && existsSync(file))
      .map((file) => [file, readFileSync(file, "utf8")])
  )
  const { broken, partial } = checkRuleCopies({
    table: files.get(TABLE) ?? "",
    files,
    baseText: (file) => gitOrNull("show", `${from}:${file}`),
  })
  const { waived, failed } = await settleCheckedCopies(
    partial,
    commitsSince(base),
    (paths) =>
      lines(
        git(
          "log",
          "--format=%H",
          "--no-merges",
          `${base}..HEAD`,
          "--",
          ...paths
        )
      ),
    githubReads(process.env),
    (line) => console.log(line)
  )

  const report = (
    { group, changed, unchanged }: PartialChange,
    settled = ""
  ): void => {
    console.error(`  묶음 \`${group}\`${settled}`)
    for (const place of changed) console.error(`    바뀜: ${place}`)
    for (const place of unchanged) console.error(`    그대로: ${place}`)
  }
  for (const problem of broken) console.error(`  ${problem}`)
  for (const change of failed) report(change)
  for (const change of waived) report(change, " (Copies-Checked 로 넘김)")
  console.log(
    `[rule-copies] ${broken.length} table issue(s), ` +
      `${failed.length} group(s) changed in part, ${waived.length} waived.`
  )
  if (broken.length > 0) {
    console.error(
      `\nFAILED: ${TABLE} 의 표와 문서의 표시가 맞지 않는다. 표시를 다는 법은 그 문서에 있다.`
    )
  }
  if (failed.length > 0) {
    console.error(
      "\nFAILED: 같은 규칙을 적은 사본 가운데 일부만 바뀌었다. 「그대로」인 곳을 읽고 뜻이 달라졌으면 함께 고친다. " +
        "모두 읽었고 고칠 것이 없으면 커밋 메시지에 아래 줄을 단다(이름 뒤에 한 칸 띄우고 이유를 적어도 된다. 이름에 다른 글자를 붙이면 읽지 않는다):"
    )
    for (const { group } of failed) console.error(`  Copies-Checked: ${group}`)
  }
  if (broken.length > 0 || failed.length > 0) process.exit(1)
}

await main()
