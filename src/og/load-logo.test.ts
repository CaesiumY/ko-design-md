import fs from "node:fs"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { loadOgLogo } from "./load-logo"

describe("loadOgLogo", () => {
  let warnSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {})
  })

  afterEach(() => {
    warnSpy.mockRestore()
  })

  it("returns a data URI for an existing in-catalog logo", () => {
    // krds.svg is guaranteed to exist by the design-md logo policy test.
    const dataUri = loadOgLogo("https://getdesign.kr/logos/krds.svg")
    expect(dataUri).toMatch(/^data:image\/svg\+xml;base64,/)
    expect(warnSpy).not.toHaveBeenCalled()
  })

  it("returns undefined for empty / missing logo URL", () => {
    expect(loadOgLogo(undefined)).toBeUndefined()
    expect(loadOgLogo("")).toBeUndefined()
    expect(warnSpy).not.toHaveBeenCalled()
  })

  it("rejects site-relative path traversal that escapes public/", () => {
    // A site-relative input skips URL normalization, so only the guard stops it.
    const result = loadOgLogo("/../etc/passwd")
    expect(result).toBeUndefined()
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining("escapes public/")
    )
  })

  it("normalizes absolute URL traversal harmlessly via URL parser", () => {
    // Undefined because "/etc/passwd" is missing under public/, not because the
    // traversal guard fired.
    const result = loadOgLogo("https://getdesign.kr/logos/../../etc/passwd")
    expect(result).toBeUndefined()
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining("logo missing")
    )
  })

  it("returns undefined for a logo file that does not exist", () => {
    const result = loadOgLogo("https://getdesign.kr/logos/__no_such_logo__.png")
    expect(result).toBeUndefined()
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining("logo missing")
    )
  })

  it("returns undefined for an unsupported extension", () => {
    // Present on disk, so the test reaches the extension check instead of
    // passing at the existence guard.
    const existsSpy = vi.spyOn(fs, "existsSync").mockReturnValue(true)
    try {
      const result = loadOgLogo("https://getdesign.kr/logos/krds.gif")
      expect(result).toBeUndefined()
      expect(warnSpy).toHaveBeenCalledWith(
        expect.stringContaining("logo unsupported extension")
      )
    } finally {
      existsSpy.mockRestore()
    }
  })

  it("ignores non-http(s) URLs", () => {
    expect(loadOgLogo("data:image/png;base64,abc")).toBeUndefined()
    expect(loadOgLogo("ftp://example.com/logo.png")).toBeUndefined()
  })

  it("rejects relative paths without a leading slash immediately", () => {
    // The leading-slash gate rejects these before any path.join: no warning,
    // no fs touch.
    expect(loadOgLogo("../etc/passwd")).toBeUndefined()
    expect(loadOgLogo("logos/../../etc/passwd")).toBeUndefined()
    expect(warnSpy).not.toHaveBeenCalled()
  })
})
