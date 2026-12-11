// What a page's browser code pulls in before it runs, read from the built
// client chunks. `pnpm test:http` uses it to keep code the home page does not
// need (shiki, #901) out of what the home page loads up front.
//
// A static import (`import{x}from"./a.js"`, `import"./a.js"`) loads with the
// importing chunk; a dynamic one (`import(\`./a.js\`)`) waits until called, so
// it is not followed. The patterns read rolldown's minified output, which
// writes static specifiers in double quotes and dynamic ones in backticks;
// optional whitespace keeps an unminified build readable too.

const STATIC_IMPORT = /\b(?:from|import)\s*["'](\.\.?\/[^"']+)["']/g

function resolveRelative(fromPath: string, specifier: string): string {
  return new URL(specifier, `http://x${fromPath}`).pathname
}

/**
 * Every chunk the given entries load before running, entries included, sorted.
 * Paths are public paths (`/assets/index-a.js`); `read` returns a chunk's code.
 */
export function staticImportClosure(
  entries: ReadonlyArray<string>,
  read: (path: string) => string
): Array<string> {
  const seen = new Set<string>()
  const queue = [...entries]
  while (queue.length > 0) {
    const path = queue.pop()
    if (path === undefined || seen.has(path)) continue
    seen.add(path)
    for (const match of read(path).matchAll(STATIC_IMPORT)) {
      queue.push(resolveRelative(path, match[1]))
    }
  }
  return [...seen].sort()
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
 * document order without repeats. Inline module scripts carry no file.
 */
export function pageModuleScripts(html: string): Array<string> {
  const found = new Set<string>()
  for (const match of html.matchAll(TAG)) {
    const attrs = attributes(match[2])
    const url =
      match[1].toLowerCase() === "script"
        ? attrs.get("type") === "module"
          ? attrs.get("src")
          : undefined
        : attrs.get("rel") === "modulepreload"
          ? attrs.get("href")
          : undefined
    if (url) found.add(url)
  }
  return [...found]
}
