import { join, resolve } from "node:path"
import { describe, expect, it } from "vitest"
import { UsageError } from "./plan"
import { boardPaths, parseBoardArgs } from "./board-files"

// Where the renderer and the canvas placer read and write in an entry cache,
// and which calls they refuse.

const root = resolve("/repo")
const cache = join(root, ".claude/cache/design-md/kbstar")

describe("board-prep board files", () => {
  it("keeps everything under the entry cache's board-prep folder", () => {
    const paths = boardPaths(cache)
    expect(paths.src).toBe(join(cache, "board-prep/board-src/project"))
    expect(paths.canvas).toBe(
      join(cache, "board-prep/board-src/project/canvas.json")
    )
    expect(paths.report("Main")).toBe(
      join(cache, "board-prep/board-render/out/Main/render-report.json")
    )
    expect(paths.png("Main")).toBe(
      join(cache, "board-prep/board-render/out/Main/Main.png")
    )
    for (const file of [
      paths.boardList,
      paths.decisions,
      paths.artboardArgs,
      paths.layout,
    ])
      expect(file.startsWith(join(cache, "board-prep/board-brief/"))).toBe(true)
  })

  it("reads the cache, the boards and the layout", () => {
    expect(
      parseBoardArgs(["--cache", cache, "--boards", "Main, Logos"], root, [
        "--boards",
      ])
    ).toEqual({ cacheDir: cache, boards: ["Main", "Logos"] })
    expect(
      parseBoardArgs(["--cache", cache, "--layout", "l.json"], root, [
        "--layout",
      ])
    ).toEqual({ cacheDir: cache, layout: "l.json" })
  })

  it("refuses a cache outside the repository's entry caches", () => {
    expect(() =>
      parseBoardArgs(["--cache", join(root, "services/kb")], root, [])
    ).toThrow(UsageError)
  })

  it("refuses a flag the command does not take, or one with no value", () => {
    expect(() =>
      parseBoardArgs(["--cache", cache, "--layout", "l.json"], root, [
        "--boards",
      ])
    ).toThrow("Unknown argument: --layout")
    expect(() => parseBoardArgs(["--cache"], root, [])).toThrow(
      "--cache requires a value"
    )
    expect(() => parseBoardArgs([], root, [])).toThrow("--cache is required")
  })

  it("refuses a flag given twice and a board named twice", () => {
    expect(() =>
      parseBoardArgs(["--cache", cache, "--cache", cache], root, [])
    ).toThrow("--cache is given twice")
    expect(() =>
      parseBoardArgs(
        ["--cache", cache, "--boards", "Main", "--boards", "Logos"],
        root,
        ["--boards"]
      )
    ).toThrow("--boards is given twice")
    expect(() =>
      parseBoardArgs(["--cache", cache, "--boards", "Main,Logos,Main"], root, [
        "--boards",
      ])
    ).toThrow("--boards names Main twice")
  })

  it("refuses a board name that would leave the project folder", () => {
    for (const name of ["../Main", "Main.dc.html", "a/b", ""])
      expect(() =>
        parseBoardArgs(["--cache", cache, "--boards", name], root, ["--boards"])
      ).toThrow(UsageError)
  })
})
