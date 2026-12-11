import { existsSync, readFileSync, readdirSync } from "node:fs"
import { join, posix } from "node:path"
import { buildSiteDoc, deriveSlug, sortDocsByAdded } from "./content-parser"
import { readSiteFrontmatter } from "./site-frontmatter"
import { coerceServiceTokens } from "./service-tokens"
import type { ServiceSummary, SiteFrontmatter } from "./content-types"
import type { Plugin } from "vite"

// What the pages load of the catalog, made at build time (docs/adr/0018, #330).
//
// - `virtual:entry-summaries`: the home's list, every entry's summary in
//   catalog order, and which file holds each slug. Built in Node with the same
//   `buildSiteDoc` the server runs, so the tagline and token count follow one
//   rule, and neither entry text nor the code that derives them from it
//   reaches the code every page loads.
// - `/services/{file}.md?entry`: one entry's DESIGN.md text and checked token
//   sidecar in one module. `entry-catalog.ts` globs these without `eager`, so
//   each becomes its own hashed file that a detail page loads when it opens.
//
// The same build-time pattern as `virtual:site-frontmatter` (docs/adr/0011).

const ENTRY_SUMMARIES_MODULE_ID = "virtual:entry-summaries"
// `entry-catalog.ts` writes this query out in its glob: `import.meta.glob`
// takes literals only.
const ENTRY_QUERY = "?entry"

const RESOLVED_SUMMARIES_ID = `\0${ENTRY_SUMMARIES_MODULE_ID}`

const toPosix = (path: string): string => path.replace(/\\/g, "/")

function servicesDir(root: string): string {
  return join(root, "services")
}

/** A `services/*.md` file, as Vite names it (`/` paths even on Windows). */
function isEntryFile(root: string, file: string): boolean {
  const path = toPosix(file)
  return (
    path.endsWith(".md") && posix.dirname(path) === toPosix(servicesDir(root))
  )
}

interface EntrySource {
  /** The entry's path as `import.meta.glob` names it: `/services/{file}.md`. */
  globPath: string
  raw: string
  frontmatter: SiteFrontmatter
}

/** An entry file read once: its text, glob key and frontmatter. */
function readEntry(path: string): EntrySource {
  const globPath = `/services/${posix.basename(toPosix(path))}`
  const raw = readFileSync(path, "utf8")
  // `virtual:site-frontmatter` reports these entries' warnings and errors;
  // here a bad value only has to stop the build too.
  const frontmatter = readSiteFrontmatter(globPath, raw, () => {})
  return { globPath, raw, frontmatter }
}

const UNDEFINED_MARK = "\0undefined\0"

/** `value` as a JavaScript literal. Unlike JSON it keeps a key whose value is
 *  `undefined`: a loader's return value is serialized into the page key by key
 *  (`design_system_name: void 0`), so the browser's copy must have the same
 *  keys as the server's. */
// eslint-disable-next-line no-restricted-syntax -- Serializes any JSON-shaped value.
export function moduleLiteral(value: unknown): string {
  return JSON.stringify(value, (_key, v) =>
    v === undefined ? UNDEFINED_MARK : v
  ).replaceAll(JSON.stringify(UNDEFINED_MARK), "undefined")
}

export function entryModulesPlugin(): Plugin {
  let root = process.cwd()
  // Each loaded entry module, by the sidecar it reads or would read. A sidecar
  // created after its entry loaded is in no module's watch list, so dev finds
  // the module here.
  const entryIdBySidecar = new Map<string, string>()

  function entryFiles(): Array<string> {
    const dir = servicesDir(root)
    if (!existsSync(dir)) return []
    return readdirSync(dir)
      .filter((file) => file.endsWith(".md"))
      .sort()
  }

  return {
    name: "entry-modules",
    configResolved(config) {
      root = config.root
    },
    resolveId(id) {
      return id === ENTRY_SUMMARIES_MODULE_ID ? RESOLVED_SUMMARIES_ID : null
    },
    load(id) {
      if (id === RESOLVED_SUMMARIES_ID) {
        const docs = entryFiles().map((file) => {
          const path = join(servicesDir(root), file)
          this.addWatchFile(path)
          const { globPath, raw, frontmatter } = readEntry(path)
          return buildSiteDoc(globPath, raw, frontmatter)
        })
        const sorted = sortDocsByAdded(docs)
        const summaries: Array<ServiceSummary> = sorted.map((doc) => ({
          frontmatter: doc.frontmatter,
          tagline: doc.tagline,
          estimatedTokens: doc.estimatedTokens,
        }))
        const paths = Object.fromEntries(
          sorted.map((doc) => [doc.frontmatter.slug, doc.filePath])
        )
        return [
          `export const entrySummaries = ${moduleLiteral(summaries)};`,
          `export const entryPaths = ${moduleLiteral(paths)};`,
          "",
        ].join("\n")
      }

      if (!id.endsWith(`.md${ENTRY_QUERY}`)) return null
      const path = id.slice(0, -ENTRY_QUERY.length)
      if (!isEntryFile(root, path)) return null
      const { globPath, raw, frontmatter } = readEntry(path)
      // The sidecar is found by the entry's slug, as `content-collection`
      // matches them.
      const slug = deriveSlug(globPath, frontmatter.slug)
      const sidecar = join(servicesDir(root), `${slug}.tokens.json`)
      entryIdBySidecar.set(toPosix(sidecar), id)
      let tokens
      if (existsSync(sidecar)) {
        this.addWatchFile(sidecar)
        try {
          tokens = coerceServiceTokens(
            JSON.parse(readFileSync(sidecar, "utf8")),
            `/services/${slug}.tokens.json`
          )
        } catch (e) {
          this.error(e instanceof Error ? e.message : String(e))
        }
      }
      return `export default ${moduleLiteral({ raw, tokens })};\n`
    },
    // In dev, the list follows an entry that is created, edited or deleted,
    // as `virtual:site-frontmatter` does. An entry's own module follows its
    // file, which Vite ties to it, and its token sidecar created, edited or
    // deleted, which the server's eager glob of every sidecar also follows.
    hotUpdate({ file, modules }) {
      const graph = this.environment.moduleGraph
      const entryId = entryIdBySidecar.get(toPosix(file))
      const id =
        entryId ?? (isEntryFile(root, file) ? RESOLVED_SUMMARIES_ID : undefined)
      if (id === undefined) return
      const mod = graph.getModuleById(id)
      if (!mod) return
      graph.invalidateModule(mod)
      return [...modules, mod]
    },
  }
}
