// Board prep (#790): the entry cache's file list, with each file's size and
// SHA-256. Research design reads it to know what was collected; the hash lets
// a later step see that a file it read has changed.

import { createHash } from "node:crypto"
import { readdirSync, readFileSync } from "node:fs"
import { join, relative, sep } from "node:path"
import type { InventoryEntry } from "./plan"

/** Where the list is written, relative to the entry cache. */
export const INVENTORY_FILE = "board-prep/inventory.json"

function walk(dir: string): Array<string> {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? walk(join(dir, entry.name))
      : entry.isFile()
        ? [join(dir, entry.name)]
        : []
  )
}

/**
 * Every file under `root`, sorted by its forward-slash path relative to
 * `root`. The list's own file (`INVENTORY_FILE`) is left out.
 */
export function listFiles(root: string): Array<InventoryEntry> {
  return walk(root)
    .map((path) => {
      const bytes = readFileSync(path)
      return {
        path: relative(root, path).split(sep).join("/"),
        bytes: bytes.byteLength,
        sha256: createHash("sha256").update(bytes).digest("hex"),
      }
    })
    .filter((entry) => entry.path !== INVENTORY_FILE)
    .sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))
}
