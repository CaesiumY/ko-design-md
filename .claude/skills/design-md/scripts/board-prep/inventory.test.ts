import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterAll, describe, expect, it } from "vitest"
import { INVENTORY_FILE, filesUnder, listFiles } from "./inventory"

// The file list research design reads: the files collected under the entry cache with
// each one's size and SHA-256, so a later step can tell which file it read and
// whether it changed. The digests below are the published SHA-256 test
// vectors for "" and "abc", not values computed by the code under test.

const root = mkdtempSync(join(tmpdir(), "board-prep-inventory-"))
afterAll(() => rmSync(root, { recursive: true, force: true }))

describe("board-prep file inventory", () => {
  it("lists the collected files with their size and hash, by forward-slash path", () => {
    mkdirSync(join(root, "crawl", "pages"), { recursive: true })
    mkdirSync(join(root, "board-prep", "collect"), { recursive: true })
    writeFileSync(join(root, "crawl", "pages", "b.md"), "abc")
    writeFileSync(join(root, "a.txt"), "")
    writeFileSync(join(root, "board-prep", "collect", "x-375.json"), "abc")
    // An agent's working file is not something the run collected.
    mkdirSync(join(root, "board-prep", "tmp"))
    writeFileSync(join(root, "board-prep", "tmp", "crop.png"), "abc")
    // The path check ignores case, so a folder it would block is not listed.
    mkdirSync(join(root, "board-prep", "TMP"), { recursive: true })
    writeFileSync(join(root, "board-prep", "TMP", "crop.png"), "abc")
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

  // The approval hashes, the revision check and the brought-board comparison
  // read the same list; a linked file counts as the file it points at.
  it("names every file under a folder, sorted, links followed", (ctx) => {
    const dir = mkdtempSync(join(tmpdir(), "board-prep-files-under-"))
    ctx.onTestFinished(() => rmSync(dir, { recursive: true, force: true }))
    mkdirSync(join(dir, "z", "y"), { recursive: true })
    writeFileSync(join(dir, "z", "y", "deep.html"), "x")
    writeFileSync(join(dir, "b.json"), "{}")
    // Windows makes a file link only with Developer Mode or admin rights, and a
    // junction, which needs neither, links folders only.
    try {
      // eslint-disable-next-line no-restricted-syntax -- A file link; EPERM on Windows skips.
      symlinkSync(join(dir, "b.json"), join(dir, "a.json"))
    } catch (error) {
      const { code } = error as NodeJS.ErrnoException
      if (process.platform !== "win32" || code !== "EPERM") throw error
      ctx.skip(`this account cannot make a file link: ${String(error)}`)
    }
    expect(filesUnder(dir)).toEqual(["a.json", "b.json", "z/y/deep.html"])
  })
})
