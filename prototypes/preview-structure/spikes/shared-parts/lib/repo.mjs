// Paths and the one external package this spike reads (READ-ONLY).
// The worktree has no node_modules, so `yaml` (and, in verify.mjs, `playwright`)
// come from the main checkout's node_modules. Nothing is installed.
import { createRequire } from "node:module"
import { readFileSync } from "node:fs"

export const REPO =
  process.env.PV_REPO ?? process.cwd()
export const MAIN_MODULES = (process.env.PV_MODULES ?? `${REPO}/node_modules`) + "/"
export const SPIKE = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")

export const requireMain = createRequire(MAIN_MODULES)

export function read(rel) {
  return readFileSync(`${REPO}/${rel}`, "utf8").replace(/\r\n/g, "\n")
}

/** Frontmatter of services/{slug}.md, read as YAML (same library the repo uses). */
export function frontmatter(slug) {
  const { parse } = requireMain("yaml")
  const md = read(`services/${slug}.md`)
  const m = md.match(/^---\n([\s\S]*?)\n---\n/)
  if (!m) throw new Error(`no frontmatter in ${slug}`)
  return parse(m[1])
}
