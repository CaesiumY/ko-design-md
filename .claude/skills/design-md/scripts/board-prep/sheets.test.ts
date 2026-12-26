import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterAll, describe, expect, it } from "vitest"
import { filesUnder } from "./inventory"
import { STYLES_DIR, keepSheets, saveSheets } from "./sheets"

const cache = mkdtempSync(join(tmpdir(), "board-prep-sheets-"))
afterAll(() => rmSync(cache, { recursive: true, force: true }))

describe("stylesheets of a page", () => {
  it("gives equal texts one file and every sheet its own row", () => {
    const { rows, files } = keepSheets([
      { kind: "file", url: "https://a.test/a.css", text: "a{}" },
      { kind: "file", url: "https://a.test/b.css", text: "a{}" },
      { kind: "style", url: "https://a.test/", text: "b{}" },
    ])
    expect(files.map((f) => f.text)).toEqual(["a{}", "b{}"])
    expect(rows.map((r) => "file" in r && r.file)).toEqual([
      files[0]?.file,
      files[0]?.file,
      files[1]?.file,
    ])
  })

  it("keeps the reason of a sheet that could not be read, and lists a repeat once", () => {
    const gone = {
      kind: "file" as const,
      url: "https://a.test/gone.css",
      error: "HTTP 404",
    }
    expect(keepSheets([gone, gone])).toEqual({ rows: [gone], files: [] })
  })

  it("cuts an address that holds the sheet itself, and no other", () => {
    const long = `https://a.test/${"a".repeat(300)}.css`
    const { rows } = keepSheets([
      { kind: "file", url: `data:text/css,${"a".repeat(300)}`, text: "a{}" },
      { kind: "file", url: long, text: "a{}" },
    ])
    expect(rows[0]?.url.length).toBeLessThan(250)
    expect(rows[1]?.url).toBe(long)
  })

  it("writes the texts as they are, only in the styles folder", () => {
    const text = "/* 가 */ .a:hover{width:1px}\r\n"
    const { files } = keepSheets([{ kind: "style", url: "", text }])
    saveSheets(cache, files)
    const written = filesUnder(cache)
    expect(written).toEqual([files[0]?.file])
    expect(readdirSync(join(cache, STYLES_DIR))).toHaveLength(1)
    expect(readFileSync(join(cache, written[0] ?? ""), "utf8")).toBe(text)
  })
})
