import { mkdirSync, mkdtempSync, utimesSync, writeFileSync } from "node:fs"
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

describe("virtual:logo-copies", () => {
  // The copies are build output (pnpm logos:build), absent in a fresh checkout,
  // so only what holds either way is asserted here.
  it("never rewrites an SVG", () => {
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
