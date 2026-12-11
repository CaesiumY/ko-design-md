import { describe, expect, it } from "vitest"
import { pageModuleScripts, upFrontChunks } from "./client-bundle"

// The one walker `pnpm test:http` uses to find what a built page loads before
// it runs (#330, #900, #901). The cases feed it pages and chunks shaped like
// rolldown's real output: static specifiers in double quotes, dynamic ones in
// backticks.

function site(files: Partial<Record<string, string>>) {
  const reads: Array<string> = []
  const fetchText = (path: string): Promise<string> => {
    reads.push(path)
    const body = files[path]
    return body === undefined
      ? Promise.reject(new Error(`no such file ${path}`))
      : Promise.resolve(body)
  }
  return { fetchText, reads }
}

const HOME = [
  "<!DOCTYPE html><html><head>",
  '<link rel="modulepreload" href="/assets/index-A.js" fetchPriority="low"/>',
  '<link rel="modulepreload" href="/assets/routes-B.js" fetchPriority="low"/>',
  "</head><body>",
  '<script type="module" async="" src="/assets/index-A.js"></script>',
  "</body></html>",
].join("")

const files = (chunks: Array<{ file: string }>) => chunks.map((c) => c.file)

describe("upFrontChunks", () => {
  it("follows every static import form and leaves dynamic ones out", async () => {
    const { fetchText } = site({
      "/": HOME,
      "/assets/index-A.js": [
        'import{r as e}from"./runtime-C.js";',
        'import"./side-D.js";',
        'import*as n from"./ns-E.js";',
        'export{x}from"./reexport-F.js";',
        'export*from"./star-G.js";',
        "const l=()=>import(`./lazy-H.js`);",
        'const m=()=>import("./lazy-I.js");',
      ].join(""),
      "/assets/routes-B.js": "",
      "/assets/runtime-C.js": 'import{y}from "../deep-J.js";',
      "/assets/side-D.js": "",
      "/assets/ns-E.js": "",
      "/assets/reexport-F.js": "",
      "/assets/star-G.js": "",
      "/deep-J.js": "",
    })

    expect(files(await upFrontChunks({ pages: ["/"], fetchText }))).toEqual([
      "/assets/index-A.js",
      "/assets/ns-E.js",
      "/assets/reexport-F.js",
      "/assets/routes-B.js",
      "/assets/runtime-C.js",
      "/assets/side-D.js",
      "/assets/star-G.js",
      "/deep-J.js",
    ])
  })

  it("returns each chunk's code", async () => {
    const { fetchText } = site({
      "/": '<script type="module" src="/assets/a.js"></script>',
      "/assets/a.js": "var a=1;",
    })
    expect(await upFrontChunks({ pages: ["/"], fetchText })).toEqual([
      { file: "/assets/a.js", code: "var a=1;" },
    ])
  })

  it("follows dynamic imports too when asked, to see every file a page can load", async () => {
    const { fetchText } = site({
      "/": '<script type="module" src="/assets/index-A.js"></script>',
      "/assets/index-A.js":
        'const l=()=>import(`./toss-B.js`),m=()=>import("./krds-C.js");',
      "/assets/toss-B.js": 'import{a}from"./shared-D.js";',
      "/assets/krds-C.js": "",
      "/assets/shared-D.js": "",
    })
    const chunks = await upFrontChunks({
      pages: ["/"],
      fetchText,
      followDynamic: true,
    })
    expect(files(chunks)).toEqual([
      "/assets/index-A.js",
      "/assets/krds-C.js",
      "/assets/shared-D.js",
      "/assets/toss-B.js",
    ])
  })

  // A page whose HTML names no module code would otherwise pass every check
  // made on its chunks, having none.
  it("fails loudly when a page names no module script", async () => {
    const { fetchText } = site({
      "/": HOME,
      "/assets/index-A.js": "",
      "/assets/routes-B.js": "",
      "/empty": '<!DOCTYPE html><html><script src="/c.js"></script></html>',
    })
    await expect(
      upFrontChunks({ pages: ["/", "/empty"], fetchText })
    ).rejects.toThrow(/\/empty: .*no module script/)
  })

  it("fails loudly when a chunk cannot be read", async () => {
    const { fetchText } = site({
      "/": '<script type="module" src="/assets/a.js"></script>',
      "/assets/a.js": 'import"./gone.js";',
    })
    await expect(upFrontChunks({ pages: ["/"], fetchText })).rejects.toThrow(
      /no such file \/assets\/gone\.js/
    )
  })

  it("reads each chunk once across pages, repeats and import cycles", async () => {
    const { fetchText, reads } = site({
      "/": HOME,
      "/other": "<script src='/assets/index-A.js' type=module></script>",
      "/assets/index-A.js": 'import{c}from"./routes-B.js";',
      "/assets/routes-B.js": 'import{a}from"./index-A.js";',
    })
    const chunks = await upFrontChunks({ pages: ["/", "/other"], fetchText })
    expect(files(chunks)).toEqual(["/assets/index-A.js", "/assets/routes-B.js"])
    expect(reads.filter((p) => p.startsWith("/assets/"))).toEqual([
      "/assets/index-A.js",
      "/assets/routes-B.js",
    ])
  })
})

describe("pageModuleScripts", () => {
  it("lists module scripts and module preloads in any attribute order or quoting", () => {
    const html = [
      '<link rel="modulepreload" href="/assets/index-a.js" fetchPriority="low"/>',
      '<link href="/assets/routes-b.js" rel="modulepreload"/>',
      "<link rel='modulepreload' href='/assets/single-c.js'>",
      "<link rel=modulepreload href=/assets/bare-d.js>",
      '<SCRIPT SRC="/assets/upper-e.js" TYPE="module"></SCRIPT>',
      '<link rel="stylesheet" href="/assets/styles-f.css"/>',
      '<link rel="preload" href="/assets/font-g.woff2" as="font"/>',
      '<script type="module" async="" src="/assets/index-a.js"></script>',
      '<script src="/assets/classic-h.js"></script>',
      '<script type="module">import("/assets/inline-i.js")</script>',
      '<script type="application/ld+json">{}</script>',
    ].join("")

    expect(pageModuleScripts(html)).toEqual([
      "/assets/index-a.js",
      "/assets/routes-b.js",
      "/assets/single-c.js",
      "/assets/bare-d.js",
      "/assets/upper-e.js",
    ])
  })
})
