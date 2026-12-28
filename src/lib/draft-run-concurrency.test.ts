import { readFileSync } from "node:fs"
import { parse } from "yaml"
import { describe, expect, it } from "vitest"
import { defined } from "./defined"

interface Workflow {
  concurrency: { group: string; "cancel-in-progress": boolean }
  jobs: Record<string, { if: string }>
}

interface Pull {
  number: number
  draft: boolean
  fork: boolean
}

const REPOSITORY = "owner/repo"

const contextOf = ({ number, draft, fork }: Pull) => ({
  repository: REPOSITORY,
  event: {
    pull_request: {
      number,
      draft,
      head: { repo: { full_name: fork ? "someone/repo" : REPOSITORY } },
      user: { login: "someone" },
    },
  },
})

// The expressions these workflows use (`==`, `!=`, `&&`, `||`, a path into `github`) read the
// same in JavaScript.
const evaluate = (expression: string, pull: Pull): boolean | number =>
  new Function("github", `return (${expression})`)(contextOf(pull)) as
    boolean | number

// The runs that do their work, given the events in the order GitHub starts them. A run joins its
// group before its job's `if:` is read, so one that will be skipped still cancels an earlier run.
function runsThatFinish(file: string, pulls: Array<Pull>): Array<number> {
  const { concurrency, jobs } = parse(
    readFileSync(`.github/workflows/${file}`, "utf8")
  ) as Workflow
  const condition = defined(Object.values(jobs)[0], `the job in ${file}`).if
  const groups = pulls.map((pull) =>
    concurrency.group.replace(/\$\{\{(.+?)\}\}/g, (_, expression: string) =>
      String(evaluate(expression, pull))
    )
  )
  return pulls.flatMap((pull, i) => {
    const cancelled =
      concurrency["cancel-in-progress"] &&
      groups.lastIndexOf(defined(groups[i], "a run's group")) !== i
    return !cancelled && evaluate(condition, pull) ? [i] : []
  })
}

describe.each([
  ["claude-code-review.yml", false],
  ["dco.yml", true],
])("%s", (file, fork) => {
  const draft = { number: 1, draft: true, fork }
  const ready = { number: 1, draft: false, fork }

  it("finishes the run of a PR marked ready when the draft push before it starts later", () => {
    expect(runsThatFinish(file, [ready, draft])).toEqual([0])
  })

  it("finishes the same run when the draft push starts first", () => {
    expect(runsThatFinish(file, [draft, ready])).toEqual([1])
  })

  it("cancels the earlier run when a ready PR gets another push", () => {
    expect(runsThatFinish(file, [ready, ready])).toEqual([1])
  })

  it("leaves another PR's run alone", () => {
    expect(runsThatFinish(file, [ready, { ...ready, number: 2 }])).toEqual([
      0, 1,
    ])
  })
})
