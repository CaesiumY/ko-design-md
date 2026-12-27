// The colour table of an onboarding run: every hex, rgb()/rgba(),
// hsl()/hsla(), oklab() and color(srgb …) colour in a research document or
// value ledger, converted to OKLCH with the repository's converter, and every
// oklch() colour as written. The draft author cannot compute OKLCH by hand, so
// it copies these values instead, the draft reviewer compares against the same
// table, and the preview author takes its rows for the colours the document
// writes in another notation.

import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs"
import { defined } from "../../../../../src/lib/defined"
import {
  hexToOklab,
  oklabToLch,
  rgbToOklab,
} from "../../../../../src/lib/oklch-convert"
import { withoutComments } from "../board-prep/compare-imported"
import { RETURN_FILE, returnedValues } from "../board-prep/source-check"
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
// A colour function with plain arguments. Its arguments are read whole or
// not at all (see `callRow`).
const COLOUR_CALL = /\b(rgba?|hsla?|oklab|oklch|color)\(([^()]*)\)/gi
const ALPHA_FORM = new RegExp(String.raw`^${ALPHA}$`)
const NUMBER = /^(-?(?:\d+(?:\.\d+)?|\.\d+))(%|deg)?$/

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

// The three channels and the alpha of a call's arguments, in the two forms
// CSS has: all commas (rgb() and hsl() only), or spaces with `/` before alpha.
function callArguments(
  args: string,
  commas: boolean
): { channels: Array<string>; alpha: number | null } | null {
  let channels: Array<string>
  let written: string | undefined
  if (args.includes(",")) {
    const parts = args.split(",").map((part) => part.trim())
    if (!commas || parts.length < 3 || parts.length > 4) return null
    channels = parts.slice(0, 3)
    written = parts[3]
  } else {
    const [main = "", alpha, ...more] = args.split("/")
    if (more.length > 0) return null
    channels = main.trim().split(/\s+/)
    written = alpha?.trim()
  }
  if (channels.length !== 3 || channels.some((c) => c === "" || /\s/.test(c)))
    return null
  if (written === undefined) return { channels, alpha: null }
  if (!ALPHA_FORM.test(written)) return null
  const alpha = readAlpha(written)
  return alpha === null ? null : { channels, alpha }
}

// A channel as a number, with the unit it may or must carry: `%`, `deg` or
// none. `null` when it carries another.
function channelOf(written: string, units: Array<string>): number | null {
  const m = NUMBER.exec(written)
  if (!m) return null
  const unit = m[2] ?? ""
  if (!units.includes(unit)) return null
  return unit === "%" ? Number(m[1]) / 100 : Number(m[1])
}

// CSS Color 4's hsl() to sRGB channels on [0, 255].
function hslToRgb(h: number, s: number, l: number) {
  const f = (n: number) => {
    const k = (n + h / 30) % 12
    const a = s * Math.min(l, 1 - l)
    return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))
  }
  return { r: f(0) * 255, g: f(8) * 255, b: f(4) * 255 }
}

// One spelling of a call: lower case, one space between arguments, none
// around brackets, commas and the alpha slash.
const callSpelling = (call: string) =>
  call
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/\s*([(),/])\s*/g, "$1")

// The OKLCH of a colour function, or `null` for a form or value the table
// does not convert: lab(), lch() and hwb() (white point and gamut steps the
// converter does not take), color() in a space other than srgb, percentage
// channels in rgb() and color(), and any channel out of range.
function callRow(name: string, args: string): Row | null {
  const fn = name.toLowerCase()
  const isColor = fn === "color"
  const space = /^\s*srgb\s+/i.exec(args)
  if (isColor && !space) return null
  const read = callArguments(
    isColor ? args.slice(space?.[0].length) : args,
    fn.startsWith("rgb") || fn.startsWith("hsl")
  )
  if (!read) return null
  const { channels, alpha } = read
  const percent = alpha === null ? null : writtenPercent(alpha)
  const spelling = callSpelling(`${name}(${args})`)
  const [first = "", second = "", third = ""] = channels
  if (fn.startsWith("rgb")) {
    const [r, g, b] = [first, second, third].map((c) => channelOf(c, [""]))
    if (r == null || g == null || b == null) return null
    if (Math.min(r, g, b) < 0 || Math.max(r, g, b) > 255) return null
    const tail = alpha === null ? "" : `,${alpha}`
    return [
      `${alpha === null ? "rgb" : "rgba"}(${r},${g},${b}${tail})`,
      formatOklch(rgbToOklab({ r, g, b }), percent),
    ]
  }
  if (isColor) {
    const [r, g, b] = [first, second, third].map((c) => channelOf(c, [""]))
    if (r == null || g == null || b == null) return null
    if (Math.min(r, g, b) < 0 || Math.max(r, g, b) > 1) return null
    const lab = rgbToOklab({ r: r * 255, g: g * 255, b: b * 255 })
    return [spelling, formatOklch(lab, percent)]
  }
  if (fn.startsWith("hsl")) {
    const h = channelOf(first, ["", "deg"])
    const s = channelOf(second, ["%"])
    const l = channelOf(third, ["%"])
    if (h === null || s === null || l === null) return null
    if (s < 0 || s > 1 || l < 0 || l > 1) return null
    const lab = rgbToOklab(hslToRgb(((h % 360) + 360) % 360, s, l))
    return [spelling, formatOklch(lab, percent)]
  }
  const L = channelOf(first, ["", "%"])
  if (L === null || L < 0 || L > 1) return null
  if (fn === "oklab") {
    const a = channelOf(second, [""])
    const b = channelOf(third, [""])
    if (a === null || b === null) return null
    return [spelling, formatOklch({ L, a, b }, percent)]
  }
  // oklch() is already the table's form: its numbers are carried as written.
  const C = channelOf(second, [""])
  const H = channelOf(third, ["", "deg"])
  if (C === null || H === null || C < 0) return null
  const tail = percent === null ? "" : ` / ${percent}%`
  return [spelling, `oklch(${L} ${C} ${H}${tail})`]
}

/** Every colour a text writes, as rows, in the order found. */
export function colourRows(text: string): Array<Row> {
  const found = [
    ...[...text.replace(ADDRESS, " ").matchAll(HEX)].map((m) =>
      hexRow(defined(m[1], "the hex colour"), m[2])
    ),
    ...[...text.matchAll(COLOUR_CALL)].map((m) =>
      callRow(
        defined(m[1], "the colour function's name"),
        defined(m[2], "the colour function's arguments")
      )
    ),
  ]
  return found.filter((row) => row !== null)
}

/**
 * Whether the table gives a written colour (a hex or a colour function) a
 * row: the value ledger check blocks a colour it would not.
 */
export const tableCarries = (colour: string): boolean =>
  colourRows(colour).length > 0

const byWritten = <T>(rows: Map<string, T>) =>
  [...rows].sort(([a], [b]) => a.localeCompare(b))

/**
 * The table of a research document's colours (no value ledger written), with
 * those of the values the source check found (`found`).
 */
export function buildOklchTable(research: string, found = ""): string {
  const rows = new Map(colourRows(`${research}\n${found}`))
  return [
    "# 색 변환표 (조사 정리본의 색 → OKLCH)",
    "",
    "저장소의 `src/lib/oklch-convert.ts` 로 미리 계산했다. 표에 있는 색은 OKLCH 를 손으로 계산하지 말고 표의 값을 그대로 옮긴다.",
    "",
    "| 원래 값 | OKLCH |",
    "| --- | --- |",
    ...byWritten(rows).map(([written, oklch]) => `| ${written} | ${oklch} |`),
    "",
  ].join("\n")
}

// The ledger fields that carry a value; the key, the label and the address do
// not, and an address may hold a fragment that reads as a colour.
interface LedgerRow {
  key?: string
  value?: string
  detail?: string
  props?: Record<string, string>
}

// How many keys a row names: enough to find the entry, short enough to read.
const KEYS_SHOWN = 3

/**
 * The table of the value ledger's colours, each with the first keys that
 * carry it. The ledger holds every colour the run may use, so a colour the
 * table lacks is not used. A board the user brought is the approved design:
 * its files' colours (comments left out) get rows too, named by file. So do
 * the colours the source check found in the site's own stylesheets.
 */
export function buildLedgerOklchTable(
  ledger: { entries: Array<LedgerRow> },
  brought: Array<{ file: string; text: string }> = []
): string {
  const rows = new Map<string, { oklch: string; keys: Array<string> }>()
  const add = (text: string, key: string) => {
    for (const [written, oklch] of colourRows(text)) {
      const row = rows.get(written) ?? { oklch, keys: [] }
      if (!row.keys.includes(key)) row.keys.push(key)
      rows.set(written, row)
    }
  }
  for (const entry of ledger.entries)
    add(
      [entry.value, entry.detail, ...Object.values(entry.props ?? {})]
        .filter((t): t is string => typeof t === "string")
        .join("\n"),
      entry.key ?? ""
    )
  for (const { file, text } of brought)
    if (file === RETURN_FILE) add(returnedValues(text), "원본 대조")
    else add(withoutComments(text), `가져온 ${file}`)
  return [
    "# 색 변환표 (값 정본의 색 → OKLCH)",
    "",
    "저장소의 `src/lib/oklch-convert.ts` 로 미리 계산했다. 초안의 OKLCH 값은 손으로 계산하지 말고 이 표에서 그대로 옮긴다. 표에 없는 색은 쓰지 않는다.",
    ...(brought.some(({ file }) => file !== RETURN_FILE)
      ? [
          "",
          "사용자가 승인한 가져온 보드의 색도 실었다. 그 줄은 키 칸에 `가져온` 과 파일 이름이 있다.",
        ]
      : []),
    "",
    "| 원래 값 | OKLCH | 값 정본의 키(처음 셋) |",
    "| --- | --- | --- |",
    ...byWritten(rows).map(
      ([written, { oklch, keys }]) =>
        `| ${written} | ${oklch} | ${keys.slice(0, KEYS_SHOWN).join(", ")} |`
    ),
    "",
  ].join("\n")
}

// The table is the marker that this step is done, so one that is already there
// is left alone, and a new one appears under its name only once it is whole.
// A written value ledger is the material; without one, the research document.
export function writeOklchTable(
  ledgerPath: string,
  researchPath: string,
  tablePath: string,
  brought: Array<{ file: string; text: string }> = []
): "kept" | "written from ledger" | "written from research" {
  if (existsSync(tablePath)) return "kept"
  const fromLedger = existsSync(ledgerPath)
  const table = fromLedger
    ? buildLedgerOklchTable(
        JSON.parse(readFileSync(ledgerPath, "utf8")),
        brought
      )
    : buildOklchTable(
        readFileSync(researchPath, "utf8"),
        brought
          .filter(({ file }) => file === RETURN_FILE)
          .map(({ text }) => returnedValues(text))
          .join("\n")
      )
  const partial = `${tablePath}.partial`
  writeFileSync(partial, table, "utf8")
  renameSync(partial, tablePath)
  return fromLedger ? "written from ledger" : "written from research"
}
