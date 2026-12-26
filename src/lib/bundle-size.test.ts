import { describe, expect, it } from "vitest"
import { bundleTable, measureBundle } from "./bundle-size"

const page = (...chunks: Array<string>) =>
  [
    '<link rel="canonical" href="https://www.getdesign.kr/about"/>',
    ...chunks.map((file) => `<link rel="modulepreload" href="${file}"/>`),
    '<script type="module" async="" src="/assets/index-Aa1_b-2c.js"></script>',
  ].join("")

const SITE: Partial<Record<string, string>> = {
  "/": page("/assets/routes-Ba1_b-2c.js"),
  "/about": page(),
  "/assets/index-Aa1_b-2c.js": "abc",
  "/assets/routes-Ba1_b-2c.js": "한글",
}

const fetchText = (path: string): Promise<string> => {
  const body = SITE[path]
  return body === undefined
    ? Promise.reject(new Error(`no such file ${path}`))
    : Promise.resolve(body)
}

describe("measureBundle", () => {
  // `gzip -9n` and the brotli reference encoder give 23 and 7 bytes for "abc",
  // 26 and 10 for "한글".
  it("adds up each page's chunks, each compressed on its own", async () => {
    const { pages } = await measureBundle({ pages: ["/", "/about"], fetchText })

    expect(pages).toEqual([
      { name: "/", raw: 9, gzip: 49, brotli: 17 },
      { name: "/about", raw: 3, gzip: 23, brotli: 7 },
    ])
  })
  it("measures the chunk the module script runs, once for all pages", async () => {
    const { entries } = await measureBundle({
      pages: ["/", "/about"],
      fetchText,
    })

    expect(entries).toEqual([
      { name: "/assets/index-Aa1_b-2c.js", raw: 3, gzip: 23, brotli: 7 },
    ])
  })

  it("names the site address the code was built with", async () => {
    const { site } = await measureBundle({ pages: ["/about"], fetchText })

    expect(site).toBe("https://www.getdesign.kr")
  })

  it("stops when no page names its address", async () => {
    const noCanonical = async (path: string) =>
      (await fetchText(path)).replace("canonical", "alternate")

    await expect(
      measureBundle({ pages: ["/"], fetchText: noCanonical })
    ).rejects.toThrow("no canonical address")
  })

  it("stops when a page has no module script to call the entry", async () => {
    const preloadOnly = (path: string) =>
      path === "/"
        ? Promise.resolve(
            '<link rel="modulepreload" href="/assets/index-Aa1_b-2c.js"/>'
          )
        : fetchText(path)

    await expect(
      measureBundle({ pages: ["/"], fetchText: preloadOnly })
    ).rejects.toThrow("no module script")
  })
})

describe("bundleTable", () => {
  it("prints the commit, the site address and a row for every page and entry", () => {
    const table = bundleTable(
      {
        site: "https://www.getdesign.kr",
        pages: [{ name: "/", raw: 555418, gzip: 180922, brotli: 156308 }],
        entries: [
          { name: "/assets/index-a.js", raw: 250482, gzip: 999, brotli: 72136 },
        ],
      },
      "20d01ee"
    )

    expect(table).toBe(
      [
        "잰 커밋: 20d01ee",
        "빌드한 사이트 주소: https://www.getdesign.kr (주소가 다르면 크기가 달라질 수 있다)",
        "",
        "| 처음 받는 JS | raw (B) | gzip (B) | brotli (B) |",
        "| --- | ---: | ---: | ---: |",
        "| `/` | 555,418 | 180,922 | 156,308 |",
        "| 진입 청크 `/assets/index-a.js` | 250,482 | 999 | 72,136 |",
      ].join("\n")
    )
  })
})
