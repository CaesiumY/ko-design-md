// Board prep, board approval: the files the user approves, read from an entry
// cache. The approval and the reading copies hash the same files here.

import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { boardHash } from "./approval"
import { filesUnder } from "./inventory"

/** The board's files, under the entry cache. */
export const PROJECT = "board-prep/board-src/project"

/** The decision candidates, approved with the board. */
export const DECISIONS = "board-prep/board-brief/decisions.json"

export const readOrNull = (path: string) =>
  existsSync(path) ? readFileSync(path, "utf8") : null

/** Every file under `root` with its bytes. */
export const readFiles = (root: string) =>
  filesUnder(root).map((path) => ({
    path,
    bytes: readFileSync(join(root, path)),
  }))

/** The hash of the board as it is now, its decision candidates included. */
export function hashedBoard(cacheDir: string) {
  return boardHash([
    ...readFiles(join(cacheDir, PROJECT)).map((f) => ({
      ...f,
      path: `board-src/project/${f.path}`,
    })),
    {
      path: "board-brief/decisions.json",
      bytes: readFileSync(join(cacheDir, DECISIONS)),
    },
  ])
}
