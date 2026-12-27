import { spawnSync } from "node:child_process"
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { pathToFileURL } from "node:url"
import { afterAll, describe, expect, it } from "vitest"
import { STAGED_CONTRAST_RULE } from "./staged-contrast-report"
import type { MachineReport } from "./staged-contrast-report"

// scripts/observe-staged-contrast.ts (the onboarding loop's Stage 9a3) needs a
// browser to measure, which `pnpm test` does not have. A missing browser is
// tested for real: PLAYWRIGHT_BROWSERS_PATH at an empty directory makes
// `chromium.launch()` reject as it does on a machine that never installed one.

const ROOT = process.cwd()
const CLI_TIMEOUT = 60_000
const STAGED = "scripts/fixtures/samsung-one-ui-2ead71d-parent.html"
const scratch = mkdtempSync(join(tmpdir(), "observe-staged-"))
const noBrowsers = mkdtempSync(join(tmpdir(), "observe-staged-no-browser-"))

afterAll(() => {
  rmSync(scratch, { recursive: true, force: true })
  rmSync(noBrowsers, { recursive: true, force: true })
})

function run(
  args: Array<string>,
  env: Record<string, string> = {}
): { status: number | null; out: string } {
  const r = spawnSync(
    process.execPath,
    ["--import", "tsx", "scripts/observe-staged-contrast.ts", ...args],
    {
      cwd: ROOT,
      encoding: "utf8",
      timeout: CLI_TIMEOUT,
      env: { ...process.env, ...env },
    }
  )
  return { status: r.status, out: `${r.stdout}${r.stderr}` }
}

const readJson = (path: string): MachineReport =>
  JSON.parse(readFileSync(path, "utf8")) as MachineReport

describe("observe-staged-contrast CLI — arguments", () => {
  it("refuses an unknown argument", { timeout: CLI_TIMEOUT }, () => {
    const r = run(["--stage", STAGED])
    expect(r.status).toBe(2)
    expect(r.out).toContain("Unknown argument")
  })

  it(
    "refuses a flag whose value is the next flag",
    { timeout: CLI_TIMEOUT },
    () => {
      const r = run(["--staged", "--json-out", join(scratch, "a.json")])
      expect(r.status).toBe(2)
      expect(r.out).toContain("requires a value")
    }
  )

  it(
    "refuses an empty value, which would name the current folder",
    { timeout: CLI_TIMEOUT },
    () => {
      const out = join(scratch, "h.json")
      const r = run(["--staged", STAGED, "--json-out", out, "--pictures", ""])
      expect(r.status).toBe(2)
      expect(r.out).toContain("--pictures requires a value")
    }
  )

  it(
    "needs both the staged preview and the report path",
    { timeout: CLI_TIMEOUT },
    () => {
      expect(run(["--staged", STAGED]).status).toBe(2)
      expect(run(["--json-out", join(scratch, "b.json")]).status).toBe(2)
    }
  )

  it(
    "refuses a staged preview that does not exist",
    { timeout: CLI_TIMEOUT },
    () => {
      const r = run([
        "--staged",
        join(scratch, "missing.html"),
        "--json-out",
        join(scratch, "c.json"),
      ])
      expect(r.status).toBe(2)
      expect(r.out).toContain("missing.html")
    }
  )

  it(
    "refuses an iteration that is not a positive integer",
    { timeout: CLI_TIMEOUT },
    () => {
      const r = run([
        "--staged",
        STAGED,
        "--json-out",
        join(scratch, "d.json"),
        "--iteration",
        "two",
      ])
      expect(r.status).toBe(2)
      expect(r.out).toContain("--iteration")
    }
  )

  it(
    "refuses a picture folder that cannot be one",
    { timeout: CLI_TIMEOUT },
    () => {
      const file = join(scratch, "pictures.txt")
      writeFileSync(file, "")
      const out = join(scratch, "g.json")
      const r = run(["--staged", STAGED, "--json-out", out, "--pictures", file])
      expect(r.status).toBe(2)
      expect(r.out).toContain(`--pictures ${file}`)
      expect(readFileSync(file, "utf8")).toBe("")
    }
  )

  it(
    "refuses a staged path that is a directory",
    { timeout: CLI_TIMEOUT },
    () => {
      // EISDIR would end in exit 1, which the skill gives no meaning to.
      const r = run([
        "--staged",
        scratch,
        "--json-out",
        join(scratch, "e.json"),
      ])
      expect(r.status).toBe(2)
      expect(r.out).toContain("not a file")
    }
  )

  it(
    "refuses a design.md that is missing or is not a file",
    { timeout: CLI_TIMEOUT },
    () => {
      for (const path of [join(scratch, "missing.md"), scratch]) {
        const r = run([
          "--staged",
          STAGED,
          "--json-out",
          join(scratch, "f.json"),
          "--design-md",
          path,
        ])
        expect(r.status).toBe(2)
        expect(r.out).toContain(`--design-md ${path}`)
      }
    }
  )

  it(
    "will not overwrite a reviewer report named by mistake",
    { timeout: CLI_TIMEOUT },
    () => {
      // preview-review-{M}.json has `issues` and `verdict` too. Only the
      // machine envelope may be joined; anything else is a wrong path.
      const path = join(scratch, "preview-review-1.json")
      const review = JSON.stringify({
        score: 8,
        passed: true,
        iteration: 1,
        rubric: [],
        issues: [],
        verdict: "ok",
      })
      writeFileSync(path, review)
      const r = run(["--staged", STAGED, "--json-out", path])
      expect(r.status).toBe(2)
      expect(r.out).toContain("not a machine report")
      expect(readFileSync(path, "utf8")).toBe(review)
    }
  )

  it(
    "ends with exit 2, not a stack trace, when the report cannot be written",
    { timeout: CLI_TIMEOUT },
    () => {
      // The parent of the report path is a file, so no directory can be made
      // for it; checked before measuring so no sweep is thrown away.
      const blocker = join(scratch, "blocker")
      writeFileSync(blocker, "")
      const r = run(
        ["--staged", STAGED, "--json-out", join(blocker, "report.json")],
        { PLAYWRIGHT_BROWSERS_PATH: noBrowsers }
      )
      expect(r.status).toBe(2)
      expect(r.out).toContain("cannot write")
      expect(r.out).toContain("before measuring")
    }
  )

  it(
    "refuses to join a report from a different iteration",
    { timeout: CLI_TIMEOUT },
    () => {
      // Merging iteration 2's observation into iteration 1's report would
      // leave the report claiming iteration 1 with nothing to say otherwise.
      const path = join(scratch, "preview-review-machine-other.json")
      const gate = JSON.stringify({
        machine: true,
        tool: "validate-preview",
        schema: 1,
        iteration: 1,
        issues: [],
        verdict: "0 block / 0 warn — deterministic preview checks passed",
      })
      writeFileSync(path, gate)
      const r = run(
        ["--staged", STAGED, "--json-out", path, "--iteration", "2"],
        { PLAYWRIGHT_BROWSERS_PATH: noBrowsers }
      )
      expect(r.status).toBe(2)
      expect(r.out).toContain("iteration")
      expect(readFileSync(path, "utf8")).toBe(gate)
    }
  )

  it(
    "refuses a report whose issues are not issue objects",
    { timeout: CLI_TIMEOUT },
    () => {
      // `[null]` passes `Array.isArray` but is not an issue object.
      const path = join(scratch, "preview-review-machine-null.json")
      const gate = JSON.stringify({
        machine: true,
        tool: "validate-preview",
        schema: 1,
        iteration: 1,
        issues: [null],
        verdict: "0 block / 0 warn — x",
      })
      writeFileSync(path, gate)
      const r = run(["--staged", STAGED, "--json-out", path], {
        PLAYWRIGHT_BROWSERS_PATH: noBrowsers,
      })
      expect(r.status).toBe(2)
      expect(readFileSync(path, "utf8")).toBe(gate)
    }
  )

  it(
    "will not overwrite a report it cannot read",
    { timeout: CLI_TIMEOUT },
    () => {
      // A half-written or hand-edited file is somebody's 9a2 result. Replacing
      // it with a fresh envelope would throw the gate's findings away quietly.
      const path = join(scratch, "garbled.json")
      writeFileSync(path, "{ not json")
      const r = run(["--staged", STAGED, "--json-out", path])
      expect(r.status).toBe(2)
      expect(readFileSync(path, "utf8")).toBe("{ not json")
    }
  )
})

describe("observe-staged-contrast CLI — without a browser", () => {
  const env = { PLAYWRIGHT_BROWSERS_PATH: noBrowsers }

  it(
    "finishes with exit 0 and a skipped report of its own",
    { timeout: CLI_TIMEOUT },
    () => {
      const out = join(scratch, "standalone.json")
      const r = run(["--staged", STAGED, "--json-out", out], env)
      expect(r.status, r.out).toBe(0)
      const report = readJson(out)
      const render = report.render
      expect(render && Object.keys(render)).toEqual(["skipped"])
      const reason = render && "skipped" in render ? render.skipped.reason : ""
      expect(reason).toMatch(/\S/)
      expect(report.issues).toEqual([])
      expect(report.verdict).toContain("skipped")
    }
  )

  it(
    "ends the same way when Playwright itself cannot be loaded",
    { timeout: CLI_TIMEOUT },
    () => {
      const hook = join(scratch, "no-playwright.mjs")
      writeFileSync(
        hook,
        `import { registerHooks } from "node:module"
registerHooks({
  resolve(name, context, next) {
    if (name === "playwright") throw new Error("no playwright here")
    return next(name, context)
  },
})
`
      )
      const out = join(scratch, "no-playwright.json")
      const r = run(["--staged", STAGED, "--json-out", out], {
        NODE_OPTIONS: `--import ${pathToFileURL(hook).href}`,
      })
      expect(r.status, r.out).toBe(0)
      expect(readJson(out).render).toEqual({
        skipped: { reason: expect.stringContaining("no playwright here") },
      })
    }
  )

  it(
    "says on a line of its own that nothing read from the rendered page was measured, and why",
    { timeout: CLI_TIMEOUT },
    () => {
      const out = join(scratch, "said-aloud.json")
      const r = run(["--staged", STAGED, "--json-out", out], env)
      expect(r.status, r.out).toBe(0)
      const render = readJson(out).render
      const reason = render && "skipped" in render ? render.skipped.reason : ""
      expect(r.out.split("\n")).toContain(
        `NOT MEASURED: contrast and everything else read from the rendered page (${reason})`
      )
    }
  )

  it(
    "leaves no picture of an earlier draft behind, and touches nothing else",
    { timeout: CLI_TIMEOUT },
    () => {
      const dir = join(scratch, "pictures")
      mkdirSync(dir)
      for (const name of ["light-375-01.png", "dark-1440-12.png", "mine.png"]) {
        writeFileSync(join(dir, name), "")
      }
      const out = join(scratch, "stale-pictures.json")
      const r = run(
        ["--staged", STAGED, "--json-out", out, "--pictures", dir],
        env
      )
      expect(r.status, r.out).toBe(0)
      expect(readdirSync(dir)).toEqual(["mine.png"])
    }
  )

  it(
    "joins the 9a2 report without disturbing it",
    { timeout: CLI_TIMEOUT },
    () => {
      const out = join(scratch, "preview-review-machine-1.json")
      const gate: MachineReport = {
        machine: true,
        tool: "validate-preview",
        schema: 1,
        iteration: 1,
        passed: true,
        metrics: {
          light: { matched: 1, total: 2 },
          dark: { matched: 1, total: 2 },
        },
        issues: [
          { severity: "warn", rule: "iframe-js-defer", section: "x", fix: "y" },
        ],
        verdict: "0 block / 1 warn — deterministic preview checks passed",
      }
      writeFileSync(out, JSON.stringify(gate, null, 2))
      const r = run(
        ["--staged", STAGED, "--json-out", out, "--iteration", "1"],
        env
      )
      expect(r.status, r.out).toBe(0)
      const report = readJson(out)
      const own = [
        "machine",
        "tool",
        "schema",
        "passed",
        "metrics",
        "issues",
      ] as const
      for (const key of own) {
        expect(report[key], key).toEqual(gate[key])
      }
      expect(report.render).toHaveProperty("skipped")
      expect(report.issues.some((i) => i.rule === STAGED_CONTRAST_RULE)).toBe(
        false
      )
      expect(report.verdict).toMatch(/^0 block \/ 1 warn — /)
    }
  )
})
