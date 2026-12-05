import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterAll, describe, expect, it } from "vitest"
import { INVENTORY_FILE, listFiles } from "./inventory"

// The file list research design reads: every file under the entry cache with
// its size and SHA-256, so a later step can tell which file it read and
// whether it changed. The digests below are the published SHA-256 test
// vectors for "" and "abc", not values computed by the code under test.

const root = mkdtempSync(join(tmpdir(), "board-prep-inventory-"))
afterAll(() => rmSync(root, { recursive: true, force: true }))

describe("board-prep file inventory", () => {
  it("lists every file with its size and hash, by forward-slash path", () => {
    mkdirSync(join(root, "crawl", "pages"), { recursive: true })
    mkdirSync(join(root, "board-prep", "collect"), { recursive: true })
    writeFileSync(join(root, "crawl", "pages", "b.md"), "abc")
    writeFileSync(join(root, "a.txt"), "")
    writeFileSync(join(root, "board-prep", "collect", "x-375.json"), "abc")
    // The list's own file is not part of the list.
    writeFileSync(join(root, INVENTORY_FILE), "stale")

    expect(listFiles(root)).toEqual([
      {
        path: "a.txt",
        bytes: 0,
        sha256:
          "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
      },
      {
        path: "board-prep/collect/x-375.json",
        bytes: 3,
        sha256:
          "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
      },
      {
        path: "crawl/pages/b.md",
        bytes: 3,
        sha256:
          "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
      },
    ])
  })

  it("lists only the folder it is given", () => {
    expect(listFiles(join(root, "crawl")).map((f) => f.path)).toEqual([
      "pages/b.md",
    ])
  })
})
