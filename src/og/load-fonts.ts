import fs from "node:fs"
import path from "node:path"
import { FONT_FAMILY } from "./tokens"
import type { SatoriOptions } from "satori"

// The same face as the site (src/styles.css), from the same package, in another
// build: satori cannot read .woff2, and the package's variable .woff2 holds only
// part of the Hangul syllables. These static files hold all of them.
const FONTS_DIR = path.resolve(
  process.cwd(),
  "node_modules/@sun-typeface/suit/fonts/static/otf"
)

function readOtf(filename: string): ArrayBuffer {
  const fullPath = path.join(FONTS_DIR, filename)
  const buffer = fs.readFileSync(fullPath)
  // Slice into a fresh ArrayBuffer — satori rejects Node Buffers directly.
  return buffer.buffer.slice(
    buffer.byteOffset,
    buffer.byteOffset + buffer.byteLength
  )
}

let cachedFonts: SatoriOptions["fonts"] | undefined

export function loadOgFonts(): SatoriOptions["fonts"] {
  if (cachedFonts) return cachedFonts
  cachedFonts = [
    {
      name: FONT_FAMILY,
      data: readOtf("SUIT-Medium.otf"),
      weight: 500,
      style: "normal",
    },
    {
      name: FONT_FAMILY,
      data: readOtf("SUIT-Heavy.otf"),
      weight: 900,
      style: "normal",
    },
  ]
  return cachedFonts
}
