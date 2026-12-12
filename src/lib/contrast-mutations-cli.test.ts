import { spawnSync } from "node:child_process"
import { describe, expect, it } from "vitest"

// The command needs a browser for the self-check, which `pnpm test` does not
// have; these pin what it refuses before it starts one.

const ROOT = process.cwd()
const CLI_TIMEOUT = 60_000

function run(args: Array<string>): { status: number | null; out: string } {
  const r = spawnSync(
    process.execPath,
    ["--import", "tsx", "scripts/check-contrast-mutations.ts", ...args],
    { cwd: ROOT, encoding: "utf8", timeout: CLI_TIMEOUT }
  )
  return { status: r.status, out: `${r.stdout}${r.stderr}` }
}

describe("contrast mutations CLI", () => {
  it("refuses an unknown argument", { timeout: CLI_TIMEOUT }, () => {
    const r = run(["--self-check"])
    expect(r.status).toBe(2)
    expect(r.out).toContain("Unknown argument")
  })

  it("refuses --only with no id", { timeout: CLI_TIMEOUT }, () => {
    const r = run(["--only", "--restore"])
    expect(r.status).toBe(2)
    expect(r.out).toContain("requires a mutation id")
  })

  it("refuses an empty --only id", { timeout: CLI_TIMEOUT }, () => {
    const r = run(["--only", ""])
    expect(r.status).toBe(2)
    expect(r.out).toContain("requires a mutation id")
  })

  it("refuses --restore with --only", { timeout: CLI_TIMEOUT }, () => {
    const r = run(["--restore", "--only", "shadow-paints-nothing"])
    expect(r.status).toBe(2)
    expect(r.out).toContain("--restore takes no --only")
  })

  it(
    "names the known ids for one it does not have",
    { timeout: CLI_TIMEOUT },
    () => {
      const r = run(["--only", "no-such-mutation"])
      expect(r.status).toBe(2)
      expect(r.out).toContain("no mutation named no-such-mutation")
      expect(r.out).toContain("shadow-paints-nothing")
    }
  )
})
