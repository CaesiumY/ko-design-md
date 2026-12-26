// Board prep, screen collection: which stylesheets a page's record names and
// which files hold them. Pure but for `saveSheets`; the browser half is
// `page-sheets.ts`.

import { createHash } from "node:crypto"
import { mkdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"

/** Where the stylesheets are kept, relative to the entry cache. */
export const STYLES_DIR = "board-prep/styles"

/**
 * Where a sheet's text came from: `file`, the text the browser received for an
 * address; `style`, a `<style>` element's own text; `rules`, the browser's
 * writing of the rules it holds, for a sheet a script filled or one whose
 * text is not to be had.
 */
export type SheetKind = "file" | "style" | "rules"

interface SheetHead {
  kind: SheetKind
  url: string
  /** The element's `media`, when it narrows where the sheet holds. */
  media?: string
}

/** One sheet as the browser half found it: its text, or why there is none. */
export type FoundSheet = SheetHead & ({ text: string } | { error: string })

/** One sheet in a page's record: the file that holds it, or why none does. */
export type SheetRow = SheetHead & ({ file: string } | { error: string })

/** One stylesheet to write under the entry cache. */
export interface SheetFile {
  file: string
  text: string
}

// A data: address holds the sheet itself; its head is enough to name it.
const MAX_URL = 200
const shortUrl = (url: string) =>
  url.startsWith("data:") && url.length > MAX_URL
    ? `${url.slice(0, MAX_URL)}…`
    : url

/** The file for this text: named by its hash, so equal sheets share one. */
export const sheetFile = (text: string): string =>
  `${STYLES_DIR}/${createHash("sha256").update(text).digest("hex").slice(0, 16)}.css`

/** The record's rows and the files they name, each once. */
export function keepSheets(found: Array<FoundSheet>): {
  rows: Array<SheetRow>
  files: Array<SheetFile>
} {
  const rows = new Map<string, SheetRow>()
  const files = new Map<string, SheetFile>()
  for (const sheet of found) {
    const head = {
      kind: sheet.kind,
      url: shortUrl(sheet.url),
      ...(sheet.media ? { media: sheet.media } : {}),
    }
    let row: SheetRow
    if ("text" in sheet) {
      const file = sheetFile(sheet.text)
      files.set(file, { file, text: sheet.text })
      row = { ...head, file }
    } else row = { ...head, error: sheet.error }
    rows.set(JSON.stringify(row), row)
  }
  return { rows: [...rows.values()], files: [...files.values()] }
}

/** Writes the sheets under the entry cache `cacheDir`. */
export function saveSheets(cacheDir: string, files: Array<SheetFile>): void {
  if (files.length === 0) return
  mkdirSync(join(cacheDir, STYLES_DIR), { recursive: true })
  for (const { file, text } of files) writeFileSync(join(cacheDir, file), text)
}
