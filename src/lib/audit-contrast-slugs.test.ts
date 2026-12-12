import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { readPreviewSlugs } from "../../scripts/audit-contrast-slugs"

// `resolvePreviewLayout` (`src/lib/preview-layout.ts`) returns `null` as an
// error, so this reader names what it left out rather than filtering it away.

describe("readPreviewSlugs", () => {
  let dir: string

  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), "audit-contrast-slugs-"))
    const put = (slug: string, files: Array<string>): void => {
      mkdirSync(join(dir, slug), { recursive: true })
      for (const f of files)
        writeFileSync(join(dir, slug, f), "<!doctype html>")
    }
    put("alpha", ["preview.html"])
    put("bravo", ["preview.html"])
    put("charlie", ["light.html", "dark.html"])
    put("delta", [])
    put("echo", ["light.html"])
    put("_runtime", ["iframe.js"])
  })
  afterAll(() => rmSync(dir, { recursive: true, force: true }))

  it("sweeps only the merged layout", () => {
    expect(readPreviewSlugs(dir).slugs).toEqual(["alpha", "bravo"])
  })

  it("names the split slugs it cannot read", () => {
    // The sweep loads `preview.html` only, so a split slug would 404 and report
    // no findings, which reads as a clean bill.
    expect(readPreviewSlugs(dir).split).toEqual(["charlie"])
  })

  it("names the slugs with no usable preview at all instead of dropping them", () => {
    // An empty directory and a half-generated one: a slug mid-onboarding must
    // not silently drop out of a sweep that calls itself exhaustive.
    expect(readPreviewSlugs(dir).unusable).toEqual(["delta", "echo"])
  })

  it("does not count shared machinery as a slug", () => {
    const got = readPreviewSlugs(dir)
    for (const list of [got.slugs, got.split, got.unusable]) {
      expect(list).not.toContain("_runtime")
    }
  })

  it("sorts every list so a run is reproducible", () => {
    const got = readPreviewSlugs(dir)
    expect(got.slugs).toEqual([...got.slugs].sort())
    expect(got.unusable).toEqual([...got.unusable].sort())
  })
})
