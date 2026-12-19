import { readFileSync } from "node:fs"
import { join } from "node:path"
import { ESLint } from "eslint"
import ts from "typescript"
import { describe, expect, it } from "vitest"
import {
  claudeIgnoredDirs,
  typecheckedFiles,
  unlistedDirMessages,
} from "./claude-ignore-lists"
import { DESIGN_MD_OKLCH_TABLE_SCRIPT } from "./skill-asset-paths"

const ROOT = process.cwd()
// Loading eslint.config.js and its plugins takes seconds on a loaded machine.
const ESLINT_TIMEOUT = 60_000

describe("this repository's .gitignore, eslint.config.js and tsconfig.json", () => {
  const dirs = claudeIgnoredDirs(readFileSync(join(ROOT, ".gitignore"), "utf8"))
  const tsconfig: object = ts.readConfigFile(
    join(ROOT, "tsconfig.json"),
    ts.sys.readFile
  ).config
  const eslint = new ESLint({ cwd: ROOT })

  it("lists the .claude/ local folders", () => {
    expect(dirs).toContain(".claude/cache")
  })

  // A .ts file under .claude/ that both tools do check, so a pass below is
  // not ESLint or tsc skipping every .claude/ path.
  it(
    "lints and type-checks a skill script",
    async () => {
      expect(await eslint.isPathIgnored(DESIGN_MD_OKLCH_TABLE_SCRIPT)).toBe(
        false
      )
      expect(
        typecheckedFiles(tsconfig, [DESIGN_MD_OKLCH_TABLE_SCRIPT])
      ).toEqual([DESIGN_MD_OKLCH_TABLE_SCRIPT])
    },
    ESLINT_TIMEOUT
  )

  it(
    "leave every .gitignore'd .claude/ folder out of lint and type-check",
    async () => {
      const found = await unlistedDirMessages(dirs, eslint, tsconfig)
      expect(found, found.join("\n")).toEqual([])
    },
    ESLINT_TIMEOUT
  )
})

const DIRS = [".claude/cache", ".claude/skills/*-workspace"]

// ESLint counts a file no config object's `files` matches as ignored, so the
// inline config has to claim .ts files for a missing `ignores` entry to show.
function inlineEslint(ignores: Array<string>): ESLint {
  return new ESLint({
    cwd: ROOT,
    overrideConfigFile: true,
    overrideConfig: [{ files: ["**/*.ts"] }, { ignores }],
  })
}

describe("unlistedDirMessages", () => {
  const tsconfig = {
    include: ["**/*.ts", ".claude/skills/**/*.ts"],
    exclude: [".claude/skills/*-workspace"],
  }

  it("passes when ESLint ignores every folder and tsc takes no file in one", async () => {
    const eslint = inlineEslint([
      ".claude/cache/**",
      ".claude/skills/*-workspace/**",
    ])
    expect(await unlistedDirMessages(DIRS, eslint, tsconfig)).toEqual([])
  })

  it("names the ESLint entry to add when a folder is linted", async () => {
    const eslint = inlineEslint([".claude/skills/*-workspace/**"])
    const found = await unlistedDirMessages(DIRS, eslint, tsconfig)
    expect(found).toEqual([
      expect.stringContaining(
        'add ".claude/cache/**" to `ignores` in eslint.config.js'
      ),
    ])
  })

  it("names the tsconfig entry to add when tsc takes a file in a folder", async () => {
    const eslint = inlineEslint([
      ".claude/cache/**",
      ".claude/skills/*-workspace/**",
    ])
    const found = await unlistedDirMessages(DIRS, eslint, {
      ...tsconfig,
      exclude: [],
    })
    expect(found).toEqual([
      expect.stringContaining(
        'add ".claude/skills/*-workspace" to `exclude` in tsconfig.json'
      ),
    ])
  })
})

describe("claudeIgnoredDirs", () => {
  it("keeps the .claude/ directory entries and drops everything else", () => {
    const gitignore = [
      "node_modules",
      "",
      "# a comment naming .claude/cache/",
      ".claude/cache/",
      "/.claude/worktrees/",
      ".claude/skills/*-workspace/",
      ".claude/design-previews/  ",
      "public/og/*.png",
      ".claude-plugin/x/",
      "foo.claude/",
      "*.claude",
    ].join("\r\n")
    expect(claudeIgnoredDirs(gitignore)).toEqual([
      ".claude/cache",
      ".claude/worktrees",
      ".claude/skills/*-workspace",
      ".claude/design-previews",
    ])
  })

  it.each([
    { name: "a negation", line: "!.claude/cache/keep/" },
    { name: "a file pattern without a trailing slash", line: ".claude/notes" },
    { name: "a ** segment", line: ".claude/**/tmp/" },
    { name: "a ? wildcard", line: ".claude/cache?/" },
    { name: "a bracket class", line: ".claude/[ab]/" },
    { name: "a .claude/ folder at any depth", line: "**/.claude/tmp/" },
    { name: "the bare .claude folder", line: ".claude" },
    { name: "a leading space, which gitignore keeps", line: " .claude/x/" },
    { name: "a trailing tab, which gitignore keeps", line: ".claude/x/\t" },
    { name: "an escaped trailing space", line: ".claude/x/\\ " },
    { name: "an escaped *", line: ".claude/a\\*b/" },
    { name: "an empty segment", line: ".claude//" },
    { name: "an empty segment mid-path", line: ".claude/a//b/" },
  ])("refuses $name instead of skipping it", ({ line }) => {
    expect(() => claudeIgnoredDirs(line)).toThrow(
      /src\/lib\/claude-ignore-lists\.ts/
    )
  })
})
