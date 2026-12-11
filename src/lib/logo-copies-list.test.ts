import { mkdirSync, mkdtempSync, utimesSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { listLogoCopies } from "./logo-copies-list"
import { renderLogoCopiesModule } from "./logo-copies-plugin"

describe("listLogoCopies", () => {
  it("lists the PNG and WebP catalog logos that have a copy on disk, per width, sorted", () => {
    const dir = mkdtempSync(join(tmpdir(), "logo-list-"))
    for (const f of ["b.png", "a.png", "c.png", "w.webp", "v.svg"])
      writeFileSync(join(dir, f), "x")
    mkdirSync(join(dir, "w72"))
    for (const f of ["b.webp", "a.webp", "w.webp", "ghost.webp"])
      writeFileSync(join(dir, "w72", f), "x")
    mkdirSync(join(dir, "w240"))
    writeFileSync(join(dir, "w240", "a.webp"), "x")
    expect(listLogoCopies(dir)).toEqual({
      72: ["a.png", "b.png", "w.webp"],
      240: ["a.png"],
    })
  })

  it("leaves out a copy older than its catalog logo (the logo was overwritten)", () => {
    const dir = mkdtempSync(join(tmpdir(), "logo-list-"))
    for (const f of ["a.png", "b.png"]) writeFileSync(join(dir, f), "x")
    mkdirSync(join(dir, "w72"))
    for (const f of ["a.webp", "b.webp"])
      writeFileSync(join(dir, "w72", f), "x")
    const old = new Date(Date.now() - 60_000)
    utimesSync(join(dir, "w72", "a.webp"), old, old)
    expect(listLogoCopies(dir)).toEqual({ 72: ["b.png"], 240: [] })
  })

  it("is empty at a width whose folder does not exist", () => {
    const dir = mkdtempSync(join(tmpdir(), "logo-list-"))
    writeFileSync(join(dir, "a.png"), "x")
    expect(listLogoCopies(dir)).toEqual({ 72: [], 240: [] })
  })
})

describe("renderLogoCopiesModule", () => {
  it("serves the listing of the project's public/logos as the virtual module", () => {
    const root = mkdtempSync(join(tmpdir(), "logo-plugin-"))
    const dir = join(root, "public/logos")
    mkdirSync(join(dir, "w72"), { recursive: true })
    mkdirSync(join(dir, "w240"))
    writeFileSync(join(dir, "a.png"), "x")
    writeFileSync(join(dir, "b.png"), "x")
    writeFileSync(join(dir, "n.webp"), "x")
    writeFileSync(join(dir, "w72", "a.webp"), "x")
    writeFileSync(join(dir, "w240", "n.webp"), "x")
    expect(renderLogoCopiesModule(root)).toEqual({
      code: 'export const logoCopies = {"72":["a.png"],"240":["n.webp"]};\n',
      files: [join(dir, "w72", "a.webp"), join(dir, "w240", "n.webp")],
    })
  })
})
