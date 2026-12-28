import { spawnSync } from "node:child_process"
import {
  existsSync,
  globSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join, posix } from "node:path"
import ts from "typescript"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { parse } from "yaml"
import { captured, defined } from "./defined"

interface Step {
  id?: string
  name?: string
  if?: string
  run?: string
  uses?: string
  env?: Record<string, string>
  with?: Record<string, string | number>
  "continue-on-error"?: boolean
}

const workflow = parse(readFileSync(".github/workflows/ci.yml", "utf8")) as {
  jobs: { contrast: { steps: Array<Step> } }
}
const steps = workflow.jobs.contrast.steps
const selfCheckAt = steps.findIndex(
  (s) => s.run === "pnpm audit:contrast --self-check"
)
const mutationsAt = steps.findIndex(
  (s) => s.run === "pnpm audit:contrast:mutations"
)
const decide = steps.find((s) => s.id === "measurer")
const listed = (decide?.env?.["MEASURER_FILES"] ?? "").trim().split(/\s+/)

// The files a page names in a double-quoted `src` or `href` that starts with `/`,
// which the self-check serves from `public/`. A path with no file there is left
// out: it loads nothing. What a style sheet loads by `url()` is not read.
function loadedFromPublic(page: string): Array<string> {
  const refs = readFileSync(page, "utf8").matchAll(/(?:src|href)="\/([^"]+)"/g)
  return [...refs]
    .map((m) => `public/${captured(m, 1)}`)
    .filter((path) => existsSync(path))
}

function withImports(entries: Array<string>): Array<string> {
  const seen = new Set<string>()
  const visit = (file: string): void => {
    if (seen.has(file)) return
    seen.add(file)
    const { importedFiles } = ts.preProcessFile(readFileSync(file, "utf8"))
    for (const { fileName } of importedFiles) {
      const path = fileName.startsWith("@/")
        ? posix.join("src", fileName.slice(2))
        : posix.join(posix.dirname(file), fileName)
      if (!fileName.startsWith(".") && !fileName.startsWith("@/")) continue
      visit(
        defined(
          [`${path}.ts`, `${path}.tsx`, path].find((p) => existsSync(p)),
          `the file ${file} imports as ${fileName}`
        )
      )
    }
  }
  entries.forEach(visit)
  return [...seen]
}

describe("the contrast job's mutation step", () => {
  it("runs right after the self-check, and fails the job when it fails", () => {
    expect(selfCheckAt).toBeGreaterThan(-1)
    expect(mutationsAt).toBeGreaterThan(selfCheckAt)
    expect(steps[mutationsAt]?.["continue-on-error"]).toBeUndefined()
  })

  it("runs only when the step before it says the measuring code changed", () => {
    expect(steps.slice(selfCheckAt + 1, mutationsAt)).toEqual([decide])
    expect(steps[mutationsAt]?.if).toBe(
      "steps.measurer.outputs.changed == 'true'"
    )
  })

  it("lists the files they import, the pages the self-check opens and what those load", () => {
    const oracle = readFileSync("scripts/audit-contrast-oracle.ts", "utf8")
    const shipped = [
      ...oracle.matchAll(/\/(preview\/[\w-]+\/preview\.html)`/g),
    ].map((m) => `public/${captured(m, 1)}`)
    expect(shipped).toContain("public/preview/samsung-one-ui/preview.html")
    const fixtures = globSync("scripts/fixtures/**/*.html")
    expect([...listed].sort()).toEqual(
      [
        ...new Set([...shipped, ...fixtures].flatMap(loadedFromPublic)),
        ...shipped,
        ...withImports([
          "scripts/audit-contrast.ts",
          "scripts/check-contrast-mutations.ts",
        ]),
        "scripts/fixtures",
        // The job's own fonts and OS.
        ".github/workflows/ci.yml",
      ].sort()
    )
  })

  it("takes every fixture the self-check names from the listed folder", () => {
    const oracle = readFileSync("scripts/audit-contrast-oracle.ts", "utf8")
    const folders = [...oracle.matchAll(/join\(\s*"([^"]+)",\s*"([^"]+)"/g)]
    expect(folders.length).toBeGreaterThan(0)
    for (const [, first, second] of folders)
      expect(`${first}/${second}`).toBe("scripts/fixtures")
  })
})

// The step runs on a Linux runner. A PC without bash skips it.
const canRun = spawnSync("bash", ["--version"]).status === 0

describe.skipIf(!canRun)("the step that asks what changed", () => {
  let repo: string
  beforeEach(() => {
    repo = mkdtempSync(join(tmpdir(), "measurer-"))
    git("init", "-q", "-b", "main")
  })
  afterEach(() => rmSync(repo, { recursive: true, force: true }))

  const git = (...args: Array<string>): void => {
    const identity = ["-c", "user.name=t", "-c", "user.email=t@example.com"]
    const r = spawnSync("git", [...identity, ...args], {
      cwd: repo,
      encoding: "utf8",
    })
    expect(r.status, r.stderr).toBe(0)
  }
  const commit = (files: Record<string, string | null>): void => {
    for (const [file, text] of Object.entries(files)) {
      const path = join(repo, file)
      mkdirSync(dirname(path), { recursive: true })
      if (text === null) rmSync(path)
      else writeFileSync(path, text)
    }
    git("add", "-A")
    git("commit", "-q", "--no-verify", "-m", "c")
  }
  const ask = (): { status: number | null; output: string } => {
    const file = join(repo, ".git", "step-output")
    writeFileSync(file, "")
    const run = defined(decide?.run, "the step's script")
    const { status } = spawnSync("bash", ["-e", "-c", run], {
      cwd: repo,
      encoding: "utf8",
      env: {
        ...process.env,
        MEASURER_FILES: listed.join(" "),
        GITHUB_OUTPUT: file,
      },
    })
    return { status, output: readFileSync(file, "utf8").trim() }
  }

  const COLLECTOR = "scripts/audit-contrast-collector.ts"

  it.each([
    ["a measuring file is edited", { [COLLECTOR]: "b" }, "true"],
    ["a measuring file is removed", { [COLLECTOR]: null }, "true"],
    [
      "a fixture is added",
      { "scripts/fixtures/page-overflow/new.html": "x" },
      "true",
    ],
    ["only a preview is edited", { "public/preview/a.html": "b" }, "false"],
    [
      "only a file with a similar name is added",
      { "src/lib/contrast.test.ts": "x" },
      "false",
    ],
  ])("when %s", (_, change, changed) => {
    commit({ [COLLECTOR]: "a", "public/preview/a.html": "a" })
    commit(change)
    expect(ask()).toEqual({ status: 0, output: `changed=${changed}` })
  })

  it("reads a PR's merge commit against the base, not the PR's own last commit", () => {
    commit({ [COLLECTOR]: "a", "public/preview/a.html": "a" })
    git("checkout", "-q", "-b", "pr")
    commit({ [COLLECTOR]: "b" })
    commit({ "public/preview/a.html": "b" })
    git("checkout", "-q", "main")
    commit({ "README.md": "x" })
    git("merge", "-q", "--no-ff", "--no-edit", "pr")
    expect(ask()).toEqual({ status: 0, output: "changed=true" })
  })

  it("fails, rather than skipping the mutations, when the base is not in the clone", () => {
    commit({ [COLLECTOR]: "a" })
    const r = ask()
    expect(r.status).not.toBe(0)
    expect(r.output).toBe("")
  })

  it("has the base in the clone CI makes", () => {
    const checkout = steps.find((s) => s.uses?.startsWith("actions/checkout@"))
    expect(checkout?.with?.["fetch-depth"]).toBe(2)
  })
})
