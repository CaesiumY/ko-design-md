import path from "node:path"
import { buildLogoCopies } from "../src/lib/logo-copies-build"

// Writes the small WebP logo copies (public/logos/w72) the site loads instead of
// the full PNGs. Build output: git-ignored, made by `pnpm build` before
// `vite build` reads the folder (virtual:logo-copies). Without a run, the site
// just serves the originals. Spec: issue #895.
//
//   pnpm logos:build

const DIR = path.resolve(process.cwd(), "public/logos")

async function main() {
  const list = await buildLogoCopies(DIR)
  console.log(
    `[logos] copies: ${Object.entries(list)
      .map(([w, n]) => `${w}px × ${n.length}`)
      .join(", ")}`
  )
}

void main()
