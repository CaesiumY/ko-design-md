// Builds the site for Vercel and checks that the files Vercel reads carry the
// cache, redirect and region rules of vite.config.ts:
//
//   pnpm check:vercel-output
//
// Needs VITE_SITE_URL, as `pnpm build` does. The build lands in `.vercel/output`
// and leaves `.output`, the local server's build, alone. What Vercel then does
// with the files is outside this check.
import { spawnSync } from "node:child_process"
import { rmSync } from "node:fs"
import { join } from "node:path"
import { productionCacheRouteRules } from "../src/lib/cache-headers"
import { FUNCTION_REGIONS } from "../src/lib/function-regions"
import { legacyLogoRedirectRouteRules } from "../src/lib/legacy-logo-redirects"
import { vercelOutputProblems } from "../src/lib/vercel-output-check"
import { ROOT } from "./built-server"

const OUTPUT = join(ROOT, ".vercel", "output")

function build(): void {
  // Only the output: `.vercel` itself may hold a maintainer's project link.
  rmSync(OUTPUT, { recursive: true, force: true })
  const { status } = spawnSync(
    process.execPath,
    [join(ROOT, "node_modules/vite/bin/vite.js"), "build"],
    {
      cwd: ROOT,
      stdio: "inherit",
      env: { ...process.env, NITRO_PRESET: "vercel" },
    }
  )
  if (status !== 0) throw new Error(`Vercel 용 빌드가 실패했습니다(${status})`)
}

try {
  build()
  const problems = vercelOutputProblems(OUTPUT, {
    cache: productionCacheRouteRules,
    redirects: legacyLogoRedirectRouteRules,
    regions: FUNCTION_REGIONS,
  })
  for (const line of problems) console.error(`[vercel-output] ${line}`)
  if (problems.length > 0) process.exitCode = 1
  else console.log("[vercel-output] 규칙이 모두 들어 있습니다")
} catch (error) {
  console.error(
    `[vercel-output] ${error instanceof Error ? error.message : error}`
  )
  process.exitCode = 1
}
