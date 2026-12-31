//  @ts-check

import { tanstackConfig } from "@tanstack/eslint-config"
import reactHooks from "eslint-plugin-react-hooks"

const ANY_FREE_PORT = {
  selector:
    "CallExpression[callee.property.name='listen'][arguments.0.value=0]",
  message:
    "The system can hand out a port that browsers and `fetch` refuse. Use `serveOnLoopback` (e2e/support/loopback-server.ts).",
}

const FILE_LINK = {
  selector:
    "CallExpression:matches([callee.name='symlinkSync'], [callee.property.name='symlinkSync']):not([arguments.2.value='junction'])",
  message:
    'Windows refuses this link without extra rights. For a folder, pass "junction". For a file, call `ctx.skip` on Windows only when the error is EPERM, and disable this rule on the line with the reason.',
}

// ESLint keeps only the last matching block's options for a rule, so a block
// that adds to these has to repeat them.
const RESTRICTED_EVERYWHERE = [ANY_FREE_PORT, FILE_LINK]

export default [
  {
    ignores: [
      ".output/**",
      ".vercel/**",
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
    rules: { "no-restricted-syntax": ["error", ...RESTRICTED_EVERYWHERE] },
  },
  // The React Compiler (vite.config.ts) silently skips code that breaks the
  // Rules of React; these rules surface that at lint time instead.
  {
    ...reactHooks.configs.flat.recommended,
    files: ["src/**/*.{ts,tsx}"],
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "@typescript-eslint/no-deprecated": "error",
      "no-restricted-syntax": [
        "error",
        ...RESTRICTED_EVERYWHERE,
        {
          selector: "TSUnknownKeyword",
          message:
            "Use a concrete type. `unknown` is only allowed at declared external-input boundaries.",
        },
      ],
    },
  },
]
