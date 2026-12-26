// How much JavaScript a page of the built site makes a browser load up front
// (docs/adr/0018), for `pnpm measure:bundle` to print. The chunks are the ones
// `pnpm test:http` checks (src/lib/client-bundle.ts).

import { brotliCompressSync, gzipSync } from "node:zlib"
import {
  pageCanonicalOrigin,
  pageEntryScripts,
  upFrontChunks,
} from "./client-bundle"
import type { Chunk } from "./client-bundle"

export interface Sizes {
  /** The page's site path, or the entry chunk's file. */
  name: string
  raw: number
  gzip: number
  brotli: number
}

export interface BundleSizes {
  /** `VITE_SITE_URL` of the build. It is written into the code, so it counts. */
  site: string
  /** What each page loads before running, in the given order. */
  pages: Array<Sizes>
  /** The files the pages' module scripts name, each once. */
  entries: Array<Sizes>
}

function sizesOf({ file, code }: Chunk): Sizes {
  const bytes = Buffer.from(code, "utf8")
  return {
    name: file,
    raw: bytes.length,
    gzip: gzipSync(bytes, { level: 9 }).length,
    // Quality 11, node's default.
    brotli: brotliCompressSync(bytes).length,
  }
}

/**
 * Measures the given pages of a running site. A page's sizes are the sums of its
 * chunks' own sizes: each chunk is its own response, compressed on its own.
 */
export async function measureBundle({
  pages,
  fetchText,
}: {
  pages: ReadonlyArray<string>
  fetchText: (path: string) => Promise<string>
}): Promise<BundleSizes> {
  const byFile = new Map<string, Sizes>()
  const entries = new Set<Sizes>()
  const perPage: Array<Sizes> = []
  let site: string | null = null
  for (const page of pages) {
    const html = await fetchText(page)
    site ??= pageCanonicalOrigin(html)
    const scripts = pageEntryScripts(page, html)
    if (scripts.length === 0) {
      throw new Error(`${page}: the HTML names no module script to measure`)
    }
    const total: Sizes = { name: page, raw: 0, gzip: 0, brotli: 0 }
    for (const chunk of await upFrontChunks({ pages: [page], fetchText })) {
      const chunkSizes = byFile.get(chunk.file) ?? sizesOf(chunk)
      byFile.set(chunk.file, chunkSizes)
      total.raw += chunkSizes.raw
      total.gzip += chunkSizes.gzip
      total.brotli += chunkSizes.brotli
      if (scripts.includes(chunk.file)) entries.add(chunkSizes)
    }
    perPage.push(total)
  }
  if (site === null) {
    throw new Error(`${pages.join(", ")}: the HTML names no canonical address`)
  }
  return { site, pages: perPage, entries: [...entries] }
}

const bytes = new Intl.NumberFormat("en-US")

function row(label: string, { raw, gzip, brotli }: Sizes): string {
  const cells = [raw, gzip, brotli].map((size) => bytes.format(size))
  return `| ${[label, ...cells].join(" | ")} |`
}

/** The sizes as a Markdown table under the commit and site address of the build. */
export function bundleTable(
  { site, pages, entries }: BundleSizes,
  commit: string
): string {
  return [
    `잰 커밋: ${commit}`,
    `빌드한 사이트 주소: ${site} (주소가 다르면 크기가 달라질 수 있다)`,
    "",
    "| 처음 받는 JS | raw (B) | gzip (B) | brotli (B) |",
    "| --- | ---: | ---: | ---: |",
    ...pages.map((page) => row(`\`${page.name}\``, page)),
    ...entries.map((entry) => row(`진입 청크 \`${entry.name}\``, entry)),
  ].join("\n")
}
