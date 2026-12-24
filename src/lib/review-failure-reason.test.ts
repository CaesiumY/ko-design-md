import { spawnSync } from "node:child_process"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterAll, describe, expect, it } from "vitest"
import { parse } from "yaml"
import { defined } from "./defined"

interface Step {
  id?: string
  name?: string
  if?: string
  run?: string
}

const workflow = parse(
  readFileSync(".github/workflows/claude-code-review.yml", "utf8")
) as { jobs: Record<string, { steps: Array<Step> }> }
const steps = Object.values(workflow.jobs).flatMap((job) => job.steps)
const at = steps.findIndex((s) => s.name === "Report why the review failed")

const dir = mkdtempSync(join(tmpdir(), "review-failure-"))
afterAll(() => rmSync(dir, { recursive: true, force: true }))

// The step runs on a Linux runner. A PC without bash or jq skips it.
const canRun = ["bash", "jq"].every(
  (tool) => spawnSync(tool, ["--version"]).status === 0
)

function report(content: string | undefined) {
  const file = join(dir, "result.json")
  if (content !== undefined) writeFileSync(file, content)
  const run = defined(steps[at]?.run, "the step's script")
  const { status, stdout } = spawnSync("bash", ["-e", "-c", run], {
    encoding: "utf8",
    env: { ...process.env, EXECUTION_FILE: content === undefined ? "" : file },
  })
  expect(status).toBe(0)
  return stdout.trimEnd()
}

const ended = (result: object) =>
  JSON.stringify([{ type: "system" }, { type: "result", ...result }])
const failed = (result: string) =>
  ended({ subtype: "success", is_error: true, result })

describe("the review workflow's failure report", () => {
  it("runs right after the review step, only when that step failed", () => {
    expect(steps[at - 1]?.id).toBe("claude-review")
    expect(steps[at]?.if).toBe(
      "failure() && steps.claude-review.outcome == 'failure'"
    )
  })

  it.skipIf(!canRun).each([
    ["the result text", failed("API Error: 529"), "API Error: 529"],
    [
      "the errors of a run that ended without a text",
      ended({
        subtype: "error_max_turns",
        is_error: false,
        errors: ["a", "b"],
      }),
      "a%0Ab",
    ],
    [
      "a text of several lines as one escaped line",
      failed("100%\r\n::set-output name=a::b"),
      "100%25%0D%0A::set-output name=a::b",
    ],
    [
      "the last of several results",
      '[{"type":"result","is_error":true,"result":"first"},{"type":"result","is_error":true,"result":"last"}]',
      "last",
    ],
    [
      "the errors ahead of a long text that gets cut",
      ended({ is_error: true, result: "x".repeat(4000), errors: ["a"] }),
      `a%0A${"x".repeat(3998)} … (truncated)`,
    ],
    [
      "one message per line",
      '{"type":"system"}\n{"type":"result","is_error":true,"result":"x"}',
      "x",
    ],
    [
      "a long text, cut and marked",
      failed("x".repeat(4001)),
      `${"x".repeat(4000)} … (truncated)`,
    ],
    [
      "a blank text",
      failed(" "),
      "the result has no message (subtype: success)",
    ],
    [
      "no text at all",
      ended({ subtype: "error_max_turns", is_error: true }),
      "the result has no message (subtype: error_max_turns)",
    ],
    [
      "a success without its text, which is the review",
      ended({ subtype: "success", is_error: false, result: "review" }),
      "the result is a success, so the action failed after the review",
    ],
    [
      "a file without a result",
      '[{"type":"system"}, 1]',
      "the result file has no result message",
    ],
    ["a blank file", "\n", "the result file has no result message"],
    ["broken JSON", "{oops", "the result file could not be read as JSON"],
  ])("prints %s", (_, content, reason) => {
    expect(report(content)).toBe(`::error::Claude review failed: ${reason}`)
  })

  it.skipIf(!canRun).each([
    ["missing", undefined],
    ["empty", ""],
  ])("says so when the file is %s", (_, content) => {
    expect(report(content)).toMatch(/^::error::.*no execution result file/)
  })
})
