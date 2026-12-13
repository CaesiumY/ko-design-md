//  @ts-check

import { readFileSync } from "node:fs"
import { tanstackConfig } from "@tanstack/eslint-config"
import reactHooks from "eslint-plugin-react-hooks"

// Paths moved to noUncheckedIndexedAccess are typed with the flag on, so that
// no-unnecessary-condition does not call their new empty-value checks
// needless. The list's rules are parseMigrationList's
// (src/lib/unchecked-index.ts); unchecked-index-lint.test.ts holds these globs
// to the same files. A prefix glob is held to code files: ESLint lints whatever
// a `files` glob names unless it ends in `/**`, JSON included.
const migratedGlobs = readFileSync(
  new URL("./unchecked-index-paths.txt", import.meta.url),
  "utf8"
)
  .split(/\r?\n/)
  .filter((line) => line.trim() !== "" && !line.startsWith("#"))
  .map((entry) => {
    if (entry.endsWith("/")) return `${entry}**`
    if (entry.endsWith("*")) return `${entry}.{ts,tsx,js,mjs}`
    return entry
  })

export default [
  {
    ignores: [
      ".output/**",
      ".agents/**",
      ".claude/cache/**",
      ".claude/design-previews/**",
      ".claude/skills/*-workspace/**",
      ".claude/worktrees/**",
      ".codex/**",
      "dist/**",
      "node_modules/**",
      "public/preview/**",
      "src/routeTree.gen.ts",
    ],
  },
  ...tanstackConfig,
  // The React Compiler (vite.config.ts) silently skips code that breaks the
  // Rules of React; these rules surface that at lint time instead.
  {
    ...reactHooks.configs.flat.recommended,
    files: ["src/**/*.{ts,tsx}"],
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "TSUnknownKeyword",
          message:
            "Use a concrete type. `unknown` is only allowed at declared external-input boundaries.",
        },
      ],
    },
  },
  {
    files: migratedGlobs,
    languageOptions: {
      parserOptions: {
        project: "./tsconfig.unchecked-index.json",
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
]
