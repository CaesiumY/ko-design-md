import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { parse } from "yaml"
import {
  GATE_STEPS,
  LOCAL_STEPS,
  argsMismatch,
  ciPreBuildSteps,
  parseGatesArgs,
  runGates,
  stepListMismatch,
  withBase,
} from "./gates"
import { defined } from "./defined"
import type { GateStep } from "./gates"

const STEPS: ReadonlyArray<GateStep> = [
  { script: "typecheck", guards: "types" },
  { script: "lint", guards: "lint rules" },
  {
    script: "check:last-updated",
    args: ["--base", "origin/main"],
    guards: "dates",
  },
]

function harness(codes: Record<string, number | null>, keepGoing = false) {
  const ran: Array<string> = []
  const out: Array<string> = []
  const code = runGates(
    STEPS,
    (step) => {
      ran.push(step.script)
      return step.script in codes ? (codes[step.script] ?? null) : 0
    },
    (line) => out.push(line),
    { keepGoing }
  )
  return { code, ran, out }
}

describe("runGates", () => {
  it("runs every step in order and prints one success line when all pass", () => {
    const { code, ran, out } = harness({})
    expect(code).toBe(0)
    expect(ran).toEqual(["typecheck", "lint", "check:last-updated"])
    expect(out.filter((l) => /passed/.test(l))).toHaveLength(1)
    expect(out.some((l) => /FAILED/.test(l))).toBe(false)
  })

  it("stops at the first failing step, names it, and returns its nonzero code", () => {
    const { code, ran, out } = harness({ lint: 2 })
    expect(code).toBe(2)
    expect(ran).toEqual(["typecheck", "lint"])
    const failed = out.filter((l) => /FAILED/.test(l))
    expect(failed).toHaveLength(1)
    expect(failed[0]).toContain("lint")
    expect(out.some((l) => /passed/.test(l))).toBe(false)
  })

  it("says what the failing step guards, so the reader knows what broke", () => {
    const { out } = harness({ lint: 1 })
    expect(out.find((l) => /FAILED/.test(l))).toContain("lint rules")
  })

  it("treats a step with no exit code (killed by a signal) as a failure", () => {
    const ran: Array<string> = []
    const out: Array<string> = []
    const code = runGates(
      STEPS,
      (step) => {
        ran.push(step.script)
        return step.script === "typecheck" ? null : 0
      },
      (line) => out.push(line)
    )
    expect(code).not.toBe(0)
    expect(ran).toEqual(["typecheck"])
    expect(out.find((l) => /FAILED/.test(l))).toContain("typecheck")
  })

  it("names the step with its arguments, so the log shows which base ref was used", () => {
    const { out } = harness({ "check:last-updated": 1 })
    expect(out.find((l) => /FAILED/.test(l))).toContain(
      "check:last-updated --base origin/main"
    )
  })
})

describe("runGates with keepGoing", () => {
  function keepGoing(codes: Record<string, number | null>) {
    const run = harness(codes, true)
    const at = run.out.findIndex((l) => l.startsWith("[gates] FAILED steps"))
    return { ...run, summary: at === -1 ? [] : run.out.slice(at) }
  }

  it("runs the steps after a failing one and lists only the failures at the end", () => {
    const { code, ran, out, summary } = keepGoing({ lint: 3 })
    expect(code).toBe(3)
    expect(ran).toEqual(["typecheck", "lint", "check:last-updated"])
    expect(out.some((l) => /passed/.test(l))).toBe(false)
    expect(summary).toEqual([
      "[gates] FAILED steps (1 of 3):",
      "[gates]   lint (exit 3) — lint rules",
    ])
  })

  it("exits with the first failure's code and lists every failure in step order", () => {
    const { code, summary } = keepGoing({
      typecheck: null,
      "check:last-updated": 4,
    })
    expect(code).toBe(1)
    expect(summary).toEqual([
      "[gates] FAILED steps (2 of 3):",
      "[gates]   typecheck (no exit code) — types",
      "[gates]   check:last-updated --base origin/main (exit 4) — dates",
    ])
  })

  it("prints what the default run prints when every step passes", () => {
    const keptGoing = keepGoing({})
    expect(keptGoing.code).toBe(0)
    expect(keptGoing.summary).toEqual([])
    expect(keptGoing.out).toEqual(harness({}).out)
  })
})

const KEEP_RUNNING = "${{ !cancelled() && steps.install.outcome == 'success' }}"

const WORKFLOW = `
jobs:
  build:
    steps:
      - uses: actions/checkout@v7
      - name: Install dependencies
        id: install
        run: pnpm install --frozen-lockfile
      - name: Type check
        if: ${KEEP_RUNNING}
        run: pnpm typecheck
      - name: Check last_updated freshness
        if: ${KEEP_RUNNING}
        env:
          BASE_REF: origin/main
        run: pnpm check:last-updated --base "$BASE_REF"
      - name: Build
        if: ${KEEP_RUNNING}
        run: pnpm build
      - name: HTTP smoke
        run: pnpm test:http
  e2e:
    steps:
      - run: pnpm lint
`

const ciPreBuildScripts = (yaml: string): Array<string> =>
  ciPreBuildSteps(yaml).map((s) => s.script)

describe("ciPreBuildSteps", () => {
  it("lists the build job's pnpm scripts before `pnpm build`, skipping install", () => {
    expect(ciPreBuildScripts(WORKFLOW)).toEqual([
      "typecheck",
      "check:last-updated",
    ])
  })

  it("throws when the build job has no `pnpm build` step to stop at", () => {
    const noBuild = WORKFLOW.replace(
      "run: pnpm build\n      - name: HTTP smoke\n        run: pnpm test:http",
      "run: pnpm vite"
    )
    expect(() => ciPreBuildScripts(noBuild)).toThrow(/pnpm build/)
  })

  it("throws on a pre-build step that runs something other than a pnpm script", () => {
    const node = WORKFLOW.replace(
      "run: pnpm typecheck",
      "run: node scripts/some-check.mjs"
    )
    expect(() => ciPreBuildScripts(node)).toThrow(/some-check\.mjs/)
  })

  it("throws on a pre-build action that is not one of the known setup actions", () => {
    const action = WORKFLOW.replace(
      "      - name: Type check\n",
      "      - uses: some/lint-action@v1\n      - name: Type check\n"
    )
    expect(() => ciPreBuildScripts(action)).toThrow(/some\/lint-action/)
  })

  it("throws on a pre-build step with neither `run` nor `uses`", () => {
    const bare = WORKFLOW.replace(
      "      - name: Type check\n",
      "      - name: Only env\n        env:\n          X: y\n      - name: Type check\n"
    )
    expect(() => ciPreBuildScripts(bare)).toThrow(/neither `run` nor `uses`/)
  })

  it("stops reading at `pnpm build`, so steps after it are not its concern", () => {
    const after = WORKFLOW.replace(
      "        run: pnpm test:http\n",
      "        run: pnpm test:http\n      - uses: some/deploy-action@v1\n      - run: node scripts/report.mjs\n"
    )
    expect(ciPreBuildScripts(after)).toEqual([
      "typecheck",
      "check:last-updated",
    ])
  })

  it("lets the setup actions through", () => {
    const setup = WORKFLOW.replace(
      "      - uses: actions/checkout@v7\n",
      "      - uses: actions/checkout@v7\n      - uses: pnpm/action-setup@v6\n      - uses: actions/setup-node@v7\n"
    )
    expect(ciPreBuildScripts(setup)).toEqual([
      "typecheck",
      "check:last-updated",
    ])
  })

  it("throws on a pre-build step setting what its run line does not show", () => {
    const hidden: Array<[string, string]> = [
      ["continue-on-error", "true"],
      ["working-directory", "sub"],
    ]
    for (const [key, value] of hidden) {
      const keyed = WORKFLOW.replace(
        "        run: pnpm typecheck\n",
        `        run: pnpm typecheck\n        ${key}: ${value}\n`
      )
      expect(() => ciPreBuildSteps(keyed), key).toThrow(new RegExp(key))
    }
  })

  it("throws on a check or a build that a failed step before it would skip", () => {
    for (const name of ["Type check", "Build"]) {
      const step = `      - name: ${name}\n`
      const bare = WORKFLOW.replace(
        `${step}        if: ${KEEP_RUNNING}\n`,
        step
      )
      expect(() => ciPreBuildSteps(bare), name).toThrow(/has no `if`/)
    }
  })

  it("throws on an install step the conditions cannot see, which would skip every check and pass", () => {
    const install =
      "      - name: Install dependencies\n        id: install\n        run: pnpm install --frozen-lockfile\n"
    const cases: Array<[string, string, RegExp]> = [
      ["no id", WORKFLOW.replace("        id: install\n", ""), /`id: install`/],
      [
        "after a check",
        WORKFLOW.replace(install, "").replace(
          "      - name: Build\n",
          `${install}      - name: Build\n`
        ),
        /before the install step/,
      ],
      [
        "with a condition",
        WORKFLOW.replace(
          "        id: install\n",
          `        id: install\n        if: ${KEEP_RUNNING}\n`
        ),
        /sets `if`/,
      ],
    ]
    for (const [name, yaml, message] of cases) {
      expect(() => ciPreBuildSteps(yaml), name).toThrow(message)
    }
  })

  it("throws on any other condition", () => {
    for (const condition of [
      "github.event_name == 'push'",
      "always()",
      "${{ !cancelled() }}",
      "${{ !cancelled() && steps.install.outcome != 'failure' }}",
    ]) {
      for (const name of ["Type check", "Build"]) {
        const step = `      - name: ${name}\n        if: `
        const other = WORKFLOW.replace(
          `${step}${KEEP_RUNNING}`,
          `${step}${condition}`
        )
        expect(() => ciPreBuildSteps(other), `${name}: ${condition}`).toThrow(
          /sets `if`/
        )
      }
    }
  })

  it("throws on a setup action with a condition, the checks' own one among them", () => {
    const setup = WORKFLOW.replace(
      "      - uses: actions/checkout@v7\n",
      `      - uses: actions/checkout@v7\n        if: ${KEEP_RUNNING}\n`
    )
    expect(() => ciPreBuildSteps(setup)).toThrow(/sets `if`/)
  })

  // It would be skipped once a check has failed, and the checks after it would
  // run without what it sets up.
  it("throws on a setup action after install", () => {
    const late = WORKFLOW.replace(
      "      - name: Type check\n",
      "      - uses: actions/setup-node@v7\n      - name: Type check\n"
    )
    expect(() => ciPreBuildSteps(late)).toThrow(/after the install step/)
  })

  it("throws on an env variable its run line does not pass as an argument", () => {
    const env = WORKFLOW.replace(
      "        run: pnpm typecheck\n",
      "        env:\n          STRICT: '1'\n        run: pnpm typecheck\n"
    )
    expect(() => ciPreBuildSteps(env)).toThrow(/STRICT/)
  })

  it("lets the run's own read token through on the checks that read PRs on a push", () => {
    const token = WORKFLOW.replace(
      "          BASE_REF: origin/main\n",
      "          BASE_REF: origin/main\n          GITHUB_TOKEN: ${{ github.token }}\n"
    )
    for (const script of ["check:last-updated", "check:rule-copies"]) {
      const yaml = token.replace("check:last-updated", script)
      expect(ciPreBuildScripts(yaml)).toEqual(["typecheck", script])
    }
  })

  it("throws on that token anywhere else, or on any other token", () => {
    for (const [where, line] of [
      ["        run: pnpm typecheck\n", "GITHUB_TOKEN: ${{ github.token }}"],
      [
        "        run: pnpm typecheck\n",
        "GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}",
      ],
    ] as const) {
      const yaml = WORKFLOW.replace(
        where,
        `        env:\n          ${line}\n${where}`
      )
      expect(() => ciPreBuildSteps(yaml), line).toThrow(/GITHUB_TOKEN/)
    }
    for (const line of [
      "GITHUB_TOKEN: ${{ secrets.ADMIN_PAT }}",
      "GH_TOKEN: ${{ github.token }}",
    ]) {
      const yaml = WORKFLOW.replace(
        "          BASE_REF: origin/main\n",
        `          BASE_REF: origin/main\n          ${line}\n`
      )
      expect(() => ciPreBuildSteps(yaml), line).toThrow(/TOKEN/)
    }
  })

  it("reads each step's arguments as written in CI", () => {
    expect(ciPreBuildSteps(WORKFLOW)).toEqual([
      { script: "typecheck", args: [] },
      { script: "check:last-updated", args: ["--base", '"$BASE_REF"'] },
    ])
  })

  it("throws on a pnpm line it cannot read as one script, instead of skipping it", () => {
    const chained = WORKFLOW.replace(
      "run: pnpm typecheck",
      "run: pnpm typecheck && pnpm lint"
    )
    expect(() => ciPreBuildScripts(chained)).toThrow(/typecheck && pnpm lint/)
  })

  it("names a pnpm command where a script name belongs, rather than calling it a missing step", () => {
    for (const command of ["run", "exec", "dlx", "i"]) {
      const viaCommand = WORKFLOW.replace(
        "run: pnpm typecheck",
        `run: pnpm ${command} typecheck`
      )
      expect(() => ciPreBuildScripts(viaCommand), command).toThrow(
        /pnpm's own `\w+` command/
      )
    }
  })

  it("throws on a line that runs more than it names, even behind `pnpm install`", () => {
    for (const run of [
      "|\n          pnpm install\n          node scripts/extra-check.ts",
      "pnpm install $(node scripts/extra-check.ts)",
      "pnpm install `node scripts/extra-check.ts`",
      // GitHub expands `${{ }}` before the shell runs, so this is `$(…)` too.
      `"pnpm install \${{ format('{0}(node scripts/extra-check.ts)', '$') }}"`,
      // Install's arguments are pinned, so anything past them is refused.
      "pnpm install --frozen-lockfile scripts/extra-check.ts",
    ]) {
      const hidden = WORKFLOW.replace(
        "run: pnpm install --frozen-lockfile",
        `run: ${run}`
      )
      expect(() => ciPreBuildScripts(hidden), run).toThrow(/extra-check/)
    }
  })
})

describe("stepListMismatch", () => {
  it("is null when both lists match in order", () => {
    expect(stepListMismatch(["a", "b"], ["a", "b"])).toBeNull()
  })

  it("names a step CI runs that gates lacks", () => {
    expect(stepListMismatch(["a", "x", "b"], ["a", "b"])).toMatch(
      /`x`.*only in CI/
    )
  })

  it("names a step gates runs that CI lacks", () => {
    expect(stepListMismatch(["a", "b"], ["a", "y", "b"])).toMatch(
      /`y`.*only in gates/
    )
  })

  it("names the first position where the order differs", () => {
    expect(stepListMismatch(["a", "b", "c"], ["a", "c", "b"])).toMatch(
      /position 2.*`b`.*`c`/
    )
  })

  it("names a step either side runs once more than the other", () => {
    expect(stepListMismatch(["a", "b"], ["a", "b", "b"])).toMatch(
      /position 3.*`b`/
    )
    expect(stepListMismatch(["a", "b", "b"], ["a", "b"])).toMatch(
      /position 3.*`b`/
    )
  })
})

describe("ciPreBuildSteps outside the steps", () => {
  it("throws on workflow or build-job settings that change how every step runs", () => {
    const cases: Array<[string, string]> = [
      ["env", "env:\n  STRICT: '1'\njobs:"],
      ["defaults", "defaults:\n  run:\n    working-directory: sub\njobs:"],
    ]
    for (const [key, replacement] of cases) {
      const top = WORKFLOW.replace("jobs:", replacement)
      expect(() => ciPreBuildSteps(top), key).toThrow(new RegExp(key))
    }
    for (const key of [
      "env",
      "defaults",
      "if",
      "continue-on-error",
      "container",
      "strategy",
    ]) {
      const value =
        key === "if" || key === "continue-on-error" ? "true" : "\n      X: y"
      const job = WORKFLOW.replace(
        "  build:\n",
        `  build:\n    ${key}: ${value}\n`
      )
      expect(() => ciPreBuildSteps(job), key).toThrow(new RegExp(key))
    }
  })

  it("lets workflow and job keys through that do not change what a check does", () => {
    const harmless = WORKFLOW.replace(
      "jobs:\n  build:\n",
      "name: CI\nrun-name: ci\npermissions:\n  contents: read\njobs:\n  build:\n    name: build\n    timeout-minutes: 30\n    permissions:\n      contents: read\n"
    )
    expect(ciPreBuildScripts(harmless)).toEqual([
      "typecheck",
      "check:last-updated",
    ])
  })

  it("lets step keys through that do not change what the check does", () => {
    const harmless = WORKFLOW.replace(
      "        run: pnpm typecheck\n",
      "        run: pnpm typecheck\n        id: types\n        timeout-minutes: 10\n"
    )
    expect(ciPreBuildScripts(harmless)).toEqual([
      "typecheck",
      "check:last-updated",
    ])
  })
})

describe("parseGatesArgs", () => {
  const ALL = [...GATE_STEPS, ...LOCAL_STEPS]

  it("runs CI's steps and then the local ones, stopping at the first failure, with no arguments", () => {
    expect(parseGatesArgs([])).toEqual({ steps: ALL, keepGoing: false })
  })

  it("points the branch checks at a ref given with --base, CI's HEAD~1 fallback among them", () => {
    for (const ref of ["origin/claude/x", "HEAD~1"]) {
      const got = parseGatesArgs(["--base", ref])
      expect(got?.keepGoing).toBe(false)
      for (const script of [
        "check:last-updated",
        "check:rule-copies",
        "check:rule-order",
      ]) {
        expect(
          got?.steps.find((s) => s.script === script)?.args,
          script
        ).toEqual(["--base", ref])
      }
    }
  })

  it("keeps going past failures with --keep-going, before or after --base", () => {
    expect(parseGatesArgs(["--keep-going"])).toEqual({
      steps: ALL,
      keepGoing: true,
    })
    for (const argv of [
      ["--keep-going", "--base", "origin/x"],
      ["--base", "origin/x", "--keep-going"],
    ]) {
      const got = parseGatesArgs(argv)
      expect(got?.keepGoing, argv.join(" ")).toBe(true)
      expect(
        got?.steps.find((s) => s.script === "check:last-updated")?.args,
        argv.join(" ")
      ).toEqual(["--base", "origin/x"])
    }
  })

  it("refuses anything else, a ref the shell or the date check could misread among them", () => {
    for (const argv of [
      ["--base"],
      ["--base", ""],
      ["--base", "x;echo"],
      ["--base", "a b"],
      ["--base", "--help"],
      ["--base", "--keep-going"],
      ["--base", "~/x"],
      ["--base", "HEAD^"],
      ["--nope"],
      ["--base", "origin/main", "--extra"],
      ["--keep-going", "--keep-going"],
      ["--base", "origin/a", "--base", "origin/b"],
      ["--keep-going", "--base"],
    ]) {
      expect(parseGatesArgs(argv), argv.join(" ")).toBeNull()
    }
  })
})

describe("withBase", () => {
  it("points every `--base` at the given ref and leaves other steps alone", () => {
    const got = withBase(STEPS, "origin/feature")
    expect(got.map((s) => s.args ?? [])).toEqual([
      [],
      [],
      ["--base", "origin/feature"],
    ])
    expect(defined(got[2], "the third step").ciArgs).toEqual(
      defined(STEPS[2], "the third source step").ciArgs
    )
  })
})

describe("argsMismatch", () => {
  const gate = (script: string, extra: Partial<GateStep> = {}): GateStep => ({
    script,
    guards: "x",
    ...extra,
  })

  it("is null when every CI step runs with the arguments gates gives it", () => {
    expect(
      argsMismatch(
        [{ script: "a", args: ["--x"] }],
        [gate("a", { args: ["--x"] })]
      )
    ).toBeNull()
  })

  it("names a step whose CI arguments gates does not pass", () => {
    expect(
      argsMismatch([{ script: "a", args: ["--strict"] }], [gate("a")])
    ).toMatch(/`a`.*--strict/)
  })

  it("compares against `ciArgs` where CI spells an argument its own way", () => {
    const step = gate("a", {
      args: ["--base", "origin/main"],
      ciArgs: ["--base", '"$BASE_REF"'],
    })
    expect(
      argsMismatch([{ script: "a", args: ["--base", '"$BASE_REF"'] }], [step])
    ).toBeNull()
    expect(
      argsMismatch([{ script: "a", args: ["--base", '"$OTHER"'] }], [step])
    ).toMatch(/`a`/)
  })
})

describe("pnpm gates ↔ CI build job (contract)", () => {
  const root = process.cwd()
  const workflow = readFileSync(join(root, ".github/workflows/ci.yml"), "utf8")
  const ciSteps = ciPreBuildSteps(workflow)
  const ci = ciSteps.map((s) => s.script)
  const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as {
    scripts: Record<string, string>
  }

  it("reads a non-empty pre-build list from CI", () => {
    // Guards the comparison below against passing on two empty lists.
    expect(ci.length).toBeGreaterThan(0)
  })

  // With the id gone from the build step their condition is never true, and the
  // job passes without them.
  it.each(["pnpm test:http", "pnpm check:vercel-output"])(
    "runs `%s` only on a build that succeeded",
    (check) => {
      const { steps } = (
        parse(workflow) as {
          jobs: {
            build: { steps: Array<{ id?: string; if?: string; run?: string }> }
          }
        }
      ).jobs.build
      const at = (run: string) => steps.findIndex((s) => s.run === run)
      expect(steps[at("pnpm build")]?.id).toBe("build")
      expect(steps[at(check)]?.if).toBe(
        "${{ !cancelled() && steps.build.outcome == 'success' }}"
      )
      expect(at(check)).toBeGreaterThan(at("pnpm build"))
    }
  )

  // Only a push run has a squash commit to read a PR behind; anywhere else the
  // script skips and passes, so a condition that never holds would go unseen.
  it("reads a real PR on every push to main, with the token the date check reads with", () => {
    const { on, jobs } = parse(workflow) as {
      on: { push?: { branches?: Array<string> } }
      jobs: {
        build: {
          steps: Array<{
            if?: string
            run?: string
            env?: Record<string, string>
          }>
        }
      }
    }
    const step = jobs.build.steps.find((s) => s.run === "pnpm check:pull-reads")
    expect(on.push?.branches).toEqual(["main"])
    expect(step?.if).toBe(
      "${{ !cancelled() && steps.install.outcome == 'success' && github.event_name == 'push' }}"
    )
    expect(step?.env).toEqual({ GITHUB_TOKEN: "${{ github.token }}" })
    expect(pkg.scripts["check:pull-reads"]).toBe(
      "tsx scripts/check-pull-reads-live.ts"
    )
  })

  it("runs the same steps as CI's build job, in the same order", () => {
    const mismatch = stepListMismatch(
      ci,
      GATE_STEPS.map((s) => s.script)
    )
    expect(
      mismatch,
      `${mismatch} — keep GATE_STEPS in src/lib/gates.ts in step with the build job in .github/workflows/ci.yml`
    ).toBeNull()
  })

  it("passes each step the arguments CI passes it", () => {
    const mismatch = argsMismatch(ciSteps, GATE_STEPS)
    expect(
      mismatch,
      `${mismatch} — keep GATE_STEPS' args (or ciArgs) in step with .github/workflows/ci.yml`
    ).toBeNull()
  })

  it("keeps the local steps out of CI's build job", () => {
    for (const { script } of LOCAL_STEPS) expect(ci).not.toContain(script)
  })

  it("names only scripts that package.json defines", () => {
    const missing = [...GATE_STEPS, ...LOCAL_STEPS].filter(
      (s) => !(s.script in pkg.scripts)
    )
    expect(missing.map((s) => s.script)).toEqual([])
  })

  it("is wired to `pnpm gates`", () => {
    expect(pkg.scripts.gates).toBe("tsx scripts/gates.ts")
  })

  it("fails the lint step on a warning, not only on an error", () => {
    // ESLint exits 0 when it only warns, so without the cap a new warning
    // passes `pnpm gates` and CI's build job alike.
    expect(pkg.scripts.lint).toMatch(/^eslint\b.*\s--max-warnings[= ]0(\s|$)/)
  })

  it("keeps the flags that make the peer check fail, run in CI and write nothing", () => {
    // Without the strict flag pnpm prints a mismatch and exits 0. Without
    // `--no-frozen-lockfile` it refuses to resolve in CI. Without
    // `save-lockfile=false` it rewrites the lockfile when registry metadata has
    // moved (a package deprecated since), and .npmrc then stops every later
    // pnpm script.
    const args = pkg.scripts["check:peers"]?.split(/\s+/) ?? []
    expect(args.slice(0, 2)).toEqual(["pnpm", "install"])
    expect(args).toEqual(
      expect.arrayContaining([
        "--resolution-only",
        "--strict-peer-dependencies",
        "--no-frozen-lockfile",
        "--config.save-lockfile=false",
      ])
    )
  })
})
