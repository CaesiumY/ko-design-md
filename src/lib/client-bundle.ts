// What a built page's browser code pulls in, read from the chunks the site
// serves. `pnpm test:http` walks it once and runs every check on the result:
// no entry content up front (#900, docs/adr/0018), no shiki up front (#901).
//
// "Up front" is what a page's HTML names as a module script or a
// modulepreload, and everything those import statically. A static import
// (`import{x}from"./a.js"`, `import"./a.js"`, `import*as n from"./a.js"`,
// `export{x}from"./a.js"`, `export*from"./a.js"`) loads with the importing
// chunk. A dynamic one (`import(\`./a.js\`)`) waits until called: an entry's
// own file and the highlighter load that way, so it is followed only when
// asked. The patterns read rolldown's minified output, which writes static
// specifiers in double quotes and dynamic ones in backticks; optional
// whitespace and either quote keep an unminified build readable too.
//
// Only a specifier shaped like a built chunk is followed: a relative path to
// `{name}-{hash}.js`, with rolldown's 8-character hash. An entry's own file
// carries its DESIGN.md as a string, and a code example there can read
// `import { theme } from "./theme"`; that is text, not an import. A DESIGN.md
// line naming a file of that exact shape would still be followed, and fail the
// walk with a 404. If the build names every chunk another way, the walk stops
// short of the entry files and shiki, and `pnpm test:http` fails on finding
// neither (scripts/check-page-code.ts). One chunk given a fixed name (a
// `manualChunks` group named without a hash, say) would be skipped without a
// word, so a naming rule like that in vite.config.ts changes `CHUNK` too.
const CHUNK = String.raw`\.{1,2}\/(?:[\w.-]+\/)*[\w.-]+-[\w-]{8}\.js`

// A dynamic `import("./x.js")` has a parenthesis between the keyword and the
// quote, so it does not match.
const STATIC_IMPORT = new RegExp(
  String.raw`\b(?:from|import)\s*["'](${CHUNK})["']`,
  "g"
)
const DYNAMIC_IMPORT = new RegExp(
  String.raw`\bimport\s*\(\s*[\`"'](${CHUNK})[\`"']\s*\)`,
  "g"
)

export interface Chunk {
  /** The chunk's path on the site, e.g. `/assets/index-abc.js`. */
  file: string
  code: string
}

interface WalkOptions {
  /** Site paths whose HTML names the code to start from, e.g. `/`. */
  pages: ReadonlyArray<string>
  /** Reads a site path's body; throws when it cannot. */
  fetchText: (path: string) => Promise<string>
  /** Also follow dynamic imports, to reach every file the pages can load. */
  followDynamic?: boolean
}

function resolve(from: string, specifier: string): string {
  return new URL(specifier, `http://site${from}`).pathname
}

/**
 * Every chunk the given pages load before running (or, with `followDynamic`,
 * can load at all), with its code, sorted by path. Each chunk is read once.
 * Throws when a page names no module script, since a check on its chunks
 * would then pass with nothing to look at.
 */
export async function upFrontChunks({
  pages,
  fetchText,
  followDynamic = false,
}: WalkOptions): Promise<Array<Chunk>> {
  const queue: Array<string> = []
  for (const page of pages) {
    const roots = pageModuleScripts(await fetchText(page))
    if (roots.length === 0) {
      throw new Error(
        `${page}: the HTML names no module script or modulepreload, so there is no page code to check`
      )
    }
    queue.push(...roots.map((root) => resolve(page, root)))
  }

  const chunks = new Map<string, string>()
  while (queue.length > 0) {
    const file = queue.shift()!
    if (chunks.has(file)) continue
    const code = await fetchText(file)
    chunks.set(file, code)
    const imports = followDynamic
      ? [...code.matchAll(STATIC_IMPORT), ...code.matchAll(DYNAMIC_IMPORT)]
      : code.matchAll(STATIC_IMPORT)
    for (const match of imports) queue.push(resolve(file, match[1]))
  }
  return [...chunks]
    .map(([file, code]) => ({ file, code }))
    .sort((a, b) => a.file.localeCompare(b.file))
}

const TAG = /<(script|link)\b([^>]*)>/gi
const ATTR = /([\w-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g

function attributes(source: string): Map<string, string> {
  const attrs = new Map<string, string>()
  for (const match of source.matchAll(ATTR)) {
    // An unmatched group is undefined at runtime though typed as a string.
    const values: Array<string | undefined> = match.slice(2)
    attrs.set(
      match[1].toLowerCase(),
      values.find((value) => value !== undefined) ?? ""
    )
  }
  return attrs
}

/**
 * The module files a server-rendered page starts loading as it parses: each
 * `<script type="module" src>` and `<link rel="modulepreload" href>`, in
 * document order without repeats, whatever the attribute order or quoting.
 * Inline module scripts carry no file.
 */
export function pageModuleScripts(html: string): Array<string> {
  const found = new Set<string>()
  for (const match of html.matchAll(TAG)) {
    const attrs = attributes(match[2])
    const url =
      match[1].toLowerCase() === "script"
        ? attrs.get("type")?.toLowerCase() === "module"
          ? attrs.get("src")
          : undefined
        : (attrs.get("rel") ?? "")
              .toLowerCase()
              .split(/\s+/)
              .includes("modulepreload")
          ? attrs.get("href")
          : undefined
    if (url) found.add(url)
  }
  return [...found]
}
