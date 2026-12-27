import { existsSync, readdirSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import { MERGED_PREVIEW_FILE } from "./preview-layout"
import {
  BLOCK_BROTLI_BYTES,
  BLOCK_RAW_BYTES,
  brotliBytes,
} from "./preview-validator-size"
import {
  DESIGN_MD_RUBRIC_PREVIEW,
  PREVIEW_HTML_AUTHOR_AGENT,
  PREVIEW_HTML_REVIEWER_AGENT,
  readRepoFile,
} from "./skill-asset-paths"

// The agents that write and review a preview cannot compute brotli, so their
// prompts give a raw size to check by instead. Only the shipped previews make
// that number true: it is read off the prompts and held to them.
describe("the raw size the preview prompts give in place of brotli", () => {
  const cited = [
    DESIGN_MD_RUBRIC_PREVIEW,
    PREVIEW_HTML_AUTHOR_AGENT,
    PREVIEW_HTML_REVIEWER_AGENT,
  ].map((path) => {
    const kib = readRepoFile(path).match(/roughly \*{0,2}(\d+) KiB/)?.[1]
    if (kib === undefined) throw new Error(`${path} gives no raw size`)
    return { path, bytes: Number(kib) * 1024 }
  })

  const PREVIEW = "public/preview"
  const inRepo = (path: string) =>
    fileURLToPath(new URL(`../../${path}`, import.meta.url))
  const shipped = readdirSync(inRepo(PREVIEW))
    .map((slug) => `${PREVIEW}/${slug}/${MERGED_PREVIEW_FILE}`)
    .filter((path) => existsSync(inRepo(path)))
    .map((path) => {
      const html = readRepoFile(path)
      const bytes = Buffer.byteLength(html)
      return { path, bytes, ratio: brotliBytes(html) / bytes }
    })
  const largest = Math.max(...shipped.map((p) => p.bytes))
  const worstRatio = Math.max(...shipped.map((p) => p.ratio))
  const namedBy = (found: (p: (typeof shipped)[number]) => boolean) =>
    shipped.find(found)?.path

  it("finds previews to hold it to", () => {
    expect(shipped).not.toEqual([])
  })

  it.each(cited)("$path: is inside both hard caps", ({ bytes }) => {
    expect(bytes).toBeLessThan(BLOCK_RAW_BYTES)
    expect(
      bytes * worstRatio,
      `a file this size would go over the brotli cap at the ratio of ${namedBy((p) => p.ratio === worstRatio)}, the shipped preview that compresses least. Lower the number in every prompt to ${Math.floor(BLOCK_BROTLI_BYTES / worstRatio / 1024)} KiB or less.`
    ).toBeLessThanOrEqual(BLOCK_BROTLI_BYTES)
  })

  it.each(cited)("$path: is above every shipped preview", ({ bytes }) => {
    expect(
      bytes,
      `${namedBy((p) => p.bytes === largest)} is ${(largest / 1024).toFixed(1)} KiB, so the prompts call a shipped preview oversized. Raise the number in every prompt above it.`
    ).toBeGreaterThan(largest)
  })

  it("is the same number in every prompt", () => {
    expect(new Set(cited.map((c) => c.bytes)).size).toBe(1)
  })
})
