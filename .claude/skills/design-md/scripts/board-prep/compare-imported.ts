// Board prep, imported board: where a bundle or a board the user brought
// disagrees with the value ledger. The approval is of what was brought; this
// shows which of its values the research did not find the same, so a stale
// board is seen before it is approved.
//
// What is read from the brought files: every custom property (`--name: value`)
// with its name, and every other six-digit colour with none. Comments are
// dropped first, so a value a comment mentions is not counted. A ledger value
// counts as shown when its colours or sizes appear anywhere in the brought
// files; a ledger entry with neither (prose, a font mix) is not looked for.

import { SIZE, colourForms } from "./ledger"
import type { WrittenEntry } from "./ledger"

export interface ImportedValue {
  /** The custom property's name without `--`; null for a bare colour. */
  name: string | null
  value: string
  file: string
}

export interface ImportedDiff {
  /** A name both sides use, with values that differ. */
  changed: Array<{
    name: string
    imported: string
    file: string
    key: string
    ledger: Array<string>
  }>
  /** A value the brought files hold and the ledger does not. */
  imported_only: Array<ImportedValue>
  /** A ledger colour or size the brought files never show. */
  ledger_only: Array<{ key: string; label: string; values: Array<string> }>
}

const HEX = /#[0-9A-Fa-f]{6}(?![0-9A-Fa-f])/g
const PROPERTY = /--([A-Za-z0-9_-]+)\s*:\s*([^;}{]+)/g
const COMMENT = /<!--[\s\S]*?-->|\/\*[\s\S]*?\*\//g

/** A brought file's text with its HTML and CSS comments taken out. */
export const withoutComments = (text: string) => text.replace(COMMENT, "")

// A value that is one colour is written in the ledger check's spelling, so
// `#fff` and `#FFFFFF` are one value.
const normalValue = (value: string) => {
  const v = value.trim().replace(/\s+/g, " ")
  const { colours } = colourForms(v)
  const only = colours.length === 1 ? colours[0] : undefined
  return only?.written === v ? only.spelling : v.toLowerCase()
}
const normalName = (name: string) =>
  name.toLowerCase().replace(/[^a-z0-9가-힣]/g, "")

/** The values brought files hold, each once per file, in reading order. */
export function importedValues(
  files: Array<{ file: string; text: string }>
): Array<ImportedValue> {
  return files.flatMap(({ file, text }) => {
    const clean = withoutComments(text)
    const values: Array<ImportedValue> = []
    const seen = new Set<string>()
    const add = (name: string | null, value: string) => {
      const id = `${name ?? ""}\u0000${value}`
      if (seen.has(id)) return
      seen.add(id)
      values.push({ name, value, file })
    }
    const named = new Set<string>()
    for (const [, name = "", raw = ""] of clean.matchAll(PROPERTY)) {
      const value = normalValue(raw)
      add(name, value)
      for (const hex of value.match(HEX) ?? []) named.add(hex.toUpperCase())
    }
    for (const [hex] of clean.matchAll(HEX)) {
      const value = hex.toUpperCase()
      if (!named.has(value)) add(null, value)
    }
    return values
  })
}

const carried = (entry: WrittenEntry) =>
  [entry.value, ...Object.values(entry.props ?? {})]
    .filter((t): t is string => typeof t === "string")
    .map(normalValue)

// A brought name stands for a ledger entry when it is the entry's label, or
// the tail of its key: `--color-primary` for `web.color.primary`.
const sameName = (name: string, entry: WrittenEntry) => {
  const n = normalName(name)
  if (n === "") return false
  const key = entry.key ?? ""
  const tails = key
    .split(".")
    .map((_, i, parts) => normalName(parts.slice(i).join(".")))
  return tails.includes(n) || normalName(entry.label ?? "") === n
}

/**
 * The brought files against the ledger. Empty lists all round mean the two
 * agree, and the approval shows nothing more.
 */
export function importedDiff(
  files: Array<{ file: string; text: string }>,
  entries: Array<WrittenEntry>
): ImportedDiff {
  const values = importedValues(files)
  const ledgerValues = new Set(entries.flatMap(carried))
  const importedHex = new Set(
    values.flatMap((v) =>
      (v.value.match(HEX) ?? []).map((h) => h.toUpperCase())
    )
  )
  const importedSizes = new Set(
    files.flatMap(({ text }) =>
      (withoutComments(text).match(SIZE) ?? []).map((t) => t.toLowerCase())
    )
  )
  const diff: ImportedDiff = { changed: [], imported_only: [], ledger_only: [] }
  const matched = new Set<WrittenEntry>()
  const reported = new Set<string>()

  for (const v of values) {
    const byName =
      v.name === null ? [] : entries.filter((e) => sameName(v.name ?? "", e))
    for (const e of byName) matched.add(e)
    const same = byName.some((e) => carried(e).includes(v.value))
    if (v.name !== null && byName.length > 0) {
      if (!same) {
        const first = byName[0] as WrittenEntry
        diff.changed.push({
          name: v.name,
          imported: v.value,
          file: v.file,
          key: first.key ?? "",
          ledger: carried(first),
        })
      }
      continue
    }
    if (ledgerValues.has(v.value) || reported.has(v.value)) continue
    reported.add(v.value)
    diff.imported_only.push(v)
  }

  for (const e of entries) {
    if (matched.has(e)) continue
    const hex = carried(e).flatMap((t) =>
      (t.match(HEX) ?? []).map((h) => h.toUpperCase())
    )
    const sizes = carried(e).flatMap((t) =>
      (t.match(SIZE) ?? []).map((v) => v.toLowerCase())
    )
    const shown =
      hex.some((h) => importedHex.has(h)) ||
      sizes.some((v) => importedSizes.has(v))
    if (hex.length + sizes.length === 0 || shown) continue
    diff.ledger_only.push({
      key: e.key ?? "",
      label: e.label ?? "",
      values: [...new Set([...hex, ...sizes])],
    })
  }
  return diff
}

const cell = (text: string) => text.replace(/\|/g, "\\|")

/**
 * The part the board approval shows, in Korean; an empty string when the two
 * sides agree, so the approval gains nothing.
 */
export function diffSection(diff: ImportedDiff): string {
  const parts: Array<string> = []
  if (diff.changed.length > 0)
    parts.push(
      [
        "같은 이름, 다른 값",
        "",
        "| 가져온 이름 | 가져온 값 | 값 정본 키 | 값 정본 값 |",
        "| --- | --- | --- | --- |",
        ...diff.changed.map(
          (c) =>
            `| \`--${c.name}\` | ${cell(c.imported)} | \`${c.key}\` | ${cell(c.ledger.join(", "))} |`
        ),
      ].join("\n")
    )
  if (diff.imported_only.length > 0)
    parts.push(
      [
        "가져온 쪽에만 있는 값",
        "",
        "| 가져온 이름 | 값 | 파일 |",
        "| --- | --- | --- |",
        ...diff.imported_only.map(
          (v) =>
            `| ${v.name === null ? "(이름 없음)" : `\`--${v.name}\``} | ${cell(v.value)} | ${cell(v.file)} |`
        ),
      ].join("\n")
    )
  if (diff.ledger_only.length > 0)
    parts.push(
      [
        "값 정본에만 있는 값",
        "",
        "| 값 정본 키 | 라벨 | 값 |",
        "| --- | --- | --- |",
        ...diff.ledger_only.map(
          (l) => `| \`${l.key}\` | ${cell(l.label)} | ${l.values.join(", ")} |`
        ),
      ].join("\n")
    )
  return parts.join("\n\n")
}
