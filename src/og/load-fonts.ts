import fs from "node:fs"
import path from "node:path"
import { FONT_FAMILY } from "./tokens"
import type { SatoriOptions } from "satori"

// The same face as the site (src/styles.css), from the same package, in another
// build: the package's variable .woff2 holds only part of the Hangul syllables,
// and satori draws a variable font at its default weight only. These static
// files hold all of the syllables, one file per weight.
const FONTS_DIR = path.resolve(
  process.cwd(),
  "node_modules/@sun-typeface/suit/fonts/static/otf"
)

function readOtf(filename: string): ArrayBuffer {
  const fullPath = path.join(FONTS_DIR, filename)
  const buffer = fs.readFileSync(fullPath)
  // Copy out just this file's bytes: a Node Buffer can be a view into a larger
  // ArrayBuffer, and buffer.buffer alone would hand satori all of it.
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
