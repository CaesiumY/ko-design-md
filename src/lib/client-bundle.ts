// What a built page's browser code pulls in, read from the chunks the site
// serves. `pnpm test:http` walks it once and runs every check on the result:
// no entry content up front (docs/adr/0018) and no shiki up front.
//
// "Up front" is what a page's HTML names as a module script or modulepreload,
// plus everything those import statically. Dynamic imports (an entry's own file,
// the highlighter) are followed only when asked. The patterns read rolldown's
// minified output (static specifiers in double quotes, dynamic in backticks);
// optional whitespace and either quote keep an unminified build readable too.
//
// Only a relative `{name}-{hash}.js` with rolldown's 8-character hash is
// followed, so a code example inside an entry's DESIGN.md string is not taken
// for an import; a DESIGN.md line naming a file of that exact shape is still
// followed and fails the walk with a 404. If the build names every chunk another
// way, the walk finds neither entry files nor shiki and `pnpm test:http` fails
// (scripts/check-page-code.ts). A chunk given a fixed name (a hashless `manualChunks` group)
// would be skipped silently, so such a naming rule in vite.config.ts changes
// `CHUNK` too.

import { defined } from "./defined"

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
    for (const match of imports) {
      queue.push(resolve(file, defined(match[1], "an import specifier")))
    }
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
    const [, name, ...rest] = match
    const values: Array<string | undefined> = rest
    attrs.set(
      defined(name, "an attribute name").toLowerCase(),
      values.find((value) => value !== undefined) ?? ""
    )
  }
  return attrs
}

/** The origin of the page's canonical address, or null when it names none. */
export function pageCanonicalOrigin(html: string): string | null {
  for (const match of html.matchAll(TAG)) {
    const attrs = attributes(defined(match[2], "a tag's attribute text"))
    const url = attrs.get("href")
    if (url && attrs.get("rel")?.toLowerCase() === "canonical") {
      return new URL(url).origin
    }
  }
  return null
}

interface ModuleTag {
  /** `script` runs the file; `preload` only fetches it early. */
  kind: "script" | "preload"
  url: string
}

function moduleTags(html: string): Array<ModuleTag> {
  const found: Array<ModuleTag> = []
  for (const match of html.matchAll(TAG)) {
    const attrs = attributes(defined(match[2], "a tag's attribute text"))
    if (defined(match[1], "a tag name").toLowerCase() === "script") {
      const url = attrs.get("src")
      if (url && attrs.get("type")?.toLowerCase() === "module") {
        found.push({ kind: "script", url })
      }
    } else {
      const url = attrs.get("href")
      const rel = (attrs.get("rel") ?? "").toLowerCase().split(/\s+/)
      if (url && rel.includes("modulepreload")) {
        found.push({ kind: "preload", url })
      }
    }
  }
  return found
}

/**
 * The module files a server-rendered page starts loading as it parses: each
 * `<script type="module" src>` and `<link rel="modulepreload" href>`, in
 * document order without repeats, whatever the attribute order or quoting.
 * Inline module scripts carry no file.
 */
export function pageModuleScripts(html: string): Array<string> {
  return [...new Set(moduleTags(html).map((tag) => tag.url))]
}

/** The site paths of the files a page's module scripts run, without repeats. */
export function pageEntryScripts(page: string, html: string): Array<string> {
  return [
    ...new Set(
      moduleTags(html)
        .filter((tag) => tag.kind === "script")
        .map((tag) => resolve(page, tag.url))
    ),
  ]
}
