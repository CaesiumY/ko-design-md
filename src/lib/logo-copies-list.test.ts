import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { logoCopies } from "virtual:logo-copies"
import { listLogoCopies } from "./logo-copies-list"
import { pickLogoSrc } from "./logo-copy-src"

describe("listLogoCopies", () => {
  it("lists the PNG originals that have a copy on disk, per width, sorted", () => {
    const dir = mkdtempSync(join(tmpdir(), "logo-list-"))
    for (const f of ["b.png", "a.png", "c.png", "v.svg"])
      writeFileSync(join(dir, f), "x")
    mkdirSync(join(dir, "w72"))
    mkdirSync(join(dir, "w240"))
    for (const f of ["b.webp", "a.webp", "ghost.webp"])
      writeFileSync(join(dir, "w72", f), "x")
    writeFileSync(join(dir, "w240", "a.webp"), "x")
    expect(listLogoCopies(dir)).toEqual({
      72: ["a.png", "b.png"],
      240: ["a.png"],
    })
  })

  it("is empty at a width whose folder does not exist", () => {
    const dir = mkdtempSync(join(tmpdir(), "logo-list-"))
    writeFileSync(join(dir, "a.png"), "x")
    expect(listLogoCopies(dir)).toEqual({ 72: [], 240: [] })
  })
})

describe("virtual:logo-copies", () => {
  it("picks a copy for a logo that has one and keeps the original otherwise", () => {
    expect(pickLogoSrc("/logos/kbstar.png", 24, logoCopies)).toBe(
      "/logos/w72/kbstar.webp"
    )
    expect(pickLogoSrc("/logos/baemin.svg", 24, logoCopies)).toBe(
      "/logos/baemin.svg"
    )
  })
})

describe("virtual:logo-copies content", () => {
  it("equals the listing of public/logos on disk", () => {
    expect(logoCopies).toEqual(
      listLogoCopies(join(process.cwd(), "public/logos"))
    )
  })
})
