import { readFileSync, readdirSync } from "node:fs"
import { join, relative, sep } from "node:path"
import ts from "typescript"
import { describe, expect, it } from "vitest"
import { configDefaults } from "vitest/config"
import { findUnregisteredAssetReads } from "./skill-asset-path-guard"
import { defined } from "./defined"

const BOARD_PREP_TEST = ".claude/skills/design-md/board-prep/fixtures.test.ts"
const SRC_TEST = "src/lib/example.test.ts"

describe("findUnregisteredAssetReads", () => {
  it.each([
    {
      name: "import.meta.url in a test under .claude/",
      relPath: BOARD_PREP_TEST,
      source: [
        'import { join } from "node:path"',
        'const HERE = new URL("./fixtures", import.meta.url)',
      ],
      expected: [{ rule: "claude-test-self-location", line: 2 }],
    },
    {
      name: "import.meta.dirname in a test under .claude/",
      relPath: BOARD_PREP_TEST,
      source: ['const HERE = join(import.meta.dirname, "fixtures")'],
      expected: [{ rule: "claude-test-self-location", line: 1 }],
    },
    {
      name: "__dirname in a test under .claude/",
      relPath: BOARD_PREP_TEST,
      source: ["", 'const HERE = join(__dirname, "fixtures")'],
      expected: [{ rule: "claude-test-self-location", line: 2 }],
    },
    {
      name: "import.meta.filename and a shorthand __filename under .claude/",
      relPath: BOARD_PREP_TEST,
      source: ["const a = import.meta.filename", "const b = { __filename }"],
      expected: [
        { rule: "claude-test-self-location", line: 1 },
        { rule: "claude-test-self-location", line: 2 },
      ],
    },
    {
      name: "new URL with a .claude/ literal outside .claude/",
      relPath: SRC_TEST,
      source: [
        'import { readFileSync } from "node:fs"',
        "",
        "const skill = readFileSync(",
        '  new URL("../../.claude/skills/design-md/SKILL.md", import.meta.url),',
        '  "utf8"',
        ")",
      ],
      expected: [{ rule: "claude-literal-new-url", line: 4 }],
    },
    {
      name: "new URL with a no-substitution template literal",
      relPath: SRC_TEST,
      source: ["const dir = new URL(`../../.claude/agents/`, import.meta.url)"],
      expected: [{ rule: "claude-literal-new-url", line: 1 }],
    },
    {
      name: "path.join with a .claude/ literal",
      relPath: SRC_TEST,
      source: [
        'import path from "node:path"',
        'const p = path.join(process.cwd(), ".claude/skills/x/SKILL.md")',
      ],
      expected: [{ rule: "claude-literal-path-call", line: 2 }],
    },
    {
      name: "a bare readFileSync on a .claude/ literal",
      relPath: SRC_TEST,
      source: ['const t = readFileSync(".claude/agents/a.md", "utf8")'],
      expected: [{ rule: "claude-literal-path-call", line: 1 }],
    },
    {
      name: "readRepoFile across lines, reported at the call",
      relPath: SRC_TEST,
      source: [
        "const t = readRepoFile(",
        '  ".claude/skills/design-md/SKILL.md"',
        ")",
      ],
      expected: [{ rule: "claude-literal-path-call", line: 1 }],
    },
    {
      name: "fs.existsSync with a template literal",
      relPath: SRC_TEST,
      source: ["expect(fs.existsSync(`.claude/rules/catalog.md`)).toBe(true)"],
      expected: [{ rule: "claude-literal-path-call", line: 1 }],
    },
    {
      name: "a .claude/ literal passed to resolve inside a .claude/ test",
      relPath: BOARD_PREP_TEST,
      source: ['const p = resolve(root, ".claude/skills/design-md")'],
      expected: [{ rule: "claude-literal-path-call", line: 1 }],
    },
    {
      name: "a ./-prefixed .claude/ literal",
      relPath: SRC_TEST,
      source: ['const t = readFileSync("./.claude/agents/a.md", "utf8")'],
      expected: [{ rule: "claude-literal-path-call", line: 1 }],
    },
    {
      name: "a template literal whose head is .claude/",
      relPath: SRC_TEST,
      source: ["const t = readFileSync(`.claude/skills/${slug}/SKILL.md`)"],
      expected: [{ rule: "claude-literal-path-call", line: 1 }],
    },
    {
      name: "a .. segment climbing out of the exempt cache",
      relPath: SRC_TEST,
      source: ['const p = join(root, ".claude/cache/../skills/x/SKILL.md")'],
      expected: [{ rule: "claude-literal-path-call", line: 1 }],
    },
    {
      name: "new URL with a template whose head names .claude/",
      relPath: SRC_TEST,
      source: [
        "const u = new URL(`../../.claude/skills/${slug}/SKILL.md`, import.meta.url)",
      ],
      expected: [{ rule: "claude-literal-new-url", line: 1 }],
    },
    {
      name: "a ../-prefixed .claude/ literal joined to import.meta.dirname",
      relPath: SRC_TEST,
      source: [
        "const t = readFileSync(",
        '  join(import.meta.dirname, "../../.claude/skills/design-md/SKILL.md"),',
        '  "utf8"',
        ")",
      ],
      expected: [{ rule: "claude-literal-path-call", line: 2 }],
    },
    {
      name: "a ../-prefixed .claude/ literal resolved from __dirname",
      relPath: SRC_TEST,
      source: ['const p = resolve(__dirname, "../../.claude/agents/a.md")'],
      expected: [{ rule: "claude-literal-path-call", line: 1 }],
    },
    {
      name: "a /-prefixed .claude/ literal",
      relPath: SRC_TEST,
      source: ['const p = join(root, "/.claude/skills/x")'],
      expected: [{ rule: "claude-literal-path-call", line: 1 }],
    },
    {
      name: "a relative import.meta.glob in a test under .claude/",
      relPath: BOARD_PREP_TEST,
      source: ['const files = import.meta.glob("./fixtures/*")'],
      expected: [{ rule: "claude-test-self-location", line: 1 }],
    },
    {
      name: "import.meta.glob with a root-relative .claude/ pattern",
      relPath: SRC_TEST,
      source: [
        "const skills = import.meta.glob(",
        '  "/.claude/skills/*/SKILL.md",',
        '  { query: "?raw", eager: true }',
        ")",
      ],
      expected: [{ rule: "claude-literal-path-call", line: 1 }],
    },
    {
      // `resolve` is a PATH_FUNCTIONS name whatever it is called on.
      name: "a .claude/ literal passed to import.meta.resolve",
      relPath: SRC_TEST,
      source: ['const u = import.meta.resolve(".claude/skills/x/SKILL.md")'],
      expected: [{ rule: "claude-literal-path-call", line: 1 }],
    },
  ])("flags $name", ({ relPath, source, expected }) => {
    const found = findUnregisteredAssetReads(relPath, source.join("\n"))
    expect(found.map(({ rule, line }) => ({ rule, line }))).toEqual(expected)
  })

  it("says why it blocks and how to fix it", () => {
    const finding = defined(
      findUnregisteredAssetReads(
        BOARD_PREP_TEST,
        "const u = import.meta.url"
      )[0],
      "the finding"
    )
    expect(finding.message).toContain("src/lib/skill-asset-paths.ts")
    expect(finding.message).toContain("process.cwd()")
  })

  it.each([
    {
      name: "a comment naming a .claude/ path",
      relPath: SRC_TEST,
      source: [
        '// reads join(root, ".claude/skills/design-md/SKILL.md")',
        '/* new URL("../../.claude/agents/", import.meta.url) */',
      ],
    },
    {
      name: "a relative code import through .claude/",
      relPath: SRC_TEST,
      source: [
        'import { plan } from "../../.claude/skills/design-md/scripts/board-prep/plan"',
      ],
    },
    {
      name: "a code import inside a .claude/ test",
      relPath: BOARD_PREP_TEST,
      source: ['import { tally } from "../scripts/board-prep/tally"'],
    },
    {
      name: "an expected-text literal",
      relPath: SRC_TEST,
      source: ['expect(text).toContain(".claude/skills/design-md/SKILL.md")'],
    },
    {
      name: "a .claude/cache/ fixture path",
      relPath: BOARD_PREP_TEST,
      source: ['const cache = resolve(root, ".claude/cache/design-md/kb")'],
    },
    {
      name: "the bare .claude/cache root",
      relPath: SRC_TEST,
      source: ['const c = join(root, ".claude/cache")'],
    },
    {
      name: "the bare .claude/worktrees root",
      relPath: SRC_TEST,
      source: ['const w = join(root, ".claude/worktrees")'],
    },
    {
      name: "a ./-prefixed .claude/cache/ fixture path",
      relPath: SRC_TEST,
      source: ['const c = readFileSync("./.claude/cache/x")'],
    },
    {
      name: "a template literal under .claude/cache/",
      relPath: BOARD_PREP_TEST,
      source: ["const c = resolve(root, `.claude/cache/design-md/${slug}`)"],
    },
    {
      name: "import.meta.dirname outside .claude/",
      relPath: SRC_TEST,
      source: ['const p = join(import.meta.dirname, "fixtures")'],
    },
    {
      name: "__dirname outside .claude/",
      relPath: SRC_TEST,
      source: ['const p = join(__dirname, "fixtures")'],
    },
    {
      name: "a property or key named __dirname inside a .claude/ test",
      relPath: BOARD_PREP_TEST,
      source: ["const o = { __dirname: 1 }", "const d = o.__dirname"],
    },
    {
      name: "a parameter or import alias named __dirname inside a .claude/ test",
      relPath: BOARD_PREP_TEST,
      source: [
        'import { here as __filename } from "./here"',
        "function f(__dirname: string) {}",
      ],
    },
    {
      name: "a ../-prefixed .claude/cache/ fixture path",
      relPath: SRC_TEST,
      source: ['const c = join(here, "../../.claude/cache/design-md/kb")'],
    },
    {
      name: "new URL whose .claude/ sits mid-segment",
      relPath: SRC_TEST,
      source: ['const u = new URL("../x.claude/y", import.meta.url)'],
    },
    {
      name: "(known gap) a .claude/ literal behind a non-hop prefix",
      relPath: SRC_TEST,
      source: ['const p = join("/repo/checkout/.claude/skills/x")'],
    },
    {
      name: "(known gap) the bare .claude directory",
      relPath: SRC_TEST,
      source: [
        'const all = readdirSync(join(import.meta.dirname, "../../.claude"))',
      ],
    },
    {
      name: "(known gap) import.meta.glob given an array of patterns",
      relPath: SRC_TEST,
      source: ['const s = import.meta.glob(["/.claude/skills/*/SKILL.md"])'],
    },
    {
      name: "(known gap) new URL on a base other than import.meta.url",
      relPath: SRC_TEST,
      source: [
        'const ROOT_URL = new URL("../..", import.meta.url)',
        'const t = readFileSync(new URL(".claude/agents/a.md", ROOT_URL))',
      ],
    },
    {
      name: "(known gap) import.meta destructured inside a .claude/ test",
      relPath: BOARD_PREP_TEST,
      source: ["const { url } = import.meta"],
    },
    {
      name: "(known gap) a relative import.meta.resolve inside a .claude/ test",
      relPath: BOARD_PREP_TEST,
      source: ['const u = import.meta.resolve("./fixtures/a.json")'],
    },
    {
      name: "import.meta.glob outside .claude/ on a non-.claude/ pattern",
      relPath: SRC_TEST,
      source: [
        'const a = import.meta.glob("/services/*.md")',
        'const b = import.meta.glob("../../services/*.md")',
      ],
    },
    {
      name: "a root-relative import.meta.glob inside a .claude/ test",
      relPath: BOARD_PREP_TEST,
      source: ['const entries = import.meta.glob("/services/*.md")'],
    },
    {
      name: "import.meta.env and import.meta.vitest inside a .claude/ test",
      relPath: BOARD_PREP_TEST,
      source: [
        "const mode = import.meta.env.MODE",
        "if (import.meta.vitest) {}",
      ],
    },
    {
      name: "a .claude/worktrees/ fixture path",
      relPath: SRC_TEST,
      source: ['const wt = join(root, ".claude/worktrees/x")'],
    },
    {
      name: "new URL to a .claude/cache/ fixture path",
      relPath: SRC_TEST,
      source: ['const u = new URL("../../.claude/cache/x", import.meta.url)'],
    },
    {
      name: "new URL to a non-.claude/ path outside .claude/",
      relPath: SRC_TEST,
      source: ['const dir = new URL("../../services/x.md", import.meta.url)'],
    },
    {
      name: "import.meta.url outside .claude/",
      relPath: SRC_TEST,
      source: ['const ROOT = fileURLToPath(new URL("../..", import.meta.url))'],
    },
    {
      name: "a .claude/ literal in an error message",
      relPath: SRC_TEST,
      source: [
        'throw new Error(".claude/skills/design-md/SKILL.md is missing")',
      ],
    },
    {
      name: "(known gap) a .claude/ path split into segments",
      relPath: SRC_TEST,
      source: ['const p = join(root, ".claude", "skills")'],
    },
    {
      name: "(known gap) a .claude/ literal stored in a variable first",
      relPath: SRC_TEST,
      source: [
        'const p = ".claude/skills/design-md/SKILL.md"',
        "const t = readFileSync(p)",
      ],
    },
    {
      name: "(known gap) a .claude/ path built by concatenation",
      relPath: SRC_TEST,
      source: ['const t = readFileSync(".claude/skills/" + name)'],
    },
    {
      name: "(known gap) a template whose head is not the .claude/ part",
      relPath: SRC_TEST,
      source: ["const t = readFileSync(`${root}/.claude/skills/x/SKILL.md`)"],
    },
  ])("does not flag $name", ({ relPath, source }) => {
    expect(findUnregisteredAssetReads(relPath, source.join("\n"))).toEqual([])
  })
})

const ROOT = process.cwd()

// The files vitest runs: its default include (vite.config.ts sets none) and
// the exclude list that vite.config.ts `test.exclude` gives — vitest's own
// defaults (`**/node_modules/**`, `**/.git/**`) plus the repo's own entries. A
// copy rather than an import: loading vite.config.ts pulls in the site's build
// plugins, and its globs would need a matcher this walk does not otherwise use.
// "the scan of the test files" below fails when the copy and that file differ.
const TEST_FILE = /\.(test|spec)\.[cm]?[jt]sx?$/
const SKIP_DIR_NAMES = new Set(["node_modules", ".git"])
// Compared against the path relative to the repository root, never as a
// substring of the absolute path: a worktree checkout itself lives under
// `<main checkout>/.claude/worktrees/`, so an absolute match would skip all.
const SKIP_REL_DIRS = new Set([
  ".claude/worktrees",
  ".claude/cache",
  "e2e",
  ".vercel",
])

function testFiles(dir: string): Array<string> {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    const rel = relative(ROOT, path).split(sep).join("/")
    if (entry.isDirectory()) {
      if (SKIP_DIR_NAMES.has(entry.name) || SKIP_REL_DIRS.has(rel)) return []
      return testFiles(path)
    }
    return TEST_FILE.test(entry.name) ? [rel] : []
  })
}

const FIX_SCOPE =
  "the guard would skip tests vitest runs, or scan files it does not: change " +
  "SKIP_DIR_NAMES, SKIP_REL_DIRS and TEST_FILE in " +
  "src/lib/skill-asset-path-guard.test.ts to match vitest and vite.config.ts"

// `**/e2e/**` also reads as the root `e2e`: vitest would skip a deeper `e2e`
// that the walk still scans, which can only add findings.
function excludedDir(glob: string): string {
  const dir = /^(?:\*\*\/)?([\w.-]+(?:\/[\w.-]+)*)\/\*\*$/.exec(glob)?.[1]
  if (dir === undefined) {
    throw new Error(
      `cannot turn the exclude glob ${glob} into a directory: write it as ` +
        "**/<dir>/** or <dir>/** in vite.config.ts, or teach excludedDir in " +
        "src/lib/skill-asset-path-guard.test.ts and the walk the new shape"
    )
  }
  return dir
}

type TestScope = { keys: Array<string>; exclude: Array<string> }

// Throws on a shape it cannot read: a spread could hide an `include`. Known
// gaps: a change made to the config after defineConfig, a `root` beside `test`,
// and a separate vitest.config.ts.
function testScope(configSource: string): TestScope {
  const file = ts.createSourceFile(
    "vite.config.ts",
    configSource,
    ts.ScriptTarget.Latest,
    true
  )
  const unreadable = (node: ts.Node): Error =>
    new Error(
      `cannot read ${node.getText()} in vite.config.ts: ` +
        "write it out, or teach testScope in " +
        "src/lib/skill-asset-path-guard.test.ts to read it"
    )
  const properties = (
    object: ts.ObjectLiteralExpression
  ): Map<string, ts.Node> =>
    new Map(
      object.properties.map((p) => {
        const { name } = p
        if (!name || !(ts.isIdentifier(name) || ts.isStringLiteral(name))) {
          throw unreadable(p)
        }
        return [name.text, ts.isPropertyAssignment(p) ? p.initializer : p]
      })
    )

  const configs: Array<ts.Expression> = []
  const visit = (node: ts.Node): void => {
    if (
      ts.isCallExpression(node) &&
      node.expression.getText() === "defineConfig"
    ) {
      configs.push(defined(node.arguments[0], "the defineConfig argument"))
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  const config = defined(configs[0], "a defineConfig call")
  if (configs.length > 1 || !ts.isObjectLiteralExpression(config)) {
    throw unreadable(config)
  }
  const test = defined(properties(config).get("test"), "the test settings")
  if (!ts.isObjectLiteralExpression(test)) throw unreadable(test)
  const settings = properties(test)
  const exclude = defined(settings.get("exclude"), "test.exclude")
  if (!ts.isArrayLiteralExpression(exclude)) throw unreadable(exclude)
  return {
    keys: [...settings.keys()],
    exclude: exclude.elements.map((e) => {
      if (ts.isStringLiteral(e)) return e.text
      if (e.getText() === DEFAULTS) return DEFAULTS
      throw unreadable(e)
    }),
  }
}

const DEFAULTS = "...configDefaults.exclude"

describe("the scan of the test files", () => {
  const scope = testScope(readFileSync(join(ROOT, "vite.config.ts"), "utf8"))

  it("skips the directories vitest excludes by default", () => {
    expect(scope.exclude, FIX_SCOPE).toContain(DEFAULTS)
    expect(new Set(configDefaults.exclude), FIX_SCOPE).toEqual(
      new Set([...SKIP_DIR_NAMES].map((dir) => `**/${dir}/**`))
    )
  })

  it("skips the directories vite.config.ts excludes", () => {
    const own = scope.exclude.filter((glob) => glob !== DEFAULTS)
    expect(new Set(own.map(excludedDir)), FIX_SCOPE).toEqual(SKIP_REL_DIRS)
  })

  // A list of the settings that widen the scope would miss the next one vitest
  // adds, so a setting nobody has looked at fails.
  it("knows every test setting in vite.config.ts", () => {
    const known = ["exclude", "env", "setupFiles"]
    expect(
      scope.keys.filter((key) => !known.includes(key)),
      "a test setting this scan does not know. If it changes which files " +
        "vitest runs (include, includeSource, projects), make testFiles in " +
        "src/lib/skill-asset-path-guard.test.ts follow it first. Then add it " +
        "to the known settings in this test"
    ).toEqual([])
  })

  it("follows vitest's default include", () => {
    expect(configDefaults.include, FIX_SCOPE).toEqual([
      "**/*.{test,spec}.?(c|m)[jt]s?(x)",
    ])
  })

  it("takes the file names the default include matches", () => {
    const names = ["test", "spec"].flatMap((kind) =>
      ["", "c", "m"].flatMap((module) =>
        ["js", "ts", "jsx", "tsx"].map((ext) => `a.${kind}.${module}${ext}`)
      )
    )
    expect(names.filter((name) => !TEST_FILE.test(name))).toEqual([])
    const others = [
      "a.ts",
      "test.ts",
      "a.tests.ts",
      "a.test.json",
      "a.test.ts.md",
    ]
    expect(others.filter((name) => TEST_FILE.test(name))).toEqual([])
  })

  it.each([
    ["**/.claude/cache/**", ".claude/cache"],
    ["e2e/**", "e2e"],
  ])("reads the glob %s as the directory %s", (glob, dir) => {
    expect(excludedDir(glob)).toBe(dir)
  })

  it.each([
    "**/*.slow.test.ts",
    "e2e",
    "e2e/*",
    "**/e2e",
    "src/*/fixtures/**",
    "{e2e,tmp}/**",
    "!e2e/**",
    "/e2e/**",
    "**",
    "**/**",
  ])("refuses the glob %s, which names no one directory", (glob) => {
    expect(() => excludedDir(glob)).toThrow(`the exclude glob ${glob}`)
  })

  it.each([
    ["a spread in the test settings", "{ test: { ...shared, exclude: [] } }"],
    [
      "a spread beside the test settings",
      "{ ...shared, test: { exclude: [] } }",
    ],
    ["an exclude entry that is no string", "{ test: { exclude: [CACHE] } }"],
    ["another spread in exclude", "{ test: { exclude: [...shared] } }"],
    ["an exclude list kept elsewhere", "{ test: { exclude: SHARED } }"],
    ["an exclude shorthand", "{ test: { exclude } }"],
    ["test settings kept elsewhere", "{ test }"],
  ])("refuses %s", (_, config) => {
    expect(() => testScope(`defineConfig(${config})`)).toThrow("cannot read")
  })

  it("reads the test settings beside a shorthand and a method", () => {
    const config =
      "{ plugins, build() {}, test: { include, exclude: ['a/**'] } }"
    expect(testScope(`defineConfig(${config})`)).toEqual({
      keys: ["include", "exclude"],
      exclude: ["a/**"],
    })
  })
})

describe("test files in this repository", () => {
  const files = testFiles(ROOT)

  // Guards the skip lists: an over-eager entry would make the scan vacuous.
  it("finds the known test files", () => {
    expect(files.length).toBeGreaterThan(50)
    expect(files).toContain(BOARD_PREP_TEST)
    expect(files).toContain("src/lib/skill-asset-paths.test.ts")
  })

  it("read .claude/ assets only through skill-asset-paths.ts", () => {
    const findings = files.flatMap((file) =>
      findUnregisteredAssetReads(
        file,
        readFileSync(join(ROOT, file), "utf8")
      ).map((f) => `${file}:${f.line} ${f.rule} ${f.message}`)
    )
    expect(findings, findings.join("\n")).toEqual([])
  })
})
