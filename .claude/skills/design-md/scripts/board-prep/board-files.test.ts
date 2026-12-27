import { join, resolve } from "node:path"
import { describe, expect, it } from "vitest"
import { boardPaths } from "./board-files"

// Where the renderer and the canvas placer read and write in an entry cache.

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
})
