import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { checkResearchDesign, roundLine } from "./research-design"

// The research design an agent writes names, for each angle, the files its
// extractor reads. Before any extractor runs, every one of those paths must
// be a file or folder in the entry cache that is research material.

// The entry cache sits one folder down, so a file beside it stays in the
// temporary folder this test removes.
const parent = mkdtempSync(join(tmpdir(), "board-prep-design-"))
const root = join(parent, "entry")
afterAll(() => rmSync(parent, { recursive: true, force: true }))

const put = (path: string, text = "x") => {
  mkdirSync(dirname(join(root, path)), { recursive: true })
  writeFileSync(join(root, path), text)
}

beforeAll(() => {
  put("crawl/pages/fonts.md")
  put("crawl/pages/colors.md")
  put("board-prep/inventory.json", '{"files":[]}')
  put("board-prep/collect/a-test-375.json")
  put("board-prep/collect/a-test-375.png")
  put("board-prep/collect/a-test-1440.json")
  put("board-prep/collect/a-test-1440.png")
  put(
    "board-prep/collect/done.json",
    JSON.stringify({
      finished_at: "2026-12-20T00:00:00Z",
      done: [{ name: "a-test", url: "https://a.test/", width: 375 }],
      files: [],
    })
  )
})

const angle = (over: Record<string, unknown> = {}) => ({
  id: "fonts",
  focus: "글꼴 이름과 굵기, 발행물이 정한 쓰임",
  layer: "web",
  files: ["crawl/pages/fonts.md"],
  double_read: false,
  ...over,
})

const check = (design: unknown) =>
  checkResearchDesign(root, JSON.stringify(design))

describe("board-prep research design path check", () => {
  it("passes a design whose every path is in the cache", () => {
    const result = check({
      angles: [
        angle(),
        angle({
          id: "screen-colour",
          files: ["board-prep/collect/a-test-375.json", "crawl/pages"],
          double_read: true,
        }),
      ],
      absence_checks: [
        { statement: "다크 테마가 없다", files: ["crawl/pages/colors.md"] },
      ],
    })
    expect(result.problems).toEqual([])
    expect(result.design?.angles.map((a) => a.id)).toEqual([
      "fonts",
      "screen-colour",
    ])
  })

  it("catches a path that is not in the cache", () => {
    const result = check({
      angles: [angle({ files: ["crawl/pages/fonts.md", "crawl/pages/x.md"] })],
      absence_checks: [
        { statement: "다크 테마가 없다", files: ["crawl/dark.md"] },
      ],
    })
    expect(result.problems).toEqual([
      'angle "fonts": crawl/pages/x.md is not in the entry cache',
      "absence check 1: crawl/dark.md is not in the entry cache",
    ])
    expect(result.design).toBeUndefined()
  })

  it("catches a path that leaves the cache or is not written relative", () => {
    put("../outside.md")
    const result = check({
      angles: [
        angle({
          files: ["../outside.md", "/etc/hosts", "crawl\\pages\\fonts.md"],
        }),
      ],
      absence_checks: [],
    })
    expect(result.problems).toEqual([
      'angle "fonts": ../outside.md is not a forward-slash path inside the entry cache',
      'angle "fonts": /etc/hosts is not a forward-slash path inside the entry cache',
      'angle "fonts": crawl\\pages\\fonts.md is not a forward-slash path inside the entry cache',
    ])
  })

  it("takes the capture of a finished page and no other", () => {
    const files = [
      "board-prep/collect/a-test-375.png",
      "board-prep/collect/a-test-1440.png",
    ]
    const result = check({ angles: [angle({ files })], absence_checks: [] })
    expect(result.problems).toEqual([
      'angle "fonts": board-prep/collect/a-test-1440.png is a screen file done.json does not list',
    ])
  })

  it("catches a screen record the collection marker does not list", () => {
    // a-test at 1440 is on disk but not in done.json, so it is not
    // research material (a stopped or failed collection left it).
    const result = check({
      angles: [angle({ files: ["board-prep/collect/a-test-1440.json"] })],
      absence_checks: [],
    })
    expect(result.problems).toEqual([
      'angle "fonts": board-prep/collect/a-test-1440.json is a screen file done.json does not list',
    ])
  })

  it("catches an agent's working files, but not a folder named alike", () => {
    put("board-prep/tmp/crop.png")
    put("board-prep/tmpl/note.md")
    // A disk that ignores case finds the same file under this name.
    put("board-prep/TMP/crop.png")
    const files = [
      "board-prep/tmp/crop.png",
      "board-prep/TMP/crop.png",
      "board-prep/tmp",
      "board-prep",
      "board-prep/tmpl/note.md",
      "board-prep/collect",
    ]
    const result = check({ angles: [angle({ files })], absence_checks: [] })
    expect(result.problems).toEqual([
      'angle "fonts": board-prep/tmp/crop.png is an agent\'s working file, not research material',
      'angle "fonts": board-prep/TMP/crop.png is an agent\'s working file, not research material',
      'angle "fonts": board-prep/tmp is an agent\'s working file, not research material',
      'angle "fonts": board-prep holds agents\' working files (board-prep/tmp); name the folders or files inside it',
    ])
  })

  it("catches a draft that is not a design", () => {
    expect(checkResearchDesign(root, "{").problems).toEqual([
      "design-draft.json is not JSON",
    ])
    expect(check({ angles: [] }).problems).toEqual([
      "the design has no angles",
      "absence_checks must be a list (empty when there is nothing to re-check)",
    ])
  })

  it("catches an angle missing what its extractor needs", () => {
    const result = check({
      angles: [
        angle({ id: "Fonts 1" }),
        angle({ focus: "", layer: 3, files: [], double_read: "yes" }),
        angle(),
      ],
      absence_checks: [{ statement: "", files: [] }],
    })
    expect(result.problems).toEqual([
      'angle "Fonts 1": id must be lowercase letters, digits and single hyphens',
      'angle "fonts": focus must be a sentence',
      'angle "fonts": layer must be a name',
      'angle "fonts": files must list at least one path',
      'angle "fonts": double_read must be true or false',
      'angle "fonts": id is used more than once',
      "absence check 1: statement must be a sentence",
      "absence check 1: files must list at least one path",
    ])
  })

  it("counts a twice-read angle as two extractors in the round line", () => {
    const angles = [
      angle(),
      angle({ id: "screen-colour", double_read: true }),
      angle({ id: "voice" }),
    ]
    expect(roundLine(angles)).toBe("이번 라운드: 각도 3개, 뽑기 에이전트 4개")
  })
})
