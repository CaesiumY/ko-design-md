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
import { withoutComments } from "../board-prep/imported-diff"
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

// Every colour a text writes, as rows, in the order found.
function colourRows(text: string): Array<Row> {
  const found = [
    ...[...text.replace(ADDRESS, " ").matchAll(HEX)].map((m) =>
      hexRow(defined(m[1], "the hex colour"), m[2])
    ),
    ...[...text.matchAll(RGB_CALL)].map((m) =>
      rgbRow(defined(m[1], "the rgb() arguments"))
    ),
  ]
  return found.filter((row) => row !== null)
}

const byWritten = <T>(rows: Map<string, T>) =>
  [...rows].sort(([a], [b]) => a.localeCompare(b))

/** The table of a research document's colours (no value ledger written). */
export function buildOklchTable(research: string): string {
  const rows = new Map(colourRows(research))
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
 * its files' colours (comments left out) get rows too, named by file.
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
    add(withoutComments(text), `가져온 ${file}`)
  return [
    "# 색 변환표 (값 정본의 색 → OKLCH)",
    "",
    "저장소의 `src/lib/oklch-convert.ts` 로 미리 계산했다. 초안의 OKLCH 값은 손으로 계산하지 말고 이 표에서 그대로 옮긴다. 표에 없는 색은 쓰지 않는다.",
    ...(brought.length > 0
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
    : buildOklchTable(readFileSync(researchPath, "utf8"))
  const partial = `${tablePath}.partial`
  writeFileSync(partial, table, "utf8")
  renameSync(partial, tablePath)
  return fromLedger ? "written from ledger" : "written from research"
}
