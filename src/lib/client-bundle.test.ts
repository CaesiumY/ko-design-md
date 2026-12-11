import { describe, expect, it } from "vitest"
import { pageModuleScripts, staticImportClosure } from "./client-bundle"

// Built chunks keyed by their public path, as `vite build` writes them under
// .output/public. The code is minified the way rolldown emits it.
function reader(files: Record<string, string>) {
  return (path: string): string => {
    if (!Object.hasOwn(files, path)) throw new Error(`missing ${path}`)
    return files[path]
  }
}

describe("staticImportClosure", () => {
  it("follows static imports and leaves dynamic ones out", () => {
    const read = reader({
      "/assets/index-a.js":
        'import{r as e}from"./runtime-b.js";import"./side-c.js";const l=()=>import(`./lazy-d.js`);',
      "/assets/runtime-b.js": 'import{x}from"./deep-e.js";',
      "/assets/side-c.js": "",
      "/assets/deep-e.js": "",
      "/assets/lazy-d.js": 'import{s}from"./vendor-shiki-f.js";',
    })

    expect(staticImportClosure(["/assets/index-a.js"], read)).toEqual([
      "/assets/deep-e.js",
      "/assets/index-a.js",
      "/assets/runtime-b.js",
      "/assets/side-c.js",
    ])
  })

  it("visits each chunk once through cycles, repeats and parent paths", () => {
    const read = reader({
      "/assets/a.js": 'import{b}from"./b.js";',
      "/assets/b.js": 'import{a}from "./a.js";import"../c.js";',
      "/c.js": "",
    })

    expect(staticImportClosure(["/assets/a.js", "/assets/a.js"], read)).toEqual(
      ["/assets/a.js", "/assets/b.js", "/c.js"]
    )
    expect(staticImportClosure([], read)).toEqual([])
  })
})

describe("pageModuleScripts", () => {
  it("lists module entry scripts and module preloads, not other tags", () => {
    const html = [
      '<link rel="modulepreload" href="/assets/index-a.js" fetchPriority="low"/>',
      '<link href="/assets/routes-b.js" rel="modulepreload"/>',
      '<link rel="stylesheet" href="/assets/styles-c.css"/>',
      '<link rel="preload" href="/assets/font-d.woff2" as="font"/>',
      '<script type="module" async="" src="/assets/index-a.js"></script>',
      '<script src="/assets/classic-e.js"></script>',
      '<script type="module">import("/assets/inline-f.js")</script>',
      '<script type="application/ld+json">{}</script>',
    ].join("")

    expect(pageModuleScripts(html)).toEqual([
      "/assets/index-a.js",
      "/assets/routes-b.js",
    ])
  })
})
