import { readFileSync, readdirSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { deriveSlug } from "../src/lib/content-parser"
import { highlightRawMarkdown } from "../src/lib/shiki-highlighter"
import { readSiteFrontmatter } from "../src/lib/site-frontmatter"

// Run by `pnpm test:http` against the built server: every entry's detail page
// serves its source file as written (#330, #900, #901). The pages read an
// entry from its own built file; the server routes read the whole catalog.
// Whichever way the data comes, what a visitor or an agent gets is compared
// with `services/<file>.md` itself:
//
// - `DESIGN.md`, `llms.txt` and the Markdown answer at the page's address are
//   the file's bytes;
// - the server-rendered page carries the file highlighted by the same
//   `highlightRawMarkdown` the MD tab runs, once and unescaped (the loader's
//   serialized copy is escaped, so it does not count).

const SERVICES_DIR = fileURLToPath(new URL("../services/", import.meta.url))

function entries(): Array<{ slug: string; raw: string }> {
  const quiet = () => {}
  return readdirSync(SERVICES_DIR)
    .filter((file) => file.endsWith(".md"))
    .sort()
    .map((file) => {
      const raw = readFileSync(SERVICES_DIR + file, "utf8")
      const globPath = `/services/${file}`
      const slug = deriveSlug(
        globPath,
        readSiteFrontmatter(globPath, raw, quiet).slug
      )
      return { slug, raw }
    })
}

async function get(baseUrl: string, path: string, accept: string) {
  const response = await fetch(`${baseUrl}${path}`, {
    headers: { Accept: accept },
  })
  if (!response.ok) {
    throw new Error(`GET ${path} Accept=${accept}: status ${response.status}`)
  }
  return response.text()
}

function firstDifference(a: string, b: string): number {
  let i = 0
  while (i < a.length && i < b.length && a[i] === b[i]) i++
  return i
}

export async function assertDetailPagesMatchSource(
  baseUrl: string
): Promise<void> {
  const problems: Array<string> = []
  const list = entries()
  if (list.length === 0) throw new Error(`no entries in ${SERVICES_DIR}`)
  for (const { slug, raw } of list) {
    const texts = [
      [`/services/${slug}/DESIGN.md`, "text/markdown"],
      [`/services/${slug}/llms.txt`, "text/markdown"],
      [`/services/${slug}`, "text/markdown"],
    ] as const
    for (const [path, accept] of texts) {
      const body = await get(baseUrl, path, accept)
      if (body !== raw) {
        problems.push(
          `  ${path} (${accept}): differs from services/${slug} source at char ${firstDifference(body, raw)} (${body.length} vs ${raw.length} chars)`
        )
      }
    }
    const page = `/services/${slug}?tab=md`
    const html = await get(baseUrl, page, "text/html")
    const highlighted = await highlightRawMarkdown(raw)
    const count = html.split(highlighted).length - 1
    if (count !== 1) {
      problems.push(
        `  ${page}: expected the highlighted source once in the page, found ${count}`
      )
    }
  }
  if (problems.length === 0) return
  throw new Error(
    [
      "detail pages that do not serve their entry's source as written:",
      ...problems,
    ].join("\n")
  )
}
