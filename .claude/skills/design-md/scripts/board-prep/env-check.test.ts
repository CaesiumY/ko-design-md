import { basename, dirname } from "node:path"
import { inflateSync } from "node:zlib"
import { describe, expect, it } from "vitest"
import {
  CELL,
  GLYPHS,
  GLYPH_PITCH,
  GLYPH_ROWS,
  MARGIN,
  codeFileFor,
  drawCode,
  judgeAnswer,
  newCode,
  unsafeKeyFolder,
} from "./env-check"

// Reads the drawn PNG back cell by cell: each glyph cell is either ink or
// paper, so the bitmap must come back exactly.
function readCells(png: Buffer) {
  expect(png.subarray(0, 8)).toEqual(
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  )
  const width = png.readUInt32BE(16)
  const height = png.readUInt32BE(20)
  const idat: Array<Buffer> = []
  for (let at = 8; at < png.length;) {
    const len = png.readUInt32BE(at)
    const type = png.toString("ascii", at + 4, at + 8)
    if (type === "IDAT") idat.push(png.subarray(at + 8, at + 8 + len))
    at += 12 + len
  }
  const raw = inflateSync(Buffer.concat(idat))
  const stride = width * 3 + 1
  const dark = (x: number, y: number) => raw[y * stride + 1 + x * 3]! < 128
  return { width, height, dark }
}

describe("drawCode", () => {
  it("draws each digit's bitmap where the reader expects it", () => {
    const code = "2958"
    const { width, height, dark } = readCells(drawCode(code))
    expect(width).toBe((MARGIN * 2 + code.length * GLYPH_PITCH - 1) * CELL)
    expect(height).toBe((MARGIN * 2 + GLYPH_ROWS) * CELL)
    ;[...code].forEach((digit, i) => {
      const rows = GLYPHS[digit]!
      rows.forEach((row, r) =>
        [...row].forEach((bit, c) => {
          const x = (MARGIN + i * GLYPH_PITCH + c) * CELL + CELL / 2
          const y = (MARGIN + r) * CELL + CELL / 2
          expect(dark(x, y), `${digit} row ${r} col ${c}`).toBe(bit === "1")
        })
      )
    })
  })

  it("rejects a digit it has no glyph for", () => {
    expect(() => drawCode("2a")).toThrow(/glyph/)
  })
})

describe("codeFileFor", () => {
  it("keeps the code outside the entry cache, one file per cache", () => {
    const cache = "/repo/.claude/cache/design-md/a"
    expect(codeFileFor(cache).startsWith(cache)).toBe(false)
    expect(codeFileFor(cache)).toBe(codeFileFor(cache))
    expect(codeFileFor(cache)).not.toBe(
      codeFileFor("/repo/.claude/cache/design-md/b")
    )
  })

  // A folder another user made first is not writable, so each user has one.
  it("keeps each user's codes in a folder of their own", () => {
    const cache = "/repo/.claude/cache/design-md/a"
    const folder = (user: string) => dirname(codeFileFor(cache, user))
    expect(folder("kim")).not.toBe(folder("lee"))
    expect(folder("홍길동")).not.toBe(folder("김철수"))
    expect(folder("kim")).toBe(folder("kim"))
    expect(basename(folder("a b/../c"))).toMatch(
      /^ko-design-md-env-check-[\w.-]+$/
    )
  })
})

describe("newCode", () => {
  it("makes four digits from the glyph set", () => {
    const code = newCode()
    expect(code).toMatch(/^\d{4}$/)
    expect([...code].every((d) => d in GLYPHS)).toBe(true)
  })
})

describe("judgeAnswer", () => {
  it("passes the code read back", () => {
    expect(judgeAnswer("2958", '{"code": "2958"}')).toEqual({ ok: true })
  })

  it.each([
    ["spaces between digits", '{"code": "2 9 5 8"}'],
    ["commas between digits", '{"code": "2,9,5,8"}'],
    ["full-width digits", '{"code": "２９５８"}'],
    ["a number in place of a string", '{"code": 2958}'],
  ])("passes the code read back with %s", (_what, text) => {
    expect(judgeAnswer("2958", text)).toEqual({ ok: true })
  })

  it.each([
    ["no answer file", undefined, /no answer/],
    ["an answer that is not JSON", "code: 2958", /JSON/],
    ["a different code", '{"code": "2959"}', /2959/],
    ["a code with a digit too many", '{"code": "2 9 5 8 1"}', /2 9 5 8 1/],
    ["a code with no digits", '{"code": "모름"}', /모름/],
    ["no code field", '{"text": "2958"}', /code/],
    ["a code that is neither string nor number", '{"code": [2958]}', /code/],
  ])("fails %s", (_what, text, reason) => {
    const verdict = judgeAnswer("2958", text)
    expect(verdict.ok).toBe(false)
    expect(verdict.ok ? "" : verdict.reason).toMatch(reason)
  })
})

describe("unsafeKeyFolder", () => {
  const folder = (
    over: Partial<{
      link: boolean
      dir: boolean
      uid: number
      mode: number
    }> = {}
  ) => ({
    isSymbolicLink: () => over.link ?? false,
    isDirectory: () => over.dir ?? true,
    uid: over.uid ?? 1000,
    mode: over.mode ?? 0o40700,
  })

  it("trusts a folder this user owns alone", () => {
    expect(unsafeKeyFolder(folder(), 1000)).toBeUndefined()
    expect(unsafeKeyFolder(folder({ mode: 0o40755 }), 1000)).toBeUndefined()
  })

  it.each([
    ["a link", folder({ link: true }), /link/],
    ["a file", folder({ dir: false }), /not a folder/],
    ["another user's folder", folder({ uid: 1001 }), /another user/],
    ["a folder others can write to", folder({ mode: 0o40777 }), /other users/],
    [
      "a folder its group can write to",
      folder({ mode: 0o40770 }),
      /other users/,
    ],
  ])("refuses %s", (_, stat, why) => {
    expect(unsafeKeyFolder(stat, 1000)).toMatch(why)
  })

  it("checks only the link and the folder where there are no user ids", () => {
    expect(
      unsafeKeyFolder(folder({ uid: 0, mode: 0o40777 }), undefined)
    ).toBeUndefined()
    expect(unsafeKeyFolder(folder({ link: true }), undefined)).toMatch(/link/)
  })
})
