// Board prep, design board: what is left to upload before the artboards are
// drawn, and the record of what was. The upload itself is the main
// conversation's, with its Artifact tool; this writes the canvas's address and
// one table row after each upload, so a run cut short uploads only the rest.
//
// Usage:
//   tsx board-pictures.ts next --cache <repo>/.claude/cache/design-md/{slug}
//   tsx board-pictures.ts canvas --cache <same> --url <canvas address>
//   tsx board-pictures.ts add --cache <same> --file <picture> --address </_blob/id>
//
// Exit codes:
//   0  next: the canvas is made and every picture is in the table;
//      canvas, add: written
//   1  the script itself failed
//   2  a bad call; nothing is written
//   4  next: work is left, printed one per line

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import {
  CANVAS_RECORD,
  EMPTY_TABLE,
  PICTURE_TABLE,
  boardPictures,
  canvasUrl,
  missingPictures,
  sharing,
  withPicture,
} from "./board-prep/pictures"
import { UsageError, entryCache } from "./board-prep/plan"

// This file sits in .claude/skills/design-md/scripts/.
const REPO_ROOT = fileURLToPath(new URL("../../../../", import.meta.url))

const FLAGS: Record<string, Array<string>> = {
  next: ["--cache"],
  canvas: ["--cache", "--url"],
  add: ["--cache", "--file", "--address"],
}

const say = (line: string) => console.log(`[board-pictures] ${line}`)

/** The mode, and a lookup of its flags: each is required and given once. */
function parse(argv: Array<string>) {
  const [mode = "", ...rest] = argv
  const flags = FLAGS[mode]
  if (flags === undefined)
    throw new UsageError(
      `the first argument is ${Object.keys(FLAGS).join(", ")}`
    )
  const given = new Map<string, string>()
  for (let i = 0; i < rest.length; i += 2) {
    const flag = rest[i] ?? ""
    const value = rest[i + 1]
    if (!flags.includes(flag)) throw new UsageError(`Unknown argument: ${flag}`)
    if (value === undefined || value.startsWith("--"))
      throw new UsageError(`${flag} requires a value`)
    if (given.has(flag)) throw new UsageError(`${flag} is given twice`)
    given.set(flag, value)
  }
  const value = (flag: string) => {
    const v = given.get(flag)
    if (v === undefined) throw new UsageError(`${mode} needs ${flag}`)
    return v
  }
  return { mode, value }
}

function next(cacheDir: string): number {
  const url = canvasUrl(cacheDir)
  const missing = missingPictures(cacheDir)
  say(url === null ? "NO_CANVAS" : `CANVAS ${url}`)
  for (const file of missing) say(`UPLOAD ${file}`)
  return url === null || missing.length > 0 ? 4 : 0
}

function canvas(cacheDir: string, url: string): number {
  if (!URL.canParse(url) || new URL(url).protocol !== "https:")
    throw new UsageError(`--url is not an https address: ${url}`)
  // Compared as written: another spelling of the same address is refused too,
  // and the message gives the one to use.
  const kept = canvasUrl(cacheDir)
  if (kept !== null && kept !== url)
    throw new UsageError(
      `the board already has a canvas, ${kept}: upload there. If it no longer opens, replace it as board-prep-board.md 「적어 둔 캔버스가 열리지 않을 때」 says: boards already drawn hold its pictures' addresses`
    )
  const table = join(cacheDir, PICTURE_TABLE)
  mkdirSync(dirname(table), { recursive: true })
  if (!existsSync(table)) writeFileSync(table, EMPTY_TABLE)
  writeFileSync(
    join(cacheDir, CANVAS_RECORD),
    `${JSON.stringify({ url }, null, 2)}\n`
  )
  say(`CANVAS ${url}`)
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
    const { mode, value } = parse(process.argv.slice(2))
    let cacheDir: string
    try {
      cacheDir = entryCache(value("--cache"), REPO_ROOT)
    } catch (error) {
      throw new UsageError((error as Error).message)
    }
    if (mode === "canvas") return canvas(cacheDir, value("--url"))
    if (mode === "add")
      return add(cacheDir, value("--file"), value("--address"))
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
