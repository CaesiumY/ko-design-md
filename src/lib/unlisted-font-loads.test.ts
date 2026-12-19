import { existsSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import { leavesSite } from "./preview-external-fonts"
import { UNLISTED_FONT_LOADS } from "./unlisted-font-loads"

const PREVIEW = fileURLToPath(new URL("../../public/preview", import.meta.url))

describe("UNLISTED_FONT_LOADS", () => {
  const slugs = Object.keys(UNLISTED_FONT_LOADS)

  // A line under a slug with no preview is read by nothing, so it would sit
  // there past the day its gap closed.
  it.each(slugs)("%s names a preview that exists", (slug) => {
    expect(existsSync(`${PREVIEW}/${slug}/preview.html`)).toBe(true)
  })

  it.each(slugs)(
    "%s lists each address once, as one on another server",
    (slug) => {
      const addresses = UNLISTED_FONT_LOADS[slug] ?? []
      expect(addresses.length).toBeGreaterThan(0)
      expect(new Set(addresses).size).toBe(addresses.length)
      for (const address of addresses) expect(leavesSite(address)).toBe(true)
    }
  )
})
