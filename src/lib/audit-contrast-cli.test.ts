import { spawnSync } from "node:child_process"
import { describe, expect, it } from "vitest"

// The sweep needs a browser, which `pnpm test` does not have, so these pin what
// scripts/audit-contrast.ts decides before it launches one. The script defers
// `import("playwright")` until it sweeps, so these runs need no browser binary.

const ROOT = process.cwd()
const CLI_TIMEOUT = 60_000

function run(args: Array<string>): { status: number | null; out: string } {
  const r = spawnSync(
    process.execPath,
    ["--import", "tsx", "scripts/audit-contrast.ts", ...args],
    { cwd: ROOT, encoding: "utf8", timeout: CLI_TIMEOUT }
  )
  return { status: r.status, out: `${r.stdout}${r.stderr}` }
}

describe("audit-contrast CLI — arguments", () => {
  it("refuses an unknown argument", { timeout: CLI_TIMEOUT }, () => {
    const r = run(["--slugs", "toss"])
    expect(r.status).toBe(2)
    expect(r.out).toContain("Unknown argument")
  })

  it("refuses a flag with no value", { timeout: CLI_TIMEOUT }, () => {
    const r = run(["--slug"])
    expect(r.status).toBe(2)
    expect(r.out).toContain("requires a value")
  })

  it(
    "refuses a flag whose value is the next flag",
    { timeout: CLI_TIMEOUT },
    () => {
      // Without this, `--slug --verbose` would sweep every slug and look like
      // it had been told to sweep one.
      const r = run(["--slug", "--verbose"])
      expect(r.status).toBe(2)
      expect(r.out).toContain("requires a value")
    }
  )

  it("refuses a width that is not a number", { timeout: CLI_TIMEOUT }, () => {
    const r = run(["--widths", "375,phone"])
    expect(r.status).toBe(2)
    expect(r.out).toContain("width")
  })

  it("refuses a theme it cannot render", { timeout: CLI_TIMEOUT }, () => {
    const r = run(["--theme", "sepia"])
    expect(r.status).toBe(2)
    expect(r.out).toContain("theme")
  })

  it("refuses a slug with no preview", { timeout: CLI_TIMEOUT }, () => {
    // Named before a browser starts, so a typo costs a second rather than a
    // full sweep that measures nothing.
    const r = run(["--slug", "not-a-brand"])
    expect(r.status).toBe(2)
    expect(r.out).toContain("not-a-brand")
  })

  it(
    "accepts the widths the repository validates at",
    { timeout: CLI_TIMEOUT },
    () => {
      // The preview widths `.claude/rules/preview.md` fixes.
      const r = run(["--widths", "375,768,976,1440", "--slug", "not-a-brand"])
      expect(r.out).not.toContain("width")
      expect(r.out).toContain("not-a-brand")
    }
  )
})

describe("audit-contrast CLI — --check-baseline", () => {
  // The recorded table describes one full sweep. Against a narrower run, every
  // row the run did not reach would read as a catalogue-wide regression.

  it(
    "refuses being asked for the self-check too",
    { timeout: CLI_TIMEOUT },
    () => {
      const r = run(["--check-baseline", "--self-check"])
      expect(r.status).toBe(2)
      expect(r.out).toContain("--self-check")
    }
  )

  it("refuses a single slug", { timeout: CLI_TIMEOUT }, () => {
    const r = run(["--check-baseline", "--slug", "toss"])
    expect(r.status).toBe(2)
    expect(r.out).toContain("--slug")
  })

  it(
    "refuses widths the table was not recorded at",
    { timeout: CLI_TIMEOUT },
    () => {
      const r = run(["--check-baseline", "--widths", "375"])
      expect(r.status).toBe(2)
      expect(r.out).toContain("375,768,976,1440")
    }
  )

  it("refuses one theme", { timeout: CLI_TIMEOUT }, () => {
    const r = run(["--check-baseline", "--theme", "light"])
    expect(r.status).toBe(2)
    expect(r.out).toContain("both themes")
  })

  it(
    "refuses a run that lets the font CDN through",
    { timeout: CLI_TIMEOUT },
    () => {
      const r = run(["--check-baseline", "--online"])
      expect(r.status).toBe(2)
      expect(r.out).toContain("--online")
    }
  )
})
