// The colour table of an onboarding run: every hex, rgb(), and rgba()
// colour in a research document, converted to OKLCH with the repository's
// converter. The draft author cannot compute OKLCH by hand, so it copies these
// values instead, and the draft reviewer compares against the same table.

import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs"
import { captured, defined } from "../../../../../src/lib/defined"
import {
  hexToOklab,
  oklabToLch,
  rgbToOklab,
} from "../../../../../src/lib/oklch-convert"
import type { Oklab } from "../../../../../src/lib/oklch-convert"

// The L C H rounding of the tables earlier onboardings computed by hand-written
// scripts. A colour with no chroma has no hue to speak of, so it is written 0
// (the draft gate's suggested correction prints the converter's leftover float
// hue there instead, so the rubric does not compare hue on such a row).
function formatOklch(lab: Oklab, percent: number | null): string {
  const { L, C, H } = oklabToLch(lab)
  const hue = C < 0.0005 ? 0 : Math.round(H) % 360
  const tail = percent === null ? "" : ` / ${percent}%`
  return `oklch(${L.toFixed(3)} ${C.toFixed(3)} ${hue}${tail})`
}

// A written opacity keeps its own digits (0.025 is 2.5%); only the float noise
// of the multiplication is cut off.
const writtenPercent = (alpha: number) => Number((alpha * 100).toFixed(4))

const ALPHA = String.raw`(?:\d*\.)?\d+%?`
// A web address starting `http(s)://` (up to white space, a bracket, a quote,
// or a table bar; its path may be written in Korean) or a Markdown link within
// the page written `](#target)`. Removed before the hex search, because a
// fragment such as `#add` is also a well-formed colour. Other spellings of a
// fragment (`href="#…"`, a link with a title, an address without `http(s)://`)
// are not recognized and can still become a row.
const ADDRESS = /https?:\/\/[^\s<>()[\]"'`|]+|\]\(#[^()\s]*\)/g
// `#rgb`…`#rrggbbaa` standing on its own: not inside a word or a character
// reference (`&#123;`) and not the start of a longer name (`#add-to-cart`).
const DIGITS = "[0-9a-fA-F]"
const HEX_COLOUR = String.raw`(?<![0-9A-Za-z_&])(#(?:${DIGITS}{8}|${DIGITS}{6}|${DIGITS}{4}|${DIGITS}{3}))(?![0-9A-Za-z_]|-[0-9A-Za-z_])`
// Research files write a translucent token as `#000000@0.5`. The opacity ends
// where a longer word or number would go on (`@2x` is none).
const HEX = new RegExp(
  String.raw`${HEX_COLOUR}(?:@(${ALPHA})(?![0-9A-Za-z%]|\.\d))?`,
  "g"
)
const RGB_CALL = /\brgba?\(([^()]*)\)/gi
const CHANNEL = String.raw`\s*(\d{1,3})`
const LAST_ALPHA = String.raw`\s*(${ALPHA})\s*`
// The two argument forms CSS has: all commas, or spaces with `/` before alpha.
const RGB_ARGUMENTS = [
  new RegExp(
    String.raw`^${CHANNEL}\s*,${CHANNEL}\s*,${CHANNEL}\s*(?:,${LAST_ALPHA})?$`
  ),
  new RegExp(
    String.raw`^${CHANNEL}(?=\s)${CHANNEL}(?=\s)${CHANNEL}\s*(?:/${LAST_ALPHA})?$`
  ),
]

// A written alpha (`.5`, `50%`) on [0, 1]; `null` when it is out of range.
function readAlpha(written: string): number | null {
  const value = written.endsWith("%")
    ? Number(written.slice(0, -1)) / 100
    : Number(written)
  return value <= 1 ? value : null
}

// One table row: the colour as written, in one spelling per colour, and its
// OKLCH.
type Row = [string, string]

// A short hex is written out (`#fff` is `#FFFFFF`), so that it shares a row with
// the long form the draft's trailing comments use.
const longHex = (hex: string) =>
  (hex.length <= 5 ? hex.replace(/[0-9a-f]/gi, "$&$&") : hex).toUpperCase()

function hexRow(hex: string, writtenAlpha: string | undefined): Row | null {
  const colour = hexToOklab(hex)
  if (!colour) return null
  const alpha = writtenAlpha === undefined ? null : readAlpha(writtenAlpha)
  // No tail, a tail out of range, or a second opacity beside the hex's own says
  // nothing certain, so the row is the hex alone.
  if (alpha === null || colour.alpha !== null) {
    // An opacity inside a hex has only 256 steps, so it is a whole percent, as
    // the catalog writes it (`#00000008` is 3%).
    const percent =
      colour.alpha === null ? null : Math.round(colour.alpha * 100)
    return [longHex(hex), formatOklch(colour.lab, percent)]
  }
  return [
    `${longHex(hex)}@${alpha}`,
    formatOklch(colour.lab, writtenPercent(alpha)),
  ]
}

function rgbRow(args: string): Row | null {
  const match = RGB_ARGUMENTS.map((form) => form.exec(args)).find(Boolean)
  if (!match) return null
  const channel = (group: number) =>
    Number(captured(match, group, `channel ${group} of rgb()`))
  const r = channel(1)
  const g = channel(2)
  const b = channel(3)
  if (Math.max(r, g, b) > 255) return null
  // An optional group the input skipped is `undefined` at run time.
  const written = match[4]
  const alpha = written === undefined ? null : readAlpha(written)
  if (written !== undefined && alpha === null) return null
  const spelling =
    alpha === null ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${alpha})`
  const percent = alpha === null ? null : writtenPercent(alpha)
  return [spelling, formatOklch(rgbToOklab({ r, g, b }), percent)]
}

export function buildOklchTable(research: string): string {
  const found = [
    ...[...research.replace(ADDRESS, " ").matchAll(HEX)].map((m) =>
      hexRow(defined(m[1], "the hex colour"), m[2])
    ),
    ...[...research.matchAll(RGB_CALL)].map((m) =>
      rgbRow(defined(m[1], "the rgb() arguments"))
    ),
  ]
  const rows = new Map(found.filter((row) => row !== null))
  return [
    "# 색 변환표 (조사 정리본의 색 → OKLCH)",
    "",
    "저장소의 `src/lib/oklch-convert.ts` 로 미리 계산했다. 표에 있는 색은 OKLCH 를 손으로 계산하지 말고 표의 값을 그대로 옮긴다.",
    "",
    "| 원래 값 | OKLCH |",
    "| --- | --- |",
    ...[...rows]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([written, oklch]) => `| ${written} | ${oklch} |`),
    "",
  ].join("\n")
}

// The table is the marker that this step is done, so one that is already there
// is left alone, and a new one appears under its name only once it is whole.
export function writeOklchTable(
  researchPath: string,
  tablePath: string
): "written" | "kept" {
  if (existsSync(tablePath)) return "kept"
  const table = buildOklchTable(readFileSync(researchPath, "utf8"))
  const partial = `${tablePath}.partial`
  writeFileSync(partial, table, "utf8")
  renameSync(partial, tablePath)
  return "written"
}
