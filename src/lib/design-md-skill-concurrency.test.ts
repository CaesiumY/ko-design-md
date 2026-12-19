import { describe, expect, it } from "vitest"
import { captured } from "./defined"
import { markdownSection } from "./markdown-section"
import {
  DESIGN_MD_SKILL,
  readAsAgentReads,
  readRepoFile,
} from "./skill-asset-paths"

// Wiring of the places the /design-md skill runs at the same time: where the
// share image (OG) starts, where the skill waits for it, and which file carries
// its result between the two. Wording is free; the commands, the stage each sits
// in and the file they pass between them are what these hold.

function skillText(): string {
  return readAsAgentReads(DESIGN_MD_SKILL)
}

// The file the background OG build writes its exit status into. Stage 11 reads
// that file, so a stale PNG from an earlier run cannot pass for a new build.
function exitFileOf(text: string): string | undefined {
  return /echo \$\? > "?([^"\s;]+)/.exec(text)?.[1]
}

// The heading a stage reference such as `Stage 8`, `Stage 9a3` or a bare `6a2`
// points at: `## Stage 8 —` for a stage, `### Stage 4b —` or `### 9a3. ` below it.
function stageHeading(ref: string): RegExp {
  const m = /^(?:Stage )?(\d+)([a-z]\d*)?$/.exec(ref)
  if (m === null) throw new Error(`${ref} is not a stage reference`)
  const [, n, sub = ""] = m
  return sub === ""
    ? new RegExp(`^## Stage ${n} —`, "m")
    : new RegExp(`^### (Stage ${n}${sub} —|${n}${sub}\\. )`, "m")
}

describe("/design-md concurrent places", () => {
  it("starts the OG build in Stage 8 only after the token sidecar is built", () => {
    const stage8 = markdownSection(skillText(), "## Stage 8 —")
    const tokens = stage8.indexOf("pnpm tokens:build")
    const og = stage8.indexOf("pnpm build:og")
    expect(tokens, "Stage 8 must build the token sidecar").toBeGreaterThan(-1)
    expect(og, "Stage 8 must start the OG build").toBeGreaterThan(tokens)
    expect(
      exitFileOf(stage8),
      "the OG build must record its exit status"
    ).toMatch(/og-build\.exit$/)
    const pkg = JSON.parse(readRepoFile("package.json")) as {
      scripts: Record<string, string>
    }
    expect(pkg.scripts["build:og"]).toBeDefined()
  })

  it("has Stage 11 read the exit status the Stage 8 build writes", () => {
    const text = skillText()
    const written = exitFileOf(markdownSection(text, "## Stage 8 —"))
    expect(written).toBeDefined()
    expect(markdownSection(text, "## Stage 11 —")).toContain(written as string)
  })

  // The render measurement and the registration tests both load the CPU, and a
  // registration test that shares it with the OG build can hit its time limit.
  // A failed build also has to surface before Stage 10 registers the entry.
  it("confirms the OG build before the render measurement and the registration tests", () => {
    const text = skillText()
    const observe = markdownSection(text, "### 9a3.")
    const measure = observe.indexOf("pnpm audit:contrast:staged")
    expect(measure, "9a3 must run the render measurement").toBeGreaterThan(-1)
    const wait9a3 = observe.indexOf("Stage 11")
    expect(wait9a3, "9a3 must confirm the OG build first").toBeGreaterThan(-1)
    expect(wait9a3).toBeLessThan(measure)
    expect(
      observe,
      "9a3 waits for the build, it does not start one"
    ).not.toContain("pnpm build:og")

    // Stage 10 holds shell comments (`# Markdown: …`) that read as headings, so
    // it is cut at the next stage heading instead.
    const stage10 = text.slice(
      text.indexOf("## Stage 10 —"),
      text.indexOf("## Stage 11 —")
    )
    const firstTest = stage10.indexOf("pnpm test")
    expect(
      firstTest,
      "Stage 10 must run its registration tests"
    ).toBeGreaterThan(-1)
    const wait10 = stage10.indexOf("Stage 11")
    expect(wait10, "Stage 10 must confirm the OG build first").toBeGreaterThan(
      -1
    )
    expect(wait10).toBeLessThan(firstTest)
  })

  // A later check can send the run back through Stage 6, so Stage 8 runs
  // again. A status file an earlier build left would then sit beside the new md
  // and read as a result for it, so Stage 8 clears it before it places the md,
  // ahead of both the build and a route back to Stage 6 that starts none.
  it("clears the old OG exit status before Stage 8 places the md and builds", () => {
    const stage8 = markdownSection(skillText(), "## Stage 8 —")
    const exitFile = exitFileOf(stage8)
    if (exitFile === undefined)
      throw new Error("the OG build must record its exit status")
    const clear =
      [...stage8.matchAll(/rm -f "?([^"`\s;]+)/g)].find((m) =>
        captured(m, 1).endsWith(exitFile)
      )?.index ?? -1
    expect(clear, "Stage 8 must clear the status file").toBeGreaterThan(-1)
    const place = stage8.search(/\bcp \S*draft\.md \S*services\/\{slug\}\.md/)
    expect(place, "Stage 8 must place the md").toBeGreaterThan(-1)
    expect(clear).toBeLessThan(place)
    expect(place).toBeLessThan(stage8.indexOf("pnpm build:og"))
  })

  // Stage 11 and the head of Stage 10 tell the reader where to go back and
  // what to rerun by stage and step number, so each number has to land on a
  // stage the skill has, and the step Stage 11 reruns has to be the build.
  it("points the stage and step numbers Stage 11 and the head of Stage 10 name at real places", () => {
    const text = skillText()
    const stage10 = markdownSection(text, "## Stage 10 —")
    const fence = stage10.indexOf("```")
    if (fence === -1)
      throw new Error("Stage 10 must hold a code block after its opening prose")
    const head10 = stage10.slice(0, fence)
    const stage11 = markdownSection(text, "## Stage 11 —")
    for (const prose of [head10, stage11]) {
      // A bare number takes only the sub-stage letters the skill uses, so
      // units such as `90s` or `2x` are not read as stage names.
      const named = [
        ...prose.matchAll(/\bStage (\d+)([a-z]\d*)?\b/g),
        ...prose.matchAll(/(?<!Stage )\b(\d+)([a-c]\d*)\b/g),
      ]
      expect(named.length).toBeGreaterThan(0)
      for (const [whole] of named)
        expect(text, whole).toMatch(stageHeading(whole))
    }

    const stage8 = markdownSection(text, "## Stage 8 —")
    const steps = new Map<number, string>()
    for (const m of stage8.matchAll(
      /^(\d+)\. [\s\S]*?(?=^\d+\. |(?![\s\S]))/gm
    ))
      steps.set(Number(m[1]), m[0])
    const reruns = [...stage11.matchAll(/Stage 8 step (\d+) command/g)]
    expect(
      reruns.length,
      "Stage 11 must say which step reruns the build"
    ).toBeGreaterThan(0)
    for (const [whole, n] of reruns)
      expect(steps.get(Number(n)), whole).toContain("pnpm build:og")
    // Any other step Stage 11 reruns, alone or as a range, comes before the
    // build. The token check is among them, since it is what sends a draft
    // without tokens back to Stage 6, and so is the step that places the cache
    // draft, since a hand edit to the placed md is lost when Stage 8 runs again.
    const buildStep = [...steps].find(([, s]) => s.includes("pnpm build:og"))
    if (buildStep === undefined)
      throw new Error("Stage 8 must hold the build as a numbered step")
    const rerun = new Set<number>()
    for (const m of stage11.matchAll(
      /Stage 8 steps? (\d+)(?: to (\d+))?\b(?! command)/g
    )) {
      const [whole, from, to = from] = m
      for (let n = Number(from); n <= Number(to); n++) {
        expect(steps.has(n), `${whole} names step ${n}`).toBe(true)
        expect(n, `${whole} runs after the build`).toBeLessThan(buildStep[0])
        rerun.add(n)
      }
    }
    const rerunText = [...rerun].map((n) => steps.get(n)).join("\n")
    expect(rerunText, "Stage 11 must rerun the token check").toContain(
      "pnpm tokens:build"
    )
    expect(
      rerunText,
      "Stage 11 must rerun the step that places the cache draft"
    ).toMatch(/\bcp \S*draft\.md \S*services\/\{slug\}\.md/)
  })

  // A step pointing at another by number is the only thing that tells the
  // reader when to start the request-only check and when to read it, so both
  // pointers have to land on the steps that open the page and stop the server.
  it("sends the request-only check of Stage 12 alongside the browser steps", () => {
    const text = skillText()
    const stage12 = text.slice(
      text.indexOf("## Stage 12 —"),
      text.indexOf("## Stage 13 —")
    )
    const steps = new Map<number, string>()
    for (const m of stage12.matchAll(
      /^(\d+)\. [\s\S]*?(?=^\d+\. |(?![\s\S]))/gm
    ))
      steps.set(Number(m[1]), m[0])
    const endpoint = [...steps.values()].find((s) =>
      /curl [^\n]*\/services\/\{slug\}\/llms\.txt/.test(s)
    )
    if (endpoint === undefined)
      throw new Error(
        "Stage 12 must hold the llms.txt request as a numbered step"
      )

    const start = /alongside step (\d+)/.exec(endpoint)?.[1]
    expect(
      start,
      "the request must say which browser step it starts with"
    ).toBeDefined()
    expect(steps.get(Number(start))).toContain("preview_start")

    const read = /before step (\d+)/.exec(endpoint)?.[1]
    expect(read, "the request must say where its result is read").toBeDefined()
    expect(steps.get(Number(read))).toContain("Stop the dev server")
  })

  // The must-not list defers to this table for what may overlap, so every stage
  // the table names has to be one the skill has.
  it("names only stages the skill has in its table of concurrent places", () => {
    const text = skillText()
    const table = markdownSection(text, "## Concurrent places")
    const rows = table.split("\n").filter((l) => /^\| Stage /.test(l))
    expect(
      rows.length,
      "the table must list the concurrent places"
    ).toBeGreaterThan(0)
    for (const row of rows) {
      const named = [...row.matchAll(/\bStage (\d+)([a-z]\d*)?/g)]
      expect(named.length, `${row} names no stage`).toBeGreaterThan(0)
      for (const [whole] of named)
        expect(text, `the table names ${whole}`).toMatch(stageHeading(whole))
    }
  })
})
