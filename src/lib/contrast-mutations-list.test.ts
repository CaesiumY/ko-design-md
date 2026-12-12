import { readFileSync } from "node:fs"
import { join } from "node:path"
import ts from "typescript"
import { describe, expect, it } from "vitest"
import { CONTRAST_MUTATIONS } from "../../scripts/audit-contrast-mutations"
import { applyMutation } from "./contrast-mutations"

// The mutation command needs a browser, which `pnpm test` does not have, so this
// keeps the list itself honest: an entry the code has moved past is caught here
// rather than on the next local run, where it would read as a broken command.

const ROOT = process.cwd()
const ORACLE = readFileSync(
  join(ROOT, "scripts", "audit-contrast-oracle.ts"),
  "utf8"
)

describe("contrast mutation list", () => {
  it("names each mutation once", () => {
    const ids = CONTRAST_MUTATIONS.map((m) => m.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  // A checkout with CRLF line ends would not hold a before text with `\n` in it.
  it.each(CONTRAST_MUTATIONS.map((m) => [m.id, m] as const))(
    "%s changes one line",
    (_, m) => {
      expect(m.from).not.toMatch(/[\r\n]/)
      expect(m.to).not.toMatch(/[\r\n]/)
    }
  )

  it.each(CONTRAST_MUTATIONS.map((m) => [m.id, m] as const))(
    "%s still applies to the code as it stands",
    (_, m) => {
      const source = readFileSync(join(ROOT, m.file), "utf8")
      expect(() => applyMutation(source, m)).not.toThrow()
    }
  )

  // A break that does not parse ends the self-check before any anchor is read,
  // which the command reports as an error rather than as the branch it meant to
  // test.
  it.each(CONTRAST_MUTATIONS.map((m) => [m.id, m] as const))(
    "%s still parses once applied",
    (_, m) => {
      const source = applyMutation(readFileSync(join(ROOT, m.file), "utf8"), m)
      const out = ts.transpileModule(source, {
        fileName: m.file,
        reportDiagnostics: true,
      })
      expect(out.diagnostics ?? []).toEqual([])
    }
  )

  it.each(CONTRAST_MUTATIONS.map((m) => [m.id, m] as const))(
    "%s expects only anchors the self-check has",
    (_, m) => {
      expect(m.expect.length).toBeGreaterThan(0)
      for (const id of m.expect) {
        expect(ORACLE, id).toContain(`id: ${JSON.stringify(id)},`)
      }
    }
  )

  it("covers the shadow and outline branches", () => {
    const files = new Set(CONTRAST_MUTATIONS.map((m) => m.file))
    expect(files).toContain("src/lib/contrast-pseudo.ts")
    expect(CONTRAST_MUTATIONS.map((m) => m.id)).toEqual(
      expect.arrayContaining([
        "shadow-paints-nothing",
        "collector-skips-outline-only",
      ])
    )
  })

  it("is run by a package script", () => {
    const pkg = JSON.parse(
      readFileSync(join(ROOT, "package.json"), "utf8")
    ) as { scripts: Record<string, string> }
    expect(pkg.scripts["audit:contrast:mutations"]).toBe(
      "tsx scripts/check-contrast-mutations.ts"
    )
  })
})
