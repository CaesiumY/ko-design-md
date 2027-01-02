import fs from "node:fs"
import path from "node:path"
import { collectOgJobs } from "../src/og/jobs"
import { renderOgPng } from "../src/og/render"

const cwd = process.cwd()
// `scripts/compare-og.ts` names a folder of its own.
const [folder = "public/og", ...others] = process.argv.slice(2)
if (folder.trim() === "" || folder.startsWith("-") || others.length > 0) {
  console.error("usage: pnpm build:og [folder]")
  process.exit(2)
}
const OUTPUT_DIR = path.resolve(cwd, folder)

async function main() {
  const jobs = collectOgJobs()
  fs.mkdirSync(OUTPUT_DIR, { recursive: true })

  console.log(
    `[og] Generating ${jobs.length} OG image(s) → ${path.relative(cwd, OUTPUT_DIR)}/`
  )
  for (const { outputName, ...card } of jobs) {
    const start = Date.now()
    const png = await renderOgPng(card)
    fs.writeFileSync(path.join(OUTPUT_DIR, outputName), png)
    const ms = Date.now() - start
    console.log(
      `  ✓ ${outputName.padEnd(28)} ${(png.length / 1024).toFixed(1).padStart(7)} KB  (${ms}ms)`
    )
  }
  console.log(`[og] Done.`)
}

main().catch((err) => {
  console.error("[og] Failed:", err)
  process.exit(1)
})
