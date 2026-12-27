// Board prep, design board: what is left to upload before the artboards are
// drawn, and the record of what was. The upload itself is the main
// conversation's, with its Artifact tool; this writes the canvas's address and
// one table row after each upload, so a run cut short uploads only the rest.
//
// Usage:
//   tsx pictures.ts next --cache <repo>/.claude/cache/design-md/{slug}
//   tsx pictures.ts canvas --cache <same> --url <canvas address>
//   tsx pictures.ts replace --cache <same> --url <new canvas address>
//   tsx pictures.ts add --cache <same> --file <picture> --address </_blob/id>
//
// Exit codes:
//   0  next: the canvas is made and every picture is in the table;
//      canvas, replace, add: written
//   1  the script itself failed
//   2  a bad call; nothing is written
//   4  next: work is left, printed one per line

import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { writeJson } from "./board-prep/board-files"
import { parseBoardArgs } from "./board-prep/args"
import {
  CANVAS_RECORD,
  EMPTY_TABLE,
  OLD_PICTURE_TABLE,
  PICTURE_TABLE,
  boardPictures,
  canvasUrl,
  missingPictures,
  pictureRows,
  sharing,
  withPicture,
} from "./board-prep/pictures"
import { UsageError } from "./board-prep/plan"

// This file sits in .claude/skills/design-md/scripts/.
const REPO_ROOT = fileURLToPath(new URL("../../../../", import.meta.url))

const say = (line: string) => console.log(`[board-pictures] ${line}`)

function next(cacheDir: string): number {
  const url = canvasUrl(cacheDir)
  const missing = missingPictures(cacheDir)
  say(url === null ? "NO_CANVAS" : `CANVAS ${url}`)
  for (const file of missing) say(`UPLOAD ${file}`)
  return url === null || missing.length > 0 ? 4 : 0
}

function checkUrl(url: string) {
  if (!URL.canParse(url) || new URL(url).protocol !== "https:")
    throw new UsageError(`--url is not an https address: ${url}`)
}

function record(cacheDir: string, url: string) {
  writeJson(join(cacheDir, CANVAS_RECORD), { url })
  say(`CANVAS ${url}`)
}

/** The table's path and picture rows; an absent table is started. */
function openTable(cacheDir: string) {
  const path = join(cacheDir, PICTURE_TABLE)
  mkdirSync(dirname(path), { recursive: true })
  if (!existsSync(path)) writeFileSync(path, EMPTY_TABLE)
  return { path, rows: pictureRows(readFileSync(path, "utf8")) }
}

function canvas(cacheDir: string, url: string): number {
  checkUrl(url)
  // Compared as written: another spelling of the same address is refused too,
  // and the message gives the one to use.
  const kept = canvasUrl(cacheDir)
  if (kept !== null && kept !== url)
    throw new UsageError(
      `the board already has a canvas, ${kept}: upload there. If it no longer opens, call replace with the new one`
    )
  const { rows } = openTable(cacheDir)
  if (kept === null && rows.length > 0)
    say(
      `KEPT ${rows.length} rows of ${PICTURE_TABLE}: if their canvas is another one, call replace instead`
    )
  record(cacheDir, url)
  return 0
}

function replace(cacheDir: string, url: string): number {
  checkUrl(url)
  const { path, rows } = openTable(cacheDir)
  // Set aside before the table is emptied, so a stop in between loses no
  // address.
  if (rows.length > 0) {
    const old = join(cacheDir, OLD_PICTURE_TABLE)
    appendFileSync(old, `${rows.join("\n")}\n`)
    say(`REPLACED ${rows.length} rows moved to ${OLD_PICTURE_TABLE}`)
  }
  writeFileSync(path, EMPTY_TABLE)
  record(cacheDir, url)
  return 0
}

function add(cacheDir: string, file: string, address: string): number {
  if (canvasUrl(cacheDir) === null)
    throw new UsageError("no canvas is recorded yet: call canvas first")
  if (!boardPictures(cacheDir).includes(file))
    throw new UsageError(
      `"${file}" is not a logo candidate or a page capture of this entry`
    )
  const table = join(cacheDir, PICTURE_TABLE)
  const text = existsSync(table) ? readFileSync(table, "utf8") : EMPTY_TABLE
  // Two files of the same bytes may share an upload; any others would show one
  // picture in the other's place.
  const bytes = (name: string) => readFileSync(join(cacheDir, name))
  const other = sharing(text, file, address).find(
    (name) =>
      !existsSync(join(cacheDir, name)) || !bytes(name).equals(bytes(file))
  )
  if (other !== undefined)
    throw new UsageError(
      `${address} is already in the row of "${other}". One of the two is wrong: check which picture it opens, and if it is "${file}", add "${other}" with its own address first. If "${other}" is gone, upload "${file}" again and add the new address`
    )
  writeFileSync(table, withPicture(text, file, address))
  say(`ADDED ${file}`)
  return 0
}

function main(): number {
  try {
    const args = parseBoardArgs(process.argv.slice(2), REPO_ROOT, {
      modes: {
        next: {},
        canvas: { needs: ["--url"] },
        replace: { needs: ["--url"] },
        add: { needs: ["--file", "--address"] },
      },
    })
    const { mode, cacheDir, required } = args
    if (mode === "canvas") return canvas(cacheDir, required("--url"))
    if (mode === "replace") return replace(cacheDir, required("--url"))
    if (mode === "add")
      return add(cacheDir, required("--file"), required("--address"))
    return next(cacheDir)
  } catch (error) {
    if (!(error instanceof UsageError)) throw error
    console.error(`[board-pictures] ${error.message}`)
    return 2
  }
}

try {
  process.exit(main())
} catch (error) {
  console.error("[board-pictures] failed:", error)
  process.exit(1)
}
