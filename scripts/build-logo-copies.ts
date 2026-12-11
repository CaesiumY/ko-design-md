import fs from "node:fs"
import path from "node:path"
import { LOGO_COPY_WIDTHS, emptyLogoCopies } from "../src/lib/logo-copy-src"
import { buildLogoCopies, checkLogoCopies } from "../src/lib/logo-copies-build"

// Codegen for the small WebP logo copies (public/logos/w72, w240) and the list
// of which originals have one (src/lib/logo-copies.json). Spec: issue #895.
//
//   pnpm logos:build   # rewrite every copy and the list
//   pnpm logos:check   # CI gate: fail if a copy or the list drifted from the originals

const DIR = path.resolve(process.cwd(), "public/logos")
const LIST = path.resolve(process.cwd(), "src/lib/logo-copies.json")

async function main() {
  if (process.argv.includes("--check")) {
    const problems = await checkLogoCopies(DIR)
    const fresh = JSON.stringify(listFromDisk(), null, 2) + "\n"
    if (!fs.existsSync(LIST) || fs.readFileSync(LIST, "utf-8") !== fresh)
      problems.push(
        "src/lib/logo-copies.json does not list the copies on disk — run `pnpm logos:build` and commit the result"
      )
    if (problems.length > 0) {
      for (const p of problems) console.error(`  ✗ ${p}`)
      console.error(`\n[logos] ${problems.length} problem(s)`)
      process.exit(1)
    }
    console.log("[logos] copies in sync with public/logos originals")
    return
  }
  const list = await buildLogoCopies(DIR)
  fs.writeFileSync(LIST, JSON.stringify(list, null, 2) + "\n")
  console.log(
    `[logos] copies: ${Object.entries(list)
      .map(([w, n]) => `${w}px × ${n.length}`)
      .join(", ")}`
  )
}

function listFromDisk() {
  const out = emptyLogoCopies()
  for (const w of LOGO_COPY_WIDTHS) {
    const sub = path.join(DIR, `w${w}`)
    const have = fs.existsSync(sub) ? new Set(fs.readdirSync(sub)) : new Set()
    out[w] = fs
      .readdirSync(DIR)
      .filter(
        (f) => f.endsWith(".png") && have.has(f.replace(/\.png$/, ".webp"))
      )
      .sort()
  }
  return out
}

void main()
