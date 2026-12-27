// Playwright E2E smoke for the site (`pnpm test:e2e`). Which server, which port
// and where expectations come from: .claude/rules/e2e.md 「E2E 스모크」.
import { defineConfig, devices } from "@playwright/test"

const HOST = "127.0.0.1"
// Off 4173 (`pnpm test:http`, `pnpm measure:bundle` and the preview):
// .claude/rules/e2e.md 「E2E 스모크」.
const PORT = 4174

// Deliberately no switch to a deployment: expectations come from this checkout's
// services/*.md, so they would fail a healthy site built from anything else.
const BASE_URL = `http://${HOST}:${PORT}`
const CI = !!process.env.CI

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: CI,
  // One retry in CI absorbs a one-off hiccup; the job log's summary still counts
  // a test that passed only on retry as "flaky", so instability stays visible.
  // (The HTML report is uploaded only when the job fails.)
  retries: CI ? 1 : 0,
  reporter: CI ? [["list"], ["html", { open: "never" }]] : "list",

  use: {
    baseURL: BASE_URL,
    // Locally there is no retry, so keep the trace of the first failure
    // (`pnpm exec playwright show-trace test-results/<test>/trace.zip`). CI
    // records it on the retry.
    trace: CI ? "on-first-retry" : "retain-on-failure",
    screenshot: "only-on-failure",
    actionTimeout: 10_000,
    navigationTimeout: 30_000,
  },

  expect: {
    timeout: 5_000,
  },

  projects: [
    {
      name: "chromium-desktop",
      use: { ...devices["Desktop Chrome"] },
    },
  ],

  // The production build, rebuilt when stale (hence the long timeout), and never
  // a reused server: .claude/rules/e2e.md 「E2E 스모크」.
  webServer: {
    command: "pnpm exec tsx scripts/e2e-server.ts",
    // No view-count store: tests of view counts start their own site on a fake one
    // (e2e/support/view-count-site.ts).
    env: {
      NITRO_HOST: HOST,
      NITRO_PORT: String(PORT),
      KV_REST_API_URL: "",
      KV_REST_API_TOKEN: "",
    },
    url: BASE_URL,
    reuseExistingServer: false,
    timeout: 300_000,
    stdout: "pipe",
    stderr: "pipe",
  },
})
