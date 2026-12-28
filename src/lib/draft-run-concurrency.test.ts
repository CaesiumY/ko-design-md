import { readFileSync } from "node:fs"
import { parse } from "yaml"
import { describe, expect, it } from "vitest"
import { defined } from "./defined"

interface Workflow {
  concurrency: { group: string; "cancel-in-progress": boolean | string }
  jobs: Record<string, { if: string }>
}

interface Pull {
  number: number
  draft: boolean
  fork: boolean
}

const REPOSITORY = "owner/repo"

// Every run gets its own id and head commit, so a group named after either is seen to cancel
// nothing.
const contextOf = ({ number, draft, fork }: Pull, run: number) => ({
  repository: REPOSITORY,
  run_id: 100 + run,
  event: {
    pull_request: {
      number,
      draft,
      head: {
        sha: `commit-${run}`,
        repo: { full_name: fork ? "someone/repo" : REPOSITORY },
      },
      user: { login: "someone" },
    },
  },
})

type Context = ReturnType<typeof contextOf>

// The expressions these workflows use (`==`, `!=`, `&&`, `||`, a path into `github`) read the
// same in JavaScript. A path `contextOf` leaves out would name every run's group alike.
const evaluate = (expression: string, github: Context) =>
  defined(
    new Function("github", `return (${expression})`)(github) as
      string | number | boolean | undefined,
    `a value for ${expression.trim()}`
  )

// Takes the runs in the order GitHub starts them. A run joins its group before its job's `if:`
// is read, so one that will be skipped still cancels an earlier run.
function runsThatFinish(file: string, pulls: Array<Pull>): Array<number> {
  const { concurrency, jobs } = parse(
    readFileSync(`.github/workflows/${file}`, "utf8")
  ) as Workflow
  expect(concurrency["cancel-in-progress"]).toBe(true)
  const condition = defined(Object.values(jobs)[0], `the job in ${file}`).if
  const runs = pulls.map((pull, i) => {
    const github = contextOf(pull, i)
    const group = concurrency.group.replace(
      /\$\{\{(.+?)\}\}/g,
      (_, expression: string) => String(evaluate(expression, github))
    )
    return { group, works: evaluate(condition, github) === true }
  })
  return runs.flatMap(({ group, works }, i) =>
    works && !runs.slice(i + 1).some((later) => later.group === group)
      ? [i]
      : []
  )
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
