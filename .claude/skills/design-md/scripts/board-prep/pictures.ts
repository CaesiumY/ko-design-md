// Board prep, design board: the pictures the artboards may show. They are
// uploaded to the board's private canvas before the first artboard is drawn,
// and an artboard copies an uploaded picture's address from the table here.

import { existsSync, readFileSync } from "node:fs"
import { join, relative } from "node:path"
import { LOGO_INDEX, readLogoIndex } from "./logo"
import { COLLECT_DIR, DONE_FILE, UsageError, allCaptures } from "./plan"
import { UPLOAD_PREFIX } from "./render-report"
import { TERMS_FILE, readTerms } from "./usage-terms"

/** The picture address table the artboard workflow reads. */
export const PICTURE_TABLE = "board-prep/board-brief/assets.md"
/** The rows of a replaced canvas, for changing the addresses in the boards. */
export const OLD_PICTURE_TABLE = "board-prep/board-brief/assets-old.md"
/** The one canvas the pictures and the published board go to. */
export const CANVAS_RECORD = "board-prep/board-brief/artifact.json"

/** The table before any picture is uploaded. */
export const EMPTY_TABLE = `# 그림 주소 표

「그림」은 항목별 캐시 기준의 파일 경로다. 아트보드에는 주소만 글자 그대로 옮긴다.

| 그림 | 주소 |
| --- | --- |
`

const ROW = new RegExp(`^\\| (\\S+) \\| (${UPLOAD_PREFIX}\\S+) \\|$`)
const ADDRESS = new RegExp(`^${UPLOAD_PREFIX}[A-Za-z0-9._-]+$`)

const readOrNull = (path: string) =>
  existsSync(path) ? readFileSync(path, "utf8") : null

/**
 * The canvas's address, or null before one is made. Only the command
 * `board-prep:pictures` writes the record, so its shape is not checked.
 */
export function canvasUrl(cacheDir: string): string | null {
  const text = readOrNull(join(cacheDir, CANVAS_RECORD))
  return text === null ? null : (JSON.parse(text) as { url: string }).url
}

const captures = (cacheDir: string) =>
  allCaptures(readOrNull(join(cacheDir, COLLECT_DIR, DONE_FILE)))

/**
 * The page captures kept off the board because the user goes on without the
 * brand's pictures. None once the terms have to be asked again: the terms
 * check stops a run there, not this.
 */
export function capturesLeftOut(cacheDir: string): Array<string> {
  const { answer } = readTerms(readOrNull(join(cacheDir, TERMS_FILE)))
  return answer?.without.includes("그림") ? captures(cacheDir) : []
}

/**
 * The pictures a board may show, relative to the entry cache: the collected
 * logo candidates, then the page captures unless the user left them out. A
 * listed file that is gone is left out, as there is nothing to upload. A list
 * that is missing or cannot be read counts as empty, as it does to the other
 * steps.
 */
export function boardPictures(cacheDir: string): Array<string> {
  const leftOut = capturesLeftOut(cacheDir)
  return [
    ...readLogoIndex(readOrNull(join(cacheDir, LOGO_INDEX))).map((c) => c.file),
    ...captures(cacheDir).filter((file) => !leftOut.includes(file)),
  ].filter((file) => existsSync(join(cacheDir, file)))
}

/** The board's pictures the table holds no address for. */
export function missingPictures(cacheDir: string): Array<string> {
  const rows = (readOrNull(join(cacheDir, PICTURE_TABLE)) ?? "").split("\n")
  const held = rows.map((line) => ROW.exec(line)?.[1])
  return boardPictures(cacheDir).filter((file) => !held.includes(file))
}

/**
 * The local file of each address in the table, for those still there. A row
 * that points outside the cache is passed over.
 */
export function uploadedFiles(cacheDir: string): Map<string, string> {
  const table = readOrNull(join(cacheDir, PICTURE_TABLE)) ?? ""
  const files = new Map<string, string>()
  for (const line of table.split("\n")) {
    const [, file, address] = ROW.exec(line) ?? []
    if (file === undefined || address === undefined) continue
    const path = join(cacheDir, file)
    if (relative(cacheDir, path).startsWith("..")) continue
    if (existsSync(path)) files.set(address, path)
  }
  return files
}

/** What was added to the empty table, rows written by hand included. */
export function pictureRows(table: string): Array<string> {
  const empty = EMPTY_TABLE.split("\n")
  return table
    .split("\n")
    .filter((line) => line.trim() !== "" && !empty.includes(line))
}

/** The other pictures the table gives this address to. */
export function sharing(
  table: string,
  file: string,
  address: string
): Array<string> {
  return table.split("\n").flatMap((line) => {
    const [, held = "", at] = ROW.exec(line) ?? []
    return at === address && held !== file ? [held] : []
  })
}

/** The table's text with one picture's row added, in place of its old one. */
export function withPicture(
  table: string,
  file: string,
  address: string
): string {
  if (!ADDRESS.test(address))
    throw new UsageError(
      `"${address}" is not an uploaded picture's address (${UPLOAD_PREFIX}<id>)`
    )
  const kept = table
    .trimEnd()
    .split("\n")
    .filter((line) => ROW.exec(line)?.[1] !== file)
  return `${[...kept, `| ${file} | ${address} |`].join("\n")}\n`
}
