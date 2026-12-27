// Is a browser installed? The onboarding skill runs this at its start, before
// it asks the user anything, and again right before the docs-site crawl and the
// screen collection, so a machine without Chromium starts neither. The crawler
// would otherwise install one by itself (~150MB) in the middle of a long run.
//
// Usage: tsx check-browser.ts
//
// Exit codes: 0 a browser launched (and was closed), 3 none would launch (the
// install command is printed; nothing is installed), 1 the check itself failed.

import {
  BrowserMissingError,
  launchInstalledBrowser,
} from "../../docs-crawler/scripts/crawl/fetch-page"

async function main(): Promise<number> {
  try {
    const browser = await launchInstalledBrowser()
    await browser.close()
    console.log("[check-browser] BROWSER_OK")
    return 0
  } catch (error) {
    if (error instanceof BrowserMissingError) {
      console.error(`[check-browser] NO_BROWSER: ${error.message}`)
      return 3
    }
    throw error
  }
}

main().then(
  (code) => process.exit(code),
  (error) => {
    console.error("[check-browser] failed:", error)
    process.exit(1)
  }
)
