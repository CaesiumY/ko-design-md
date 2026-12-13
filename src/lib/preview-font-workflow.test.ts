import { readFileSync } from "node:fs"
import { join } from "node:path"
import { parse } from "yaml"
import { describe, expect, it } from "vitest"
import { defined } from "./defined"
import { DEFAULT_BUDGET_MINUTES } from "./preview-font-args"

// The font check lives in three places that have to agree: the workflow, the
// script it runs, and the package.json entry both mention. Three things a typo
// would undo without a failing run to show it: that a PR editing the check runs
// it (a manual run is impossible before the workflow
// file is on main), that the check is never one of the merge gates, and that
// the script's read budget ends before the job's time limit does.

const root = process.cwd()
const read = (path: string) => readFileSync(join(root, path), "utf8")

interface Workflow {
  on: {
    schedule?: Array<{ cron: string }>
    workflow_dispatch?: { inputs?: Record<string, { default?: string }> }
    pull_request?: { paths?: Array<string> }
  }
  jobs: Record<
    string,
    {
      "timeout-minutes"?: number
      steps: Array<{ run?: string; if?: string }>
    }
  >
}

const workflow = parse(read(".github/workflows/preview-fonts.yml")) as Workflow
const script = read("scripts/check-preview-fonts.ts")

describe("preview-fonts workflow", () => {
  it("runs weekly, by hand, and on pull requests", () => {
    const crons = workflow.on.schedule ?? []
    expect(crons).toHaveLength(1)
    const [minute, hour, dayOfMonth, month, dayOfWeek] = defined(
      crons[0],
      "the schedule entry"
    ).cron.split(" ")
    // A fixed minute, hour and weekday, and `*` for the day of month and month:
    // once a week and nothing more often.
    expect([dayOfMonth, month]).toEqual(["*", "*"])
    expect(`${minute}${hour}${dayOfWeek}`).toMatch(/^\d+\d+\d$/)
    expect(workflow.on.workflow_dispatch).toBeDefined()
    expect(workflow.on.pull_request).toBeDefined()
  })

  it("sets a job time limit well past the script's read budget", () => {
    // The budget is what ends a stalled font server with failure lines; the job
    // limit only has to leave room for installing and one read in flight.
    const limits = Object.values(workflow.jobs).map((j) => j["timeout-minutes"])
    expect(limits.length).toBeGreaterThan(0)
    for (const limit of limits)
      expect(limit).toBeGreaterThanOrEqual(DEFAULT_BUDGET_MINUTES + 10)
  })

  it("lists the workflow, the script and the files the script imports directly among the PR paths", () => {
    const paths = workflow.on.pull_request?.paths ?? []
    const imported = [...script.matchAll(/from "(\.\.?\/[^"]+)"/g)].map((m) =>
      defined(m[1], "an import path")
    )
    expect(imported.length).toBeGreaterThan(0)
    const wanted = [
      ".github/workflows/preview-fonts.yml",
      "scripts/check-preview-fonts.ts",
      "public/preview/**",
      // `../src/lib/x` and `./x` resolve from scripts/, both to a .ts file.
      ...imported.map((i) =>
        i.startsWith("../") ? `${i.slice(3)}.ts` : `scripts/${i.slice(2)}.ts`
      ),
    ]
    expect(wanted.filter((w) => !paths.includes(w))).toEqual([])
  })

  it("lists the files the judging module imports among the PR paths", () => {
    // Its verdicts come out of them, so a change there needs the check too.
    const imported = [
      ...read("src/lib/preview-font-health.ts").matchAll(/from "\.\/([^"]+)"/g),
    ].map((m) => `src/lib/${m[1]}.ts`)
    expect(imported.length).toBeGreaterThan(0)
    const paths = workflow.on.pull_request?.paths ?? []
    expect(imported.filter((i) => !paths.includes(i))).toEqual([])
  })

  it("opens the PR's own files on a pull request and the deployed site otherwise", () => {
    const steps = Object.values(workflow.jobs).flatMap((j) => j.steps)
    const forPr = steps.find((s) => s.if?.includes("== 'pull_request'"))
    const forSite = steps.find((s) => s.if?.includes("!= 'pull_request'"))
    expect(forPr?.run).toBe("pnpm check:preview-fonts --local")
    expect(forSite?.run).toContain("--site")
    expect(workflow.on.workflow_dispatch?.inputs?.site).toMatchObject({
      default: "https://www.getdesign.kr",
    })
  })

  it("is not one of the jobs that decide a merge", () => {
    // Not a list of CI's jobs, which would break on an unrelated new job: it
    // is enough that CI never runs this check and this file never defines a
    // job under the name of one that gates a merge.
    const ci = parse(read(".github/workflows/ci.yml")) as Workflow
    expect(read(".github/workflows/ci.yml")).not.toContain(
      "check:preview-fonts"
    )
    for (const gate of ["build", "contrast", "e2e", "dco"])
      expect(Object.keys(workflow.jobs)).not.toContain(gate)
    expect(Object.keys(ci.jobs)).not.toContain("fonts")
  })

  it("names a package.json script that exists", () => {
    const pkg = JSON.parse(read("package.json")) as {
      scripts: Record<string, string>
    }
    expect(pkg.scripts["check:preview-fonts"]).toBe(
      "tsx scripts/check-preview-fonts.ts"
    )
  })
})
