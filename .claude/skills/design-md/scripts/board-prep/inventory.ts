// Board prep: the entry cache's file list, with each file's size and
// SHA-256. Research design reads it to know what was collected; the hash lets
// a later step see that a file it read has changed.

import { createHash } from "node:crypto"
import { readFileSync, readdirSync, statSync } from "node:fs"
import { join, relative, sep } from "node:path"
import type { InventoryEntry } from "./plan"

/** Where the list is written, relative to the entry cache. */
export const INVENTORY_FILE = "board-prep/inventory.json"

/**
 * The forward-slash path, relative to `root`, of every file under it, sorted.
 * A link counts as what it points at.
 */
export function filesUnder(root: string): Array<string> {
  const walk = (dir: string): Array<string> =>
    readdirSync(dir).flatMap((name) => {
      const full = join(dir, name)
      const stat = statSync(full)
      if (stat.isDirectory()) return walk(full)
      return stat.isFile() ? [relative(root, full).split(sep).join("/")] : []
    })
  return walk(root).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
}

/**
 * Every file under `root`, sorted by its forward-slash path relative to
 * `root`. The list's own file (`INVENTORY_FILE`) is left out.
 */
export function listFiles(root: string): Array<InventoryEntry> {
  return filesUnder(root)
    .filter((path) => path !== INVENTORY_FILE)
    .map((path) => {
      const bytes = readFileSync(join(root, path))
      return {
        path,
        bytes: bytes.byteLength,
        sha256: createHash("sha256").update(bytes).digest("hex"),
      }
    })
}
