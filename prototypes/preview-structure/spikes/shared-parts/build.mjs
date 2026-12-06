// node build.mjs [slug...]  — writes out/<slug>/{parts,today,compare}.html
import { mkdirSync, writeFileSync, readFileSync, existsSync, readdirSync, copyFileSync } from "node:fs"
import { pathToFileURL } from "node:url"
import { REPO, SPIKE, read } from "./lib/repo.mjs"
import { generateTokens } from "./lib/gen-tokens.mjs"
import { zone } from "./parts/parts.mjs"

const PREFIX = { toss: "tds", krds: "krds", chzzk: "chz", laftel: "lf", wanted: "wtd" }
// brands with no older hand-written page to compare against: parts.html only
const PARTS_ONLY = new Set(["laftel", "wanted"])
const ZONE_TITLE = { buttons: "버튼", inputs: "입력", selection: "선택" }
const slugs = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(PREFIX)

const THEME_SCRIPT =
  `<script>(function(){function s(){document.documentElement.setAttribute("data-theme",location.hash==="#dark"?"dark":"light")}s();addEventListener("hashchange",s)})()</script>`

const readText = (p) => readFileSync(p, "utf8").replace(/\r\n/g, "\n")

/** The balanced element that starts with `open` at or before `needle`. */
function cut(html, needle, open) {
  const at = html.indexOf(needle)
  if (at < 0 || html.indexOf(needle, at + 1) >= 0) throw new Error(`needle not unique: ${needle}`)
  const start = html.lastIndexOf(open, at)
  if (start < 0) throw new Error(`no ${open} before ${needle}`)
  const tag = open.match(/^<(\w+)/)[1]
  const re = new RegExp(`<${tag}[\\s>]|</${tag}>`, "g")
  re.lastIndex = start
  let depth = 0
  for (let m; (m = re.exec(html)); ) {
    depth += m[0].startsWith("</") ? -1 : 1
    if (depth === 0) {
      const frag = html.slice(start, m.index + m[0].length)
      if (!html.includes(frag)) throw new Error("fragment is not a substring")
      return frag
    }
  }
  throw new Error(`unbalanced at ${needle}`)
}

const zoneMarker = (z) =>
  `<p style="margin:0;padding:6px 24px;font:600 12px/1.4 ui-monospace,monospace;background:#e9e9ef;color:#333">[spike] ${ZONE_TITLE[z]}</p>`

async function buildOne(slug) {
  const out = `${SPIKE}/out/${slug}`
  const brand = `${SPIKE}/brands/${slug}`
  mkdirSync(out, { recursive: true })
  const imp = (p) => import(pathToFileURL(p).href + `?t=${Date.now()}`)

  // shared runtime + brand css next to the pages
  for (const f of ["tokens.css", "iframe.js"]) copyFileSync(`${REPO}/public/preview/_runtime/${f}`, `${out}/${f}`)
  copyFileSync(`${SPIKE}/parts/base.css`, `${out}/base.css`)
  for (const f of ["roles.css", "skin.css"]) copyFileSync(`${brand}/${f}`, `${out}/${f}`)
  writeFileSync(`${out}/tokens.generated.css`, generateTokens(slug, PREFIX[slug]))

  // ---- parts.html
  const { zones } = await imp(`${brand}/demos.mjs`)
  const icons = existsSync(`${brand}/icons.mjs`) ? (await imp(`${brand}/icons.mjs`)).default : {}
  const extras = {}
  if (existsSync(`${brand}/extra`)) {
    for (const f of readdirSync(`${brand}/extra`)) extras[f] = readText(`${brand}/extra/${f}`).trim()
  }
  const head = existsSync(`${brand}/head.html`) ? readText(`${brand}/head.html`) : ""
  const parts = `<!doctype html>
<html lang="ko" data-theme="light"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${slug} parts</title>
${THEME_SCRIPT}
<link rel="stylesheet" href="./tokens.css">
${head}<link rel="stylesheet" href="./base.css">
<link rel="stylesheet" href="./tokens.generated.css">
<link rel="stylesheet" href="./roles.css">
<link rel="stylesheet" href="./skin.css">
<script src="./iframe.js" defer></script>
</head>
<body>
${zones.map((z) => zone(z, icons, extras)).join("\n")}
</body>
</html>
`
  writeFileSync(`${out}/parts.html`, parts)
  if (PARTS_ONLY.has(slug)) return console.log(`built ${slug} (parts only)`)

  // ---- today.html
  const src = read(`public/preview/${slug}/preview.html`)
  const todayHead = src
    .slice(src.indexOf("<head>") + 6, src.indexOf("</head>"))
    .replaceAll("/preview/_runtime/", "./")
  const { groups } = await imp(`${SPIKE}/today/${slug}.mjs`)
  let body = ""
  let lastZone = null
  for (const g of groups) {
    if (g.zone !== lastZone) body += zoneMarker(g.zone) + "\n"
    lastZone = g.zone
    body += g.wrap[0] + "\n" + g.cells.map((c) => cut(src, c.needle, c.open)).join("\n") + "\n" + g.wrap[1] + "\n"
  }
  const today = `<!doctype html>
<html lang="ko" data-theme="light"><head>
${THEME_SCRIPT}
${todayHead}</head>
<body>
${body}</body>
</html>
`
  writeFileSync(`${out}/today.html`, today)

  // ---- compare.html
  const frame = (f, t) =>
    `<figure><figcaption>${f} · ${t}</figcaption><iframe src="./${f}.html${t === "dark" ? "#dark" : ""}" title="${f} ${t}"></iframe></figure>`
  writeFileSync(
    `${out}/compare.html`,
    `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><title>${slug}: today vs parts</title>
<style>
body{margin:0;font:13px/1.4 system-ui,sans-serif;background:#ddd}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:8px}
figure{margin:0;background:#fff;display:flex;flex-direction:column}
figcaption{padding:4px 8px;font-weight:600}
iframe{width:100%;height:85vh;border:0}
</style></head><body>
<div class="grid">
${frame("today", "light")}
${frame("parts", "light")}
${frame("today", "dark")}
${frame("parts", "dark")}
</div>
</body></html>
`,
  )
  console.log(`built ${slug}`)
}

for (const s of slugs) await buildOne(s)
