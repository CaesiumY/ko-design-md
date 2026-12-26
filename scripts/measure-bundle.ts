// Prints how much JavaScript each page of the built site loads up front, as a
// Markdown table for ADRs and PR bodies:
//
//   pnpm build && pnpm measure:bundle
//
// It only measures: no size fails it, and neither `pnpm gates` nor CI runs it.
// Compare numbers only between builds with the same VITE_SITE_URL, which is
// written into the code.
import { bundleTable, measureBundle } from "../src/lib/bundle-size"
import {
  BASE_URL,
  buildIsStale,
  cachedFetch,
  withBuiltServer,
} from "./built-server"
import { PAGES } from "./check-page-code"
import { git } from "./git-range"

async function main(): Promise<void> {
  // An older build would be printed under a commit it was not made from.
  if (buildIsStale()) {
    throw new Error(
      "빌드가 없거나 소스보다 낡았습니다. pnpm build 를 먼저 돌리세요."
    )
  }
  const head = git("rev-parse", "HEAD").trim()
  const commit = git("status", "--porcelain").trim()
    ? `${head} (커밋하지 않은 변경 있음)`
    : head
  await withBuiltServer(async () => {
    const sizes = await measureBundle({
      pages: PAGES,
      fetchText: cachedFetch(BASE_URL),
    })
    console.log(bundleTable(sizes, commit))
  })
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
