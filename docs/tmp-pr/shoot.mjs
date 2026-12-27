// usage (cwd = a worktree with node_modules): node shoot.mjs <outDir> <slug> [slug…]
// Serves ./public, takes full-page shots (1440 and 375, light and dark), and prints checks.
import { createRequire } from "node:module"
import http from "node:http"
import fs from "node:fs"
import path from "node:path"
import zlib from "node:zlib"
const req = createRequire(path.join(process.cwd(), "package.json"))
const { chromium } = req("playwright")
const [out, ...slugs] = process.argv.slice(2)
fs.mkdirSync(out, { recursive: true })
const types = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".webp": "image/webp" }
const root = path.resolve("public")
const srv = http.createServer((q, r) => {
  const f = path.join(root, decodeURIComponent(new URL(q.url, "http://x").pathname))
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.writeHead(404).end()
  r.writeHead(200, { "content-type": types[path.extname(f)] ?? "application/octet-stream" }); r.end(fs.readFileSync(f))
}).listen(0)
await new Promise((ok) => srv.once("listening", ok))
const base = `http://127.0.0.1:${srv.address().port}`
const b = await chromium.launch()
const jobs = [], lines = {}
for (const slug of slugs) {
  const log = (lines[slug] = [])
  const raw = fs.readFileSync(`public/preview/${slug}/preview.html`)
  const n = zlib.brotliCompressSync(raw).length
  log.push(`\n${slug}: raw ${raw.length}, brotli ${n}`)
  for (const theme of ["light", "dark"]) for (const width of [1440, 976, 768, 375]) jobs.push(async () => {
    const p = await b.newPage({ viewport: { width, height: 900 } })
    const errs = []
    p.on("pageerror", (e) => errs.push(e.message))
    p.on("requestfailed", (q) => errs.push("failed " + q.url()))
    p.on("response", (q) => q.status() >= 400 && errs.push(q.status() + " " + q.url()))
    await p.goto(`${base}/preview/${slug}/preview.html`, { waitUntil: "networkidle" })
    await p.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme)
    await p.waitForTimeout(400)
    await p.evaluate(() => document.fonts.ready)
    const c = await p.evaluate(() => {
      const ids = [...document.querySelectorAll("[id]")].map((e) => e.id)
      const has = new Set(ids), broken = new Set()
      for (const e of document.querySelectorAll("*")) for (const a of e.attributes) {
        for (const m of a.value.matchAll(/url\(["']?#([^)"']+)/g)) if (!has.has(m[1])) broken.add(m[1])
        if (/href$/.test(a.name) && /^#./.test(a.value) && !has.has(a.value.slice(1))) broken.add(a.value.slice(1))
      }
      const slots = {}
      const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
      while (w.nextNode()) for (const m of w.currentNode.data.matchAll(/\[[^\]\n]{1,30}\]/g)) slots[m[0]] = (slots[m[0]] ?? 0) + 1
      return { theme: document.documentElement.dataset.theme, overflow: document.documentElement.scrollWidth - innerWidth, dup: ids.filter((x, i) => ids.indexOf(x) !== i), broken: [...broken], slots }
    })
    log.push(`${theme} ${width}: applied=${c.theme} overflow=${c.overflow} dupIds=${c.dup.length} brokenRefs=${c.broken} errors=${errs.join(" | ")}`)
    if (theme === "light" && width === 1440) log.push("bracketed text: " + JSON.stringify(c.slots))
    if (width === 1440 || width === 375) await p.screenshot({ path: `${out}/${slug}-${width}-${theme}.png`, fullPage: true })
    await p.close()
  })
}
// 6 pages at a time
await Promise.all(Array.from({ length: 6 }, async () => { while (jobs.length) await jobs.shift()() }))
for (const l of Object.values(lines)) console.log(l.join("\n"))
await b.close(); srv.close()
