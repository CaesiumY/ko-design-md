/**
 * The test files that read a shipped preview (`public/preview/<slug>/`), run by
 * `pnpm test:previews`. What fails a test file missing here, and what that
 * check cannot see: `shipped-preview-guard.ts`.
 */
export const SHIPPED_PREVIEW_TESTS: ReadonlyArray<string> = [
  "src/lib/bezier-preview-primary-button.test.ts",
  "src/lib/contrast-mutations-ci.test.ts",
  "src/lib/design-md-preview-disclaimer.test.ts",
  "src/lib/design-md-skill-logo-policy.test.ts",
  "src/lib/license-notice-consistency.test.ts",
  "src/lib/oklch-drift-corpus.test.ts",
  "src/lib/preview-dark-copy-corpus.test.ts",
  "src/lib/preview-reduced-motion-corpus.test.ts",
  "src/lib/preview-validator-corpus.test.ts",
  "src/lib/preview-validator-size.test.ts",
]
