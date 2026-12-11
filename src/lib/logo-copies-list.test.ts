import { mkdirSync, mkdtempSync, utimesSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { listLogoCopies } from "./logo-copies-list"
import { renderLogoCopiesModule } from "./logo-copies-plugin"

describe("listLogoCopies", () => {
  it("lists the PNG originals that have a copy on disk, per width, sorted", () => {
    const dir = mkdtempSync(join(tmpdir(), "logo-list-"))
    for (const f of ["b.png", "a.png", "c.png", "v.svg"])
      writeFileSync(join(dir, f), "x")
    mkdirSync(join(dir, "w72"))
    for (const f of ["b.webp", "a.webp", "ghost.webp"])
      writeFileSync(join(dir, "w72", f), "x")
    expect(listLogoCopies(dir)).toEqual({ 72: ["a.png", "b.png"] })
  })

  it("leaves out a copy older than its original (the logo was overwritten)", () => {
    const dir = mkdtempSync(join(tmpdir(), "logo-list-"))
    for (const f of ["a.png", "b.png"]) writeFileSync(join(dir, f), "x")
    mkdirSync(join(dir, "w72"))
    for (const f of ["a.webp", "b.webp"])
      writeFileSync(join(dir, "w72", f), "x")
    const old = new Date(Date.now() - 60_000)
    utimesSync(join(dir, "w72", "a.webp"), old, old)
    expect(listLogoCopies(dir)).toEqual({ 72: ["b.png"] })
  })

  it("is empty at a width whose folder does not exist", () => {
    const dir = mkdtempSync(join(tmpdir(), "logo-list-"))
    writeFileSync(join(dir, "a.png"), "x")
    expect(listLogoCopies(dir)).toEqual({ 72: [] })
  })
})

describe("renderLogoCopiesModule", () => {
  it("serves the listing of the project's public/logos as the virtual module", () => {
    const root = mkdtempSync(join(tmpdir(), "logo-plugin-"))
    const dir = join(root, "public/logos")
    mkdirSync(join(dir, "w72"), { recursive: true })
    writeFileSync(join(dir, "a.png"), "x")
    writeFileSync(join(dir, "b.png"), "x")
    writeFileSync(join(dir, "w72", "a.webp"), "x")
    expect(renderLogoCopiesModule(root)).toEqual({
      code: 'export const logoCopies = {"72":["a.png"]};\n',
      files: [join(dir, "w72", "a.webp")],
    })
  })
})
