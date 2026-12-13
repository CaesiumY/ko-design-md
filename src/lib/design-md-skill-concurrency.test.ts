import { describe, expect, it } from "vitest"
import { markdownSection } from "./markdown-section"
import { DESIGN_MD_SKILL, readRepoFile } from "./skill-asset-paths"

// Wiring of the places the /design-md skill runs at the same time: where the
// share image (OG) starts, where the skill waits for it, and which file carries
// its result between the two. Wording is free; the commands, the stage each sits
// in and the file they pass between them are what these hold.

function skillText(): string {
  return readRepoFile(DESIGN_MD_SKILL)
}

// The file the background OG build writes its exit status into. Stage 11 reads
// that file, so a stale PNG from an earlier run cannot pass for a new build.
function exitFileOf(text: string): string | undefined {
  return /echo \$\? > "?([^"\s;]+)/.exec(text)?.[1]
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
  // again and starts another build. A pass for the earlier build says nothing
  // about that one: the command clears the status file before building, and
  // the points that wait for the build have to name the rerun.
  it("confirms a build that a rerun of Stage 8 starts before the next measurement and tests", () => {
    const text = skillText()
    const stage8 = markdownSection(text, "## Stage 8 —")
    const exitFile = exitFileOf(stage8)
    expect(exitFile).toBeDefined()
    const clear = stage8.indexOf(`rm -f ${exitFile as string}`)
    expect(clear, "the OG command must clear its status file").toBeGreaterThan(
      -1
    )
    expect(clear).toBeLessThan(stage8.indexOf("pnpm build:og"))

    const rerun = markdownSection(text, "## Stage 11 —")
      .split(/(?<=\.)\s+/)
      .find(
        (s) =>
          s.includes("Stage 8") &&
          /\bagain\b/.test(s) &&
          s.includes("9a3") &&
          s.includes("Stage 10")
      )
    expect(
      rerun,
      "Stage 11 must say a rerun of Stage 8 needs a new pass before 9a3 and Stage 10"
    ).toBeDefined()

    const head10 = text.slice(
      text.indexOf("## Stage 10 —"),
      text.indexOf("```", text.indexOf("## Stage 10 —"))
    )
    expect(head10, "Stage 10 must account for a rerun of Stage 8").toContain(
      "Stage 8"
    )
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
      for (const [whole, n, sub] of named) {
        const heading =
          whole === `Stage ${n}`
            ? new RegExp(`^## Stage ${n} —`, "m")
            : new RegExp(`^### (Stage ${n}${sub} —|${n}${sub}\\. )`, "m")
        expect(text, `the table names ${whole}`).toMatch(heading)
      }
    }
  })
})
