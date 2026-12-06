import { readFileSync, readdirSync } from "node:fs"
import { join, relative, sep } from "node:path"
import { describe, expect, it } from "vitest"
import { findUnregisteredAssetReads } from "./skill-asset-path-guard"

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
      expected: [{ rule: "claude-test-import-meta-url", line: 2 }],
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
  ])("flags $name", ({ relPath, source, expected }) => {
    const found = findUnregisteredAssetReads(relPath, source.join("\n"))
    expect(found.map(({ rule, line }) => ({ rule, line }))).toEqual(expected)
  })

  it("says why it blocks and how to fix it", () => {
    const [finding] = findUnregisteredAssetReads(
      BOARD_PREP_TEST,
      "const u = import.meta.url"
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
      name: "a .claude/worktrees/ fixture path",
      relPath: SRC_TEST,
      source: ['const wt = join(root, ".claude/worktrees/x")'],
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
      name: "a .claude/ literal assembled after a non-literal",
      relPath: SRC_TEST,
      source: ['const p = join(root, ".claude", "skills")'],
    },
  ])("does not flag $name", ({ relPath, source }) => {
    expect(findUnregisteredAssetReads(relPath, source.join("\n"))).toEqual([])
  })
})

const ROOT = process.cwd()

// Directories that hold no tests of ours, or hold someone else's copy of them.
const SKIP_DIR_NAMES = new Set([
  "node_modules",
  ".git",
  ".output",
  "dist",
  ".vercel",
  ".nitro",
  ".tanstack",
])
// Compared against the path relative to the repository root, never as a
// substring of the absolute path: a worktree checkout itself lives under
// `<main checkout>/.claude/worktrees/`, so an absolute match would skip all.
const SKIP_REL_DIRS = new Set([".claude/worktrees", ".claude/cache"])

/** Repo-relative POSIX paths of every test file under `dir`. */
function testFiles(dir: string): Array<string> {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    const rel = relative(ROOT, path).split(sep).join("/")
    if (entry.isDirectory()) {
      if (SKIP_DIR_NAMES.has(entry.name) || SKIP_REL_DIRS.has(rel)) return []
      return testFiles(path)
    }
    return /\.test\.tsx?$/.test(entry.name) ? [rel] : []
  })
}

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
