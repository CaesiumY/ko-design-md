// Mechanical CSS from a DESIGN.md frontmatter. No judgment, no brand knowledge:
//   colors/rounded/spacing/elevation/opacity/fonts -> --{prefix}-{key}
//   typography.{t}.{prop}                          -> --{prefix}-type-{t}-{prop}
//   components.{c}.{prop}                          -> --{prefix}-comp-{c}-{prop}
//   "{colors.x}" style references                  -> var(--{prefix}-x)
//   colors.dark-X when colors.X exists             -> [data-theme="dark"] { --{prefix}-X: var(--{prefix}-dark-X) }
// The last rule leans on the catalog policy that theme pairs are named X / dark-X.
import { frontmatter } from "./repo.mjs"

const kebab = (s) => s.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase())

function value(v, prefix) {
  if (typeof v !== "string") return String(v)
  const ref = v.match(/^\{(colors|rounded|spacing|elevation|opacity)\.([\w-]+)\}$/)
  if (ref) return `var(--${prefix}-${ref[2]})`
  const typo = v.match(/^\{typography\.([\w-]+)\}$/)
  if (typo) return null // a whole type style; emitted per property below
  return v
}

export function generateTokens(slug, prefix) {
  const fm = frontmatter(slug)
  const light = []
  const dark = []
  const flat = ["colors", "rounded", "spacing", "elevation", "opacity", "fonts"]
  for (const map of flat) {
    for (const [k, v] of Object.entries(fm[map] ?? {})) {
      light.push(`  --${prefix}-${k}: ${value(v, prefix)};`)
    }
  }
  const colors = fm.colors ?? {}
  for (const k of Object.keys(colors)) {
    const base = k.startsWith("dark-") ? k.slice(5) : null
    if (base && base in colors) dark.push(`  --${prefix}-${base}: var(--${prefix}-${k});`)
  }
  for (const [t, props] of Object.entries(fm.typography ?? {})) {
    for (const [p, v] of Object.entries(props)) {
      light.push(`  --${prefix}-type-${t}-${kebab(p)}: ${v};`)
    }
  }
  for (const [c, props] of Object.entries(fm.components ?? {})) {
    for (const [p, v] of Object.entries(props)) {
      const typo = typeof v === "string" && v.match(/^\{typography\.([\w-]+)\}$/)
      if (typo) {
        for (const tp of Object.keys(fm.typography?.[typo[1]] ?? {})) {
          light.push(`  --${prefix}-comp-${c}-${kebab(tp)}: var(--${prefix}-type-${typo[1]}-${kebab(tp)});`)
        }
        continue
      }
      light.push(`  --${prefix}-comp-${c}-${kebab(p)}: ${value(v, prefix)};`)
    }
  }
  let css = `/* GENERATED from services/${slug}.md frontmatter by lib/gen-tokens.mjs. Do not edit. */\n`
  css += `:root {\n${light.join("\n")}\n}\n`
  if (dark.length) css += `[data-theme="dark"] {\n${dark.join("\n")}\n}\n`
  return css
}
