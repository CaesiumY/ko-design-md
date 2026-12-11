import { describe, expect, it } from "vitest"
import { entryDataMarkers, findEntryDataInEntryCode } from "./entry-code-check"

// The check `pnpm test:http` runs on the built site (#330, #900): the code a
// page loads up front — its module script, its modulepreloads and whatever
// those import statically — must not carry entry content. These cases feed it
// pages and chunks shaped like the build's real output.

function site(files: Partial<Record<string, string>>) {
  return (path: string): Promise<string> => {
    const body = files[path]
    return body === undefined
      ? Promise.reject(new Error(`no such file ${path}`))
      : Promise.resolve(body)
  }
}

const HOME = [
  "<!DOCTYPE html><html><head>",
  '<link rel="modulepreload" href="/assets/index-A.js" fetchPriority="low"/>',
  '<link rel="modulepreload" href="/assets/routes-B.js" fetchPriority="low"/>',
  "</head><body>",
  '<script type="module" async="" src="/assets/index-A.js"></script>',
  "</body></html>",
].join("")

describe("findEntryDataInEntryCode", () => {
  it("passes when no up-front chunk carries a marker", async () => {
    const found = await findEntryDataInEntryCode({
      pages: ["/"],
      markers: ["[src:"],
      fetchText: site({
        "/": HOME,
        "/assets/index-A.js": 'import{a as b}from"./vendor-C.js";var x=1;',
        "/assets/routes-B.js": 'import{c}from"./index-A.js";',
        "/assets/vendor-C.js": "export const a=1;",
      }),
    })
    expect(found).toEqual([])
  })

  it("finds a marker in a chunk the entry imports statically", async () => {
    const found = await findEntryDataInEntryCode({
      pages: ["/"],
      markers: ["[src:"],
      fetchText: site({
        "/": HOME,
        "/assets/index-A.js": 'import{a}from"./data-D.js";import"./side-E.js";',
        "/assets/routes-B.js": "",
        "/assets/data-D.js": "export const a=`본문 [src:1] [src:2]`;",
        "/assets/side-E.js": "var y=`[src:3]`;",
      }),
    })
    expect(found).toEqual([
      { file: "/assets/data-D.js", marker: "[src:", count: 2 },
      { file: "/assets/side-E.js", marker: "[src:", count: 1 },
    ])
  })

  // An entry's own file is loaded with `import()` when its page opens: the
  // one place entry content is allowed to live in client code.
  it("does not follow dynamic imports", async () => {
    const found = await findEntryDataInEntryCode({
      pages: ["/"],
      markers: ["[src:"],
      fetchText: site({
        "/": HOME,
        "/assets/index-A.js": "const l=()=>import(`./toss-F.js`);",
        "/assets/routes-B.js": 'const m=()=>import("./toss-F.js");',
      }),
    })
    expect(found).toEqual([])
  })

  it("fails loudly when a page names no module script", async () => {
    await expect(
      findEntryDataInEntryCode({
        pages: ["/"],
        markers: ["[src:"],
        fetchText: site({ "/": "<!DOCTYPE html><html></html>" }),
      })
    ).rejects.toThrow(/no module script/)
  })

  it("reads each chunk once across pages and import cycles", async () => {
    const reads: Array<string> = []
    const files: Record<string, string> = {
      "/": HOME,
      "/other": '<script type="module" src="/assets/index-A.js"></script>',
      "/assets/index-A.js": 'import{c}from"./routes-B.js";',
      "/assets/routes-B.js": 'import{a}from"./index-A.js";',
    }
    await findEntryDataInEntryCode({
      pages: ["/", "/other"],
      markers: ["[src:"],
      fetchText: (path) => {
        reads.push(path)
        return site(files)(path)
      },
    })
    expect(reads.filter((p) => p === "/assets/index-A.js")).toHaveLength(1)
    expect(reads.filter((p) => p === "/assets/routes-B.js")).toHaveLength(1)
  })
})

describe("entryDataMarkers", () => {
  // A short note ("SOCAR Business") can also be an entry's design system
  // name, which the home rightly shows; only a long one is the sidecar's own.
  it("names the citation mark and a long note from each token sidecar", () => {
    const markers = entryDataMarkers({
      "toss.tokens.json": JSON.stringify({
        colors: [
          { name: "primary", value: "oklch(0.6 0.19 258)" },
          {
            name: "blue-500",
            value: "oklch(0.6 0.19 258)",
            note: "#3182F6 — TDS 발행값 blue500, 카노니컬 Toss Blue",
          },
        ],
      }),
      "krds.tokens.json": JSON.stringify({
        colors: [{ name: "a", value: "b", note: "SOCAR Business" }],
        typography: [
          {
            name: "display",
            note: "Pretendard GOV 로 쓰는 큰 제목, 본문보다 굵게",
          },
        ],
      }),
    })
    expect(markers).toEqual([
      "[src:",
      "#3182F6 — TDS 발행값 blue500, 카노니컬 Toss Blue",
      "Pretendard GOV 로 쓰는 큰 제목, 본문보다 굵게",
    ])
  })
})
