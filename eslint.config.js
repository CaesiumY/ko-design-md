//  @ts-check

import { tanstackConfig } from "@tanstack/eslint-config"
import reactHooks from "eslint-plugin-react-hooks"

const ANY_FREE_PORT = {
  selector:
    "CallExpression[callee.property.name='listen'][arguments.0.value=0]",
  message:
    "The system can hand out a port that browsers and `fetch` refuse. Use `serveOnLoopback` (e2e/support/loopback-server.ts).",
}

export default [
  {
    ignores: [
      ".output/**",
      ".agents/**",
      ".claude/cache/**",
      ".claude/design-previews/**",
      ".claude/skills/*-workspace/**",
      ".claude/worktrees/**",
      // Saved workflow scripts run in Claude Code's workflow runtime, not in
      // the TS project; src/lib/design-md-skill-workflows.test.ts compiles
      // them as the runtime does and checks their wiring (tiers, args, paths,
      // names), not lint rules.
      ".claude/workflows/**",
      ".codex/**",
      "dist/**",
      "node_modules/**",
      "public/preview/**",
      "src/routeTree.gen.ts",
    ],
  },
  ...tanstackConfig,
  {
    rules: { "no-restricted-syntax": ["error", ANY_FREE_PORT] },
  },
  // The React Compiler (vite.config.ts) silently skips code that breaks the
  // Rules of React; these rules surface that at lint time instead.
  {
    ...reactHooks.configs.flat.recommended,
    files: ["src/**/*.{ts,tsx}"],
  },
  // ESLint keeps only the last matching block's options for a rule, so this
  // block repeats what the one for every file refuses.
  {
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-syntax": [
        "error",
        ANY_FREE_PORT,
        {
          selector: "TSUnknownKeyword",
          message:
            "Use a concrete type. `unknown` is only allowed at declared external-input boundaries.",
        },
      ],
    },
  },
]
