import { readFileSync } from "node:fs"
import { join, resolve } from "node:path"
import ts from "typescript"
import { beforeAll, describe, expect, it } from "vitest"
import { CONTRAST_MUTATIONS } from "../../scripts/audit-contrast-mutations"
import { applyMutation } from "./contrast-mutations"
import { defined } from "./defined"

// The mutation command needs a browser, which `pnpm test` does not have, so this
// keeps the list itself honest: an entry the code has moved past is caught here
// rather than on the next run of the command, where it would read as a broken command.

const ROOT = process.cwd()
const ORACLE = readFileSync(
  join(ROOT, "scripts", "audit-contrast-oracle.ts"),
  "utf8"
)

// The breaks whose type errors come from the break itself, with every error they
// cause. A listed break that causes other errors, or none, fails.
const UNUSED = "removes the only use of the name"
const EXPECTED_TYPE_ERRORS: Record<
  string,
  { why: string; errors: [string, ...Array<string>] } | undefined
> = {
  "collector-skips-shadow-only": {
    why: UNUSED,
    errors: ["TS6133 'paintsShadow' is declared but its value is never read."],
  },
  "collector-skips-outline-only": {
    why: UNUSED,
    errors: ["TS6133 'paintsOutline' is declared but its value is never read."],
  },
  "border-only-pseudo-skipped": {
    why: UNUSED,
    errors: ["TS6133 'paintsBorder' is declared but its value is never read."],
  },
  "covers-not-collected": {
    why: UNUSED,
    errors: ["TS6133 'covers' is declared but its value is never read."],
  },
  "cover-always-holds": {
    why: "returns early, and code that cannot be reached is not narrowed",
    errors: [
      "TS2345 Argument of type 'OrderBox | undefined' is not assignable to parameter of type 'OrderBox'.",
      "TS18048 'layer' is possibly 'undefined'.",
      "TS2345 Argument of type 'Key | null' is not assignable to parameter of type 'Key'.",
      "TS18047 'mine' is possibly 'null'.",
    ],
  },
  "cover-ignores-display": {
    why: UNUSED,
    errors: ["TS6133 'PLAIN_BOX' is declared but its value is never read."],
  },
  "cover-ignores-layer-extent": {
    why: UNUSED,
    errors: ["TS6133 'area' is declared but its value is never read."],
  },
}

function compilerOptions(): ts.CompilerOptions {
  const path = join(ROOT, "tsconfig.json")
  const { config, error } = ts.readConfigFile(path, (f) => ts.sys.readFile(f))
  expect(error).toBeUndefined()
  return ts.parseJsonConfigFileContent(config, ts.sys, ROOT).options
}

// Each program reuses the one before it, and unchanged files are read once: a
// program from scratch per mutation would take seconds each. Only the broken
// file is checked, not the files that import it.
function createTypeChecker(): (file: string, source: string) => Array<string> {
  const options = compilerOptions()
  const rootNames = [
    ...new Set(CONTRAST_MUTATIONS.map((m) => resolve(ROOT, m.file))),
  ]
  const host = ts.createCompilerHost(options)
  const readFromDisk = host.getSourceFile.bind(host)
  const unchanged = new Map<string, ts.SourceFile | undefined>()
  let program: ts.Program | undefined

  return (file, source) => {
    const path = resolve(ROOT, file)
    host.getSourceFile = (name, languageVersion) => {
      if (resolve(name) === path) {
        return ts.createSourceFile(name, source, languageVersion)
      }
      if (!unchanged.has(name)) {
        unchanged.set(name, readFromDisk(name, languageVersion))
      }
      return unchanged.get(name)
    }
    program = ts.createProgram({
      rootNames,
      options,
      host,
      oldProgram: program,
    })
    const broken = defined(program.getSourceFile(path), file)
    return [
      ...program.getSyntacticDiagnostics(broken),
      ...program.getSemanticDiagnostics(broken),
    ].map((d) => {
      const text = ts.flattenDiagnosticMessageText(d.messageText, "\n")
      return `TS${d.code} ${text.split("\n")[0]}`
    })
  }
}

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

  describe("once applied", () => {
    let typeErrors: ReturnType<typeof createTypeChecker>

    // The first program reads the DOM and Node types, which a loaded machine
    // may not finish within the default timeout.
    beforeAll(() => {
      typeErrors = createTypeChecker()
      for (const file of new Set(CONTRAST_MUTATIONS.map((m) => m.file))) {
        expect(
          typeErrors(file, readFileSync(join(ROOT, file), "utf8"))
        ).toEqual([])
      }
    }, 60_000)

    // The after text is a string, so `pnpm typecheck` never reads it. A break
    // that does not parse ends the self-check before any anchor is read, and
    // one written for an older shape of a type may stop breaking its branch.
    it.each(CONTRAST_MUTATIONS.map((m) => [m.id, m] as const))(
      "%s causes only the type errors it is expected to",
      (_, m) => {
        const source = readFileSync(join(ROOT, m.file), "utf8")
        expect(
          typeErrors(m.file, applyMutation(source, m)),
          `${m.id}: fix its after text to match the types in ${m.file}, or ` +
            "list the error in EXPECTED_TYPE_ERRORS if the break itself causes it"
        ).toEqual(EXPECTED_TYPE_ERRORS[m.id]?.errors ?? [])
      }
    )

    it("expects type errors only of mutations in the list", () => {
      const ids = CONTRAST_MUTATIONS.map((m) => m.id)
      expect(ids).toEqual(
        expect.arrayContaining(Object.keys(EXPECTED_TYPE_ERRORS))
      )
    })
  })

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
